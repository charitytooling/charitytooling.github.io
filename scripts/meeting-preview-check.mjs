// The walkthrough must be usable without accounts or network access.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { meetingPreview } from './standin-meetings.mjs';

process.env.PORT = '49325';
let clock = '2030-12-31T22:15:00.000Z';
const now = () => clock;
const charity = randomUUID();
const user = randomUUID();
const sponsor = () => {
  const id = randomUUID();
  return { id, charity_id: charity, customer_contacts: [{ id: randomUUID(), customer_id: id, is_primary: true }] };
};
const [alex, sam, maya, lee, jo, jamie] = Array.from({ length: 6 }, sponsor);
const tables = {
  charities: [{ id: charity, default_tz: 'America/Chicago' }], customers: [alex, sam, maya, lee, jo, jamie], phone_lines: [{}],
  calls: [], charity_members: [{ user_id: user, charity_id: charity, role: 'rep', accepted_at: now() }],
  profiles: [{ id: user, email: 'rep@example.test' }], notes: [],
};
const files = new Map();
const app = await meetingPreview(tables, randomUUID, user, charity, 'rep@example.test', randomUUID(), now, files);
const set = (query) => app.route(null, null, new URL('http://127.0.0.1/preview?' + query),
  (_, code, body, headers) => new URL(headers.location, 'http://127.0.0.1').searchParams.get('to'));
const post = (path, body) => app.handle(path, body, (code, result) => ({ code, ...result }));
let count = 0;
function check(value, expected) {
  assert.deepEqual(value, expected);
  count++;
}
// Exercise the walkthrough's real reset script, including browser-only drafts.
// Starting a new scenario by itself must leave unfinished work intact.
const walkthrough = readFileSync(new URL('./standin-walkthrough.html', import.meta.url), 'utf8');
for (const scenario of ['busy', 'mailbox-together', 'mailbox-multiple', 'rep-setup', 'setup', 'handoff']) {
  check(walkthrough.includes('href="/preview?case=' + scenario + '"'), true);
}
const resetScript = walkthrough.match(/<script>([^]*?)<\/script>/)[1];
const storage = (keys) => {
  const store = Object.fromEntries(keys.map((key) => [key, 'sample']));
  return Object.defineProperty(store, 'removeItem', { value(key) { delete this[key]; } });
};
const tab = storage(['pendingMeet.rep', 'ct.outgoing.v1.rep.abc', 'unrelated']);
const device = storage(['ct.startPage.rep', 'ct.calendar.scope', 'unrelated']);
const exerciseReset = (search) => runInNewContext(resetScript, {
  sessionStorage: tab, localStorage: device, URLSearchParams, location: { search },
  document: { getElementById: () => ({ hidden: true }) }, history: { replaceState() {} },
});
exerciseReset('');
check(Object.keys(tab).length, 3);
check(Object.keys(device).length, 3);
exerciseReset('?fresh=1');
check(Object.keys(tab), ['unrelated']);
check(Object.keys(device), ['unrelated']);

const to = (person) => ({ charity_id: charity, customer_id: person.id, contact_id: person.customer_contacts[0].id });
const forSponsor = (rows, sponsor = alex) => rows.filter((r) => r.customer_id === sponsor.id);
const alexActivity = () => [tables.meetings, tables.follow_ups, tables.email_log, tables.donations].map((rows) => forSponsor(rows).length);
check(alexActivity(), [0, 0, 0, 0]);
const make = { ...to(alex), action: 'make', day: '2040-04-22', time: '09:30', minutes: 30, channel: 'email', meeting_id: randomUUID() };
set('interrupt=1');
check((await post('google-meeting', make)).error, 'retry-meeting');
const { meeting } = await post('google-meeting', { ...make, recover_only: true });
check(tables.meetings.length, 1);
check(forSponsor(tables.follow_ups).length, 1);
check(new URL(meeting.meet_url).hostname, '127.0.0.1');
const mail = { ...to(alex), subject: 'Our video call', meeting_id: meeting.id, meeting_start: meeting.starts_at,
  meeting_minutes: meeting.minutes, body_html: meeting.meet_url };
