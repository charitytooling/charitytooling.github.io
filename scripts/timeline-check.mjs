// Tries the sponsor's timeline rules (src/lib/timeline.ts) without a browser
// and without a database.
//
//   node scripts/timeline-check.mjs
//
// It bundles the file as it is and runs it over made-up rows: calls, sent
// emails, notes and follow-ups for one invented sponsor. Every id, address
// and word in here is made up.
//
// It proves the rules: that a call or an email shows once and not twice, the
// order, which chip an item is under, and what "last tried" and "last
// answered" say. It cannot prove how the page draws them: that wants a look
// in a browser.

import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = mkdtempSync(join(tmpdir(), 'timeline-check-'));
const file = join(out, 'timeline.mjs');
await build({
  stdin: { contents: "export * from '@/lib/timeline';", resolveDir: root, loader: 'ts' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: file,
  logLevel: 'silent',
  alias: { '@': join(root, 'src') },
});
const tl = await import(pathToFileURL(file).href);
rmSync(out, { recursive: true, force: true });

let checks = 0;
const ok = (cond, msg) => {
  assert.ok(cond, msg);
  checks += 1;
};
const same = (a, b, msg) => {
  assert.deepEqual(a, b, msg);
  checks += 1;
};

// The chip counts as a drawn page shows them: { All: 13, Calls: 6, ... }.
const drawnChips = (html) =>
  Object.fromEntries([...html.matchAll(/>(All|Calls|Emails|Texts|Gmail|Notes) (?:<!-- -->)?<span[^>]*>(\d+)<\/span>/g)].map((m) => [m[1], Number(m[2])]));
const chipsSum = (html) => {
  const c = drawnChips(html);
  const { All, ...rest } = c;
  return All > 0 && Object.values(rest).reduce((a, b) => a + b, 0) === All;
};

// --- Made-up rows -----------------------------------------------------------------

const SPONSOR = 'c0000000-0000-4000-8000-000000000001';
const REP = 'a0000000-0000-4000-8000-000000000001';
const OTHER_REP = 'a0000000-0000-4000-8000-000000000002';
const PERSON = 'b0000000-0000-4000-8000-000000000001';
const NOW = Date.parse('2026-12-11T12:00:00Z');
const at = (daysAgo, secs = 0) => new Date(NOW - daysAgo * 86_400_000 + secs * 1000).toISOString();

const call = (id, over) => ({
  id,
  charity_id: 'ch',
  line_id: 'line',
  customer_id: SPONSOR,
  contact_id: PERSON,
  rep_id: REP,
  direction: 'outbound',
  status: 'completed',
  other_number: '+15553010177',
  started_at: at(1),
  answered_at: null,
  ended_at: null,
  duration_seconds: null,
  notice_played_at: null,
  recording_status: 'none',
  recording_path: null,
  recording_seconds: null,
  transcript_status: 'none',
  summary: null,
  note_id: null,
  created_at: at(1),
  ...over,
});
const note = (id, over) => ({
  id,
  customer_id: SPONSOR,
  kind: 'other',
  body: 'A note.',
  contact_id: null,
  created_by: REP,
  created_at: at(1),
  ...over,
});
const email = (id, over) => ({
  id,
  customer_id: SPONSOR,
  subject: 'Thank you for meeting',
  to_email: 'dana@example.com',
  status: 'sent',
  sent_by: REP,
  sent_at: at(2),
  ...over,
});

const calls = [
  // Answered, with the note the phone function wrote.
  call('call-answered', { started_at: at(5), duration_seconds: 840, recording_status: 'stored', note_id: 'n-call-answered' }),
  // No answer, and the rep rewrote the note afterwards.
  call('call-noanswer', { status: 'no_answer', started_at: at(3), note_id: 'n-call-noanswer' }),
  // Busy, with its note.
  call('call-busy', { status: 'busy', started_at: at(2, 60), note_id: 'n-call-busy' }),
  // The two endings that write no note: they still show.
  call('call-failed', { status: 'failed', started_at: at(1, 30) }),
  call('call-repmissed', { status: 'rep_missed', started_at: at(1, 60) }),
  // One that came in and nobody took, and a voicemail.
  call('call-missed-in', { direction: 'inbound', status: 'missed', rep_id: null, started_at: at(0, -3600) }),
  call('call-voicemail', { direction: 'inbound', status: 'voicemail', rep_id: null, recording_seconds: 23, recording_status: 'stored', started_at: at(4) }),
  // Going on right now: left to the call bar.
  call('call-live', { status: 'dialing', started_at: at(0, -60) }),
  // Marked as going on since last week: its ending never arrived.
  call('call-stuck', { status: 'dialing', started_at: at(7) }),
];

const emails = [
  email('em-plain', { sent_at: at(2) }),
  email('em-materials', { subject: 'Our gala', sent_at: at(6), status: 'delivered' }),
  email('em-bounced', { subject: 'Payment instructions', sent_at: at(8), status: 'bounced' }),
  // A receipt: a log row and no email note.
  email('em-receipt', { subject: 'Your receipt R-0012', sent_at: at(9), status: null }),
  // Two sends a few seconds apart, each with its own note.
  email('em-twin-a', { subject: 'First of two', sent_at: at(10) }),
  email('em-twin-b', { subject: 'Second of two', sent_at: at(10, 4) }),
];

const notes = [
  note('n-call-answered', { kind: 'call', body: 'Call through the app, 14 min. Recorded.', contact_id: PERSON, created_at: at(5, 845) }),
  note('n-call-noanswer', { kind: 'call', body: 'Left word with the front desk, try Tuesday.', contact_id: PERSON, created_at: at(3, 40) }),
  note('n-call-busy', { kind: 'call', body: 'Called through the app. The line was busy.', contact_id: PERSON, created_at: at(2, 75) }),
  // The notes the senders wrote.
  note('n-em-plain', { kind: 'email', body: 'Email sent: Thank you for meeting', contact_id: PERSON, created_at: at(2, 1) }),
  note('n-em-materials', { kind: 'email', body: 'Email sent: Our gala\nMaterials: Gala one-pager, Sponsor levels', contact_id: PERSON, created_at: at(6, 2) }),
  note('n-em-bounced', { kind: 'email', body: 'Payment instructions sent: check', contact_id: PERSON, created_at: at(8, 1) }),
  note('n-em-twin-a', { kind: 'email', body: 'Email sent: First of two', created_at: at(10, 1) }),
  note('n-em-twin-b', { kind: 'email', body: 'Email sent: Second of two', created_at: at(10, 5) }),
  // Typed by hand: a call from the rep's own phone, an email from their own
  // mail, a meeting, and a plain note. These stay as lines of their own.
  note('n-hand-call', { kind: 'call', body: 'Initiated call', contact_id: PERSON, created_at: at(12) }),
  note('n-hand-email', { kind: 'email', body: 'Sent the deck from my own mail.', created_at: at(11) }),
  // An email note typed by hand half a minute after a send: the rep's, not the send's.
  note('n-hand-email-close', { kind: 'email', body: 'Also wrote to their assistant.', created_at: at(2, 30) }),
  // An email note by another rep at the very second of a send: not that send's.
  note('n-other-rep', { kind: 'email', body: 'Email sent: Thank you for meeting', created_by: OTHER_REP, created_at: at(2, 1) }),
  note('n-meeting', { kind: 'meeting', body: 'Coffee with Dana.', contact_id: PERSON, created_at: at(20) }),
  note('n-gift', { kind: 'other', body: 'Gift of $250.00 by check. Receipt R-0012 sent.', created_at: at(9, 1) }),
  note('n-research', { kind: 'research', body: 'Gives to youth sports.', created_at: at(30) }),
];

const followUps = [
  { id: 'f-open', customer_id: SPONSOR, due_date: '2026-12-15', status: 'open', reason: 'Call back about the gala', contact_id: PERSON, created_by: REP, created_at: at(3, 50) },
  { id: 'f-done', customer_id: SPONSOR, due_date: '2026-12-01', status: 'done', reason: null, contact_id: null, created_by: REP, created_at: at(15) },
];

const items = tl.coreTimeline({ notes, calls, emails, followUps, now: NOW });
const byKey = new Map(items.map((i) => [i.key, i]));
const keys = items.map((i) => i.key);

// --- Nothing twice, nothing lost --------------------------------------------------

same(new Set(keys).size, keys.length, 'no key twice');
for (const c of calls.filter((c) => c.id !== 'call-live')) ok(byKey.has(`calls:${c.id}`), `call ${c.id} is on the timeline`);
ok(!byKey.has('calls:call-live'), 'a call going on now is left to the call bar');
for (const e of emails) ok(byKey.has(`email_log:${e.id}`), `email ${e.id} is on the timeline`);
for (const f of followUps) ok(byKey.has(`follow_ups:${f.id}`), `follow-up ${f.id} is on the timeline`);

// The notes that a call or an email stands for are folded into it.
for (const id of ['n-call-answered', 'n-call-noanswer', 'n-call-busy', 'n-em-plain', 'n-em-materials', 'n-em-bounced', 'n-em-twin-a', 'n-em-twin-b']) {
  ok(!byKey.has(`notes:${id}`), `note ${id} is not a line of its own`);
}
// Everything a person typed is still a line.
for (const id of ['n-hand-call', 'n-hand-email', 'n-hand-email-close', 'n-other-rep', 'n-meeting', 'n-gift', 'n-research']) {
  ok(byKey.has(`notes:${id}`), `note ${id} keeps its own line`);
}
// Every row is counted exactly once: calls shown + emails + notes left + follow-ups.
same(items.length, (calls.length - 1) + emails.length + 7 + followUps.length, 'the count adds up');
// And every note is reachable, as its own line or inside the call or email it belongs to.
const reachable = new Set();
for (const i of items) {
  if (i.source === 'notes') reachable.add(i.detail.note.id);
  else if (i.detail.note) reachable.add(i.detail.note.id);
}
same([...reachable].sort(), notes.map((n) => n.id).sort(), 'no note is lost');

// --- What each line says ------------------------------------------------------------

const answered = byKey.get('calls:call-answered');
same([answered.label, answered.outcome, answered.tone, answered.attempt], ['Call', 'Answered, 14 min', 'good', 'answered']);
same(answered.text, null, 'the machine’s own note adds no words');
same(answered.detail.note.id, 'n-call-answered', 'but the note is kept with the call, so it can still be edited');
same(answered.detail.facts, 'recorded');
same(answered.direction, 'out');
same(answered.repId, REP);
same(answered.contactId, PERSON);

const noAnswer = byKey.get('calls:call-noanswer');
same([noAnswer.outcome, noAnswer.tone, noAnswer.attempt], ['No answer', 'bad', 'tried']);
same(noAnswer.text, 'Left word with the front desk, try Tuesday.', 'a note the rep rewrote is shown with its call');
same(byKey.get('calls:call-busy').outcome, 'Busy');
same([byKey.get('calls:call-failed').outcome, byKey.get('calls:call-failed').attempt], ['Did not go through', 'tried']);
same(byKey.get('calls:call-repmissed').attempt, null, 'a call the rep never picked up is no try at the sponsor');
const missedIn = byKey.get('calls:call-missed-in');
same([missedIn.label, missedIn.direction, missedIn.outcome, missedIn.attempt], ['Call in', 'in', 'Missed: nobody took it', null]);
same(byKey.get('calls:call-voicemail').outcome, 'Voicemail, 23 sec');
same(byKey.get('calls:call-voicemail').detail.facts, null);
same(byKey.get('calls:call-stuck').outcome, 'No ending on record');

const plain = byKey.get('email_log:em-plain');
same([plain.label, plain.outcome, plain.text, plain.attempt, plain.direction], ['Email', 'Sent', 'Thank you for meeting', 'tried', 'out']);
same(plain.detail.note.id, 'n-em-plain', 'the send’s own note, not the other rep’s and not the one typed after');
same(plain.contactId, PERSON, 'who it went to comes from the note');
const materials = byKey.get('email_log:em-materials');
same(materials.outcome, 'Delivered');
same(materials.text, 'Our gala\nMaterials: Gala one-pager, Sponsor levels', 'the materials line is kept');
same([byKey.get('email_log:em-bounced').outcome, byKey.get('email_log:em-bounced').tone], ['Bounced: it did not arrive', 'bad']);
same(byKey.get('email_log:em-bounced').detail.note.id, 'n-em-bounced');
same(byKey.get('email_log:em-receipt').detail.note, null, 'a receipt has no email note, and takes nobody else’s');
same(byKey.get('email_log:em-receipt').outcome, 'Sent', 'no status on record reads as Sent');
same(byKey.get('email_log:em-twin-a').detail.note.id, 'n-em-twin-a');
same(byKey.get('email_log:em-twin-b').detail.note.id, 'n-em-twin-b', 'two sends seconds apart each take their own note');

same(tl.emailOutcome('complained').outcome, 'Marked as spam by the reader');
same(tl.emailOutcome('DELIVERED').outcome, 'Delivered');
same(tl.emailOutcome('something-new').outcome, 'Sent');

same([byKey.get('notes:n-hand-call').label, byKey.get('notes:n-hand-call').channel, byKey.get('notes:n-hand-call').attempt], ['Call', 'call', 'tried']);
same([byKey.get('notes:n-meeting').label, byKey.get('notes:n-meeting').attempt], ['Meeting', 'answered']);
same([byKey.get('notes:n-gift').label, byKey.get('notes:n-gift').channel, byKey.get('notes:n-gift').attempt], ['Note', 'note', null]);
same([byKey.get('follow_ups:f-open').label, byKey.get('follow_ups:f-open').outcome, byKey.get('follow_ups:f-open').text], ['Follow-up', 'Open', 'Call back about the gala']);
same(byKey.get('follow_ups:f-done').outcome, 'Done');

// --- The order ------------------------------------------------------------------------

for (let i = 1; i < items.length; i++) {
  ok(new Date(items[i - 1].at) >= new Date(items[i].at), `newest first at ${i}`);
}
same(items[0].key, 'calls:call-missed-in', 'the newest thing is first');
// The same rows in another order come out the same.
const again = tl.coreTimeline({ notes: [...notes].reverse(), calls: [...calls].reverse(), emails: [...emails].reverse(), followUps: [...followUps].reverse(), now: NOW });
same(again.map((i) => i.key), keys, 'the order does not depend on how the rows arrive');
// Merging a list with itself adds nothing.
same(tl.mergeTimeline(items, items).length, items.length, 'the same item twice is one line');

// --- Chips ------------------------------------------------------------------------------

const chips = tl.chipsFor(items);
same(chips.map((c) => c.chip), ['all', 'call', 'email', 'note'], 'Texts and Gmail are not offered while they have nothing');
const count = (chip) => chips.find((c) => c.chip === chip).count;
same(count('all'), items.length);
same(count('call'), 8 + 1, 'every call through the app, and the one typed by hand');
same(count('email'), 6 + 3, 'every email sent, and the three typed by hand');
same(count('note'), 7 - 4 + 2, 'what a person typed that was neither a call nor an email, and the follow-ups');
same(chips.filter((c) => c.chip !== 'all').reduce((sum, c) => sum + c.count, 0), count('all'), 'the chips add up to All');
ok(items.every((i) => ['call', 'email', 'text', 'gmail', 'note'].filter((chip) => tl.inChip(i, chip)).length === 1), 'every line is under exactly one chip');
ok(tl.inChip(byKey.get('notes:n-hand-call'), 'call') && !tl.inChip(byKey.get('notes:n-hand-call'), 'note'), 'a typed call note is under Calls, and not under Notes as well');
ok(items.filter((i) => i.typed && i.channel === 'email').every((i) => tl.inChip(i, 'email') && !tl.inChip(i, 'note')), 'a typed email note is under Emails only');
ok(!tl.inChip(answered, 'note'), 'a call through the app is not under Notes');

// A text and a saved mail, as their channels will hand them over.
const text = { key: 'text_messages:t1', source: 'text_messages', channel: 'text', at: at(0, -600), direction: 'in', repId: null, contactId: PERSON, customerId: SPONSOR, label: 'Text in', outcome: null, tone: 'plain', attempt: 'answered', typed: false, text: 'Yes, Tuesday works.', detail: {} };
const mail = { key: 'gmail_saved:g1', source: 'gmail_saved', channel: 'gmail', at: at(0, -7200), direction: 'out', repId: REP, contactId: PERSON, customerId: SPONSOR, label: 'Gmail', outcome: null, tone: 'plain', attempt: 'tried', typed: false, text: 'Re: Tuesday', detail: {} };
const withNew = tl.mergeTimeline(items, [text], [mail]);
same(tl.chipsFor(withNew).map((c) => c.chip), ['all', 'call', 'email', 'text', 'gmail', 'note'], 'they join with a chip each and no other change');
{
  const c = tl.chipsFor(withNew);
  same(c.filter((x) => x.chip !== 'all').reduce((sum, x) => sum + x.count, 0), c[0].count, 'and with a text and a saved mail the chips still add up to All');
}
same(withNew[0].key, 'text_messages:t1', 'and take their place by time');

// --- Last tried, last answered ---------------------------------------------------------

same(tl.lastTried(items).key, 'calls:call-failed', 'a call that did not go through is still a try');
same(tl.lastAnswered(items).key, 'calls:call-answered', 'the newest call someone picked up');
same(tl.lastAnswered(withNew).key, 'text_messages:t1', 'a text from the sponsor is an answer');
same(tl.lastTried(withNew).key, 'gmail_saved:g1', 'mail the rep sent is a try; a text that came in is not');
same(tl.lastTried([]), null);
same(tl.lastAnswered(items.filter((i) => i.channel !== 'call' && i.label !== 'Meeting')), null, 'emails sent are tries, never answers');
same(tl.lastAnswered(items.filter((i) => i.channel !== 'call')).key, 'notes:n-meeting', 'a meeting takes two');

const today = new Date(NOW);
same(tl.agoWords(at(0), today), 'today');
same(tl.agoWords(at(1), today), 'yesterday');
same(tl.agoWords(at(5), today), '5 days ago');
ok(!/ago/.test(tl.agoWords(at(45), today)), 'older than a month is a date');
same(tl.inWords(noAnswer), 'call, no answer');
same(tl.inWords(byKey.get('notes:n-meeting')), 'meeting');

// --- Rows that could trip it -------------------------------------------------------------

same(tl.coreTimeline({ notes: [], calls: [], emails: [], followUps: [] }), []);
// A call whose note was deleted keeps its line.
const orphan = tl.coreTimeline({ notes: [], calls: [call('c9', { status: 'no_answer', note_id: 'gone' })], emails: [], followUps: [], now: NOW });
same([orphan.length, orphan[0].detail.note], [1, null]);
// With the emails unread (the read was refused), the senders' notes show as they always did.
const noEmails = tl.coreTimeline({ notes, calls, emails: [], followUps, now: NOW });
ok(noEmails.some((i) => i.key === 'notes:n-em-plain'), 'without the log, the email’s note is still a line');
// A note written two hours after a send is never taken for it.
const late = tl.coreTimeline({ notes: [note('n-late', { kind: 'email', body: 'Email sent: Thank you for meeting', created_at: at(2, 7200) })], calls: [], emails: [email('e1')], followUps: [] });
same(late.length, 2, 'outside the window, both stay');
ok(tl.isMachineCallNote('Called through the app. No answer.') && tl.isMachineCallNote('Took a call through the app, under a minute. Recorded.'));
ok(!tl.isMachineCallNote('Initiated call') && !tl.isMachineCallNote('Called her back, she said yes.'));
ok(tl.isMachineCallNote('Call through the app, 14 min. Recorded.') && tl.isMachineCallNote('Called through the app. Hung up before an answer.'));
ok(!tl.isMachineCallNote('Called through the app. No answer. Left a message with Sam.'), 'a word added by the rep is shown');
// A rep who adds to a send's note keeps their words on the email's line.
same(tl.emailNoteWords('Email sent: Our gala', 'Our gala'), null);
same(tl.emailNoteWords('Email sent: Our gala, and she wrote back yes', 'Our gala'), 'Email sent: Our gala, and she wrote back yes');
same(tl.emailNoteWords('Payment instructions sent: ACH/wire', 'How to give'), null);
same(tl.emailNoteWords('Email sent: Our gala\nMaterials: One-pager', 'Our gala'), 'Materials: One-pager');
const edited = tl.coreTimeline({ notes: [note('n-ed', { kind: 'email', body: 'Email sent: Thank you for meeting. She wrote back the same day.', created_at: at(2, 1) })], calls: [], emails: [email('e2')], followUps: [] });
same([edited.length, edited[0].text], [1, 'Thank you for meeting\nEmail sent: Thank you for meeting. She wrote back the same day.'], 'an edited note stays with its email and is shown whole');

// --- The next move a line offers -------------------------------------------------------

{
  // Hand-made lines, newest first, so each rule is tried on its own.
  let n = 0;
  const line = (over) => ({ key: `k${++n}`, source: 'calls', channel: 'call', at: at(n), direction: 'out', repId: REP, contactId: PERSON, customerId: SPONSOR, label: 'Call', outcome: 'No answer', tone: 'bad', attempt: 'tried', typed: false, text: null, detail: { call: { other_number: '+15553010177' }, note: null, facts: null }, ...over });
  const moves = (list) => [...tl.followOns(list).entries()].map(([k, v]) => `${k}:${v.label}`);

  const two = [line({ key: 'new' }), line({ key: 'old' })];
  same(moves(two), ['new:Call again'], 'only the newest unanswered call offers "Call again"');
  same(tl.followOns(two).get('new'), { kind: 'call', label: 'Call again', contactId: PERSON, number: null }, 'for the person it was with; a call out carries no number to match');

  same(moves([line({ key: 'a', attempt: 'answered', tone: 'good', outcome: 'Answered, 3 min' }), line({ key: 'b' })]), [], 'an answered call since: nothing to call again');
  same(moves([line({ key: 'm', source: 'notes', channel: 'note', attempt: 'answered', label: 'Meeting', outcome: null, tone: 'plain', detail: {} }), line({ key: 'b' })]), [], 'a meeting since: the sponsor was reached, so no "Call again"');
  same(moves([line({ key: 'h', source: 'notes', typed: true, outcome: null, tone: 'plain', detail: {} }), line({ key: 'b' })]), [], 'a rep’s own call note since: they have tried again, and the older call offers nothing');

  const vm = line({ key: 'vm', direction: 'in', label: 'Call in', outcome: 'Voicemail, 23 sec', tone: 'plain', attempt: null });
  same(tl.followOns([vm]).get('vm'), { kind: 'call', label: 'Call back', contactId: PERSON, number: '+15553010177' }, 'a voicemail offers "Call back", and carries the number it came from');
  same(moves([line({ key: 'missed', direction: 'in', attempt: null, outcome: 'Missed: nobody took it' })]), ['missed:Call back'], 'so does a missed call');

  const mailLine = (over) => line({ source: 'email_log', channel: 'email', label: 'Email', outcome: 'Sent', tone: 'plain', detail: { email: {}, note: null }, ...over });
  same(moves([mailLine({ key: 'e1' }), mailLine({ key: 'e2' })]), ['e1:Write again'], 'only the newest email offers "Write again"');
  same(moves([mailLine({ key: 'e1', outcome: 'Delivered', tone: 'good' })]), ['e1:Write again'], 'a delivered email offers it');
  same(moves([mailLine({ key: 'e1', outcome: 'Bounced: it did not arrive', tone: 'bad' }), mailLine({ key: 'e2' })]), [], 'a bounce offers nothing, and the older email under it offers nothing either');
  same(moves([mailLine({ key: 'e1', outcome: 'Marked as spam by the reader', tone: 'bad' })]), [], 'nor does a spam complaint');

  const textLine = (over) => line({ source: 'text_messages', channel: 'text', label: 'Text in', direction: 'in', outcome: null, tone: 'plain', attempt: 'answered', detail: { other_number: '+15553010188' }, ...over });
  same(tl.followOns([textLine({ key: 't1' })]).get('t1'), { kind: 'text', label: 'Reply', contactId: PERSON, number: '+15553010188' }, 'a text in offers "Reply", to the number it came from');
  same(moves([textLine({ key: 't1', outcome: 'Asked to stop', tone: 'bad' })]), [], 'a text that asked to stop offers no reply');
  same(moves([textLine({ key: 't1', direction: 'out', label: 'Text', attempt: 'tried', outcome: 'Delivered', tone: 'good' }), textLine({ key: 't2' })]), [], 'once the rep has texted back, the older text in offers nothing');

  same(moves([line({ key: 'c1' }), mailLine({ key: 'e1' }), line({ key: 'c2' }), mailLine({ key: 'e2' })]), ['c1:Call again', 'e1:Write again'], 'one of each kind at most');
  same(moves([line({ key: 'x1' }), line({ key: 'y1', customerId: 'other' }), line({ key: 'x2' })]), ['x1:Call again', 'y1:Call again'], 'each sponsor has its own, as the Activity page needs');
  same(moves([line({ key: 'n1', source: 'notes', channel: 'note', outcome: null, tone: 'plain', attempt: null, detail: {} })]), [], 'a note offers nothing');
  same(moves([]), [], 'and no lines, no moves');

  // What must be on file before the page offers a move.
  const on = (over = {}) => ({ phone: '(555) 301-0177', email: 'dana@example.com', mayText: true, ...over });
  const again = { kind: 'call', label: 'Call again', contactId: PERSON, number: null };
  const back = { kind: 'call', label: 'Call back', contactId: PERSON, number: '+15553010177' };
  const write = { kind: 'email', label: 'Write again', contactId: PERSON, number: null };
  const reply = { kind: 'text', label: 'Reply', contactId: PERSON, number: '+15553010177' };
  ok(tl.mayFollowOn(again, on()) && !tl.mayFollowOn(again, on({ phone: null })) && !tl.mayFollowOn(again, on({ phone: '  ' })), 'a call needs a number on file');
  ok(tl.mayFollowOn(again, on({ phone: '+44 20 7946 0000' })), 'calling again works for a number the line cannot ring: the rep’s own dialer takes it');
  ok(tl.mayFollowOn(back, on()) && tl.mayFollowOn(back, on({ phone: '555.301.0177 ext 4' })), 'a call back goes ahead when the number on file is the one that rang, however it is written');
  ok(!tl.mayFollowOn(back, on({ phone: '(555) 301-0199' })), 'and is not offered when the number on file is another one');
  ok(tl.mayFollowOn(write, on()) && !tl.mayFollowOn(write, on({ email: null })) && !tl.mayFollowOn(write, on({ email: ' ' })), 'an email needs an address');
  ok(tl.mayFollowOn(write, on({ phone: null })), 'and no phone');
  ok(tl.mayFollowOn(reply, on()), 'a reply is offered to the number the text came from');
  ok(!tl.mayFollowOn(reply, on({ mayText: false })), 'not where the line may not text');
  ok(!tl.mayFollowOn(reply, on({ phone: '(555) 301-0199' })), 'not to another number than the one that texted');
  ok(!tl.mayFollowOn(reply, on({ phone: null })), 'and not with no number on file');

  // On the made-up sponsor: the newest call is one nobody answered, but a
  // meeting came after it, so only the newest email offers a move.
  const real = tl.followOns(items);
  ok([...real.values()].every((v) => ['call', 'email', 'text'].includes(v.kind)) && real.size <= 3, 'the sponsor’s own History offers three moves at most');
  ok([...real.keys()].every((k) => byKey.has(k)), 'each on a line that is there');
}

// --- History, as the page would write it ---------------------------------------------

// Drawn to text, not to a screen: this shows the list draws without an error
// and says the right words for each kind of line and for each role. It does
// not show where anything lands, at a phone's width or a computer's.
{
  const out2 = mkdtempSync(join(tmpdir(), 'timeline-check-'));
  const file2 = join(out2, 'draw.mjs');
  await build({
    stdin: {
      contents: `
        import { createElement } from 'react';
        import { renderToStaticMarkup } from 'react-dom/server';
        import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
        import { SponsorTimeline } from '@/routes/contact/timeline/Timeline';
        export const draw = (props, emails) => {
          const qc = new QueryClient();
          qc.setQueryData(['email_log', 'customer', props.customerId, props.notes[0]?.id ?? ''], emails);
          return renderToStaticMarkup(
            createElement(QueryClientProvider, { client: qc }, createElement(SponsorTimeline, props)),
          );
        };
      `,
      resolveDir: root,
      loader: 'ts',
    },
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: file2,
    logLevel: 'silent',
    jsx: 'automatic',
    alias: { '@': join(root, 'src') },
    define: { 'import.meta.env': '{}' },
    // No backend: nothing is read while drawing to text, so the client is never used.
    plugins: [
      {
        name: 'no-backend',
        setup(b) {
          b.onResolve({ filter: /(^|\/)supabase$/ }, () => ({ path: 'supabase', namespace: 'no-backend' }));
          b.onLoad({ filter: /.*/, namespace: 'no-backend' }, () => ({ contents: 'export const supabase = {};', loader: 'js' }));
        },
      },
    ],
    banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  });
  const { draw } = await import(pathToFileURL(file2).href);
  rmSync(out2, { recursive: true, force: true });
  const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/\s+/g, ' ');

  // Notes as the page reads them: newest first, each with its author.
  const authored = [...notes]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((n) => ({ ...n, charity_id: 'ch', author: { id: n.created_by, email: n.created_by === REP ? 'rep.one@example.com' : 'rep.two@example.com' } }));
  // A note the signed-in rep wrote a minute ago, so the day for editing it has not run out.
  const fresh = { ...note('n-fresh', { body: 'Just now.', created_at: new Date(Date.now() - 60_000).toISOString() }), charity_id: 'ch', author: { id: REP, email: 'rep.one@example.com' } };
  const props = {
    customerId: SPONSOR,
    charityId: 'ch',
    notes: [fresh, ...authored],
    loading: false,
    calls,
    followUps,
    userId: REP,
    isAdmin: false,
    people: [{ id: PERSON, first_name: 'Dana', last_name: 'Example', email: 'dana@example.com' }],
    teammates: [
      { user_id: REP, full_name: 'Rep One', email: 'rep.one@example.com' },
      { user_id: OTHER_REP, full_name: null, email: 'rep.two@example.com' },
    ],
  };

  const html = draw(props, emails);
  ok(!html.includes('mt-1.5 text-sm'), 'a page that draws no next moves has no row for one');
  ok(chipsSum(html), `History's chips add up to All as drawn: ${JSON.stringify(drawnChips(html))}`);
  ok(/\d{1,2}:\d{2}/.test(html) && !/\d{1,2}:\d{2}:\d{2}/.test(html), 'History gives each time to the minute, with no seconds');
  {
    const offered = [];
    const withMoves = draw({ ...props, renderFollowOn: (m) => { offered.push(m); return `[[${m.label}]]`; } }, emails);
    const want = tl.followOns(tl.coreTimeline({ notes: props.notes, calls: props.calls, emails, followUps: props.followUps }));
    same(offered.map((m) => m.label).sort(), [...want.values()].map((m) => m.label).sort(), 'History asks the page to draw exactly the moves the rule gives');
    ok(offered.length > 0 && offered.every((m) => withMoves.includes(`[[${m.label}]]`)), 'and what the page draws for each is on its line');
    ok(!draw({ ...props, renderFollowOn: () => null }, emails).includes('mt-1.5 text-sm'), 'where the page offers nothing, the line has no empty row');
  }
  const page = text(html);
  for (const words of [
    'Last tried', 'Last answered', 'All', 'Calls', 'Emails', 'Notes',
    'Answered, 14 min', 'recorded', 'No answer', 'Busy', 'Did not go through',
    'The rep did not pick up, so nobody was called', 'Missed: nobody took it', 'Voicemail, 23 sec',
    'Delivered', 'Bounced: it did not arrive', 'View the email', 'To Dana Example', 'To dana@example.com',
    'Materials: Gala one-pager, Sponsor levels', 'Left word with the front desk, try Tuesday.',
    'Initiated call', 'Coffee with Dana.', 'With Dana Example', 'From Dana Example', 'Follow-up', 'Call back about the gala', 'Due ',
    'rep.one', 'rep.two', 'Just now.',
  ]) {
    ok(page.includes(words), `History says "${words}"`);
  }
  same(page.split('Check the address before writing again.').length - 1, 1, 'the bounced email, and only that one, says where it was sent');
  ok(!page.includes('Call through the app, 14 min. Recorded.'),'the phone’s own note is not said twice');
  ok(!page.includes('Email sent: Our gala') && !page.includes('Payment instructions sent: check'), 'nor the sender’s');
  same(page.split('Email sent: Thank you for meeting').length - 1, 1, 'the other rep’s own note of the same words is still a line');
  ok(!/Texts|Gmail/.test(page), 'no chip for a channel with nothing in it');
  same((html.match(/<li /g) ?? []).length, items.length + 1, 'one line each');
  same((html.match(/<iframe/g) ?? []).length, 0, 'no email is opened until it is asked for');

  // What a rep may do to a note is what it always was.
  same((html.match(/>Edit</g) ?? []).length, 1, 'the author may edit a note for a day, and only then');
  same((html.match(/>Delete</g) ?? []).length, 1, 'and delete it for a day');
  ok(!/>Delete note</.test(html), 'a rep who is no admin cannot delete an old note on a call');
  const asAdmin = draw({ ...props, isAdmin: true }, emails);
  same((asAdmin.match(/>Delete</g) ?? []).length, 1 + 7, 'an admin may delete any note a person typed');
  same((asAdmin.match(/>Delete note</g) ?? []).length, 1, 'and the words a rep put on a call, but not the call');
  same((asAdmin.match(/>Edit</g) ?? []).length, 1, 'an admin edits nobody else’s note');
  const asOther = draw({ ...props, userId: OTHER_REP }, emails);
  same([(asOther.match(/>Edit</g) ?? []).length, (asOther.match(/>Delete</g) ?? []).length], [0, 0], 'another rep may change nothing here');

  // Nothing at all, and still loading.
  ok(text(draw({ ...props, notes: [], calls: [], followUps: [] }, [])).includes('No notes yet.'));
  ok(text(draw({ ...props, loading: true }, emails)).includes('Loading...'));
  // Without the phone tables and without the email log, History is the notes, as before.
  const bare = text(draw({ ...props, calls: [] }, []));
  ok(bare.includes('Email sent: Thank you for meeting') && bare.includes('Called through the app. The line was busy.'), 'with only notes to read, every note is a line');
}

