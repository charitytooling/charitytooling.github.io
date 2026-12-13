// In-memory endpoints for the local UI preview. The edge function itself is
// exercised by google-meeting-replay.mjs and the database by google-meeting-check.sql.
import { receiptPreview } from './standin-receipts.mjs';
import { build } from 'esbuild';
const js = await build({ entryPoints: ['supabase/functions/_shared/meeting_time.ts'], bundle: true, write: false, format: 'esm' });
const { meetingStart, meetingWhen } = await import('data:text/javascript;base64,' + Buffer.from(js.outputFiles[0].contents).toString('base64'));

export function meetingPreview(tables, newId, user, charity, address, line, now, files) {
  const sample = tables.customers.find((c) => c.customer_contacts.length);
  const zone = tables.charities[0].default_tz;
  Object.assign(tables.charities[0], {
    name: 'Preview Charity', ein: '00-0000000', receipt_signatory_name: 'Jordan Taylor',
    resend_from_email: 'receipts@example.test', address_line1: '25 Sample Lane', city: 'Chicago',
    state: 'IL', zip: '60601', receipt_disclaimer: 'Sample only. This receipt represents a fictional donation.',
  });
  Object.assign(sample, { display_name: 'Birch Landing Community Fund', address_line1: '40 Birch Street',
    city: 'Chicago', state: 'IL', zip: '60602', tags: ['Preview'] });
  Object.assign(sample.customer_contacts[0], { first_name: 'Alex', last_name: 'Rivera', email: 'alex@birch.example', phone: '(202) 555-0180' });
  sample.last_contacted_at = new Date(Date.now() - 3600000).toISOString();
  const stopped = tables.customers.find((c) => c !== sample && c.customer_contacts.length);
  stopped.display_name = 'Willow Creek Foundation';
  Object.assign(stopped.customer_contacts[0], { first_name: 'Sam', last_name: 'Ellis', phone: '(202) 555-0181',
    email: 'sam@willow.example' });
  tables.customer_contacts = tables.customers.flatMap((c) => c.customer_contacts);
  tables.email_log = [];
  tables.meetings = [];
  const receipt = receiptPreview(tables, files, newId, user, now);
  tables.follow_ups = [];
  tables.meeting_links = [{ user_id: user, url: 'https://example.test/my-room' }];
  tables.phone_lines[0].texts_enabled = true;
  tables.text_messages = [];
  tables.text_numbers = [{ charity_id: charity, phone_number: '+12025550181', opted_out_at: now(), agreed_at: null }];
  tables.text_messages.push({ id: newId(), charity_id: charity, line_id: line, rep_id: user, customer_id: stopped.id,
    customer: stopped, contact_id: stopped.customer_contacts[0].id, direction: 'inbound', other_number: '+12025550181',
    body: 'STOP', media_count: 0, status: 'received', created_at: now() });
  tables.notes = tables.notes.filter((n) => n.customer_id !== sample.id && n.customer_id !== stopped.id);
  tables.notes.unshift({ id: newId(), customer_id: sample.id, contact_id: sample.customer_contacts[0].id,
    charity_id: charity, customer: sample, created_by: user, author: tables.profiles[0], kind: 'call',
    body: 'Alex asked for a short video call to discuss the spring fundraiser. Send a meeting link.',
    created_at: new Date(Date.now() - 3600000).toISOString() });
  const sponsorPath = '/contact/' + sample.id;
  let failSend = false;
  let interrupted = false;
  function route(req, res, url, send) {
    if (url.pathname === '/preview') {
      failSend = url.searchParams.get('retry') === '1';
      interrupted = url.searchParams.has('interrupt');
      const to = url.searchParams.has('stop') ? '/contact/' + stopped.id
        : url.searchParams.has('sponsor') ? sponsorPath : sponsorPath + '?compose=primary';
      return send(res, 302, '', { location: '/standin?to=' + encodeURIComponent(to) });
    }
    return false;
  }
  async function handle(path, body, reply) {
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
      if (interrupted && !m) {
        interrupted = false;
        return reply(503, { error: 'retry-meeting' });
      }
      return reply(200, { ok: true, meeting });
    }
    if (!customer) return reply(404, { error: 'customer-not-found' });
    if (body.meeting_id && (!m || m.contact_id !== body.contact_id || m.customer_id !== body.customer_id ||
        m.minutes !== body.meeting_minutes || m.starts_at !== body.meeting_start ||
        !(body.body_html ?? body.body ?? '').includes(m.meet_url))) return reply(409, { error: 'meeting-changed' });
    if (failSend) {
      failSend = false;
      return reply(502, { error: path === 'phone-text' ? 'send-failed' : 'resend-failed', detail: 'Practice retry. Nothing was sent.' });
    }
    if (path === 'send-email') {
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
    customer.last_contacted_at = now();
    const first = !tables.text_messages.some((t) => t.direction === 'outbound' && t.other_number === number);
    const id = newId();
    if (body.agreed && !known) tables.text_numbers.push({ charity_id: charity, phone_number: number, agreed_at: now(), opted_out_at: null });
    tables.text_messages.unshift({ id, charity_id: charity, line_id: line, rep_id: user, customer_id: body.customer_id,
      contact_id: body.contact_id, direction: 'outbound', customer, other_number: number,
      body: body.body + (first ? '\nPreview Charity. Reply STOP to opt out.' : ''), media_count: 0,
      status: 'delivered', created_at: now() });
    return reply(200, { ok: true, text_id: id, status: 'delivered' });
  }
  return { route, handle };
}

// Preview links stay local and never open a real meeting room.
function locationFor(id) {
  return 'http://127.0.0.1:' + process.env.PORT + '/preview-room/' + id.slice(0, 8);
}
