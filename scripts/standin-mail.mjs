// Fictional mail only. A read never writes to shared History. Reset replaces
// the arrays on tables, so always resolve them at the time of each request.
export function practiceConversation({ tables, user, charity, sample, now, newId }) {
  const thread = 'preview-introduction';
  const person = sample.customer_contacts[0];
  const start = Date.parse(now());
  const ago = minutes => new Date(start - minutes * 60000).toISOString();
  // Deliberately reuse Google's thread ID across two independent inboxes.
  const conversation = (mailbox, key, subject, age, request, response) => {
    const common = { subject, cc_emails: [], attachments: [] };
    const mail = [
      { ...common, id: key + '-out', sent_at: ago(age + 5), direction: 'out',
        from_name: 'Jordan Taylor', from_email: mailbox, to_emails: [person.email], body_text: request },
      { ...common, id: key + '-in', sent_at: ago(age), direction: 'in',
        from_name: 'Alex Rivera', from_email: person.email, to_emails: [mailbox], body_text: response },
    ];
    return { subject, mail, storageKey: key + ':' + thread };
  };
  const introduction = conversation('jordan@preview.example', 'practice', 'Spring fundraiser introduction', 60,
    'Hi Alex, could you introduce me to your community team?',
    'Yes, I can introduce you on Thursday. Please send a one-page overview.');
  const volunteers = conversation('outreach@preview.example', 'outreach', 'Volunteer reading schedule', 1500,
    'Hi Alex, do you know how many volunteers will be available on Saturday?',
    'Six readers can join us on Saturday. Could you send the address?');
  return (body, reply, outreach = false) => {
    const { subject, mail, storageKey } = outreach ? volunteers : introduction;
    const last = mail[1];
    const threads = tables.sponsor_mail_threads;
    const messages = tables.sponsor_mail_messages;
    const found = threads.find(t => t.user_id === user && t.charity_id === charity &&
      t.customer_id === sample.id && (body.action === 'untag' ? t.id === body.saved_id : t.gmail_thread_id === storageKey));
    const missing = () => reply(404, { error: 'not-found' });
    if (body.action === 'untag') {
      if (!found) return missing();
      tables.sponsor_mail_threads = threads.filter(t => t.id !== found.id);
      tables.sponsor_mail_messages = messages.filter(m => m.thread_id !== found.id);
      return reply(200, { ok: true, removed: 1 });
    }
    const sponsor = tables.customers.find(c => c.id === body.customer_id && c.charity_id === body.charity_id);
    if (!sponsor || body.charity_id !== charity) return missing();
    const addresses = sponsor.customer_contacts.flatMap(c => c.email ? [c.email] : []);
    const matches = sponsor.id === sample.id && addresses.includes(last.from_email);
    if (body.action === 'list') {
      const header = { thread_id: thread, saved_id: found?.id ?? null, subject, count: mail.length,
        last_at: last.sent_at, last_direction: last.direction, last_from_name: last.from_name,
        last_from_email: last.from_email, snippet: last.body_text };
      return reply(200, { ok: true, threads: matches ? [header] : [], addresses: addresses.length,
        next_page_token: null, can_save: true });
    }
    if (!matches || body.thread_id !== thread) return missing();
    // A third, internal-only reply is counted but never returned or saved.
    if (body.action === 'open') return reply(200, { ok: true, thread_id: thread, subject, mail, left_out: 1 });
    if (body.action !== 'save') return missing();
    const id = found?.id ?? newId();
    if (!found) {
      const scope = { charity_id: charity, customer_id: sample.id };
      threads.push({ ...scope, id, user_id: user, contact_id: person.id, gmail_thread_id: storageKey,
        subject, mail_count: mail.length, in_count: 1, first_mail_at: mail[0].sent_at,
        last_mail_at: last.sent_at, last_direction: last.direction, saved_at: now() });
      for (const item of mail) messages.push({ ...scope, ...item, id: newId(), thread_id: id,
        rfc_message_id: '<' + item.id + '@birch.example>', from_sponsor: item.direction === 'in', snippet: item.body_text, created_at: now() });
    }
    return reply(200, { ok: true, saved_id: id, mail: mail.length, added: found ? 0 : mail.length, left_out: 1 });
  };
}