// --- The charity's Activity page -----------------------------------------------------

same(items.filter((i) => tl.hasOutcome(i, 'answered')).map((i) => i.key).sort(), ['calls:call-answered', 'notes:n-meeting'], 'Answered: the call someone picked up, and the meeting');
same(
  items.filter((i) => tl.hasOutcome(i, 'unanswered')).map((i) => i.key).sort(),
  ['calls:call-busy', 'calls:call-failed', 'calls:call-missed-in', 'calls:call-noanswer', 'calls:call-repmissed', 'calls:call-stuck', 'calls:call-voicemail'],
  'Calls not answered: every call through the app that nobody picked up, and no typed note',
);
same(items.filter((i) => tl.hasOutcome(i, 'undelivered')).map((i) => i.key), ['email_log:em-bounced'], 'Did not arrive: the bounced email');
same(tl.forRep(items, null).length, items.length);
same(tl.forRep(items, OTHER_REP).map((i) => i.key), ['notes:n-other-rep'], 'one rep’s lines are theirs alone');
ok(!tl.forRep(items, REP).some((i) => i.key === 'calls:call-missed-in'), 'a call nobody took belongs to no rep');
same([tl.dayHeading(at(0), new Date(NOW)), tl.dayHeading(at(1), new Date(NOW))], ['Today', 'Yesterday']);