set('retry=1');
check((await post('send-email', mail)).code, 502);
check(forSponsor(tables.email_log).length, 0);
check((await post('send-email', mail)).code, 200);
check(forSponsor(tables.email_log).length, 1);
check(forSponsor(tables.follow_ups).length, 1);
await post('google-meeting', { ...make, action: 'move', minutes: 60 });
check((await post('send-email', mail)).error, 'meeting-changed');
await post('google-meeting', { ...make, action: 'cancel' });
check(forSponsor(tables.follow_ups).length, 0);
check((await post('google-meeting', { ...make, recover_only: true })).code, 404);
check((await post('phone-text', { ...to(sam), agreed: true, body: 'Hello' })).error, 'opted-out');
check(forSponsor(tables.text_messages, sam)[0].keyword, 'stop');
check(alex.last_contacted_at, clock);
const lastEmail = clock;
clock = '2030-12-31T22:19:00.000Z';
check((await post('phone-text', { ...to(alex), body: 'Hello' })).error, 'need-agreement');
check((await post('phone-text', { ...to(alex), agreed: true, body: 'Hello' })).status, 'delivered');
check(tables.text_messages[0].body.includes('STOP'), true);
check(tables.text_messages[0].created_at, clock);
check(alex.last_contacted_at, lastEmail);
check((await post('phone-text', { ...to(alex), body: 'Thanks!' })).status, 'delivered');
check(tables.text_messages[0].body, 'Thanks!');
check(alex.last_contacted_at, lastEmail);

const gift = { ...to(alex), method: 'check', amount_cents: 5000, received_date: now().slice(0, 10) };
const preview = await post('send-receipt', { preview: gift });
check(preview.preview, true);
check(Buffer.from(preview.pdf_base64, 'base64').subarray(0, 5).toString(), '%PDF-');
check(forSponsor(tables.donations).length, 0);
check(files.size, 1);
const saved = await post('send-receipt', gift);
check(saved.receipt_number, 'DEMO-1002');
check(forSponsor(tables.donations).length, 1);
check(files.size, 2);
check(tables.email_log[0].to_email, 'alex@birch.example');
check(tables.notes[0].body.includes(saved.receipt_number), true);

// Exercise the same merge and action selection used by History and Activity.
const js = await build({
  entryPoints: ['src/lib/timeline.ts'], alias: { '@': resolve('src') },
  bundle: true, write: false, platform: 'node', format: 'esm', logLevel: 'silent',
});
const timeline = await import('data:text/javascript;base64,' + Buffer.from(js.outputFiles[0].contents).toString('base64'));
const history = (person) => timeline.coreTimeline({
  notes: forSponsor(tables.notes, person), calls: forSponsor(tables.calls, person),
  emails: forSponsor(tables.email_log, person), followUps: forSponsor(tables.follow_ups, person),
  now: Date.parse(clock),
});
const teammate = tables.profiles[1].id;
check(set('case=handoff'), '/contact/' + maya.id);
const handoff = history(maya);
check(handoff.length, 3);
check(timeline.lastAnswered(handoff)?.repId, teammate);
check([...timeline.followOns(handoff).values()].map((action) => action.label), ['Call back']);
check(timeline.forRep(handoff, teammate).some((item) => timeline.hasOutcome(item, 'unanswered')), false);
check(set('case=undelivered'), '/activity?days=7&outcome=undelivered');
const returned = history(lee);
check(returned.length, 2);
check(returned.filter((item) => timeline.hasOutcome(item, 'undelivered')).length, 1);
check(timeline.followOns(returned).size, 0);
check(set('case=team'), '/activity?days=7&rep=' + teammate);
check(app.members(charity).map((m) => [m.full_name, m.role]), [['Jordan Taylor', 'admin'], ['Casey Brooks', 'rep']]);
check(set('case=admin'), '/admin/charities/' + charity);
check(set('case=setup'), '/settings?setup=1');
check(tables.charities[0].fact_what_we_do, 'We run free neighborhood reading groups.');
check(tables.charities[0].receipt_logo_path, null);
check(tables.charity_members[0].role, 'admin');
check(set('case=rep-setup'), '/settings?setup=1');
check(tables.charity_members[0].role, 'rep');
check(set('case=admin'), '/admin/charities/' + charity);
check(set('case=rounds'), '/today');
check(set('case=rounds'), '/today');
check(tables.follow_ups.filter(t => t.assigned_to === user).map(t => t.customer.id), [maya.id, alex.id]);
for (let i = 0; i < 2; i++) {
  check(set('case=busy'), '/today');
  const busy = tables.follow_ups.filter(t => t.assigned_to === user);
  check(busy.length, 4);
  check(new Set(busy.map(t => t.customer.id)).size, busy.length);
  check(busy.some(t => t.customer.id === lee.id || t.customer.id === sam.id), false);
}
check(set('case=today'), '/today');
check(tables.follow_ups.map(t => t.customer.id), [maya.id, lee.id]);
check(tables.charity_members[0].role, 'rep');
check(set('case=call'), '/contact/' + alex.id);
check(tables.phone_lines[0].talk_enabled, true);
check(set('case=inbox'), '/calls');
check(tables.phone_lines[0].talk_enabled, false);
check(set('case=calendar'), '/calendar');
check(app.members(charity), []);
const tasks = (params) => app.pageRows(tables.follow_ups, new URLSearchParams(params));
check(tasks({ or: '(assigned_to.eq.' + user + ',assigned_to.is.null)' }).map((f) => f.due_date), ['2030-12-31']);
check(tasks({ due_date: 'gte.2031-01-01' }).map((f) => f.customer_id), [lee.id]);
check(tasks({ order: 'due_date.desc', limit: '1' })[0].due_date, '2031-01-01');
const next = { customer_id: maya.id };
app.linkRows('follow_ups', [next]);
check([next.status, next.assigned_to, next.customer.id], ['open', user, maya.id]);
check(set('case=gift'), '/contact/' + jo.id);
check(forSponsor(tables.donations, jo)[0].amount_cents, 25000);

