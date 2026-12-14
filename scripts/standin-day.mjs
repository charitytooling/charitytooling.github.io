// The same fictional people appear in the sponsor page, Calendar, Activity,
// and admin views. Inbound messages and missed calls do not stamp last contact.
export async function seedDay({ tables, sponsors, user, charity, line, now, newId, day, receipt }) {
  const [handoff, returned, donor, history] = sponsors;
  const teammate = { ...tables.profiles[0], id: newId(), email: 'casey@standin.test', full_name: 'Casey Brooks' };
  tables.profiles[0].full_name = 'Jordan Taylor';
  tables.profiles.push(teammate);
  tables.charity_members.push({ ...tables.charity_members[0], user_id: teammate.id, role: 'rep' });
  const epoch = Date.parse(now());
  const ago = (minutes) => new Date(epoch - minutes * 60000).toISOString();
  const tomorrow = new Date(Date.parse(day + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);

  function story(customer, org, first, last, phone, email, lastContact) {
    Object.assign(customer, {
      display_name: org, tags: ['Preview'], city: 'Chicago', state: 'IL', zip: '60603',
      last_contacted_at: lastContact,
    });
    const contact = customer.customer_contacts[0];
    Object.assign(contact, { first_name: first, last_name: last, phone, email });
    return { charity_id: charity, customer, customer_id: customer.id, contact_id: contact.id };
  }
  const maya = story(handoff, 'Maple Street Partners', 'Maya', 'Patel', '(202) 555-0182', 'maya@maple.example', ago(180));
  const lee = story(returned, 'Clear Lake Fund', 'Lee', 'Chen', '(202) 555-0183', 'lee@clearlake.example', ago(90));
  const jo = story(donor, 'Oak Grove Trust', 'Jo', 'Lane', '(202) 555-0184', 'jo@oakgrove.example', ago(65));
  tables.notes = tables.notes.filter((row) => ![handoff, returned, donor].some((c) => c.id === row.customer_id));

  // A teammate's answered call and its note should read as a single event.
  const callNote = {
    ...maya, id: newId(), kind: 'call', created_at: ago(180), created_by: teammate.id, author: teammate,
    body: 'Maya can sponsor the spring fundraiser. Jordan, please call her back about the matching gift.',
  };
  tables.notes.unshift(callNote);
  const call = {
    ...maya, line_id: line, other_number: '+12025550182', recording_status: 'none', recording_path: null,
    recording_seconds: null, notice_played_at: null, filed_at: null, set_aside_at: null, summary: null,
  };
  tables.calls.unshift(
    {
      ...call, id: newId(), rep_id: null, direction: 'inbound', status: 'missed',
      started_at: ago(15), created_at: ago(15), ended_at: ago(14.5), answered_at: null,
      duration_seconds: null, transcript_status: 'none', note_id: null,
    },
    {
      ...call, id: newId(), rep_id: teammate.id, direction: 'outbound', status: 'completed',
      started_at: ago(182), created_at: ago(182), answered_at: ago(181.9), ended_at: ago(180),
      duration_seconds: 114, note_id: callNote.id, transcript_status: 'ready',
      transcript: [
        { who: 'rep', at: 0, text: 'Thanks for making time for our spring fundraiser, Maya.' },
        { who: 'other', at: 22, text: 'We can sponsor it. Could Jordan call about matching gifts?' },
        { who: 'rep', at: 87, text: 'Of course. I’ll pass that on today.' },
      ],
    },
  );
  tables.follow_ups.push({
    ...maya, id: newId(), assigned_to: user, created_by: teammate.id, created_at: ago(179),
    reason: 'Call Maya back about the matching gift', status: 'open', due_date: day, due_time: '15:00:00',
  });

  // A bounced message has an email note too. Activity must show the failure
  // only once, without offering to resend to the same bad address.
  const subject = 'Spring fundraiser sponsorship options';
  tables.email_log.push({
    ...lee, id: newId(), sent_by: teammate.id, sent_at: ago(90), status: 'bounced',
    subject, to_email: returned.customer_contacts[0].email,
    body_html: '<p>Hi Lee, could we talk about the spring fundraiser this week?</p>',
  });
  tables.notes.unshift({
    ...lee, id: newId(), kind: 'email', body: 'Email sent: ' + subject, created_by: teammate.id,
    author: teammate, created_at: ago(90),
  });
  tables.follow_ups.push({
    ...lee, id: newId(), assigned_to: teammate.id, created_by: teammate.id, created_at: ago(75),
    reason: 'Check Lee’s email address by phone', status: 'open', due_date: tomorrow, due_time: '10:00:00',
  });

  // Seed a real in-memory receipt, including the PDF and its History entry.
  const gift = await receipt({
    charity_id: charity, customer_id: donor.id, amount_cents: 25000, method: 'check',
    received_date: day, reference: 'DEMO-250',
  }, (code, result) => ({ code, ...result }));
  if (gift.code !== 200) throw new Error('Could not prepare the sample receipt.');
  const donation = tables.donations.find((d) => d.id === gift.donation_id);
  donation.created_at = donation.receipt_sent_at = ago(65);
  tables.email_log.find((m) => m.customer_id === donor.id).sent_at = ago(65);
  tables.notes.find((n) => n.customer_id === donor.id).created_at = ago(65);
  tables.text_numbers.push({ charity_id: charity, phone_number: '+12025550184', agreed_at: ago(70), opted_out_at: null });
  tables.text_messages.unshift({
    ...jo, id: newId(), line_id: line, rep_id: null, direction: 'inbound', status: 'received',
    other_number: '+12025550184', keyword: null, media_count: 0, created_at: ago(5),
    body: 'Thank you for the receipt. Can you include us in the spring volunteer day?',
  });

  // Keep these out of the recent Activity examples. One long word also
  // exercises wrapping in titles such as “Email <sponsor>”.
  const archive = story(history, 'GreatLakesCommunityPartnershipFoundation for Arts and Literacy',
    'Jamie', 'Montgomery-Winterbourne', '(202) 555-0185', 'jamie@lakes.example', ago(90 * 1440));
  tables.notes = tables.notes.filter((row) => row.customer_id !== history.id);
  for (let n = 130; n > 0; n--) {
    tables.notes.push({
      ...archive, id: newId(), kind: 'other', created_by: user, author: tables.profiles[0],
      created_at: ago((220 - n) * 1440), body: 'Practice note ' + n + ' of 130. Planning the reading festival.',
    });
  }

  return new Map([
    ['history', '/contact/' + history.id],
    ['handoff', '/contact/' + handoff.id],
    ['gift', '/contact/' + donor.id],
    ['calendar', '/calendar'],
    ['undelivered', '/activity?days=7&outcome=undelivered'],
    ['team', '/activity?days=7&rep=' + teammate.id],
    ['admin', '/admin/charities/' + charity],
  ]);
}

// The regular stress stand-in deliberately ignores sort, paging and date
// ranges. Realistic Activity and Calendar results need these after filtering.
export function pageRows(rows, params) {
  let result = [...rows];
  for (const [key, query] of params) {
    const mine = key === 'or' && /^\(assigned_to\.eq\.([^,]+),assigned_to\.is\.null\)$/.exec(query);
    if (mine) result = result.filter((r) => r.assigned_to == null || r.assigned_to === mine[1]);
    // Only compare ISO dates and timestamps, as sent by the page.
    if (key.endsWith('_date') || key.endsWith('_at')) {
      const match = /^(gte|lt|lte)\.(.+)$/.exec(query);
      if (match) result = result.filter((r) => {
        if (r[key] == null) return false;
        const value = Date.parse(r[key]), cutoff = Date.parse(match[2]);
        return match[1] === 'gte' ? value >= cutoff : match[1] === 'lt' ? value < cutoff : value <= cutoff;
      });
    }
  }
  const order = params.get('order')?.split(',').map((rule) => rule.split('.')) ?? [];
  if (order.length) result.sort((a, b) => {
    for (const [column, direction] of order) {
      const cmp = String(a[column] ?? '').localeCompare(String(b[column] ?? ''));
      if (cmp) return direction === 'desc' ? -cmp : cmp;
    }
    return 0;
  });
  const start = Number(params.get('offset') ?? 0);
  return result.slice(start, start + Number(params.get('limit') ?? result.length));
}

// A newly saved note needs its author's name in Activity. A follow-up also
// needs its sponsor and the database defaults before Calendar can render it.
export function linkRows(name, rows, tables, user) {
  for (const row of rows) {
    if (name === 'customers') row.customer_contacts ??= [];
    if (name !== 'notes' && name !== 'follow_ups') continue;
    row.customer = tables.customers.find((c) => c.id === row.customer_id);
    row.created_by ??= user;
    if (name === 'notes') row.author = tables.profiles.find((p) => p.id === row.created_by);
    if (name === 'follow_ups') {
      row.status ??= 'open';
      if (!('assigned_to' in row)) row.assigned_to = user;
    }
  }
}