{
  const out3 = mkdtempSync(join(tmpdir(), 'timeline-check-'));
  const file3 = join(out3, 'activity.mjs');
  await build({
    stdin: {
      contents: `
        import { createElement } from 'react';
        import { renderToStaticMarkup } from 'react-dom/server';
        import { StaticRouter } from 'react-router-dom/server';
        import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
        import { ActivityList } from '@/routes/Activity';
        export const drawActivity = (charityId, cache) => {
          const qc = new QueryClient();
          for (const [key, data] of cache) qc.setQueryData(key, data);
          return renderToStaticMarkup(
            createElement(QueryClientProvider, { client: qc },
              createElement(StaticRouter, { location: '/activity' }, createElement(ActivityList, { charityId }))),
          );
        };
      `,
      resolveDir: root,
      loader: 'ts',
    },
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: file3,
    logLevel: 'silent',
    jsx: 'automatic',
    alias: { '@': join(root, 'src') },
    define: { 'import.meta.env': '{}' },
    // No backend and no sign-in: the reads are answered from what is put in
    // the cache below, and the signed-in rep is whoever the check says.
    plugins: [
      {
        name: 'no-backend',
        setup(b) {
          b.onResolve({ filter: /(^|\/)supabase$/ }, () => ({ path: 'supabase', namespace: 'no-backend' }));
          b.onResolve({ filter: /auth\/AuthProvider$/ }, () => ({ path: 'auth', namespace: 'no-backend' }));
          b.onLoad({ filter: /.*/, namespace: 'no-backend' }, (args) => ({
            contents: args.path === 'auth' ? 'export const useAuth = () => ({ user: { id: globalThis.__signedIn } });' : 'export const supabase = {};',
            loader: 'js',
          }));
        },
      },
    ],
    banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  });
  const { drawActivity } = await import(pathToFileURL(file3).href);
  rmSync(out3, { recursive: true, force: true });
  const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/\s+/g, ' ');

  // Rows from the last few days, as the page's own read would bring them.
  const recent = (iso) => new Date(Date.now() - (NOW - Date.parse(iso)) % (5 * 86_400_000)).toISOString();
  const named = { customer: { id: SPONSOR, display_name: 'Harlow Example Foundation' } };
  const data = {
    notes: notes.map((n) => ({ ...n, created_at: recent(n.created_at), charity_id: 'ch', author: { id: n.created_by, email: n.created_by === REP ? 'rep.one@example.com' : 'rep.two@example.com' }, ...named })),
    emails: emails.map((e) => ({ ...e, sent_at: recent(e.sent_at), ...named })),
    calls: calls.map((c) => ({ ...c, started_at: recent(c.started_at) })),
    sponsors: new Map([[SPONSOR, 'Harlow Example Foundation']]),
    cut: false,
  };
  const since = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 6); return d.toISOString(); })();
  const team = [
    { user_id: REP, full_name: 'Rep One', email: 'rep.one@example.com' },
    { user_id: OTHER_REP, full_name: 'Rep Two', email: 'rep.two@example.com' },
  ];
  const cache = (extra = []) => [
    [['charity_activity', 'ch', since, false], data],
    [['teammates', 'ch'], team],
    ...extra,
  ];

  globalThis.__signedIn = REP;
  const asRep = drawActivity('ch', cache());
  const page = text(asRep);
  for (const words of ['7 days', '30 days', '90 days', 'Everyone', 'Me', 'Any outcome', 'Calls not answered', 'All', 'Calls', 'Emails', 'Notes', 'Harlow Example Foundation', 'No answer', 'Bounced: it did not arrive', 'rep.one', 'rep.two']) {
    ok(page.includes(words), `Activity says "${words}"`);
  }
  ok(asRep.includes('href="/contact/' + SPONSOR + '"'), 'each line links to its sponsor');
  ok(chipsSum(asRep), `Activity's chips add up to All as drawn: ${JSON.stringify(drawnChips(asRep))}`);
  ok((asRep.match(/<select[^>]*class="field sm:w-auto[^"]*"/g) ?? []).length === 2, 'Activity’s two pickers are full width on a phone and small beside the chips from a tablet up');
  {
    const writes = asRep.match(/href="\/contact\/[^"]*\?compose=[^"]*"[^>]*>Write again</g) ?? [];
    const opens = asRep.match(/>Open to (call again|call back|reply)</g) ?? [];
    ok(writes.length <= 1 && opens.length <= 1, 'one sponsor: at most one "Write again" and one "Open to call ..." on the page');
    ok(writes.length + opens.length >= 1, 'and at least one next move is offered');
    ok(writes.every((w) => w.includes(`/contact/${SPONSOR}?compose=`)), '"Write again" opens the sponsor’s page with the email window asked for');
    ok(!/<button[^>]*>(Call again|Call back|Reply|Write again)</.test(asRep), 'nothing is called or sent from the list itself: the moves are links to the sponsor');
    ok(!/<\/a><a [^>]*>(Write again|Open to )/.test(asRep) && /<div class="mt-1"><a [^>]*>(Write again|Open to )/.test(asRep), 'each move is on a row of its own, not run on from the sponsor’s name');
  }
  ok(!asRep.includes(`value="${OTHER_REP}"`), 'a rep who is no admin cannot pick out a teammate');
  ok(!/Follow-up/.test(page), 'follow-ups are the Calendar’s, not this page’s');
  ok(!asRep.includes('<iframe') && !/Edit|Delete|transcript/.test(page), 'the page reads only: no email body, no transcript, nothing to change');

  const asAdmin = drawActivity('ch', cache([[['memberships', REP], [{ charity_id: 'ch', role: 'admin' }]]]));
  ok(asAdmin.includes(`value="${OTHER_REP}"`) && text(asAdmin).includes('Rep Two (rep.two)'), 'an admin can pick out a teammate');
  ok(!asAdmin.includes(`<option value="${REP}"`), 'and is "Me", not a second entry');

  ok(text(drawActivity('ch', [[['charity_activity', 'ch', since, false], { ...data, notes: [], emails: [], calls: [] }], [['teammates', 'ch'], team]])).includes('Nothing in the last 7 days.'));
  ok(text(drawActivity('ch', [[['charity_activity', 'ch', since, false], { ...data, cut: true }], [['teammates', 'ch'], team]])).includes('There is more in these 7 days than is shown'));
  ok(text(drawActivity('ch', [])).includes('Loading...'));
}

console.log(`timeline-check: ${checks} checks passed`);
