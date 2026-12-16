// In-memory endpoints for the local UI preview. The edge function itself is
// exercised by google-meeting-replay.mjs and the database by google-meeting-check.sql.
import { practiceConversation } from './standin-mail.mjs';
import { receiptPreview } from './standin-receipts.mjs';
import { linkRows, pageRows, seedDay } from './standin-day.mjs';
import { build } from 'esbuild';
const js = await build({ entryPoints: ['supabase/functions/_shared/meeting_time.ts'], bundle: true, write: false, format: 'esm' });
const { meetingStart, meetingWhen, localParts } = await import('data:text/javascript;base64,' + Buffer.from(js.outputFiles[0].contents).toString('base64'));

export async function meetingPreview(tables, newId, user, charity, address, line, now, files) {
  const [sample, stopped, ...sponsors] = tables.customers.filter((c) => c.customer_contacts.length);
  if (sponsors.length < 4) throw new Error('The walkthrough needs six sponsors with contacts. Use LEDGER=20.');
  const zone = tables.charities[0].default_tz;
  Object.assign(tables.charities[0], {
    fact_what_we_do: 'We run free neighborhood reading groups.',
    fact_who_we_serve: 'children and their families', fact_where_we_serve: 'in Chicago',
    receipt_logo_path: null,
    name: 'Preview Charity', ein: '00-0000000', receipt_signatory_name: 'Jordan Taylor',
    resend_from_email: 'receipts@example.test', address_line1: '25 Sample Lane', city: 'Chicago',
    state: 'IL', zip: '60601', receipt_disclaimer: 'Sample only. This receipt represents a fictional donation.',
  });
  Object.assign(sample, { display_name: 'Birch Landing Community Fund', address_line1: '40 Birch Street',
    city: 'Chicago', state: 'IL', zip: '60602', tags: ['Preview'] });
  Object.assign(sample.customer_contacts[0], { first_name: 'Alex', last_name: 'Rivera', email: 'alex@birch.example', phone: '(202) 555-0180' });
  sample.last_contacted_at = new Date(Date.parse(now()) - 3600000).toISOString();
  stopped.display_name = 'Willow Creek Foundation';
  Object.assign(stopped.customer_contacts[0], { first_name: 'Sam', last_name: 'Ellis', phone: '(202) 555-0181',
    email: 'sam@willow.example' });
  tables.customer_contacts = tables.customers.flatMap((c) => c.customer_contacts);
  tables.email_log = [];
  tables.sponsor_mail_threads = [];
  tables.sponsor_mail_messages = [];
  const conversation = practiceConversation({ tables, user, charity, sample, now, newId });
  tables.meetings = [];
  let receipt = receiptPreview(tables, files, newId, user, now);
  tables.follow_ups = [];
  tables.meeting_links = [{ user_id: user, url: 'https://example.test/my-room' }];
  tables.phone_lines[0].texts_enabled = true;
  tables.text_messages = [];
  tables.text_numbers = [{ charity_id: charity, phone_number: '+12025550181', opted_out_at: now(), agreed_at: null }];
  tables.text_messages.push({ id: newId(), charity_id: charity, line_id: line, rep_id: null, customer_id: stopped.id,
    customer: stopped, contact_id: stopped.customer_contacts[0].id, direction: 'inbound', other_number: '+12025550181',
    body: 'STOP', keyword: 'stop', media_count: 0, status: 'received', created_at: now() });
  tables.notes = tables.notes.filter((n) => n.customer_id !== sample.id && n.customer_id !== stopped.id);
  tables.notes.unshift({ id: newId(), customer_id: sample.id, contact_id: sample.customer_contacts[0].id,
    charity_id: charity, customer: sample, created_by: user, author: tables.profiles[0], kind: 'call',
    body: 'Alex asked for a short video call to discuss the spring fundraiser. Send a meeting link.',
    created_at: sample.last_contacted_at });
  const seedDate = localParts(new Date(now()), zone).day;
  const cases = await seedDay({ tables, sponsors, user, charity, line, now, newId, day: seedDate, receipt });
  cases.set('today', '/today');
  cases.set('rounds', '/today');
  cases.set('busy', '/today');
  cases.set('prepared', '/today');
  function morning() {
    // Exercise the real-rep queue with fictional data on the loopback server.
    tables.charities[0].is_sandbox = false;
    const day = localParts(new Date(now()), zone).day;
    const names = [sample.display_name, 'Prairie Learning Foundation', 'Lakeview Community Trust',
      'South Branch Family Fund', 'Oak Park Education Foundation'];
    const first = tables.customers.find(c => c.id === sample.id);
    Object.assign(first, { ein: '000000031', last_contacted_at: null });
    Object.assign(first.customer_contacts[0], { charity_id: charity });
    tables.prepared_opportunities = names.map((name, index) => {
      const city = ['Chicago', 'Evanston', 'Chicago', 'Aurora', 'Oak Park'][index];
      const opening = index === 0 ? 'I saw that ' + name + ' reported grants through its donor-advised funds in 2024. How do you introduce local nonprofits to interested donors?'
        : 'I came across ' + name + ' while looking for foundations in ' + city + ', IL. Could you tell me which community projects you’re considering this year?';
      return {
        charity_id: charity, rep_id: user, for_day: day, slot: index + 1, ein: '00000003' + (index + 1),
        name, city, state: 'IL', category: 'B', assets: 2250000, tax_period: '202412',
        is_daf: !index, grants: index ? null : 480000, grant_year: index ? null : 2024,
        region_match: true, category_match: index === 1 || index === 4, team_fit: false, passed: false,
        subject: 'Preview Charity and ' + name, body: 'I’m Jordan Taylor with Preview Charity. We run free neighborhood reading groups.\n\n' +
          opening + '\n\nWould you have 15 minutes for a conversation next week?',
      };
    });
    tables.prepared_contacts = [4,5].map(slot => {
      const { ein, name } = tables.prepared_opportunities[slot-1];
      const id = newId();
      tables.customers.push({ ...first, id, ein, display_name: name, customer_contacts: [] });
      return { charity_id: charity, rep_id: user, for_day: day, slot, ein, customer_id: id,
        finding_id: newId(), full_name: slot === 4 ? 'Maya Nguyen' : 'Morgan Chen', title: 'Grants Director',
        focus: 'grants', source_kind: 'website', observed_at: now(), source_url: 'https://example.test/team',
        email: slot === 4 ? 'maya@example.test' : null, office: '202-555-0101' };
    });
    const researchId = newId();
    tables.customers.push({ ...first, id: researchId, ein:'000000036', display_name:'North Lake Fund', customer_contacts:[] });
    tables.research_findings = [{ id:newId(), customer_id:researchId, charity_id:charity, status:'pending',
      source_kind:'website', source_url:'https://example.test/team', field:'contact', confidence:'low',
      fetched_at:now(), created_at:now(), model:'research-agent', evidence:'Alex Lee, Director of Grants, alex@example.test',
      proposed_value:{ name:'Alex Lee',title:'Director of Grants',email:'alex@example.test',role:'grants' } }];
    tables.bmf_orgs = tables.prepared_opportunities.map(({ein,name,city,state,assets,tax_period}) =>
      ({ein,name,city,state,assets,tax_period,status:'01'}));
  }
  const practiceTasks = new Set();
  const roundTask = newId();
  function rounds(selected) {
    tables.follow_ups = tables.follow_ups.filter(task => !practiceTasks.has(task.id));
    practiceTasks.clear();
    if (selected === 'busy') {
      const day = localParts(new Date(now()), zone).day;
      const yesterday = new Date(Date.parse(day + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
      for (const sponsor of tables.customers) {
        if (sponsor.archived_at || sponsor.id === stopped.id || sponsor.id === sample.id ||
            tables.follow_ups.some(task => task.customer_id === sponsor.id && ['open', 'snoozed'].includes(task.status))) continue;
        const task = { id: newId(), charity_id: charity, customer_id: sponsor.id,
          contact_id: sponsor.customer_contacts[0]?.id ?? null, reason: 'Review spring fundraiser plans',
          assigned_to: user, created_by: user, created_at: now(), status: 'open',
          due_date: practiceTasks.size === 7 ? yesterday : day, due_time: null };
        linkRows('follow_ups', [task], tables, user);
        tables.follow_ups.push(task);
        practiceTasks.add(task.id);
        if (practiceTasks.size === 8) break;
      }
    }
    tables.follow_ups = tables.follow_ups.filter(task => task.id !== roundTask);
    if (!['rounds', 'busy'].includes(selected) || tables.follow_ups.some(task => task.customer_id === sample.id &&
        ['open', 'snoozed'].includes(task.status))) return;
    const task = { id: roundTask, charity_id: charity, customer_id: sample.id,
      contact_id: sample.customer_contacts[0].id, reason: 'Thank Alex for the introduction',
      assigned_to: user, created_by: user, created_at: now(), status: 'open',
      due_date: localParts(new Date(now()), zone).day, due_time: '16:00:00' };
    linkRows('follow_ups', [task], tables, user);
    tables.follow_ups.push(task);
  }
  cases.set('inbox', '/calls');
  cases.set('call', '/contact/' + sample.id);
  cases.set('settings', '/settings');
  cases.set('mixed-settings', '/settings');
  cases.set('setup', '/settings?setup=1');
  cases.set('rep-setup', '/settings?setup=1');
  cases.set('mailbox', '/settings');
  cases.set('mailbox-pair', '/settings');
  cases.set('mailbox-multiple', '/settings');
  cases.set('channels', '/contact/' + sample.id);
  cases.set('mailbox-together', '/contact/' + sample.id);
  cases.set('mailbox-expired', '/contact/' + sample.id);
  // The first inbox in each charity is the selected one, even after expiry.
  // Keep the two-charity scenarios separate from normal walkthrough state.
  const verifiedInbox = (address, id = newId()) =>
    ({ id, address, until: new Date(Date.parse(now()) + 90 * 86400000).toISOString() });
  let west;
  const ordinary = { choices: new Map(), off: false };
  let pair = null;
  function mailboxDemo(selected) {
    if (pair) {
      tables.charities = tables.charities.filter((row) => row.id !== west);
      tables.charity_members = tables.charity_members.filter((row) => row.charity_id !== west);
      if (pair.previous) tables.sponsor_mail_domains = pair.previous;
      else delete tables.sponsor_mail_domains;
      pair = null;
    }
    if (!['mixed-settings', 'mailbox-pair', 'mailbox-expired', 'mailbox-multiple', 'mailbox-together'].includes(selected)) return;
    west ??= newId();
    tables.charities.push({ id: west, name: 'Westside Pantry', default_tz: zone, is_sandbox: true,
      fact_what_we_do: 'We share groceries with neighborhood families.', receipt_logo_path: null });
    tables.charity_members.push({ ...tables.charity_members[0], role: 'rep', charity_id: west });
    const choices = new Map();
    for (const [id, domain] of [[charity, 'preview.example'], [west, 'elsewhere.example']]) {
      choices.set(id, [verifiedInbox('jordan@' + domain)]);
    }
    const together = selected === 'mailbox-together';
    if (selected === 'mailbox-multiple' || together) choices.get(charity).push(verifiedInbox('outreach@preview.example'));
    if (selected === 'mailbox-expired') choices.get(charity)[0].until = new Date(Date.parse(now()) - 60000).toISOString();
    pair = { choices, together, off: false, previous: tables.sponsor_mail_domains };
    tables.sponsor_mail_domains = [{ charity_id: charity, domain: 'preview.example' }, { charity_id: west, domain: 'elsewhere.example' }];
  }
  const baseline = structuredClone({ tables, files });
  const sponsorPath = '/contact/' + sample.id;
  let failSend = false;
  let interrupted = false;
  // Practice sends use fictional addresses and material IDs instead of file bytes.
  const recent = new Map();
  function duplicate(...parts) {
    const at = Date.parse(now());
    for (const [key, until] of recent) if (until <= at) recent.delete(key);
    const key = JSON.stringify(parts);
    if (recent.has(key)) return true;
    recent.set(key, at + 60000);
    return false;
  }
  function reset() {
    recent.clear();
    practiceTasks.clear();
    const fresh = structuredClone(baseline);
    // A long-running walkthrough can span midnight. On explicit reset only,
    // anchor the original Today and Tomorrow tasks to the new charity day.
    const day = localParts(new Date(now()), zone).day;
    const shift = Date.parse(day) - Date.parse(seedDate);
    for (const task of fresh.tables.follow_ups) {
      task.due_date = new Date(Date.parse(task.due_date) + shift).toISOString().slice(0, 10);
    }
    for (const key of Object.keys(tables)) delete tables[key];
    Object.assign(tables, fresh.tables);
    files.clear();
    for (const [path, file] of fresh.files) files.set(path, { ...file, bytes: Buffer.from(file.bytes) });
    receipt = receiptPreview(tables, files, newId, user, now);
    pair = null;
    ordinary.choices.clear();
    ordinary.off = false;
    failSend = interrupted = false;
  }
  function members(id) {
    const rows = tables.charity_members.filter(m => m.charity_id === id);
    const manages = rows.some(m => m.user_id === user && m.role === 'admin' && m.accepted_at && !m.deactivated_at);
    if (!tables.profiles[0].is_super_admin && !manages) return [];
    return rows.map((m) => {
      const profile = tables.profiles.find((p) => p.id === m.user_id);
      return { ...m, full_name: profile?.full_name, email: profile?.email };
    });
  }
  // One shared sponsor, an email from Alex and a text from Lee. Use the
  // same local save as the inbox walkthrough and keep repeat visits stable.
  function seedChannels() {
    const sponsor = tables.customers.find(c => c.id === sample.id);
    const email = 'lee@birch.example';
    if (sponsor.customer_contacts.some(c => c.email === email)) return;
    const lee = { ...sponsor.customer_contacts[0], id: newId(), first_name: 'Lee', last_name: 'Morgan',
      phone: '(202) 555-0167', email, is_primary: false };
    sponsor.customer_contacts.push(lee);
    tables.customer_contacts.push(lee);
    conversation({ action: 'save', customer_id: sample.id, charity_id: charity,
      thread_id: 'preview-introduction' }, () => {}, true);
    tables.text_messages.unshift({ id: newId(), charity_id: charity, line_id: line, rep_id: null,
      customer_id: sponsor.id, customer: sponsor, contact_id: lee.id, direction: 'inbound',
      other_number: '+12025550167', body: 'Hi, it’s Lee. Can we set up before the readers arrive?',
      keyword: null, media_count: 0, status: 'received', created_at: now() });
  }
  function route(req, res, url, send) {
    if (url.pathname === '/preview') {
      const selected = url.searchParams.get('case');
      rounds(selected);
      if (selected === 'prepared') morning();
      if (tables.phone_lines[0]) tables.phone_lines[0].talk_enabled = selected === 'call';
      mailboxDemo(selected === 'channels' ? 'mailbox-together' : selected);
      if (selected === 'channels') seedChannels();
      tables.charity_members[0].role = ['team', 'admin', 'setup', 'settings', 'mixed-settings'].includes(selected) ? 'admin' : 'rep';
      tables.profiles[0].is_super_admin = false;
      failSend = !selected && url.searchParams.get('retry') === '1';
      interrupted = !selected && url.searchParams.has('interrupt');
      const to = cases.get(selected) ?? (url.searchParams.has('stop') ? '/contact/' + stopped.id
        : url.searchParams.has('sponsor') ? sponsorPath : sponsorPath + '?compose=primary');
      return send(res, 302, '', { location: '/standin?to=' + encodeURIComponent(to) });
    }
    return false;
  }
  async function handle(path, body, reply) {
    if (path === 'sponsor-mail') {
      const demo = pair ?? ordinary;
      const { choices } = demo;
      const domains = [pair && body.charity_id === west ? 'elsewhere.example' : 'preview.example'];
      const inboxes = choices.get(body.charity_id) ?? [];
      const [choice] = inboxes;
      const target = inboxes.find(row => row.id === body.inbox_id);
      const scoped = ['inbox_list', 'inbox_open', 'inbox_save'].includes(body.action);
      const manage = body.action === 'mailbox_select' || body.action === 'mailbox_remove';
      if (scoped || manage) {
        if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(body.inbox_id)) return reply(400, { error: 'missing-fields' });
        if (manage && !target) return reply(409, { error: 'inbox-changed' });
      } else if ('inbox_id' in body) return reply(400, { error: 'missing-fields' });
      const activate = inbox => choices.set(body.charity_id, [inbox, ...inboxes.filter(row => row.id !== inbox.id)]);
      const eligible = demo.off ? [] : inboxes.filter(row =>
        Date.parse(row.until) > Date.parse(now()) && domains.includes(row.address.split('@')[1]));
      const operation = scoped ? body.action.slice('inbox_'.length) : body.action;
      switch (operation) {
        case 'mailbox_setting': return reply(200, { ok: true, enabled: true, domains, signed_in: true, selected: choice?.address ?? null,
          until: choice?.until ?? null, inboxes, sponsor_inboxes: eligible, reading_off: demo.off });
        case 'mailbox_begin': return reply(200, { ok: true, client_id: 'preview', nonce: 'preview' });
        case 'mailbox_cancel': return reply(200, { ok: true });
        case 'mailbox_review':
        case 'mailbox_verify':
          if (demo.off) return reply(403, { error: 'reading-off' });
          if (body.credential !== 'jordan@' + domains[0] &&
            !(body.charity_id === charity && body.credential === 'outreach@preview.example')) {
            return reply(400, { error: 'wrong-domain' });
          }
          if (body.action === 'mailbox_review') return reply(200, { ok: true, address: body.credential });
          activate(verifiedInbox(body.credential, inboxes.find(row => row.address === body.credential)?.id));
          return reply(200, { ok: true, ...choices.get(body.charity_id)[0] });
        case 'mailbox_select':
          if (demo.off) return reply(403, { error: 'reading-off' });
          if (Date.parse(target.until) <= Date.parse(now())) return reply(400, { error: 'verify-again' });
          activate(target);
          return reply(200, { ok: true });
        case 'mailbox_remove':
          if (target === choice && inboxes.length > 1) return reply(409, { error: 'switch-first' });
          choices.set(body.charity_id, inboxes.filter(row => row !== target));
          return reply(200, { ok: true });
        case 'mailbox_reset':
          if (inboxes.length > 1) return reply(409, { error: 'switch-first' });
          choices.delete(body.charity_id);
          return reply(200, { ok: true });
        case 'reading':
          if (typeof body.off === 'boolean') demo.off = body.off;
          return reply(200, { ok: true, ready: true, off: demo.off });
        case 'status':
          return reply(200, demo.off ? { ok: true, reading_off: true } : eligible.includes(choice)
            ? { ok: true, available: true, ...choice } : { ok: true, connect: true, domains });
        case 'list':
        case 'open':
        case 'save': {
          const inbox = scoped ? target : choice;
          if (!eligible.includes(inbox)) return reply(403, { error: 'not-available' });
          const outreach = inbox.address === 'outreach@preview.example';
          // Earlier walkthroughs exercise an empty second inbox.
          if (outreach && !demo.together) {
            return operation === 'list'
              ? reply(200, { ok: true, threads: [], addresses: 1, next_page_token: null, can_save: true })
              : reply(404, { error: 'not-found' });
          }
          return conversation({ ...body, action: operation }, reply, outreach);
        }
        case 'untag':
          return conversation(body, reply);
        default: return reply(200, {});
      }
    }
    if (path === 'send-receipt') return receipt(body, reply);
    const m = tables.meetings.find((row) => row.id === body.meeting_id);
    const customer = tables.customers.find((c) => c.id === (m?.customer_id ?? body.customer_id));
    const person = customer?.customer_contacts.find((c) => c.id === body.contact_id);
    if (path === 'google-meeting') {
      if (body.action === 'status') return reply(200, { ok: true, available: true, scheduling: true, address, preview: true });
      if ((!m && (body.recover_only || body.action !== 'make')) || !customer) return reply(404, { error: 'meeting-not-found' });
      if (m && body.previous && (m.starts_at !== body.previous || m.minutes !== body.previous_minutes)) {
        return reply(409, { error: 'changed' });
      }
      if (body.action === 'cancel') {
        tables.meetings = tables.meetings.filter((x) => x !== m);
        tables.follow_ups = tables.follow_ups.filter((x) => x.google_meeting_id !== body.meeting_id);
        return reply(200, { ok: true });
      }
      const starts_at = meetingStart(body.day, body.time, zone);
      if (!starts_at || Date.parse(starts_at) <= Date.now()) return reply(400, { error: 'invalid-time' });
      const meeting = m ?? {
        id: body.meeting_id, charity_id: charity, customer_id: customer.id, contact_id: body.contact_id,
        rep_id: user, channel: body.channel, time_zone: zone, meet_url: locationFor(body.meeting_id),
      };
      Object.assign(meeting, { starts_at, minutes: body.minutes });
      if (!m) {
        tables.meetings.push(meeting);
        tables.follow_ups.push({
          id: newId(), google_meeting_id: meeting.id, status: 'open', charity_id: charity,
          customer_id: customer.id, customer, contact_id: meeting.contact_id, reason: 'Google Meet',
          assigned_to: user, created_by: user, created_at: now(),
        });
      }
      const follow = tables.follow_ups.find((x) => x.google_meeting_id === meeting.id);
      Object.assign(follow, { due_date: body.day, due_time: body.time + ':00' });
      if (interrupted && !m && customer.id === sample.id) {
        interrupted = false;
        return reply(503, { error: 'retry-meeting' });
      }
      return reply(200, { ok: true, meeting });
    }
    if (!customer) return reply(404, { error: 'customer-not-found' });
    if (body.meeting_id && (!m || m.contact_id !== body.contact_id || m.customer_id !== body.customer_id ||
        m.minutes !== body.meeting_minutes || m.starts_at !== body.meeting_start ||
        !(body.body_html ?? body.body ?? '').includes(m.meet_url))) return reply(409, { error: 'meeting-changed' });
    if (failSend && path === 'send-email' && customer.id === sample.id) {
      failSend = false;
      return reply(502, { error: 'resend-failed', detail: 'Practice retry. Nothing was sent.' });
    }
    if (path === 'send-email') {
      if (body.reply_to_message_id) {
        const parent = tables.sponsor_mail_messages.find(row => row.id === body.reply_to_message_id);
        if (!parent?.from_sponsor || parent.customer_id !== customer.id || parent.from_email !== person?.email ||
            body.reply_subject !== 'Re: ' + parent.subject) return reply(409, { error: 'reply-unavailable' });
        body.subject = body.reply_subject;
      }
      if (!m && duplicate(path, person?.email, body.subject, body.body_html, [...(body.material_ids ?? [])].sort()))
        return reply(409, { error: 'duplicate-outreach' });
      customer.last_contacted_at = now();
      const suffix = m ? '\nGoogle Meet scheduled for ' + meetingWhen(m.starts_at, zone) : '';
      tables.email_log.unshift({ id: newId(), customer, customer_id: body.customer_id, charity_id: charity,
        subject: body.subject, to_email: person?.email, sent_at: now(), sent_by: user, status: 'delivered', body_html: body.body_html });
      tables.notes.unshift({ id: newId(), customer, customer_id: body.customer_id, contact_id: body.contact_id,
        charity_id: charity, created_by: user, author: { email: address, id: user }, kind: 'email',
        body: 'Email sent: ' + body.subject + suffix, created_at: now() });
      return reply(200, { ok: true, attached: 0 });
    }
    const number = '+1' + (person?.phone ?? '').replace(/\D/g, '');
    const known = tables.text_numbers.find((r) => r.phone_number === number);
    if (known?.opted_out_at) return reply(409, { error: 'opted-out' });
    if (!known?.agreed_at && !body.agreed) return reply(409, { error: 'need-agreement' });
    if (!m && duplicate(path, number, body.body)) return reply(409, { error: 'duplicate-outreach' });
    // Card 20 keeps texts in History without moving Last contacted.
    const first = !tables.text_messages.some((t) => t.direction === 'outbound' && t.other_number === number);
    const id = newId();
    if (body.agreed && !known) tables.text_numbers.push({ charity_id: charity, phone_number: number, agreed_at: now(), opted_out_at: null });
    tables.text_messages.unshift({ id, charity_id: charity, line_id: line, rep_id: user, customer_id: body.customer_id,
      contact_id: body.contact_id, direction: 'outbound', customer, other_number: number,
      body: body.body + (first ? '\nPreview Charity. Reply STOP to opt out.' : ''), media_count: 0,
      status: 'delivered', created_at: now() });
    return reply(200, { ok: true, text_id: id, status: 'delivered' });
  }
  function saveTask({ p_rep, p_charity, p_sponsor, p_person, p_finish, p_day, p_time, p_reason }) {
    const sponsor = tables.customers.find(c => c.id === p_sponsor && c.charity_id === p_charity && !c.archived_at);
    if (p_rep !== user || !sponsor || (p_person && !sponsor.customer_contacts.some(p => p.id === p_person))) return 'changed';
    const open = tables.follow_ups.filter(row => row.charity_id === p_charity && row.customer_id === p_sponsor &&
      (row.contact_id ?? null) === p_person && row.status !== 'done');
    if (p_finish) {
      const task = open.find(row => row.id === p_finish && row.assigned_to === user && !row.google_meeting_id);
      if (!task) return 'changed';
      task.status = 'done';
      return 'completed';
    }
    if (open.length) return 'existing';
    if (!p_day) return 'changed';
    const task = { id: newId(), created_at: now(), charity_id: p_charity, customer_id: p_sponsor,
      contact_id: p_person, due_date: p_day, due_time: p_time, reason: p_reason, assigned_to: user };
    linkRows('follow_ups', [task], tables, user);
    tables.follow_ups.push(task);
    return 'created';
  }
  return { route, handle, reset, members, saveTask, pageRows, linkRows: (name, rows) => linkRows(name, rows, tables, user) };
}

// Preview links stay local and never open a real meeting room.
function locationFor(id) {
  return 'http://127.0.0.1:' + process.env.PORT + '/preview-room/' + id.slice(0, 8);
}
