// The walkthrough must be usable without accounts or network access.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { meetingPreview } from './standin-meetings.mjs';

process.env.PORT = '49325';
const now = () => new Date().toISOString();
const charity = randomUUID();
const user = randomUUID();
const sponsor = () => {
  const id = randomUUID();
  return { id, charity_id: charity, customer_contacts: [{ id: randomUUID(), customer_id: id, is_primary: true }] };
};
const [alex, sam] = [sponsor(), sponsor()];
const tables = {
  charities: [{ id: charity, default_tz: 'America/Chicago' }], customers: [alex, sam], phone_lines: [{}],
  profiles: [{ id: user, email: 'rep@example.test' }], notes: [],
};
const files = new Map();
const app = meetingPreview(tables, randomUUID, user, charity, 'rep@example.test', randomUUID(), now, files);
const set = (query) => app.route(null, null, new URL('http://127.0.0.1/preview?' + query), () => {});
const post = (path, body) => app.handle(path, body, (code, result) => ({ code, ...result }));
let count = 0;
function check(value, expected) {
  assert.deepEqual(value, expected);
  count++;
}
const to = (person) => ({ charity_id: charity, customer_id: person.id, contact_id: person.customer_contacts[0].id });
const make = { ...to(alex), action: 'make', day: '2040-04-22', time: '09:30', minutes: 30, channel: 'email', meeting_id: randomUUID() };
set('interrupt=1');
check((await post('google-meeting', make)).error, 'retry-meeting');
const { meeting } = await post('google-meeting', { ...make, recover_only: true });
check(tables.meetings.length, 1);
check(tables.follow_ups.length, 1);
check(new URL(meeting.meet_url).hostname, '127.0.0.1');
const mail = { ...to(alex), subject: 'Our video call', meeting_id: meeting.id, meeting_start: meeting.starts_at,
  meeting_minutes: meeting.minutes, body_html: meeting.meet_url };
set('retry=1');
check((await post('send-email', mail)).code, 502);
check(tables.email_log.length, 0);
check((await post('send-email', mail)).code, 200);
check(tables.email_log.length, 1);
check(tables.follow_ups.length, 1);
await post('google-meeting', { ...make, action: 'move', minutes: 60 });
check((await post('send-email', mail)).error, 'meeting-changed');
await post('google-meeting', { ...make, action: 'cancel' });
check(tables.follow_ups.length, 0);
check((await post('google-meeting', { ...make, recover_only: true })).code, 404);
check((await post('phone-text', { ...to(sam), agreed: true, body: 'Hello' })).error, 'opted-out');
check((await post('phone-text', { ...to(alex), body: 'Hello' })).error, 'need-agreement');
check((await post('phone-text', { ...to(alex), agreed: true, body: 'Hello' })).status, 'delivered');
check(tables.text_messages[0].body.includes('STOP'), true);

const gift = { ...to(alex), method: 'check', amount_cents: 5000, received_date: now().slice(0, 10) };
const preview = await post('send-receipt', { preview: gift });
check(preview.preview, true);
check(Buffer.from(preview.pdf_base64, 'base64').subarray(0, 5).toString(), '%PDF-');
check(tables.donations.length, 0);
check(files.size, 0);
const saved = await post('send-receipt', gift);
check(saved.receipt_number, 'DEMO-1001');
check(tables.donations.length, 1);
check(files.size, 1);
check(tables.email_log[0].to_email, 'alex@birch.example');
check(tables.notes[0].body.includes(saved.receipt_number), true);
console.log(count + ' checks passed.');