// Follow the same admin → rep → admin path as the walkthrough.
check(set('case=admin'), '/admin/charities/' + charity);
check(set('case=history'), '/contact/' + jamie.id);
check(app.members(charity), []);
check(tables.charity_members[0].role, 'rep');
check(jamie.display_name.split(' ')[0].length > 32, true);
const notes = () => app.pageRows(forSponsor(tables.notes, jamie), new URLSearchParams('order=created_at.desc'));
const originalNoteIds = notes().map(n => n.id);
check(new Set(originalNoteIds).size, 130);
check(notes()[0].body.startsWith('Practice note 130 '), true);
check(notes()[99].body.startsWith('Practice note 31 '), true);
check(notes().at(-1).body.startsWith('Practice note 1 '), true);
const added = { id: randomUUID(), ...to(jamie), created_at: now(), body: 'Practice update', kind: 'other' };
app.linkRows('notes', [added]);
tables.notes.push(added);
check(notes()[0].author.full_name, 'Jordan Taylor');
check(notes()[0].id, added.id);
check(history(jamie).length, 131);
set('case=team');
check(app.members(charity).length, 2);
app.reset();
check(app.members(charity), []);
check(notes().map(n => n.id), originalNoteIds);
check(history(jamie).length, 130);

// Reset after midnight at the charity, including a year boundary. Resetting
// twice must not shift a second time. Leave existing work alone until reset.
const previousClock = clock;
clock = '2031-01-01T05:59:59.000Z';
app.reset();
check(tables.follow_ups.map(t => t.due_date), ['2030-12-31', '2031-01-01']);
clock = '2031-01-01T06:00:00.000Z';
check(tables.follow_ups[0].due_date, '2030-12-31');
for (let i = 0; i < 2; i++) {
  app.reset();
  check(tables.follow_ups.map(t => t.due_date), ['2031-01-01', '2031-01-02']);
}
clock = previousClock;
app.reset();

