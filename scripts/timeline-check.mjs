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
// answered" say. Then it draws three things to text and reads what was
// written: History on its own, the charity's Activity page, and a sponsor's
// whole page (src/routes/Contact.tsx) with the next moves it puts on
// History's lines. TIMELINE_DRAW_TO=<folder> keeps two of them as HTML. A drawing to text shows which words and controls are
// written and inside what; it cannot show where they land on a screen, or
// what a press does. Those want a look in a browser.

import { build } from 'esbuild';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = mkdtempSync(join(tmpdir(), 'timeline-check-'));
const file = join(out, 'timeline.mjs');
await build({
  stdin: {
    contents: "export * from '@/lib/timeline'; export { isContactNote, asksWhenNext, lastSpoke } from '@/lib/relationships';",
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: file,
  logLevel: 'silent',
  alias: { '@': join(root, 'src') },
});
const tl = await import(pathToFileURL(file).href);
rmSync(out, { recursive: true, force: true });

// TIMELINE_DRAW_TO=<folder> also keeps two of the drawings as HTML, for a look
// in a browser: History on its own (history.html) and a sponsor's whole page
// (sponsor-page.html). Each is the markup alone. Put the site's stylesheet
// beside it to see it as the site would show it; nothing in it can be pressed.
const drawTo = process.env.TIMELINE_DRAW_TO || null;
const keep = (name, html) => {
  if (!drawTo) return;
  mkdirSync(drawTo, { recursive: true });
  writeFileSync(join(drawTo, name), html);
};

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
// The made-up rows are placed by the real clock, because the pages are drawn
// by it: a call "going on now" pinned to one day's noon was drawn, from three
// hours later on, as a call whose ending never arrived.
const NOW = Date.now();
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
const sponsorContacts = { id: SPONSOR, customer_contacts: [{ id: PERSON, email: 'dana@example.com' }] };
const email = (id, over) => ({
  customer: sponsorContacts,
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
  email('em-receipt', { to_email: 'receipt@example.com', subject: 'Your receipt R-0012', sent_at: at(9), status: null }),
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
  note('n-em-twin-a', { kind: 'email', body: 'Email sent: First of two', contact_id: PERSON, created_at: at(10, 1) }),
  note('n-em-twin-b', { kind: 'email', body: 'Email sent: Second of two', contact_id: PERSON, created_at: at(10, 5) }),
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
for (const id of ['n-call-answered', 'n-call-noanswer', 'n-call-busy', 'n-em-plain', 'n-em-materials', 'n-em-twin-a', 'n-em-twin-b']) {
  ok(!byKey.has(`notes:${id}`), `note ${id} is not a line of its own`);
}
// Typed notes and payment instructions without a message reference remain visible.
for (const id of ['n-em-bounced', 'n-hand-call', 'n-hand-email', 'n-hand-email-close', 'n-other-rep', 'n-meeting', 'n-gift', 'n-research']) {
  ok(byKey.has(`notes:${id}`), `note ${id} keeps its own line`);
}
// Every row is counted exactly once: calls shown + emails + notes left + follow-ups.
same(items.length, (calls.length - 1) + emails.length + 8 + followUps.length, 'the count adds up');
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
same(plain.contactId, PERSON, 'the person on file agrees with the log and note');
const materials = byKey.get('email_log:em-materials');
same(materials.outcome, 'Delivered');
same(materials.text, 'Our gala\nMaterials: Gala one-pager, Sponsor levels', 'the materials line is kept');
same([byKey.get('email_log:em-bounced').outcome, byKey.get('email_log:em-bounced').tone], ['Bounced: it did not arrive', 'bad']);
same(byKey.get('email_log:em-bounced').detail.note, null, 'payment notes carry no subject or message ID');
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
same(count('email'), 6 + 4, 'every send, three typed notes and a separate payment note');
same(count('note'), 8 - 5 + 2, 'what a person typed that was neither a call nor an email, and the follow-ups');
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

{
  // Isolate each source. A receipt is an attempt in History even though the
  // separate receipt note cannot move the Ledger's contact date.
  const facts = (rows) => {
    const list = tl.coreTimeline({ notes: [], calls: [], emails: [], followUps: [], now: NOW, ...rows });
    return [!!tl.lastTried(list), !!tl.lastAnswered(list)];
  };
  for (const [direction, status, tried, heard] of [
    ['inbound', 'missed', false, false],
    ['inbound', 'voicemail', false, false],
    ['inbound', 'completed', false, true],
    ['outbound', 'completed', true, true],
    ['outbound', 'no_answer', true, false],
    ['outbound', 'rep_missed', false, false],
  ]) {
    same(facts({ calls: [call('one', { direction, status })] }), [tried, heard], direction + ' ' + status);
  }
  same(facts({ emails: [email('receipt', { subject: 'Your receipt R-0012' })] }), [true, false]);
  for (const kind of ['call', 'email', 'meeting', 'research', 'other']) {
    const contact = ['call', 'email', 'meeting'].includes(kind);
    const entry = note('written', { kind, body: 'Revisit the grant in May.', contact_id: PERSON });
    same([tl.isContactNote(kind), tl.asksWhenNext(kind), tl.lastSpoke([entry], PERSON)], [contact, contact, contact ? entry : null], kind);
    same(facts({ notes: [entry] }), [contact, kind === 'meeting'], 'History for a real ' + kind + ' note');
  }
}

const today = new Date(NOW);
same(tl.agoWords(at(0), today), 'today');
same(tl.agoWords(at(1), today), 'yesterday');
same(tl.agoWords(at(5), today), '5 days ago');
ok(!/ago/.test(tl.agoWords(at(45), today)), 'older than a month is a date');
ok(tl.agoWords(new Date(2025, 10, 10).toISOString(), new Date(2026, 0, 1)).includes('2025'), 'a date from last year says which year');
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
const nearReceipt = tl.matchEmailNotes(
  [email('receipt', { subject: 'Your receipt R-0012' }), email('gala', { subject: 'Our gala', sent_at: at(2, 5) })],
  [note('gala-note', { kind: 'email', body: 'Email sent: Our gala', contact_id: PERSON, created_at: at(2, 6) })],
);
same([...nearReceipt.keys()], ['gala'], 'a receipt cannot take the recipient from a nearby email with a different subject');
ok(tl.isMachineCallNote('Called through the app. No answer.') && tl.isMachineCallNote('Took a call through the app, under a minute. Recorded.'));
ok(!tl.isMachineCallNote('Initiated call') && !tl.isMachineCallNote('Called her back, she said yes.'));
ok(tl.isMachineCallNote('Call through the app, 14 min. Recorded.') && tl.isMachineCallNote('Called through the app. Hung up before an answer.'));
ok(!tl.isMachineCallNote('Called through the app. No answer. Left a message with Sam.'), 'a word added by the rep is shown');
// An edited first line is no longer evidence of a match.
same(tl.emailNoteWords('Email sent: Our gala', 'Our gala'), null);
same(tl.emailNoteWords('Email sent: Our gala, and she wrote back yes', 'Our gala'), 'Email sent: Our gala, and she wrote back yes');
same(tl.emailNoteWords('Payment instructions sent: ACH/wire', 'How to give'), 'Payment instructions sent: ACH/wire');
same(tl.emailNoteWords('Email sent: Our gala\nMaterials: One-pager', 'Our gala'), 'Materials: One-pager');
const edited = tl.coreTimeline({ notes: [note('n-ed', { kind: 'email', body: 'Email sent: Thank you for meeting. She wrote back the same day.', created_at: at(2, 1) })], calls: [], emails: [email('e2')], followUps: [] });
same(edited.map((i) => i.text), ['Email sent: Thank you for meeting. She wrote back the same day.', 'Thank you for meeting'], 'an edited note stays visible in full on its own line');

// Overlapping mail, retries and addresses. The same rows feed both pages.
{
  const lee = { id: 'lee', email: 'lee@example.com' };
  const customer = { id: SPONSOR, customer_contacts: [...sponsorContacts.customer_contacts, lee] };
  const sent = email('first', { customer, resend_id: 'message-a', status: 'bounced' });
  const second = email('second', { customer, resend_id: 'message-b', sent_at: at(2, 1), to_email: lee.email });
  const saved = note('first-note', { kind: 'email', body: 'Email sent: Thank you for meeting', contact_id: PERSON, created_at: at(2, 3) });
  const other = { ...saved, id: 'second-note', contact_id: lee.id, created_at: at(2, 2) };
  const list = (emails, notes = []) => tl.coreTimeline({ emails, notes, calls: [], followUps: [] });
  const write = (rows) => [...tl.followOns(rows)].map(([key, move]) => [key, move.contactId]);
  for (const rows of [list([sent, second], [saved, other]), list([second, sent], [other, saved])]) {
    same(rows.map((i) => [i.key, i.contactId]), [
      ['notes:first-note', PERSON], ['notes:second-note', lee.id],
      ['email_log:second', lee.id], ['email_log:first', PERSON],
    ], 'overlapping same-subject sends keep both notes, in either read order');
    same(rows.filter((i) => tl.hasOutcome(i, 'undelivered')).map((i) => i.key), ['email_log:first']);
    same(write(rows), [], 'a newer unresolved note blocks an older send');
  }
  same(list([sent, second], [saved]).length, 3, 'one note cannot choose between two sends');
  same(list([sent], [saved, other]).length, 3, 'one send cannot choose between two notes');
  same(list([sent, sent], [saved, saved]).length, 1, 'repeated reads do not create ambiguity');
  for (const body of ['Also discussed Thank you for meeting', saved.body + ' again', 'Email sent: Other\nMaterials: Thank you for meeting']) {
    same(list([sent], [{ ...saved, body }]).length, 2, 'no substring match');
  }
  for (const created_at of ['bad time', at(2, -1), at(2, 121)]) {
    same(list([sent], [{ ...saved, created_at }]).length, 2, 'only a valid time after the send and inside the window');
  }
  for (const customer_id of ['another', null]) same(list([sent], [{ ...saved, customer_id }]).length, 2);
  same(list([{ ...sent, sent_by: null }], [{ ...saved, created_by: null }]).length, 2, 'two missing reps do not match');
  const teammate = { ...second, sent_by: OTHER_REP };
  const team = list([sent, teammate], [saved, { ...other, created_by: OTHER_REP }]);
  same(team.map((i) => i.detail.note?.id), [other.id, saved.id], 'each teammate keeps their own note');
  same(write(team), [['email_log:second', lee.id]], 'only the newest teammate send can be followed up');
  const receipt = { ...second, id: 'receipt', subject: 'Custom receipt' };
  for (const method of ['check', 'ACH/wire', 'card (invoice link)', 'card (recurring checkout)']) {
    const payment = { ...saved, body: 'Payment instructions sent: ' + method };
    const rows = list([receipt, sent], [payment]);
    same(rows.map((i) => i.key), ['notes:first-note', 'email_log:receipt', 'email_log:first'], method + ' has no shared reference');
    same(rows[1].contactId, lee.id, 'a receipt keeps its logged recipient');
  }
  const duplicate = { ...sent, id: 'duplicate', status: 'delivered', sent_at: at(2, 5) };
  for (const pair of [[sent, duplicate], [duplicate, sent]]) {
    const rows = list(pair, [saved]);
    same(rows.map((i) => [i.key, i.tone]), [['email_log:first', 'bad']], 'a duplicate provider event cannot undo a bounce');
    same(write(rows), []);
  }
  const bouncedCopy = { ...duplicate, status: 'bounced' };
  const original = { ...sent, status: 'sent' };
  same(list([original, bouncedCopy]).map((i) => [i.key, i.at, i.tone]), [['email_log:first', sent.sent_at, 'bad']], 'the original log link and time survive a later bounce');
  same(list([{ ...original, resend_id: null }, { ...original, resend_id: null, status: 'failed' }]).map((i) => i.tone), ['bad'], 'duplicate row ID without a provider ID');
  same(list([sent, { ...duplicate, to_email: lee.email }]).length, 2, 'an inconsistent recipient is not merged on provider ID alone');
  same(list([{ ...sent, customer: null }], [{ ...saved, contact_id: null }]).length, 2, 'two missing contacts do not prove a match');
  const retry = { ...sent, id: 'retry', sent_at: at(2, 10), resend_id: 'another-message', status: 'delivered' };
  same(list([sent, retry]).length, 2, 'a fresh provider ID keeps a retry separate');
  same(write(list([sent, retry])), [['email_log:retry', PERSON]], 'a later successful retry has its own action');
  same(write(list([second, { ...sent, sent_at: second.sent_at }])), [], 'equal send times cannot pick a winner by row ID');
  for (const status of ['failed', 'bounced', 'complained']) {
    const rows = list([retry, { ...teammate, sent_at: at(2, 11), status }]);
    same([tl.lastTried(rows).key, tl.lastAnswered(rows), write(rows)], ['email_log:second', null, []], status + ' blocks an older action across reps');
    ok(tl.hasOutcome(rows[0], 'undelivered'), status + ' appears under delivery problems');
  }
  same(write(list([{ ...receipt, to_email: ' LEE@EXAMPLE.com ' }])), [['email_log:receipt', lee.id]], 'the logged address identifies a non-primary recipient');
  for (const over of [
    { customer: null }, { customer: { ...customer, id: 'another' } }, { to_email: ' ' }, { to_email: 'override@example.com' },
    { customer: { ...customer, customer_contacts: [lee, { ...lee, id: 'shared' }] } },
  ]) same(write(list([{ ...receipt, ...over }])), [], 'missing, external or shared destinations never default to primary');
  for (const contact_id of [PERSON, 'removed', null]) {
    const rows = list([second], [{ ...other, contact_id }]);
    same([rows.length, rows.find((i) => i.source === 'email_log').contactId, write(rows)], [2, null, []], 'a conflicting or deleted note recipient cannot be replaced');
  }
}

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
  const stop = textLine({ tone: 'bad', outcome: 'Asked to stop' });
  const simultaneous = textLine({ at: stop.at });
  same(moves([simultaneous, stop]), [], 'a simultaneous STOP suppresses Reply even if it sorts second');
  same([tl.hasOutcome(stop, 'answered'), tl.hasOutcome(stop, 'undelivered')], [true, false], 'STOP arrived and counts as a reply');
  ok(tl.hasOutcome(textLine({ direction: 'out', tone: 'bad', attempt: 'tried' }), 'undelivered'), 'failed outbound delivery still appears');
  same(moves([textLine({ detail: { other_number: '  ' } }), textLine({})]), [], 'an unknown sender cannot route to an older number');
  same(moves([line({ direction: 'in', detail: null }), line({})]), [], 'a missed call with no return number offers no callback');
  same(moves([textLine({ key: 't1', direction: 'out', label: 'Text', attempt: 'tried', outcome: 'Delivered', tone: 'good' }), textLine({ key: 't2' })]), [], 'once the rep has texted back, the older text in offers nothing');

  same(moves([line({ key: 'c1' }), mailLine({ key: 'e1' }), line({ key: 'c2' }), mailLine({ key: 'e2' })]), ['c1:Call again', 'e1:Write again'], 'one of each kind at most');
  same(moves([line({ key: 'x1' }), line({ key: 'y1', customerId: 'other' }), line({ key: 'x2' })]), ['x1:Call again', 'y1:Call again'], 'each sponsor has its own, as the Activity page needs');
  // An archived sponsor is offered nothing. The page says which sponsors are
  // archived: a sponsor's page its own one, the Activity page each it lists.
  {
    const mixed = [line({ key: 'x1' }), mailLine({ key: 'x2' }), textLine({ key: 'x3' }), line({ key: 'y1', customerId: 'other' }), mailLine({ key: 'y2', customerId: 'other' })];
    same([...tl.followOns(mixed).keys()], ['x1', 'x2', 'x3', 'y1', 'y2'], 'two sponsors, neither archived: each is offered its moves');
    same([...tl.followOns(mixed, (id) => id === SPONSOR).keys()], ['y1', 'y2'], 'an archived sponsor is offered no call, email or text, and the sponsor beside it keeps its own');
    same([...tl.followOns(mixed, () => true).keys()], [], 'a sponsor’s own page, archived: no line offers a move');
    same([...tl.followOns(mixed, () => false).keys()], [...tl.followOns(mixed).keys()], 'and where none is archived the moves are as they were');
  }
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

  // Where "Write again" on the Activity page lands: the sponsor's page, asked for the email window.
  const lands = (param, over = {}) => tl.composeFromAddress(param, {
    primaryEmail: 'dana@example.com', contacts: [{ id: PERSON, email: 'lee@example.com' }], archived: false, ...over,
  });
  same(lands('primary'), { open: true, to: null }, '"Write again" opens the email window on the primary person');
  same(lands(PERSON), { open: true, to: PERSON }, 'or on the person the email was to');
  same(lands(PERSON, { contacts: [] }), { open: false, noAddress: true }, 'a removed recipient cannot fall back to the primary');
  same(lands(PERSON, { contacts: [{ id: PERSON, email: '  ' }] }), { open: false, noAddress: true }, 'nor can a blank recipient');
  same(lands(PERSON, { archived: true }), { open: false, noAddress: false }, 'a direct link cannot open a draft on an archived sponsor');
  same(lands('primary', { primaryEmail: null }), { open: false, noAddress: true }, 'with no address on file it opens nothing, and the page says why');
  same(lands('primary', { primaryEmail: '  ' }), { open: false, noAddress: true }, 'a blank address is no address');
  same(lands('primary', { archived: true }), { open: false, noAddress: false }, 'an archived sponsor is not written to');
  same(lands(null), { open: false, noAddress: false }, 'and a page that was asked for nothing opens nothing');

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
  keep('history.html', html);
  ok(!html.includes('data-part="move"'), 'a page that draws no next moves has no row for one');
  ok(chipsSum(html), `History's chips add up to All as drawn: ${JSON.stringify(drawnChips(html))}`);
  ok(/\d{1,2}:\d{2}/.test(text(html)) && !/\d{1,2}:\d{2}:\d{2}/.test(text(html)), 'History gives each time to the minute, with no seconds');

  // Card #23, carriage 5: the same History with its newest line last.
  {
    const items = tl.mergeTimeline(tl.coreTimeline({ notes: props.notes, calls: props.calls, emails, followUps: props.followUps }));
    const keys = (h) => [...h.matchAll(/<li data-side="[^"]*" class="py-1">.*?<time dateTime="([^"]*)"/gs)].map((m) => m[1]);
    const last = draw({ ...props, newestLast: true }, emails);
    keep('history-newest-last.html', last);
    same(keys(html), items.map((i) => i.at), 'History lists its lines newest first');
    same(keys(last), items.map((i) => i.at).reverse(), 'and, asked to, the same lines oldest first, the newest at the foot');
    const days = (h) => [...h.matchAll(/<h3[^>]*>([^<]*)<\/h3>/g)].map((m) => m[1]);
    same(days(last), days(html).reverse(), 'with the same day headings in the other order');
    same(drawnChips(last), drawnChips(html), 'and the same chips');
    // More lines than one page shows: the newest page is the one drawn.
    const many = Array.from({ length: 130 }, (_, i) => note(`n-many-${i}`, { body: `Note ${i}`, created_at: at(20 + i) }));
    const long = draw({ ...props, notes: [...props.notes, ...many], newestLast: true }, emails);
    const longFirst = draw({ ...props, notes: [...props.notes, ...many] }, emails);
    const all = tl.mergeTimeline(tl.coreTimeline({ notes: [...props.notes, ...many], calls: props.calls, emails, followUps: props.followUps }));
    same(keys(long), all.slice(0, 100).map((i) => i.at).reverse(), 'a long History shows its newest hundred lines, oldest of them first');
    const earlier = long.match(/<button type="button" data-part="earlier"[^>]*>Show (?:<!-- -->)?(\d+)(?:<!-- -->)? earlier<\/button>/);
    same(Number(earlier?.[1]), Math.min(100, all.length - 100), '"Show earlier" says how many more it will add');
    ok(long.indexOf('data-part="earlier"') < long.indexOf('<h3'), 'and sits above the first day, where the earlier lines will go');
    ok(!long.includes(' more</button>') && longFirst.includes(' more</button>') && !longFirst.includes('data-part="earlier"'), 'newest first, the button is "Show more" at the foot, as before');
  }

  // Card #23, carriage 1: each line under its day, with its channel's mark.
  {
    const items = tl.mergeTimeline(tl.coreTimeline({ notes: props.notes, calls: props.calls, emails, followUps: props.followUps }));
    const drawnDays = [...html.matchAll(/<h3[^>]*>([^<]*)<\/h3>/g)].map((m) => m[1]);
    same(drawnDays, tl.byDay(items).map((g) => g.day), 'History draws a heading for each day, once, newest first');
    ok(drawnDays.length > 1 && new Set(drawnDays).size === drawnDays.length, 'and no day twice');
    const marks = [...html.matchAll(/data-mark="([^"]*)"/g)].map((m) => m[1]);
    same(marks, items.map((i) => tl.markOf(i)), 'every line starts with the mark of its own channel, a follow-up with its own');
    const chipsDrawn = drawnChips(html);
    const n = (mark) => marks.filter((m) => m === mark).length;
    same([n('call'), n('email'), n('note') + n('follow-up')], [chipsDrawn.Calls, chipsDrawn.Emails, chipsDrawn.Notes], 'and the marks count what the chips count');
    // Carriage 2: each line on its side of the conversation.
    const sides = [...html.matchAll(/<li data-side="([^"]*)"/g)].map((m) => m[1]);
    same(sides, items.map((i) => tl.sideOf(i)), 'every line is drawn on the side the rule gives it');
    same([...new Set(sides)].sort(), ['none', 'them', 'us'], 'and the made-up rows have lines on each side and down the middle');
    same(
      items.filter((i) => i.direction === null && i.typed && (i.channel === 'call' || i.channel === 'email')).map((i) => tl.sideOf(i)).filter((x) => x !== 'us'),
      [],
      'a call or an email note typed by hand sits on the charity’s side',
    );
    ok(items.some((i) => i.source === 'notes' && i.channel === 'call') && items.some((i) => i.source === 'follow_ups'), 'the rows have a typed call note and a follow-up');
    same(items.filter((i) => i.source === 'follow_ups' || (i.source === 'notes' && i.channel === 'note')).map((i) => tl.sideOf(i)).filter((x) => x !== 'none'), [], 'a note, a meeting and a follow-up sit on neither');
    ok(!html.includes('>From them<'), 'the side says who began a line, so no line carries a tag for it');
    // A note's own controls are still offered by the same gates.
    same(html.split('>Edit</button>').length - 1, 1, 'only the note the signed-in rep wrote within the day offers Edit');
    ok(html.includes('>Delete</button>'), 'and Delete');
    ok(html.includes('>RO</span>') && html.includes('>RT</span>'), 'each rep’s lines carry their initials');
    ok(!/<time[^>]*>[^<]*\d{4}[^<]*<\/time>/.test(html), 'a line gives its time and leaves the date to its day’s heading');
  }
  {
    const offered = [];
    const withMoves = draw({ ...props, renderFollowOn: (m) => { offered.push(m); return `[[${m.label}]]`; } }, emails);
    const want = tl.followOns(tl.coreTimeline({ notes: props.notes, calls: props.calls, emails, followUps: props.followUps }));
    same(offered.map((m) => m.label).sort(), [...want.values()].map((m) => m.label).sort(), 'History asks the page to draw exactly the moves the rule gives');
    ok(offered.length > 0 && offered.every((m) => withMoves.includes(`[[${m.label}]]`)), 'and what the page draws for each is on its line');
    ok(!draw({ ...props, renderFollowOn: () => null }, emails).includes('data-part="move"'), 'where the page offers nothing, the line has no empty row');
  }
  const page = text(html);
  for (const words of [
    'Last tried', 'Last answered', 'All', 'Calls', 'Emails', 'Notes',
    'Answered, 14 min', 'recorded', 'No answer', 'Busy', 'Did not go through',
    'The rep did not pick up, so nobody was called', 'Missed: nobody took it', 'Voicemail, 23 sec',
    'Delivered', 'Bounced: it did not arrive', 'View the email', 'To Dana Example', 'To receipt@example.com',
    'Materials: Gala one-pager, Sponsor levels', 'Left word with the front desk, try Tuesday.',
    'Initiated call', 'Coffee with Dana.', 'With Dana Example', 'From Dana Example', 'Follow-up', 'Call back about the gala', 'Due ',
    'rep.one', 'rep.two', 'Just now.',
  ]) {
    ok(page.includes(words), `History says "${words}"`);
  }
  same(page.split('Check the address before writing again.').length - 1, 1, 'the bounced email, and only that one, says where it was sent');
  ok(!page.includes('Call through the app, 14 min. Recorded.'),'the phone’s own note is not said twice');
  ok(!page.includes('Email sent: Our gala') && page.includes('Payment instructions sent: check'), 'only the matched subject is folded away');
  same(page.split('Email sent: Thank you for meeting').length - 1, 1, 'the other rep’s own note of the same words is still a line');
  ok(!/Texts|Gmail/.test(page), 'no chip for a channel with nothing in it');
  same((html.match(/<li /g) ?? []).length, items.length + 1, 'one line each');
  same((html.match(/<iframe/g) ?? []).length, 0, 'no email is opened until it is asked for');

  // What a rep may do to a note is what it always was.
  same((html.match(/>Edit</g) ?? []).length, 1, 'the author may edit a note for a day, and only then');
  same((html.match(/>Delete</g) ?? []).length, 1, 'and delete it for a day');
  ok(!/>Delete note</.test(html), 'a rep who is no admin cannot delete an old note on a call');
  const asAdmin = draw({ ...props, isAdmin: true }, emails);
  same((asAdmin.match(/>Delete</g) ?? []).length, 1 + 8, 'an admin may delete any standalone note');
  same((asAdmin.match(/>Delete note</g) ?? []).length, 1, 'and the words a rep put on a call, but not the call');
  same((asAdmin.match(/>Edit</g) ?? []).length, 1, 'an admin edits nobody else’s note');
  const asOther = draw({ ...props, userId: OTHER_REP }, emails);
  same([(asOther.match(/>Edit</g) ?? []).length, (asOther.match(/>Delete</g) ?? []).length], [0, 0], 'another rep may change nothing here');

  // The "By" picker: everyone's lines, the reader's own or, for an admin, one teammate's.
  {
    const who = (over = {}) => ({ userId: REP, isAdmin: false, mates: [OTHER_REP], ...over });
    same([tl.pickedRep('all', who()), tl.pickedRep('me', who())], [null, REP], 'everyone is nobody in particular, and "me" is the reader');
    same(tl.pickedRep(OTHER_REP, who()), null, 'a teammate is picked out for no rep who is not an admin');
    same(tl.pickedRep(OTHER_REP, who({ isAdmin: true })), OTHER_REP, 'and for an admin');
    same(tl.pickedRep('somebody-else', who({ isAdmin: true })), null, 'but only one the picker offers');
    same(tl.pickedRep('me', who({ userId: null })), null, 'with nobody signed in, "me" is everyone');

    const full = tl.coreTimeline({ notes: props.notes, calls: props.calls, emails, followUps: props.followUps });
    const count = (h) => (h.match(/<li /g) ?? []).length;
    const picker = (h) => h.match(/<select id="history-by".*?<\/select>/s)?.[0] ?? null;
    const offered = (h) => [...(picker(h) ?? '').matchAll(/<option value="([^"]*)"/g)].map((m) => m[1]);
    const chosen = (h) => picker(h)?.match(/<option value="([^"]*)" selected="">/)?.[1] ?? null;
    const THIRD = 'a0000000-0000-4000-8000-000000000003';
    const withThird = [...props.teammates, { user_id: THIRD, full_name: 'Rep Three', email: 'rep.three@example.com' }];

    same([offered(html), chosen(html), count(html)], [['all', 'me'], 'all', full.length], 'History offers a rep Everyone and Me, starts on Everyone, and lists every line');
    ok(/<label[^>]*for="history-by"[^>]*>By<\/label>/.test(html), 'the picker is labelled "By"');
    ok(/<select id="history-by" class="field min-w-0 flex-1 sm:w-auto sm:flex-none[^"]*"/.test(html), 'it fills its row on a phone and is small beside the chips from a tablet up');
    same(offered(draw({ ...props, isAdmin: true, teammates: withThird }, emails)), ['all', 'me', OTHER_REP], 'an admin is also offered each teammate with a line here, and none without');
    {
      // A teammate with no saved name is named once, by their address; one with a name, by both.
      const names = (h) => [...(picker(h) ?? '').matchAll(/<option value="[^"]*"[^>]*>(.*?)<\/option>/g)].map((m) => m[1].replace(/<!-- -->/g, ''));
      same(names(draw({ ...props, isAdmin: true }, emails)), ['Everyone', 'Me', 'rep.two'], 'a teammate with no saved name is named once, not as "rep.two (rep.two)"');
      const named = props.teammates.map((t) => (t.user_id === OTHER_REP ? { ...t, full_name: 'Rep Two' } : t));
      same(names(draw({ ...props, isAdmin: true, teammates: named }, emails)), ['Everyone', 'Me', 'Rep Two (rep.two)'], 'and one with a name by the name and the address');
    }
    same((html.match(/<dt class="shrink-0 whitespace-nowrap /g) ?? []).length, 2, '"Last tried" and "Last answered" each keep to one line; a long answer wraps under itself');
    same([tl.standingChoice('all', who()), tl.standingChoice('me', who()), tl.standingChoice(OTHER_REP, who({ isAdmin: true }))], ['all', 'me', OTHER_REP], 'a choice that stands is what the picker shows');
    same([tl.standingChoice(OTHER_REP, who()), tl.standingChoice('nobody-here', who({ isAdmin: true }))], ['all', 'all'], 'a teammate’s id that picks out nobody is shown, and kept in an address, as everyone');

    const mine = draw({ ...props, startBy: 'me' }, emails);
    const byMe = full.filter((i) => i.repId === REP);
    ok(byMe.length > 0 && byMe.length < full.length, 'the made-up History has lines by the reader and lines by others');
    same([chosen(mine), count(mine)], ['me', byMe.length], 'on Me, only the reader’s own lines are listed');
    ok(chipsSum(mine) && drawnChips(mine).All === byMe.length, `and the chips add up to All for those lines: ${JSON.stringify(drawnChips(mine))}`);
    ok(!text(mine).includes('Missed: nobody took it') && text(html).includes('Missed: nobody took it'), 'a call nobody took is nobody’s, so it is under Everyone alone');
    const said = (h) => h.match(/<dl.*?<\/dl>/s)?.[0];
    same(said(mine), said(html), '"Last tried" and "Last answered" are said of the sponsor, whoever is picked');

    const theirs = draw({ ...props, isAdmin: true, startBy: OTHER_REP }, emails);
    same([chosen(theirs), count(theirs), drawnChips(theirs).All], [OTHER_REP, 1, 1], 'an admin on a teammate sees that teammate’s one line, and All says 1');
    ok(chipsSum(theirs) && text(theirs).includes('rep.two') && !text(theirs).includes('Coffee with Dana.'), 'with the chips adding up and nobody else’s words');
    const refused = draw({ ...props, startBy: OTHER_REP }, emails);
    same([chosen(refused), count(refused)], ['all', full.length], 'a rep who is no admin cannot start on a teammate: everyone is shown');

    // Moves are worked out over everyone's lines, then shown on the lines listed.
    {
      const drawn = [];
      draw({ ...props, startBy: 'me', renderFollowOn: (m) => { drawn.push(m.label); return m.label; } }, emails);
      const all = [];
      draw({ ...props, renderFollowOn: (m) => { all.push(m.label); return m.label; } }, emails);
      ok(drawn.every((m) => all.includes(m)), 'picking a rep adds no next move that everyone’s lines did not offer');
    }

    const asThird = draw({ ...props, userId: THIRD, teammates: withThird, startBy: 'me' }, emails);
    ok(text(asThird).includes('Nothing here is by you yet.') && chosen(asThird) === 'me' && count(asThird) === 0, 'a rep with no line here, on Me, is told so and keeps the picker');
    same(drawnChips(asThird), {}, 'with no chips over nothing');

    const alone = { ...props, notes: props.notes.filter((n) => n.created_by === REP) };
    ok(!picker(draw(alone, emails)) && chipsSum(draw(alone, emails)), 'where every line is the reader’s or nobody’s, there is no picker');
    ok(!picker(draw({ ...alone, startBy: 'me' }, emails)) && count(draw({ ...alone, startBy: 'me' }, emails)) === count(draw(alone, emails)), 'and a start on Me shows everything');
  }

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
// A sponsor's History runs back years: a day in another year says which.
ok(/\d{4}/.test(tl.dayHeading(at(400), new Date(NOW))), 'a day in another year names the year');
ok(!/\d{4}/.test(tl.dayHeading(new Date(new Date(NOW).getFullYear(), 0, 1, 12).toISOString(), new Date(new Date(NOW).getFullYear(), 0, 20, 12))), 'and a day in this one does not');
{
  const rows = [{ at: at(0, 60) }, { at: at(0) }, { at: at(1) }, { at: at(5) }, { at: at(5, -60) }];
  same(tl.byDay(rows, new Date(NOW)).map((g) => g.items.length), [2, 1, 2], 'byDay keeps the order and puts each day under one heading');
  same(tl.byDay([], new Date(NOW)), []);
}
same(
  ['Rep One', 'rep.one', 'morgan', 'Dana  Example-Smith', 'x', '', null].map((n) => tl.initialsOf(n)),
  ['RO', 'RO', 'MO', 'DS', 'X', '', ''],
  'initials come from a name or from the first part of an address',
);
same(
  [{ channel: 'note', source: 'follow_ups' }, { channel: 'note', source: 'notes' }, { channel: 'call', source: 'notes' }, { channel: 'gmail', source: 'sponsor_mail_messages' }].map((i) => tl.markOf(i)),
  ['follow-up', 'note', 'call', 'gmail'],
  'a line’s mark is its channel’s, and a follow-up has its own',
);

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
        import { MembersSection } from '@/routes/admin/MembersPanel';
        export const drawMembers = (props, cache) => {
          const qc = new QueryClient();
          for (const [key, data] of cache) qc.setQueryData(key, data);
          return renderToStaticMarkup(
            createElement(QueryClientProvider, { client: qc },
              createElement(StaticRouter, { location: '/admin/charities/ch' }, createElement(MembersSection, props))),
          );
        };
        export const drawActivity = (charityId, cache, location = '/activity') => {
          const qc = new QueryClient();
          for (const [key, data] of cache) qc.setQueryData(key, data);
          return renderToStaticMarkup(
            createElement(QueryClientProvider, { client: qc },
              createElement(StaticRouter, { location }, createElement(ActivityList, { charityId }))),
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
  const { drawActivity, drawMembers } = await import(pathToFileURL(file3).href);
  rmSync(out3, { recursive: true, force: true });
  const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/\s+/g, ' ');

  // Rows from the last few days, as the page's own read would bring them.
  const recent = (iso) => new Date(Date.now() - (NOW - Date.parse(iso)) % (5 * 86_400_000)).toISOString();
  const named = { customer: { ...sponsorContacts, display_name: 'Harlow Example Foundation' } };
  const data = {
    notes: notes.map((n) => ({ ...n, created_at: recent(n.created_at), charity_id: 'ch', author: { id: n.created_by, email: n.created_by === REP ? 'rep.one@example.com' : 'rep.two@example.com' }, ...named })),
    emails: emails.map((e) => ({ ...e, sent_at: recent(e.sent_at), ...named })),
    calls: calls.map((c) => ({ ...c, started_at: recent(c.started_at) })),
    sponsors: new Map([[SPONSOR, 'Harlow Example Foundation']]),
    archived: new Set(),
    cut: false,
  };
  const sinceFor = (days) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (days - 1)); return d.toISOString(); };
  const since = sinceFor(7);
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
  {
    const toLee = { id: 'lee', email: 'lee@example.com' };
    const customer = { ...named.customer, customer_contacts: [...sponsorContacts.customer_contacts, toLee] };
    const receipt = email('receipt', { customer, subject: 'Gift', to_email: toLee.email });
    const renderMail = (emails) => drawActivity('ch', cache([[['charity_activity', 'ch', since, false], { ...data, calls: [], emails, notes: [] }]]));
    ok(renderMail([receipt]).includes('/contact/' + SPONSOR + '?compose=lee'), 'Activity links to the exact non-primary receipt recipient');
    ok(!renderMail([{ ...receipt, customer: named.customer }]).includes('?compose='), 'Activity omits a missing person');
    ok(!renderMail([receipt, email('later', { customer, sent_by: OTHER_REP, sent_at: at(1), status: 'failed' })]).includes('?compose='), 'a teammate failure blocks the earlier link');
  }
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
  // The next moves the page offers one sponsor, as drawn: the words of each link.
  const movesFor = (html, id) => [...html.matchAll(new RegExp(`<div class="mt-1"><a [^>]*href="/contact/${id}[^"]*"[^>]*>([^<]*)<`, 'g'))].map((m) => m[1]);
  const linesOf = (html) => (html.match(/<li class="py-2\.5">/g) ?? []).length;
  // Card #22, look 5: an archived sponsor is offered no next move, here as on
  // its own page. Seen on the live site on 2026-12-12: "Write again" was still
  // offered, and led to a page with no email window.
  {
    ok(movesFor(asRep, SPONSOR).length >= 1, 'the sponsor, not archived, is offered a next move');
    const shut = drawActivity('ch', [[['charity_activity', 'ch', since, false], { ...data, archived: new Set([SPONSOR]) }], [['teammates', 'ch'], team]]);
    same(movesFor(shut, SPONSOR), [], 'archived, it is offered none on the Activity page');
    ok(!/>(Write again|Open to [^<]*)</.test(shut) && !shut.includes('?compose='), 'no "Write again", no "Open to ...", and no link that asks for the email window');
    ok(!shut.includes('<div class="mt-1"></div>'), 'and no line is left with an empty row');
    same(linesOf(shut), linesOf(asRep), 'its lines are all still listed, each with its link to the sponsor');
  }
  ok(!asRep.includes(`value="${OTHER_REP}"`), 'a rep who is no admin cannot pick out a teammate');
  ok(!/Follow-up/.test(page), 'follow-ups are the Calendar’s, not this page’s');
  ok(!asRep.includes('<iframe') && !/Edit|Delete|transcript/.test(page), 'the page reads only: no email body, no transcript, nothing to change');

  const asAdmin = drawActivity('ch', cache([[['memberships', REP], [{ charity_id: 'ch', role: 'admin' }]]]));
  ok(asAdmin.includes(`value="${OTHER_REP}"`) && text(asAdmin).includes('Rep Two (rep.two)'), 'an admin can pick out a teammate');
  ok(!asAdmin.includes(`<option value="${REP}"`), 'and is "Me", not a second entry');

  // Card #23, carriage 6: the page reads every channel. Texts and saved mail
  // of the range are listed with the calls, the emails and the notes.
  {
    const OTHER_SPONSOR = 'a0000000-0000-4000-8000-0000000000b2';
    const soon = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString();
    const textOf = (id, over) => ({
      id, charity_id: 'ch', customer_id: SPONSOR, contact_id: PERSON, rep_id: null, direction: 'inbound', status: 'received',
      other_number: '+15553010177', body: 'Tuesday works.', media_count: 0, keyword: null, error_code: null, refused_for: null,
      set_aside_at: null, created_at: soon(30), ...over,
    });
    const texts = [
      textOf('t-in'),
      textOf('t-out', { direction: 'outbound', status: 'delivered', rep_id: REP, body: 'See you Tuesday.', created_at: soon(20) }),
      // A sponsor that no note, email or call of the range names.
      textOf('t-other', { customer_id: OTHER_SPONSOR, contact_id: null, body: 'Please call our office.', created_at: soon(10) }),
    ];
    const thread = { id: 'th-1', charity_id: 'ch', customer_id: SPONSOR, contact_id: PERSON, user_id: OTHER_REP, subject: 'Gala tables', mail_count: 2, in_count: 1, first_mail_at: soon(300), last_mail_at: soon(200), last_direction: 'in', saved_at: soon(100) };
    const mailOf = (id, over) => ({ id, thread_id: 'th-1', customer_id: SPONSOR, sent_at: soon(300), direction: 'out', from_sponsor: false, from_name: 'Rep Two', from_email: 'rep.two@example.com', subject: 'Gala tables', snippet: 'Could we hold two tables?', created_at: soon(100), ...over });
    const mail = { lines: [mailOf('m-out'), mailOf('m-in', { sent_at: soon(200), direction: 'in', from_sponsor: true, from_name: 'Dana Example', from_email: 'dana@example.com', snippet: 'Yes, two tables.' })], threads: [thread] };
    const every = (extra = []) => [
      [['phone_tables'], true],
      [['charity_activity', 'ch', since, true], data],
      [['teammates', 'ch'], team],
      [['texts', 'charity', 'ch', since], texts],
      [['sponsor_mail_saved', 'charity', 'ch', since], mail],
      [['sponsor_names', OTHER_SPONSOR], { names: new Map([[OTHER_SPONSOR, 'Brightside Example Fund']]), archived: new Set() }],
      ...extra,
    ];
    const drawn = drawActivity('ch', every());
    // A sponsor only a text names is read on its own, and its archived mark
    // with it: archived, it is offered nothing, and the others keep theirs.
    {
      same(movesFor(drawn, OTHER_SPONSOR), ['Open to reply'], 'a sponsor only a text names is offered its reply');
      const otherShut = drawActivity('ch', every().map(([k, v]) => (k[0] === 'sponsor_names' ? [k, { ...v, archived: new Set([OTHER_SPONSOR]) }] : [k, v])));
      same(movesFor(otherShut, OTHER_SPONSOR), [], 'archived, that sponsor is offered none');
      same(movesFor(otherShut, SPONSOR), movesFor(drawn, SPONSOR), 'and the sponsor beside it is offered what it was');
      ok(text(otherShut).includes('Brightside Example Fund') && text(otherShut).includes('Please call our office.'), 'its line is still listed, by name');
      const unread = drawActivity('ch', every().filter(([k]) => k[0] !== 'sponsor_names'));
      same(movesFor(unread, OTHER_SPONSOR), [], 'while a sponsor’s record is still being read it is offered none, so no move shows and then goes');
      same(movesFor(unread, SPONSOR), movesFor(drawn, SPONSOR), 'and the others are offered theirs meanwhile');
    }
    const words = text(drawn);
    const chipOf = (html, name) => drawnChips(html)[name] ?? 0;
    same(chipOf(drawn, 'Texts'), 3, 'Activity has a Texts chip that counts the range’s texts');
    same(chipOf(drawn, 'Gmail'), 2, 'and a Gmail chip that counts its saved mail');
    ok(chipsSum(drawn), `and the chips still add up to All: ${JSON.stringify(drawnChips(drawn))}`);
    same(chipOf(drawn, 'All'), chipOf(asRep, 'All') + 5, 'All is the calls, emails and notes it listed before, and these five');
    for (const said of ['Tuesday works.', 'See you Tuesday.', 'Delivered', 'Gala tables', 'Yes, two tables.', 'Received']) ok(words.includes(said), `Activity says "${said}"`);
    ok(drawn.includes(`href="/contact/${OTHER_SPONSOR}"`) && words.includes('Brightside Example Fund'), 'a text on a sponsor no other line names links to that sponsor, by name');
    same((drawn.match(/<li class="py-2\.5">/g) ?? []).length, (drawn.match(/<a class="text-sm font-medium text-accent[^"]*" href="\/contact\//g) ?? []).length, 'every line links to its sponsor');
    ok(!drawn.includes('<iframe') && !/Read the mail|Take off/.test(words), 'a saved mail is a line here: its words are read on the sponsor’s page');
    // Whose lines: a text a rep sent and a mail a rep saved are theirs; what the sponsor sent is everyone's.
    const mine = drawActivity('ch', every(), '/activity?rep=me');
    same([chipOf(mine, 'Texts'), chipOf(mine, 'Gmail')], [1, 0], 'under Me: the text this rep sent, and none of a teammate’s saved mail');
    const theirs = drawActivity('ch', every([[['memberships', REP], [{ charity_id: 'ch', role: 'admin' }]]]), `/activity?rep=${OTHER_REP}`);
    same(chipOf(theirs, 'Gmail'), 2, 'an admin who picks the teammate sees the mail they saved');
    // Without the tables, or with nothing in the range, the page is as it was.
    const none = drawActivity('ch', every().filter(([k]) => k[0] !== 'texts' && k[0] !== 'sponsor_mail_saved'));
    same([chipOf(none, 'Texts'), chipOf(none, 'Gmail'), chipOf(none, 'All')], [0, 0, chipOf(asRep, 'All')], 'with no texts and no saved mail there are no such chips, and All is what it was');
    const full = drawActivity('ch', [...every().filter(([k]) => k[0] !== 'texts'), [['texts', 'charity', 'ch', since], Array.from({ length: 1000 }, (_, i) => textOf(`t-${i}`))]]);
    ok(text(full).includes('There is more in these 7 days than is shown'), 'a range with more texts than are read says so');
  }

  ok(text(drawActivity('ch', [[['charity_activity', 'ch', since, false], { ...data, notes: [], emails: [], calls: [] }], [['teammates', 'ch'], team]])).includes('Nothing in the last 7 days.'));
  ok(text(drawActivity('ch', [[['charity_activity', 'ch', since, false], { ...data, cut: true }], [['teammates', 'ch'], team]])).includes('There is more in these 7 days than is shown'));
  ok(text(drawActivity('ch', [])).includes('Loading...'));

  // The filters are the address's: whose lines, how far back, which outcome.
  {
    const asked = (q) => tl.activityFilters(new URLSearchParams(q));
    same(asked(''), { rep: 'all', days: 7, outcome: 'all' }, 'a plain address is the page as it starts: everyone, 7 days, any outcome');
    same(asked('rep=me&days=30&outcome=unanswered'), { rep: 'me', days: 30, outcome: 'unanswered' }, 'an address says whose, how far back and which outcome');
    same(asked(`rep=${OTHER_REP}&days=90`), { rep: OTHER_REP, days: 90, outcome: 'all' }, 'a teammate by their id');
    same(asked('rep=&days=14&outcome=toString&chip=calls'), { rep: 'all', days: 7, outcome: 'all' }, 'what the page does not know is as it starts');
    same(tl.activityAddress(), '/activity', 'the page as it starts has a plain address');
    same(tl.activityAddress({ rep: 'all', days: 7, outcome: 'all' }), '/activity', 'and saying so adds nothing to it');
    same(tl.activityAddress({ rep: OTHER_REP }), `/activity?rep=${OTHER_REP}`, 'a link to one rep names only the rep');
    same(tl.activityAddress({ rep: 'me', days: 30, outcome: 'undelivered' }), '/activity?rep=me&days=30&outcome=undelivered');
    same(tl.activityQuery({ days: 30 }, new URLSearchParams('days=90&rep=me&from=digest')), '?days=30&from=digest', 'a change writes the three filters afresh and keeps whatever else the address holds');
    for (const f of [{ rep: 'me', days: 90, outcome: 'answered' }, { rep: OTHER_REP, days: 30, outcome: 'all' }, { rep: 'all', days: 7, outcome: 'unanswered' }]) {
      same(asked(tl.activityQuery(f).slice(1)), f, 'what is written is read back the same');
    }

    // Drawn at an address: the controls show what it asks for, and the list is cut to it.
    const lines = (html) => (html.match(/<li class="py-2\.5">/g) ?? []).length;
    const pressed = (html) => html.match(/aria-pressed="true"[^>]*>(\d+) days</)?.[1];
    const picked = (html, id) => html.match(new RegExp(`<select id="${id}".*?</select>`, 's'))?.[0].match(/<option value="([^"]*)" selected="">/)?.[1];
    const everything = tl.coreTimeline({ notes: data.notes, calls: data.calls, emails: data.emails, followUps: [] });
    const cacheFor = (days, extra = []) => [[['charity_activity', 'ch', sinceFor(days), false], data], [['teammates', 'ch'], team], ...extra];
    const admin = [[['memberships', REP], [{ charity_id: 'ch', role: 'admin' }]]];

    same([pressed(asRep), picked(asRep, 'activity-rep'), picked(asRep, 'activity-outcome'), lines(asRep)], ['7', 'all', 'all', everything.length], 'at the plain address: 7 days, Everyone, Any outcome, every line');

    const mine = drawActivity('ch', cacheFor(30), '/activity?rep=me&days=30&outcome=unanswered');
    same([pressed(mine), picked(mine, 'activity-rep'), picked(mine, 'activity-outcome')], ['30', 'me', 'unanswered'], 'an address asking for my unanswered calls over 30 days draws its three controls so');
    const want = tl.forRep(everything, REP).filter((i) => tl.hasOutcome(i, 'unanswered'));
    ok(want.length > 0 && want.length < everything.length, 'the made-up rows have some such lines and others besides');
    same(lines(mine), want.length, 'and lists those lines and no others');
    ok(chipsSum(mine) && drawnChips(mine).All === want.length, `with an outcome picked the chips count what is listed, and add up to All for it: ${JSON.stringify(drawnChips(mine))}`);
    same([drawnChips(mine).Calls, drawnChips(mine).Emails, drawnChips(mine).Notes], [want.length, 0, 0], 'calls nobody answered are all calls: nothing is counted under Emails or Notes');
    {
      const reached = drawActivity('ch', cacheFor(7), '/activity?outcome=answered');
      const got = everything.filter((i) => tl.hasOutcome(i, 'answered'));
      ok(chipsSum(reached) && drawnChips(reached).All === got.length && lines(reached) === got.length && got.length < everything.length, `the same under Answered, for everyone: ${JSON.stringify(drawnChips(reached))}`);
      same(drawnChips(asRep).All, everything.length, 'and with any outcome the chips count every line, as before');
    }
    ok(text(drawActivity('ch', cacheFor(30), '/activity?rep=me&days=30&outcome=unanswered')).includes('No answer') && !text(mine).includes('Bounced'), 'a call nobody answered is there and a bounced email is not');

    const theirs = drawActivity('ch', cacheFor(7, admin), `/activity?rep=${OTHER_REP}`);
    same([picked(theirs, 'activity-rep'), lines(theirs)], [OTHER_REP, tl.forRep(everything, OTHER_REP).length], 'an admin following a link to a teammate sees that teammate picked, and their lines alone');
    const refused = drawActivity('ch', cacheFor(7), `/activity?rep=${OTHER_REP}`);
    same([picked(refused, 'activity-rep'), lines(refused)], ['all', everything.length], 'a rep who is no admin following the same link sees everyone: the address picks out no teammate for them');
    const stranger = drawActivity('ch', cacheFor(7, admin), '/activity?rep=a0000000-0000-4000-8000-00000000dead');
    same([picked(stranger, 'activity-rep'), lines(stranger)], ['all', everything.length], 'an id that is nobody in the charity shows everyone, for an admin too');
    {
      // The picker names a teammate with no saved name once.
      const nameless = [team[0], { ...team[1], full_name: null }];
      const drawn = drawActivity('ch', [[['charity_activity', 'ch', sinceFor(7), false], data], [['teammates', 'ch'], nameless], ...admin]);
      ok(/<option value="[^"]*">rep\.two<\/option>/.test(drawn.replace(/<!-- -->/g, '')) && !text(drawn).includes('rep.two (rep.two)'), 'Activity’s picker names a teammate with no saved name once');
    }
    const odd = drawActivity('ch', cacheFor(7), '/activity?days=14&outcome=nonsense');
    same([pressed(odd), picked(odd, 'activity-outcome'), lines(odd)], ['7', 'all', everything.length], 'an address the page does not know draws the page as it starts');
    ok(text(drawActivity('ch', [[['charity_activity', 'ch', sinceFor(90), false], { ...data, notes: [], emails: [], calls: [] }], [['teammates', 'ch'], team]], '/activity?days=90')).includes('Nothing in the last 90 days.'), 'the range in the address is the one that is read');

    // A link from a page about one charity names the charity as well.
    same(tl.activityAddress({ rep: OTHER_REP }, 'ch'), `/activity?charity=ch&rep=${OTHER_REP}`, 'a link from a charity’s own page names the charity and the rep');
    same(tl.activityAddress({}, 'ch'), '/activity?charity=ch', 'or the charity alone');
    same(asked(`charity=ch&rep=${OTHER_REP}`), { rep: OTHER_REP, days: 7, outcome: 'all' }, 'and the charity in an address changes none of the three filters');
    same(tl.activityQuery({ rep: 'me' }, new URLSearchParams(`charity=ch&rep=${OTHER_REP}`)), '?charity=ch&rep=me', 'nor is it lost when a filter changes');

    // The charity's admin page: each member's row links to their Activity.
    const member = (id, over) => ({ user_id: id, email: 'rep.one@example.com', full_name: 'Rep One', role: 'rep', accepted_at: at(40), deactivated_at: null, must_change_password: false, suspended_at: null, ...over });
    const GONE_REP = 'a0000000-0000-4000-8000-000000000009';
    const roster = [
      member(REP, { role: 'admin' }),
      member(OTHER_REP, { email: 'rep.two@example.com', full_name: null }),
      member(GONE_REP, { email: 'rep.nine@example.com', full_name: 'Rep Nine', deactivated_at: at(3) }),
    ];
    const links = (h) => [...h.matchAll(/<a [^>]*>Activity<\/a>/g)].map((m) => [m[0].match(/href="([^"]*)"/)?.[1].replace(/&amp;/g, '&'), m[0].match(/aria-label="([^"]*)"/)?.[1]]);
    const asAdminOf = drawMembers({ charityId: 'ch', canAdmin: true, isSuper: false }, [[['members', 'ch'], roster]]);
    same((asAdminOf.match(/<li /g) ?? []).length, 3, 'the charity’s admin page lists its three members');
    same(
      links(asAdminOf),
      [
        ['/activity?charity=ch&rep=me', 'Activity of Rep One'],
        [`/activity?charity=ch&rep=${OTHER_REP}`, 'Activity of rep.two@example.com'],
      ],
      'an admin’s own row opens their Activity as "me", a teammate’s row opens that teammate’s, in this charity; a deactivated member has no link',
    );
    for (const [href] of links(asAdminOf)) {
      const q = new URLSearchParams(href.split('?')[1]);
      ok(q.get('charity') === 'ch' && ['me', OTHER_REP].includes(tl.activityFilters(q).rep), 'each link is an address the Activity page reads');
    }
    ok(!/<button[^>]*>(?:(?!<\/button>).)*<a /s.test(asAdminOf), 'no link sits inside the row’s own button');
    {
      // A press 44px each way at any width: 16px of words, 8px above and below, and 12px unseen under it.
      const looks = [...asAdminOf.matchAll(/<a [^>]*class="([^"]*)"[^>]*>Activity<\/a>/g)].map((m) => m[1].split(' '));
      ok(looks.length === 2 && looks.every((c) => ['relative', 'inline-block', 'min-w-[44px]', 'py-2', 'text-xs', 'after:absolute', 'after:inset-x-0', 'after:top-0', 'after:-bottom-3'].every((x) => c.includes(x))), 'each "Activity" link is a press 44px wide and 44px tall, most of it its own and the rest unseen below it');
      ok(asAdminOf.includes('<li class="py-3 '), 'and the row keeps the 12px foot that the unseen part lies over');
    }
    same(links(drawMembers({ charityId: 'ch', canAdmin: false, isSuper: false }, [[['members', 'ch'], roster]])), [], 'a member who is no admin is offered no such link: they could not pick out a teammate there');
  }
}

// --- A sponsor's page, with its next moves ---------------------------------------------

// History decides which lines offer a next move; the sponsor's page draws
// each one, because it owns the call button and the two windows. This draws
// the whole page (ContactPage in src/routes/Contact.tsx) for a made-up
// sponsor and reads the moves off History's lines: which control each is,
// what it says, and that it sits on a row of its own at the end of its line.
// Nothing is pressed: a drawing to text cannot open the email or the text
// window.
{
  const out4 = mkdtempSync(join(tmpdir(), 'timeline-check-'));
  const file4 = join(out4, 'sponsor.mjs');
  // The page reads a few things the browser holds (the call going on, the
  // rep's place in the list) through useSyncExternalStore, with no answer
  // given for a page drawn outside a browser. Here each answers what it holds
  // at the start, which is nothing: no call going, nothing remembered.
  const realReact = createRequire(join(root, 'package.json')).resolve('react');
  await build({
    stdin: {
      contents: `
        import { createElement } from 'react';
        import { renderToStaticMarkup } from 'react-dom/server';
        import { StaticRouter } from 'react-router-dom/server';
        import { Routes, Route } from 'react-router-dom';
        import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
        import { ContactPage } from '@/routes/Contact';
        export const drawSponsor = (id, cache, query = '') => {
          const qc = new QueryClient();
          for (const [key, data] of cache) qc.setQueryData(key, data);
          const html = renderToStaticMarkup(
            createElement(QueryClientProvider, { client: qc },
              createElement(StaticRouter, { location: '/contact/' + id + query },
                createElement(Routes, null, createElement(Route, { path: '/contact/:id', element: createElement(ContactPage) })))),
          );
          // One of the page's reads keeps what it read for an hour; let it go, so the check can end.
          qc.clear();
          return html;
        };
      `,
      resolveDir: root,
      loader: 'ts',
    },
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: file4,
    logLevel: 'silent',
    jsx: 'automatic',
    alias: { '@': join(root, 'src') },
    define: { 'import.meta.env': '{}' },
    plugins: [
      {
        name: 'no-backend',
        setup(b) {
          b.onResolve({ filter: /(^|\/)supabase$/ }, () => ({ path: 'supabase', namespace: 'no-backend' }));
          b.onResolve({ filter: /auth\/AuthProvider$/ }, () => ({ path: 'auth', namespace: 'no-backend' }));
          b.onResolve({ filter: /^react$/ }, (args) =>
            args.importer.startsWith(join(root, 'src')) ? { path: 'react', namespace: 'no-backend' } : null,
          );
          b.onLoad({ filter: /.*/, namespace: 'no-backend' }, (args) => {
            if (args.path === 'auth') return { contents: 'export const useAuth = () => ({ user: { id: globalThis.__signedIn } });', loader: 'js' };
            if (args.path === 'react') {
              const real = JSON.stringify(realReact);
              return {
                contents: `export * from ${real}; import * as R from ${real}; export default R; export const useSyncExternalStore = (listen, read, outside) => R.useSyncExternalStore(listen, read, outside ?? read);`,
                loader: 'js',
                resolveDir: root,
              };
            }
            return { contents: 'export const supabase = {};', loader: 'js' };
          });
        },
      },
    ],
    banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  });
  const { drawSponsor } = await import(pathToFileURL(file4).href);
  rmSync(out4, { recursive: true, force: true });

  // Made-up rows for this page alone, so each case holds only what it tries.
  const PERSON_TWO = 'b0000000-0000-4000-8000-000000000002';
  const GONE = 'b0000000-0000-4000-8000-00000000dead';
  const NAME = 'Harlow Example Foundation';
  const somebody = (id, over) => ({
    id, customer_id: SPONSOR, charity_id: 'ch', first_name: 'Dana', last_name: 'Example', email: 'dana@example.com',
    phone: '(555) 301-0177', note: null, title: null, is_primary: true, sort_order: 0, created_by: REP, created_at: at(40), updated_at: at(40),
    ...over,
  });
  const dana = somebody(PERSON);
  const lee = somebody(PERSON_TWO, { first_name: 'Lee', email: 'lee@example.com', phone: '(555) 301-0155', is_primary: false, sort_order: 1 });
  const sponsor = (people = [dana], over = {}) => ({
    id: SPONSOR, charity_id: 'ch', display_name: NAME, website: null,
    address_line1: null, address_line2: null, city: null, state: null, postal_code: null, country: null,
    preferred_contact_method: null, last_contacted_at: null, giving_total_cents: 0, tags: [], notes_summary: null,
    completeness_score: 0, ein: null, filing_revenue: null, filing_income: null, filing_assets: null, filing_tax_period: null,
    filing_phone: null, website_phone: '(555) 301-0100',
    fit: null, fit_scope: null, fit_note: null, fit_source: null, fit_finding_id: null, fit_set_by: null, fit_set_at: null,
    archived_at: null, archived_by: null, created_by: REP, created_at: at(40), updated_at: at(1),
    customer_contacts: people,
    ...over,
  });
  const textRow = (id, over) => ({
    id, charity_id: 'ch', customer_id: SPONSOR, contact_id: PERSON, rep_id: null, direction: 'inbound', status: 'received',
    other_number: '+15553010177', body: 'Tuesday works.', media_count: 0, keyword: null, error_code: null, refused_for: null,
    set_aside_at: null, created_at: at(3),
    ...over,
  });
  const LINE = { id: 'line', charity_id: 'ch', phone_number: '+15553010111', recording_notice: null, active: true };
  const PROVED = { user_id: REP, phone_number: '+15553010122', verified_at: at(30) };

  // The newest call, email and text, each over an older one of its kind. The
  // text is the oldest of the three, so it is no answer to the call after it.
  const unanswered = [call('c-new', { status: 'no_answer', started_at: at(1) }), call('c-old', { status: 'no_answer', started_at: at(6) })];
  const sent = [email('e-new', { sent_at: at(2), status: 'delivered' }), email('e-old', { subject: 'Our gala', sent_at: at(7) })];
  // The sender’s note must agree with the logged address.
  const sentNote = (id = PERSON) => note('n-e-new', { kind: 'email', body: 'Email sent: Thank you for meeting', contact_id: id, created_at: at(2, 1) });
  const typed = note('n-typed', { body: 'Met at the fair.', created_at: at(9) });
  const textIn = textRow('t-in');

  globalThis.__signedIn = REP;
  const warnings = [];
  const page = ({ customer = sponsor(), notes: ns = [sentNote(), typed], calls: cs = unanswered, emails: es = sent, texts: ts = [textIn], line = LINE, repPhone = PROVED, textsOn = true, followUps: fs = [], saved = [], threads = [], permission = null, query = '?foot=0' } = {}) => {
    const read = [...ns]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((n) => ({ ...n, charity_id: 'ch', author: { id: n.created_by, email: 'rep.one@example.com' } }));
    // React says once per draw that an effect of the page's does nothing in
    // a drawing to text, which is so. Anything else it says is kept.
    const say = console.error;
    console.error = (...words) => {
      if (!String(words[0]).includes('useLayoutEffect does nothing on the server')) warnings.push(words.map(String).join(' '));
    };
    try {
      return drawSponsor(SPONSOR, [
        [['customer', SPONSOR], customer],
        [['notes', SPONSOR], read],
        [['sponsor_mail_saved', 'lines', SPONSOR], saved],
        [['sponsor_mail_saved', 'sponsor', SPONSOR], threads],
        [['follow_ups', SPONSOR], fs],
        [['email_log', 'customer', SPONSOR, read[0]?.id ?? ''], es],
        [['phone_tables'], true],
        [['phone_line', 'ch'], line],
        [['rep_phone', REP], repPhone],
        [['phone_line_texts', 'line'], textsOn],
        [['calls', 'customer', SPONSOR], cs],
        [['texts', 'customer', SPONSOR], ts],
        [['texts', 'number', 'ch', '+15553010177'], permission],
        [['teammates', 'ch'], [{ user_id: REP, full_name: 'Rep One', email: 'rep.one@example.com' }]],
        [['relationship_columns'], true],
        [['approaches_table'], false],
        [['charities', REP], [{ id: 'ch', name: 'Example Charity' }]],
      ], query);
    } finally {
      console.error = say;
    }
  };

  // History as the page wrote it: each line's label and, where the line ends
  // in a next move, the control that move is.
  const ROW = '<span data-part="move"';
  // History is no longer the page's last block (card #23), so it is read to
  // the end of its own section.
  const history = (html) => {
    const from = html.indexOf('>History</h2>');
    return html.slice(from, html.indexOf('</section>', from));
  };
  const attr = (attrs, name) => attrs.match(new RegExp(`(?:^| )${name}="([^"]*)"`))?.[1] ?? null;
  const lines = (html) =>
    [...history(html).matchAll(/<li data-side="(?:us|them|none)" class="py-1">(.*?)<\/li>/gs)].map(([, body]) => {
      // The move has a place of its own, first in the line's last row, and
      // holds one link or one button and nothing else.
      const m = body.match(/<div data-part="line-foot"[^>]*><span data-part="move" class="[^"]*"><(a|button)((?: [^>]*)?)>([^<]*)<\/\1><\/span>/);
      return {
        label: body.match(/<span data-part="label"[^>]*>([^<]*)<\/span>/)?.[1] ?? null,
        rows: body.split(ROW).length - 1,
        move: m && {
          tag: m[1],
          says: m[3],
          look: attr(m[2], 'class'),
          type: attr(m[2], 'type'),
          href: attr(m[2], 'href'),
          title: attr(m[2], 'title')?.replace(/&#x27;/g, "'") ?? null,
          off: / disabled=""/.test(m[2]),
        },
      };
    });
  const moves = (html) => lines(html).filter((l) => l.move).map((l) => `${l.label}: ${l.move.says}`);
  const moveOn = (html, says) => lines(html).find((l) => l.move?.says === says)?.move ?? null;
  // Every row for a next move is one that was read as one: the last thing on
  // its line, holding one link or one button and nothing else.
  const tidy = (html) => lines(html).every((l) => l.rows === (l.move ? 1 : 0)) && history(html).split(ROW).length - 1 === moves(html).length;


  // A sponsor with a call nobody answered, an email that arrived and a text in.
  const all = page();
  const LINK = moveOn(all, 'Call again')?.look;
  keep('sponsor-page.html', all);

  // Card #23, carriages 1 and 3: one composer, then History, then everything
  // else about the sponsor.
  {
    const place = (words) => all.indexOf(words);
    const order = ['data-block="composer"', '>History</h2>', '>People (', ' Record a donation</button>', '>Donations</h2>'].map(place);
    ok(order.every((i) => i > 0), `the page draws the composer, History, People, Record a donation and Donations: ${order}`);
    same([...order].sort((x, y) => x - y), order, 'in that order: History comes before People and Donations');
    same(all.split('>History</h2>').length - 1, 1, 'and History is drawn once');
    const archivedPage = page({ customer: sponsor([dana], { archived_at: at(1), archived_by: REP }) });
    ok(archivedPage.includes('>History</h2>') && !archivedPage.includes('data-block="composer"') && !archivedPage.includes('>People ('), 'an archived sponsor keeps its History, and has no composer and no People');
    ok(!archivedPage.includes(' Record a donation</button>'), 'nor a button to record a donation');

    // Direct messages open dialogs. Only note and call expand inline.
    const actions = (html) => [...html.matchAll(/<button [^>]*id="composer-(\w+)"[^>]*>/g)]
      .map(m => [m[1], !/ disabled=""/.test(m[0])]);
    const composer = (html) => {
      const from = html.indexOf('data-block="composer"');
      return from < 0 ? '' : html.slice(from, html.indexOf('</section>', from));
    };
    same(all.split('data-block="composer"').length - 1, 1, 'the page has one composer');
    same(actions(all), [['email', true], ['text', true], ['note', true], ['call', true]], 'messaging actions precede note and call controls');
    ok(!all.includes('>Reach out<') && !all.includes('>Log a note</h2>') && !all.includes('>For the call<'), 'and the three blocks it took the place of are gone');
    const c = composer(all);
    for (const words of ['What happened?', 'Save note', 'New email', 'New text', 'Add note', 'rings my phone', 'Call script', 'FAQ']) {
      ok(c.includes(words), `the composer holds "${words}"`);
    }
    for (const channel of ['email', 'text']) {
      ok(c.includes('id="composer-' + channel + '" type="button" aria-haspopup="dialog"'), channel + ' opens directly');
      ok(!c.includes('composer-panel-' + channel), channel + ' needs no intermediate panel');
    }
    ok(c.includes('id="composer-note" aria-expanded="true"'), 'legacy top composer starts on Note');
    ok(c.includes('id="composer-panel-call" role="region" aria-labelledby="composer-call" hidden=""'), 'call controls remain mounted');
    const textOff = page({ textsOn: false });
    same(actions(textOff), [['email', true], ['text', false], ['note', true], ['call', true]], 'unapproved text line is disabled');
    ok(composer(textOff).includes('Texts start when the phone company approves'), 'explains disabled texting');
    same(actions(page({ line: null })), [['email', true], ['note', true], ['call', true]], 'a charity with no line has no text action');
    const missing = page({customer:sponsor([], {website_phone:null})});
    same(actions(missing).slice(0, 2), [['email', false], ['text', false]], 'no recipient disables both actions');
    ok(composer(missing).includes('Add an email address') && composer(missing).includes('Add a US phone number'), 'missing details have next steps');
    ok(!composer(page({ line: null })).includes('Texts start'), 'and says nothing of texts');
    ok(!history(all).includes('btn-ghost') && c.includes('btn-ghost'), 'the call script and the FAQ are in the composer, not in History');

    // Carriage 5, the page as it is for everyone: History runs down to its
    // newest line and the composer rests at the foot. The pages drawn above
    // and below ask for the page as it was (`?foot=0`), which a device may
    // still have, so both are checked.
    {
      const foot = page({ query: '' });
      same(page({ query: '?foot=1' }), foot, 'a sponsor’s page with nothing asked in its address is the page `?foot=1` asks for');
      keep('sponsor-page-foot.html', foot);
      const f = (words) => foot.indexOf(words);
      ok(f('>History</h2>') > f('data-region="conversation"') && f('data-block="composer"') > f('>History</h2>') && f('data-block="composer"') < f('data-region="details"'), 'for everyone, the composer comes after History, in the conversation');
      same(foot.split('data-block="composer"').length - 1, 1, 'and is still drawn once');
      ok(/data-part="foot-composer" class="[^"]*sticky above-tabs/.test(foot), 'it sticks to the foot of the screen, over the tab bar');
      ok(f('data-part="foot"') > f('data-block="composer"') && f('data-part="foot"') < f('data-region="details"'), 'and the mark the page opens at is under it');
      ok(/data-part="foot" aria-hidden="true" class="rests-above-tabs !mt-0"/.test(foot), 'the mark stops where the composer sticks, with no gap of its own: at rest the composer is as close to the tab bar as when stuck');
      ok(/data-part="title"[^>]*>Harlow Example Foundation</.test(composer(foot)), 'the composer names the sponsor, whose header has scrolled away');
      ok(composer(foot).includes('id="composer-note" aria-expanded="false"') &&
        composer(foot).includes('id="composer-call" aria-expanded="false"'), 'sticky composer starts compact with direct messaging actions');
      const times = [...history(foot).matchAll(/<time dateTime="([^"]*)"/g)].map((m) => m[1]);
      ok(times.length > 2 && times.every((t, i) => i === 0 || times[i - 1] <= t), 'History is oldest first, its newest line at the foot');
      ok(/data-region="details" class="min-w-0 space-y-4 hidden lg:block lg:sticky/.test(foot), 'beside it, on a computer, the details stay in view');
      // The app's top bar sticks to the top of the window too: the panel
      // rests under it, not 8 points from the top with its head behind it.
      const detailsClass = /data-region="details" class="([^"]*)"/.exec(foot)?.[1] ?? '';
      ok(detailsClass.includes('lg:top-[calc(var(--top-bar-height,0px)_+_0.5rem)]') && !/lg:top-\d/.test(detailsClass), 'and rest under the app’s top bar, not behind it');
      ok(detailsClass.includes('lg:max-h-[calc(100dvh_-_var(--top-bar-height,0px)_-_5.5rem)]') && detailsClass.includes('lg:overflow-y-auto'), 'no taller than the room between the top bar and the tab bar, scrolling on their own');
      ok(!all.includes('data-part="foot-composer"') && !all.includes('data-part="fold"') && !all.includes('data-part="title"') && !all.includes('lg:sticky'), 'where `?foot=0` is asked, none of this is on the page');
      const offAgain = page({ query: '?foot=0' });
      ok(!offAgain.includes('data-part="foot-composer"'), '`?foot=0` asks for the page as it was');
      const archivedFoot = page({ customer: sponsor([dana], { archived_at: at(1), archived_by: REP }), query: '' });
      ok(!archivedFoot.includes('data-block="composer"') && archivedFoot.includes('data-part="foot"') && archivedFoot.includes('>History</h2>'), 'an archived sponsor has its History and the mark, and no composer');
    }

    // Carriage 4: two regions, the conversation and the details, and every
    // block drawn once in one or the other.
    {
      // The same page with a follow-up open, so the Follow-ups card is drawn.
      const all = page({ followUps: followUps.filter((f) => f.status !== 'done').slice(0, 1) });
      const at2 = (html, words) => html.indexOf(words);
      const conv = at2(all, 'data-region="conversation"');
      const det = at2(all, 'data-region="details"');
      ok(conv > 0 && det > conv, 'the page has a conversation region and then a details region');
      same(all.split('data-region="').length - 1, 2, 'and no other');
      keep('sponsor-page-follow-up.html', all);
      const blocks = { composer: 'data-block="composer"', History: '>History</h2>', 'Follow-ups': '>Follow-ups</h2>', People: '>People (', 'Record a donation': ' Record a donation</button>', Donations: '>Donations</h2>' };
      for (const [name, words] of Object.entries(blocks)) {
        same(all.split(words).length - 1, 1, `${name} is drawn once`);
        const where = at2(all, words);
        const inConversation = where > conv && where < det;
        same(inConversation, name === 'composer' || name === 'History', `${name} is in the ${name === 'composer' || name === 'History' ? 'conversation' : 'details'} region`);
      }
      ok(at2(all, '>Follow-ups</h2>') < at2(all, '>People ('), 'what is due comes first in the details: Follow-ups, then People');
      // The facts that are not the conversation head the details panel, and
      // the header is the sponsor's name and how to reach them, no more.
      same(all.split('>Last tried<').length - 1, 1, '"Last tried" is said once on the page');
      ok(at2(all, '>Last tried<') > det && at2(all, '>Last answered<') > det, 'and it and "Last answered" are in the details panel');
      ok(at2(all, '>Last contacted<') > det && all.includes('How these dates work'), 'the Ledger date sits with the History dates and an explanation');
      ok(all.includes('no date recorded') && !all.includes('Never contacted'), 'a missing Ledger date says nothing about whether the sponsor replied');
      const dated = page({ customer: sponsor([dana], { last_contacted_at: at(7) }) });
      ok(dated.includes(at(7)) && dated.includes('7 days ago'), 'a newer call in History cannot replace the recorded Ledger date');
      ok(at2(all, 'data-block="overview"') > det && at2(all, 'data-block="overview"') < at2(all, '>Follow-ups</h2>'), 'the panel starts with what the app knows of the sponsor');
      const header = all.slice(at2(all, '<header'), at2(all, '</header>'));
      ok(header.includes('Harlow Example Foundation') && header.includes('dana@example.com'), 'the header names the sponsor and how to reach them');
      ok(!header.includes('Giving to date') && !header.includes('Archive') && at2(all, 'Giving to date') > det && at2(all, 'Archive &amp; leave note') > det, 'and what they have given, and Archive, are in the panel');
      ok(!history(all).includes('>Last tried<') && history(all).includes('>All '), 'History keeps its chips and no longer repeats the two facts');
      // Narrow screens show one side at a time, the conversation first.
      const sw = all.slice(at2(all, 'data-block="switch"'), conv);
      same([...sw.matchAll(/data-side-button="(\w+)" aria-pressed="(\w+)"/g)].map((m) => [m[1], m[2]]), [['conversation', 'true'], ['details', 'false']], 'a switch offers Conversation and Details, and starts on Conversation');
      ok(/data-block="switch" class="[^"]*lg:hidden/.test(all), 'the switch is for narrow screens only');
      ok(/data-region="conversation" class="min-w-0 space-y-4 "/.test(all), 'the conversation shows at every width');
      ok(/data-region="details" class="min-w-0 space-y-4 hidden lg:block"/.test(all), 'the details wait behind the switch below a computer’s width, and show beside the conversation from it');
      ok(sw.includes('follow-up'), 'the Details button says how many follow-ups are open');
      const archived = page({ customer: sponsor([dana], { archived_at: at(1), archived_by: REP }) });
      ok(archived.indexOf('>History</h2>') > archived.indexOf('data-region="conversation"') && archived.indexOf('>Donations</h2>') > archived.indexOf('data-region="details"'), 'an archived sponsor keeps both regions: History in one, Donations in the other');
    }
  }
  same(lines(all).map((l) => l.label), ['Call', 'Email', 'Text in', 'Call', 'Email', 'Note'], 'the sponsor’s page draws History: six lines, newest first');
  same(moves(all), ['Call: Call again', 'Email: Write again', 'Text in: Reply'], 'the newest call, email and text each end in their next move, and the older ones in none');
  ok(tidy(all), 'each next move is a row of its own at the end of its line, holding one control');
  ok(LINK?.includes('min-h-11') && lines(all).filter(l => l.move).every(l => l.move.look === LINK), 'History actions are consistent, thumb-sized controls');
  ok(!history(all).includes('btn-primary') && all.includes('btn-primary'), 'none is drawn as one of the big buttons, which stay at the top of the page');
  same([moveOn(all, 'Write again').tag, moveOn(all, 'Write again').type, moveOn(all, 'Reply').tag, moveOn(all, 'Reply').type], ['button', 'button', 'button', 'button'], '"Write again" and "Reply" are buttons that open a window on this page and submit nothing');
  {
    const again = moveOn(all, 'Call again');
    same([again.tag, again.type, again.off, again.href], ['button', 'button', false, null], 'where the rep has proved a phone, "Call again" is a button that rings it, ready to press');
    same(again.title, 'Rings your phone, then connects the call from the charity’s number', 'and says so when pointed at');
  }
  ok(!all.includes('role="dialog"'), 'no window is open until a move is pressed');

  // A named typed call can be followed up by email, without substituting the primary.
  {
    const latest = note('discussion', {kind:'call', contact_id:PERSON_TWO, created_at:at(0)});
    const work = {customer:sponsor([dana, lee]), notes:[latest], calls:[], emails:[], texts:[]};
    same(moves(page(work)), ['Call: Email Lee'], 'the screenshot call offers an email to its own contact');
    same(moves(page({...work, customer:sponsor([dana])})), [], 'no fallback when Lee has left');
    same(moves(page({...work, notes:[{...latest, contact_id:null}]})), [], 'no guessing for unnamed calls');
    same(moves(page({...work, customer:sponsor([dana, {...lee,email:null}])})), [], 'no email address, no shortcut');
    same(moves(page({...work, customer:sponsor([dana,lee],{archived_at:at(0)})})), [], 'archived calls offer no follow-up');
    const saved = [{id:'message',thread_id:'thread', customer_id:SPONSOR, sent_at:at(0), from_sponsor:true,
      from_email:lee.email, subject:'An introduction', snippet:'Thursday'}];
    const threads = [{id:'thread',charity_id:'ch',customer_id:SPONSOR,contact_id:PERSON_TWO,user_id:REP}];
    const incoming = {...work,notes:[],saved,threads};
    const parent = {...saved[0], direction:'in', rfc_message_id:'<parent@mail.example>'};
    const threaded = {...incoming, saved:[parent]};
    same(moves(page(threaded)), ['Gmail: Reply to Lee'], 'a saved internet message offers a reply');
    same(moves(page({...threaded,notes:[note('later',{kind:'note',created_at:at(1)})]})), ['Gmail: Reply to Lee'], 'a later note does not hide a reply');
    same(moves(page({...threaded,customer:sponsor([dana,lee],{archived_at:at(0)})})), [], 'archived sponsors cannot receive replies');
    same(moves(page({...threaded,saved:[{...parent,rfc_message_id:'<id@mail.example>\r\nOther: x'}]})), ['Gmail: Email Lee'], 'unsafe IDs never offer a reply');
    same(moves(page(incoming)), ['Gmail: Email Lee'], 'saved incoming mail offers a fresh email to a matching contact');
    same(moves(page({...incoming,customer:sponsor([dana,{...lee,email:'changed@example.test'}])})), [], 'changed address suppresses action');
    same(moves(page({...incoming,customer:sponsor([{...dana,email:lee.email},lee])})), [], 'shared address is ambiguous');
    same(moves(page({...incoming,threads:[{...threads[0],charity_id:'other'}]})), [], 'mismatched charity suppresses action');
  }

  // Who rings: the rep's own dialer where the line cannot.
  {
    const own = page({ repPhone: null });
    same(moves(own), ['Call: Call again', 'Email: Write again', 'Text in: Reply'], 'a rep with no proved phone is offered the same moves');
    const again = moveOn(own, 'Call again');
    same([again.tag, again.href, again.look], ['a', 'tel:(555) 301-0177', LINK], 'and "Call again" is a link that opens their own dialer on the person’s number, drawn the same');
    ok(tidy(own), 'still one control on a row of its own');

    const noLine = page({ line: null });
    same(moves(noLine), ['Call: Call again', 'Email: Write again'], 'a charity with no line: the text still shows in History and offers no "Reply"');
    same(moveOn(noLine, 'Call again').tag, 'a', 'and "Call again" opens the rep’s dialer');
    ok(lines(noLine).some((l) => l.label === 'Text in') && tidy(noLine), 'with no empty row left where "Reply" would be');

    const abroad = page({ customer: sponsor([somebody(PERSON, { phone: '+44 20 7946 0000' })]) });
    same(moveOn(abroad, 'Call again')?.href, 'tel:+44 20 7946 0000', 'a number the line cannot ring goes to the rep’s dialer, proved phone or not');
    same(moves(abroad), ['Call: Call again', 'Email: Write again'], 'and the text that came from another number than the one on file offers no "Reply"');
  }

  // The line's text switch.
  {
    const stopped = page({ texts: [textRow('stop', { body: 'STOP', keyword: 'stop', created_at: at(0) }), textIn] });
    same(moves(stopped), ['Email: Write again'], 'an opt-out displaces the older Reply and suppresses Call again');
    const actionsForText = html => /id="composer-text"[^>]*>/.test(html) && !/id="composer-text"[^>]* disabled=""/.test(html);
    const optOut = { phone_number:'+15553010177', opted_out_at:at(0) };
    const stop = textRow('no', {keyword:'stop', body:'STOP', created_at:at(0)});
    const optedOut = page({texts:[stop], permission:optOut});
    same(actionsForText(optedOut), false, 'recorded STOP disables New text');
    ok(optedOut.includes('Texting is paused'), 'explains why the action is unavailable');
    same(actionsForText(page({texts:[stop], permission:{...optOut, opted_out_at:null}})), true, 'a cleared opt-out makes the action available');
    same(actionsForText(page({customer:sponsor([somebody(PERSON, {phone:lee.phone})]), texts:[stop], permission:optOut})), true, 'does not block a different number');
    ok(stopped.includes('text in, asked to stop'), 'Last answered identifies the opt-out');
    const off = page({ textsOn: false });
    same(moves(off), ['Call: Call again', 'Email: Write again'], 'texts switched off on the line: no "Reply"');
    ok(lines(off).some((l) => l.label === 'Text in') && tidy(off), 'the text itself is still a line, with no empty row');
  }

  // A call that came in is called back only at the number it came from.
  {
    const missed = call('c-in', { direction: 'inbound', status: 'missed', rep_id: null, started_at: at(0, -3600) });
    const back = page({ calls: [missed, ...unanswered] });
    same(moves(back), ['Call in: Call back', 'Email: Write again', 'Text in: Reply'], 'a call nobody took offers "Call back", and the older calls out offer nothing');
    same([moveOn(back, 'Call back').tag, moveOn(back, 'Call back').look], ['button', LINK], 'drawn as "Call again" is');
    ok(tidy(back));

    const moved = page({ customer: sponsor([somebody(PERSON, { phone: '(555) 301-0199' })]), calls: [missed, ...unanswered] });
    same(moves(moved), ['Email: Write again'], 'where the number on file is another one, neither the call nor the text is answered from here');
    ok(tidy(moved), 'and no empty row is left on either line');

    // Nobody on file by that number, and the primary person has none of their own: the front door.
    const door = call('c-door', { direction: 'inbound', status: 'voicemail', rep_id: null, contact_id: null, other_number: '+15553010100', recording_seconds: 12, started_at: at(0, -1800) });
    const front = page({ customer: sponsor([somebody(PERSON, { phone: null })]), calls: [door], texts: [] });
    same(moves(front), ['Call in: Call back', 'Email: Write again'], 'a voicemail from the sponsor’s front door is called back there');
  }

  // What is on file for the person the line was with.
  {
    const bare = page({ customer: sponsor([somebody(PERSON, { email: null, phone: null })], { website_phone: null }) });
    same(lines(bare).length, 7, 'with no matching address the note and send remain separate');
    same(moves(bare), [], 'and is offered no move at all');
    ok(!history(bare).includes(ROW), 'with no empty row on any line');

    // The email went to Lee, who has an address; Dana, the primary, has none.
    const toLee = page({ customer: sponsor([somebody(PERSON, { email: null }), lee]), emails: [{ ...sent[0], to_email: lee.email }, sent[1]], notes: [sentNote(PERSON_TWO), typed] });
    same(moves(toLee), ['Call: Call again', 'Email: Write again', 'Text in: Reply'], '"Write again" goes by the address of the person the email was to, not the primary person’s');
    // A receipt has no email note. Its logged address still identifies the recipient.
    const receipt = [email('e-receipt', { subject: 'Your receipt R-0012', sent_at: at(1, 60), status: null }), ...sent];
    same(moves(page({ emails: receipt })).filter((m) => m.startsWith('Email')), ['Email: Write again'], 'a receipt addressed to Dana offers Write again to Dana');
    same(moves(page({ customer: sponsor([somebody(PERSON, { email: null }), lee]), emails: receipt })).filter((m) => m.startsWith('Email')), [], 'and nothing when the logged address is gone');

    const gone = page({
      notes: [sentNote(GONE), typed],
      calls: unanswered.map((c) => ({ ...c, contact_id: GONE })),
      texts: [textRow('t-gone', { contact_id: GONE })],
    });
    same(moves(gone), [], 'nothing is offered for a person who is no longer on the sponsor');
    ok(!history(gone).includes(ROW));
  }

  // An email that bounced, and a sponsor that is archived.
  {
    const bounced = page({ emails: [email('e-bounced', { subject: 'Payment instructions', sent_at: at(1, 30), status: 'bounced' }), ...sent] });
    same(moves(bounced), ['Call: Call again', 'Text in: Reply'], 'a bounce on top: no "Write again", on it or on the emails under it');
    ok(history(bounced).includes('Check the address before writing again.') && tidy(bounced));

    const failed = page({ emails: [{ ...sent[0], status: 'failed' }, sent[1]] });
    same(moves(failed), ['Call: Call again', 'Text in: Reply'], 'no Write again on failure or on older mail');
    ok(history(failed).includes('Not sent') && !history(failed).includes('Sent to dana@example.com'), 'a failed send never claims it was sent');
    ok(tidy(failed));
    const changed = page({ customer: sponsor([{ ...dana, email: 'new@example.com' }, lee]) });
    ok(!moves(changed).includes('Email: Write again'), 'a changed address disables Write again in History');

    const archived = page({ customer: sponsor([dana], { archived_at: at(0), archived_by: REP }) });
    same(lines(archived).length, 6, 'an archived sponsor keeps its History');
    same(moves(archived), [], 'and offers no next move');
    ok(!history(archived).includes(ROW));
  }

  same(warnings, [], 'React had nothing to say about any of these drawings');
}

// --- The activity digest email's links into Activity --------------------------------------

// The email is written by a function, which cannot ask the app's own
// `activityAddress`; it has a copy of the rule (`activityLink` in
// supabase/functions/_shared/activity_report.ts). This holds the two to the
// same answer, and reads the links off the email as it is written.
{
  const out5 = mkdtempSync(join(tmpdir(), 'timeline-check-'));
  const file5 = join(out5, 'report.mjs');
  await build({ entryPoints: [join(root, 'supabase/functions/_shared/activity_report.ts')], bundle: true, format: 'esm', platform: 'node', outfile: file5, logLevel: 'silent' });
  const report = await import(pathToFileURL(file5).href);
  rmSync(out5, { recursive: true, force: true });

  const SITE = 'https://charitytooling.com/#';
  same(report.activityLink('ch', OTHER_REP), SITE + tl.activityAddress({ rep: OTHER_REP }, 'ch'), 'the email’s link to one rep is the address the app itself makes for that rep in that charity');
  same(report.activityLink('ch'), SITE + tl.activityAddress({}, 'ch'), 'and its link to a charity is the app’s own for that charity');
  same(tl.activityFilters(new URLSearchParams(report.activityLink('ch', OTHER_REP).split('?')[1])), { rep: OTHER_REP, days: 7, outcome: 'all' }, 'which the Activity page reads as that rep, the last 7 days, any outcome');

  const data = {
    users: new Map([[REP, 'Rep One'], [OTHER_REP, 'Rep & Two']]),
    added: [], archived: [], contactedCustomers: [], sessions: [],
    events: [{ by: REP, at: at(0, -3600) }, { by: OTHER_REP, at: at(2) }],
    nowMs: NOW,
  };
  const email = (charities) => report.renderDigestHtml({ tables: report.computeMetrics(data), scopeLabel: 'made up', frequency: 'daily', generatedAtLabel: 'today', appWideTimeNote: false, charities });
  const hrefs = (h) => [...h.matchAll(/<a href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map((m) => [m[1].replace(/&amp;/g, '&'), m[2].replace(/&amp;/g, '&')]);

  const one = email([{ id: 'ch', name: 'Example Charity' }]);
  same(
    hrefs(one).sort(),
    [[report.activityLink('ch', REP), 'Rep One'], [report.activityLink('ch', OTHER_REP), 'Rep & Two']].sort(),
    'a digest over one charity: each name under "People contacted" opens that rep’s Activity there, and nothing else is a link',
  );
  same((one.match(/>Rep One</g) ?? []).length, 4, 'the name is in all four tables, and a link in the first alone');
  ok(one.includes('opens that person’s activity in the app') && !one.includes('Open Activity:'), 'the email says the names are links');

  const several = email([{ id: 'ch-a', name: 'Example Charity' }, { id: 'ch-b', name: 'Other & Sons Fund' }]);
  same(hrefs(several), [[report.activityLink('ch-a'), 'Example Charity'], [report.activityLink('ch-b'), 'Other & Sons Fund']], 'a digest over several charities: one line with a link for each charity, and the names stay plain');
  same((several.match(/Open Activity: /g) ?? []).length, 1, 'on one line');

  same([hrefs(email([])), hrefs(email(undefined))], [[], []], 'a digest over no charity, or one that is told of none, has no links');
  ok(!/<a href="[^"]*[<>]/.test(one + several) && several.includes('Other &amp; Sons Fund'), 'names and addresses are written safely into the email');
}

console.log(`timeline-check: ${checks} checks passed`);