// Reset must restore connected objects, the PDF, and a clean booking path.
tables.customers.find(c => c.id === maya.id).display_name = 'Edited';
tables.follow_ups[0].status = 'done';
set('retry=1');
app.reset();
check(alexActivity(), [0, 0, 0, 0]);
check(forSponsor(tables.text_messages).length, 0);
check(tables.follow_ups[0].status, 'open');
check(tables.follow_ups[0].customer.display_name, 'Maple Street Partners');
check(tables.follow_ups[0].customer === tables.customers[2], true);
check(files.size, 1);
check(files.values().next().value.bytes.subarray(0, 5).toString(), '%PDF-');
check((await post('send-email', { ...to(alex), subject: 'Hello', body_html: 'Hello' })).code, 200);
check((await post('send-receipt', gift)).receipt_number, 'DEMO-1002');
const mailbox = (action, opts = {}) => post('sponsor-mail', { action, charity_id: charity, ...opts });
check((await mailbox('status')).connect, true);
check((await mailbox('mailbox_review', { credential: 'jordan@elsewhere.example' })).error, 'wrong-domain');
check((await mailbox('mailbox_review', { credential: 'jordan@preview.example' })).address, 'jordan@preview.example');
check((await mailbox('mailbox_setting')).selected, null);
check((await mailbox('mailbox_verify', { credential: 'jordan@preview.example' })).address, 'jordan@preview.example');
check((await mailbox('status')).address, 'jordan@preview.example');
const verifiedAt = clock;
const expiry = Date.parse(verifiedAt) + 90 * 86400000;
check((await mailbox('mailbox_setting')).until, new Date(expiry).toISOString());
check((await mailbox('status', { charity_id: randomUUID() })).connect, true);
clock = new Date(expiry - 1).toISOString();
check((await mailbox('status')).address, 'jordan@preview.example');
clock = new Date(expiry).toISOString();
check((await mailbox('status')).connect, true);
check((await mailbox('mailbox_setting')).selected, 'jordan@preview.example');
clock = verifiedAt;
await mailbox('reading', { off: true });
check((await mailbox('status')).reading_off, true);
await mailbox('mailbox_reset');
check((await mailbox('mailbox_setting')).selected, null);
const originalMemberships = structuredClone([tables.charities, tables.charity_members, tables.sponsor_mail_domains]);
check(set('case=mixed-settings'), '/settings');
const pantry = tables.charities.find(row => row.name === 'Westside Pantry').id;
check(app.members(charity).map(m => m.full_name), ['Jordan Taylor', 'Casey Brooks']);
check(app.members(pantry), []);
check(app.members(), []);
tables.profiles[0].is_super_admin = true;
check(app.members(pantry).map(m => m.full_name), ['Jordan Taylor']);
check(app.members(charity).length, 2);
check(set('case=mailbox-pair'), '/settings');
const west = tables.charities.find((row) => row.name === 'Westside Pantry').id;
check(tables.charity_members.some((row) => row.user_id === user && row.charity_id === west), true);
const other = { charity_id: west };
check((await mailbox('status')).address, 'jordan@preview.example');
check((await mailbox('status', other)).address, 'jordan@elsewhere.example');
for (const target of [{}, other]) check((await mailbox('mailbox_setting', target)).until, new Date(expiry).toISOString());
await mailbox('mailbox_reset', other);
check((await mailbox('status', other)).connect, true);
check((await mailbox('mailbox_review', { ...other, credential: 'jordan@preview.example' })).error, 'wrong-domain');
check((await mailbox('mailbox_verify', { ...other, credential: 'jordan@elsewhere.example' })).address, 'jordan@elsewhere.example');
check((await mailbox('status')).address, 'jordan@preview.example');
set('case=mailbox');
check([tables.charities, tables.charity_members, tables.sponsor_mail_domains], originalMemberships);
check((await mailbox('status')).reading_off, true);
check((await mailbox('mailbox_setting')).selected, null);
async function checkMultipleInboxes() {
  check(set('case=mailbox-multiple'), '/settings');
  const settings = () => mailbox('mailbox_setting');
  const selected = inbox => mailbox('mailbox_select', { inbox_id: inbox.id });
  const remove = inbox => mailbox('mailbox_remove', { inbox_id: inbox.id });
  const { inboxes } = await settings();
  check(inboxes.map(row => row.address), ['jordan@preview.example', 'outreach@preview.example']);
  const [jordan, outreach] = inboxes;
  const westInbox = (await mailbox('mailbox_setting', other)).inboxes[0];
  check((await selected({ id: outreach.address })).error, 'missing-fields');
  check((await selected(westInbox)).error, 'inbox-changed');
  check((await remove(westInbox)).error, 'inbox-changed');
  check((await remove(jordan)).error, 'switch-first');
  check((await mailbox('mailbox_reset')).error, 'switch-first');
  const alexMail = { customer_id: alex.id };
  const [thread] = (await mailbox('list', alexMail)).threads;
  check((await selected(outreach)).ok, true);
  check((await mailbox('status')).address, outreach.address);
  check((await mailbox('list', alexMail)).threads, []);
  for (const action of ['open', 'save']) {
    check((await mailbox(action, { ...alexMail, thread_id: thread.thread_id })).code, 404);
  }
  check((await selected(jordan)).ok, true);
  check((await settings()).inboxes, inboxes);
  check((await remove(outreach)).ok, true);
  check((await selected(outreach)).error, 'inbox-changed');
  check((await settings()).inboxes, [jordan]);
  clock = new Date(Date.parse(verifiedAt) + 86400000).toISOString();
  const add = () => mailbox('mailbox_verify', { credential: outreach.address });
  check((await add()).address, outreach.address);
  const [second] = (await settings()).inboxes;
  check(second.id !== outreach.id, true);
  check((await settings()).inboxes, [second, jordan]);
  clock = new Date(expiry).toISOString();
  check((await selected(jordan)).error, 'verify-again');
  check((await mailbox('status')).address, outreach.address);
  await add();
  check((await settings()).inboxes, [{ ...second, until: new Date(expiry + 90 * 86400000).toISOString() }, jordan]);
  clock = verifiedAt;
  await mailbox('reading', { off: true });
  check((await selected(jordan)).error, 'reading-off');
  check((await remove(jordan)).ok, true);
  check((await remove(second)).ok, true);
  check((await settings()).inboxes, []);
  await mailbox('reading', { off: false });
  check((await mailbox('status', other)).address, westInbox.address);
}
await checkMultipleInboxes();
async function checkTogether() {
  check(set('case=mailbox-together'), '/contact/' + alex.id);
  const setting = () => mailbox('mailbox_setting');
  const { inboxes, sponsor_inboxes, reading_off } = await setting();
  check(reading_off, false);
  check(sponsor_inboxes, inboxes);
  const [jordan, outreach] = inboxes;
  const scope = inbox => ({ customer_id: alex.id, inbox_id: inbox.id });
  const threads = async inbox => (await mailbox('inbox_list', scope(inbox))).threads;
  const [intro] = await threads(jordan);
  const [volunteers] = await threads(outreach);
  check(intro.thread_id, volunteers.thread_id);
  check([intro.subject, volunteers.subject], ['Spring fundraiser introduction', 'Volunteer reading schedule']);
  check(Date.parse(intro.last_at) > Date.parse(volunteers.last_at), true);
  const thread = inbox => ({ ...scope(inbox), thread_id: intro.thread_id });
  const actions = ['inbox_list', 'inbox_open', 'inbox_save'];
  for (const action of actions) {
    check((await mailbox(action, { customer_id: alex.id })).code, 400);
    check((await mailbox(action, { ...thread(jordan), ...other })).code, 403);
    check((await mailbox(action, { ...thread(jordan), inbox_id: jordan.address })).code, 400);
  }
  check((await mailbox('inbox_open', { ...thread(jordan), customer_id: maya.id })).code, 404);
  for (const inbox of inboxes) {
    const opened = await mailbox('inbox_open', thread(inbox));
    check(opened.mail[1].to_emails, [inbox.address]);
  }
  check(tables.sponsor_mail_messages.length, 0);
  const first = await mailbox('inbox_save', thread(outreach));
  check(first.added, 2);
  check((await threads(jordan))[0].saved_id, null);
  const second = await mailbox('inbox_save', thread(jordan));
  check(second.added, 2);
  check(second.saved_id !== first.saved_id, true);
  check((await mailbox('inbox_save', thread(outreach))).added, 0);
  check((await threads(outreach))[0].saved_id, first.saved_id);
  check((await mailbox('untag', {saved_id: second.saved_id})).removed, 1);
  check(tables.sponsor_mail_messages.map(row => row.subject), [volunteers.subject, volunteers.subject]);
  check((await setting()).selected, jordan.address);
  await mailbox('reading', { off: true });
  check((await setting()).reading_off, true);
  check((await setting()).sponsor_inboxes, []);
  for (const action of actions) check((await mailbox(action, thread(outreach))).code, 403);
  await mailbox('reading', { off: false });
  clock = new Date(Date.parse(verifiedAt) + 86400000).toISOString();
  await mailbox('mailbox_verify', {credential: outreach.address});
  await mailbox('mailbox_select', {inbox_id: jordan.id});
  clock = new Date(expiry).toISOString();
  check((await setting()).selected, jordan.address);
  check((await setting()).sponsor_inboxes.map(row => row.id), [outreach.id]);
  for (const action of actions) check((await mailbox(action, thread(jordan))).code, 403);
  check((await threads(outreach))[0].saved_id, first.saved_id);
  await mailbox('mailbox_remove', {inbox_id: outreach.id});
  for (const action of actions) check((await mailbox(action, thread(outreach))).code, 403);
  clock = verifiedAt;
  app.reset();
}
await checkTogether();
async function checkRenewal() {
  // Expiry applies to Preview Charity only. Opening or reviewing a choice
  // cannot publish private messages or extend the deadline.
  check(set('case=mailbox-expired'), '/contact/' + alex.id);
  const alexMail = { customer_id: alex.id };
  const picked = { credential: 'jordan@preview.example' };
  const shared = () => [tables.sponsor_mail_threads.length, tables.sponsor_mail_messages.length];
  const expiredChoice = await mailbox('mailbox_setting');
  check(expiredChoice.selected, picked.credential);
  check(Date.parse(expiredChoice.until) <= Date.parse(clock), true);
  check((await mailbox('status')).connect, true);
  check((await mailbox('status', other)).address, 'jordan@elsewhere.example');
  check((await mailbox('list', alexMail)).error, 'not-available');
  check((await mailbox('mailbox_review', picked)).address, picked.credential);
  check((await mailbox('mailbox_setting')).until, expiredChoice.until);
  check((await mailbox('mailbox_verify', picked)).until, new Date(expiry).toISOString());
  check((await mailbox('status')).address, picked.credential);
  const privateList = await mailbox('list', alexMail);
  check(privateList.threads.length, 1);
  check(privateList.threads[0].saved_id, null);
  const thread = { ...alexMail, thread_id: privateList.threads[0].thread_id };
  check((await mailbox('list', {customer_id: maya.id})).threads, []);
  check((await mailbox('open', {...thread, ...other})).code, 404);
  check((await mailbox('open', {...thread, customer_id: maya.id})).code, 404);
  check((await mailbox('open', {...thread, thread_id: 'unrelated'})).code, 404);
  const opened = await mailbox('open', thread);
  check(opened.mail.map(item => item.direction), ['out', 'in']);
  check(opened.mail[1].to_emails, [picked.credential]);
  check(opened.left_out, 1);
  check(shared(), [0, 0]);
  check((await mailbox('save', {...thread, ...other})).code, 404);
  check(shared(), [0, 0]);
  const saved = await mailbox('save', thread);
  check(saved.added, 2);
  check((await mailbox('save', thread)).added, 0);
  check((await mailbox('list', alexMail)).threads[0].saved_id, saved.saved_id);
  check(shared(), [1, 2]);
  check(tables.sponsor_mail_messages.map(item => item.from_sponsor), [false, true]);
  await mailbox('reading', {off:true});
  for (const action of ['list', 'open', 'save']) check((await mailbox(action, thread)).code, 403);
  check(shared(), [1, 2]);
  await mailbox('reading', {off:false});
  clock = new Date(expiry).toISOString();
  for (const action of ['list', 'open', 'save']) check((await mailbox(action, thread)).code, 403);
  check(shared(), [1, 2]);
  check((await mailbox('untag', {saved_id: 'unknown'})).code, 404);
  check((await mailbox('untag', {saved_id: saved.saved_id})).removed, 1);
  check(shared(), [0, 0]);
  clock = verifiedAt;
  check((await mailbox('list', alexMail)).threads[0].saved_id, null);
  await mailbox('save', thread);
  app.reset();
  check(shared(), [0, 0]);
}
await checkRenewal();
check(tables.charities.length, 1);
check((await mailbox('status')).connect, true);
const reminder = { p_rep: user, p_charity: charity, p_sponsor: alex.id, p_person: alex.customer_contacts[0].id,
  p_day: '2031-01-05', p_time: '09:30', p_reason: 'Call Alex', p_finish: null };
check(app.saveTask(reminder), 'created');
check(app.saveTask(reminder), 'existing');
const [created] = forSponsor(tables.follow_ups);
check(forSponsor(tables.follow_ups).length, 1);
check(created.customer.id, alex.id);
check(app.saveTask({ ...reminder, p_rep: teammate, p_finish: created.id }), 'changed');
check(app.saveTask({ ...reminder, p_finish: created.id }), 'completed');
check(app.saveTask({ ...reminder, p_finish: created.id }), 'changed');
check(app.saveTask(reminder), 'created');
app.reset();
check(forSponsor(tables.follow_ups).length, 0);
const practice = { ...to(alex), subject: 'Thanks', body_html: 'Test' };
check((await post('send-email', practice)).code, 200);
check((await post('send-email', practice)).error, 'duplicate-outreach');
check(forSponsor(tables.email_log).length, 1);
const text = { ...to(alex), agreed: true, body: 'Practice' };
check((await post('phone-text', text)).code, 200);
check((await post('phone-text', text)).error, 'duplicate-outreach');
clock = new Date(Date.parse(clock) + 60000).toISOString();
check((await post('send-email', practice)).code, 200);
app.reset();
check((await post('send-email', practice)).code, 200);
console.log(count + ' checks passed.');
