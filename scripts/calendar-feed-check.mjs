// Tries the calendar feed (to-do card #4, question 7) without a database and
// without a phone.
//
//   node scripts/calendar-feed-check.mjs
//
// It bundles supabase/functions/calendar-feed as it is, swaps the Supabase
// client for a small one that keeps its rows in memory, asks the function for
// a few addresses, and reads what comes back with a reader written here, on
// its own, from the iCalendar rules (RFC 5545). Every name, id and secret in
// here is made up.
//
// It proves the function's own logic and that the file is well formed. It
// cannot prove how Apple's or Google's calendar shows it: subscribing one
// phone does that.

import { build } from 'esbuild';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// --- Made-up fixtures ---------------------------------------------------------

const CHARITY = randomUUID();
const OTHER_CHARITY = randomUUID();
const REP = randomUUID();
const TEAMMATE = randomUUID();
const LEFT = randomUUID(); // deactivated
const TOKEN = 'a1'.repeat(32);
const TEAMMATE_TOKEN = 'b2'.repeat(32);
const LEFT_TOKEN = 'c3'.repeat(32);
const NOBODYS_TOKEN = 'd4'.repeat(32);

const sponsors = {
  harbor: { id: randomUUID(), display_name: 'Harbor Street Bakery' },
  // A comma, a semicolon and a backslash, which the format wants escaped.
  north: { id: randomUUID(), display_name: 'North; Field, Hardware \\ Supply' },
  // Long, and not all one byte a letter, to try the 75-byte fold.
  long: { id: randomUUID(), display_name: 'Société des Amis du Jardin Botanique et de la Bibliothèque Municipale de l’Arrondissement' },
};
const people = {
  dana: { id: randomUUID(), first_name: 'Dana', last_name: 'Okafor', email: 'dana@example.test', phone: '+15550100111', title: 'Owner' },
  // Saved with an email and no name: the feed must not fall back to the email.
  noname: { id: randomUUID(), first_name: null, last_name: null, email: 'someone@example.test', phone: null, title: null },
  remy: { id: randomUUID(), first_name: 'Rémy', last_name: 'Lefèvre', email: 'remy@example.test', phone: '+15550100122', title: 'Trésorier' },
};

const followUp = (o) => ({
  id: randomUUID(), charity_id: CHARITY, status: 'open', reason: null, contact_id: null, assigned_to: REP, due_time: null, ...o,
});
const F = {
  allDay: followUp({ customer_id: sponsors.harbor.id, contact_id: people.dana.id, due_date: '2026-12-09', reason: 'Ask about the spring auction, and the raffle; bring the\nsponsor sheet.' }),
  // 14:30 in New York in December is 19:30 UTC.
  timed: followUp({ customer_id: sponsors.north.id, due_date: '2026-12-10', due_time: '14:30:00', reason: 'Call back about the banner' }),
  // 09:00 in New York in July is 13:00 UTC: the summer offset.
  summer: followUp({ customer_id: sponsors.harbor.id, contact_id: people.noname.id, due_date: '2027-07-01', due_time: '09:00:00' }),
  done: followUp({ customer_id: sponsors.harbor.id, contact_id: people.dana.id, due_date: '2026-12-08', status: 'done', reason: 'Already done' }),
  snoozed: followUp({ customer_id: sponsors.long.id, contact_id: people.remy.id, due_date: '2026-12-31', status: 'snoozed', reason: 'Renewal' }),
  overdue: followUp({ customer_id: sponsors.harbor.id, due_date: '2026-11-20', reason: 'Thank-you note' }),
  teammates: followUp({ customer_id: sponsors.north.id, due_date: '2026-12-09', assigned_to: TEAMMATE, reason: 'A teammate’s own' }),
  nobodys: followUp({ customer_id: sponsors.north.id, due_date: '2026-12-09', assigned_to: null, reason: 'Belongs to nobody' }),
  elsewhere: followUp({ customer_id: sponsors.harbor.id, due_date: '2026-12-09', charity_id: OTHER_CHARITY, reason: 'Another charity' }),
};

// --- A Supabase client that keeps its rows in memory --------------------------

const db = {
  hasDueTime: true,
  down: null, // a table name the "database" refuses to read
  tables: {
    calendar_feeds: [
      { user_id: REP, charity_id: CHARITY, token: TOKEN },
      { user_id: TEAMMATE, charity_id: CHARITY, token: TEAMMATE_TOKEN },
      { user_id: LEFT, charity_id: CHARITY, token: LEFT_TOKEN },
    ],
    charity_members: [
      { charity_id: CHARITY, user_id: REP, deactivated_at: null },
      { charity_id: CHARITY, user_id: TEAMMATE, deactivated_at: null },
      { charity_id: CHARITY, user_id: LEFT, deactivated_at: '2026-12-01T00:00:00Z' },
    ],
    charities: [{ id: CHARITY, name: 'Riverbend Youth Fund', default_tz: 'America/New_York' }],
    follow_ups: Object.values(F),
    customers: Object.values(sponsors),
    customer_contacts: Object.values(people),
  },
};
const asked = []; // every select, to see what the function reads

class Query {
  constructor(name) { this.name = name; this.filters = []; }
  select(cols) { this.cols = cols; asked.push([this.name, cols]); return this; }
  eq(c, v) { this.filters.push((r) => r[c] != null && r[c] === v); return this; }
  is(c, v) { this.filters.push((r) => (r[c] ?? null) === v); return this; }
  in(c, vs) { this.filters.push((r) => r[c] != null && vs.includes(r[c])); return this; }
  order(c) { this.sort = c; return this; }
  limit(n) { this.max = n; return this; }
  maybeSingle() { this.one = true; return this; }
  then(resolve, reject) { return Promise.resolve(this.run()).then(resolve, reject); }
  run() {
    if (db.down === this.name) return { data: null, error: { message: 'connection refused' } };
    if (this.name === 'follow_ups' && /\bdue_time\b/.test(this.cols) && !db.hasDueTime) {
      return { data: null, error: { code: '42703', message: 'column follow_ups.due_time does not exist' } };
    }
    let out = db.tables[this.name].filter((r) => this.filters.every((f) => f(r)));
    if (this.sort) out = [...out].sort((a, b) => (a[this.sort] < b[this.sort] ? -1 : a[this.sort] > b[this.sort] ? 1 : 0));
    if (this.max != null) out = out.slice(0, this.max);
    // Only the columns asked for come back, as the API does it.
    out = out.map((r) => pick(this.name, r, this.cols));
    if (this.one) return out.length > 1 ? { data: null, error: { message: 'more than one row' } } : { data: out[0] ?? null, error: null };
    return { data: out, error: null };
  }
}

function pick(name, row, cols) {
  const out = {};
  for (const part of cols.split(/,\s*(?![^()]*\))/)) {
    const embed = /^(\w+):(\w+)\(([^)]*)\)$/.exec(part.trim());
    if (!embed) {
      const c = part.trim();
      if (c === 'due_time' && !db.hasDueTime) continue;
      out[c] = row[c];
      continue;
    }
    const [, alias, table, inner] = embed;
    const key = table === 'customers' ? 'customer_id' : 'contact_id';
    const other = db.tables[table].find((x) => x.id === row[key]);
    out[alias] = other ? pick(table, other, inner) : null;
  }
  return out;
}

globalThis.__fakeSupabase = { createClient: () => ({ from: (name) => new Query(name) }) };

// --- Load the function as it is -----------------------------------------------

let handler;
globalThis.Deno = {
  env: { get: (k) => ({ SUPABASE_URL: 'https://project.example.test', SUPABASE_ANON_KEY: 'anon-made-up', SUPABASE_SERVICE_ROLE_KEY: 'service-made-up' })[k] },
  serve: (h) => { handler = h; },
};
const logged = [];
console.error = (...a) => logged.push(a.join(' '));

const out = mkdtempSync(join(tmpdir(), 'calendar-feed-check-'));
const file = join(out, 'calendar-feed.mjs');
await build({
  entryPoints: [join(root, 'supabase/functions/calendar-feed/index.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: file,
  logLevel: 'silent',
  plugins: [{
    name: 'fake-supabase',
    setup(b) {
      b.onResolve({ filter: /^npm:@supabase\/supabase-js/ }, () => ({ path: 'fake', namespace: 'fake' }));
      b.onLoad({ filter: /.*/, namespace: 'fake' }, () => ({
        contents: 'export const createClient = (...a) => globalThis.__fakeSupabase.createClient(...a);',
      }));
    },
  }],
});
await import(pathToFileURL(file).href);
const sharedFile = join(out, 'calendar_feed.mjs');
await build({ entryPoints: [join(root, 'supabase/functions/_shared/calendar_feed.ts')], bundle: true, format: 'esm', platform: 'node', outfile: sharedFile, logLevel: 'silent' });
const shared = await import(pathToFileURL(sharedFile).href);
rmSync(out, { recursive: true, force: true });

const BASE = 'https://project.example.test/functions/v1/calendar-feed';
async function get(path, method = 'GET') {
  const res = await handler(new Request(`${BASE}${path}`, { method }));
  return { status: res.status, type: res.headers.get('content-type'), cache: res.headers.get('cache-control'), body: await res.text() };
}

// --- A reader for the file, written from the rules and not from the code ------

// Checks the shape rules a calendar app relies on, and returns the calendar's
// own properties and its events with their values unescaped.
function readCalendar(raw) {
  assert.ok(raw.endsWith('\r\n'), 'the file ends with a line break');
  assert.ok(!/[^\r]\n/.test(raw) && !/\r(?!\n)/.test(raw), 'every line break is CR LF');
  const physical = raw.slice(0, -2).split('\r\n');
  for (const l of physical) {
    assert.ok(Buffer.byteLength(l, 'utf8') <= 75, `no line over 75 bytes: ${l}`);
    assert.ok(l.length > 0, 'no empty line');
    // A cut in the middle of a character would not read back as the same text.
    assert.equal(Buffer.from(l, 'utf8').toString('utf8'), l);
    assert.ok(!l.includes('�'), 'no broken character');
  }
  // Unfold: a line that starts with a space continues the one before.
  const lines = [];
  for (const l of physical) {
    if (l.startsWith(' ') || l.startsWith('\t')) {
      assert.ok(lines.length > 0, 'a continuation has a line to continue');
      lines[lines.length - 1] += l.slice(1);
    } else lines.push(l);
  }
  // A text value, read one character at a time. A backslash is always the
  // first half of \\ \; \, or \n, and a comma or semicolon never stands bare.
  const unescape = (v, l) => {
    let s = '';
    for (let i = 0; i < v.length; i += 1) {
      const c = v[i];
      if (c === '\\') {
        const next = v[(i += 1)];
        assert.ok(next !== undefined && '\\;,nN'.includes(next), `no stray backslash: ${l}`);
        s += next === 'n' || next === 'N' ? '\n' : next;
      } else {
        assert.ok(c !== ';' && c !== ',', `text is escaped: ${l}`);
        s += c;
      }
    }
    return s;
  };
  const TEXT = new Set(['SUMMARY', 'DESCRIPTION', 'NAME', 'X-WR-CALNAME', 'X-WR-CALDESC']);
  const parse = (l) => {
    const m = /^([A-Z0-9-]+)((?:;[A-Z0-9-]+=[^;:]+)*):(.*)$/s.exec(l);
    assert.ok(m, `a line is NAME;PARAMS:VALUE: ${l}`);
    const [, name, params, value] = m;
    return { name, params: params.slice(1), value: TEXT.has(name) ? unescape(value, l) : value };
  };

  assert.equal(lines[0], 'BEGIN:VCALENDAR');
  assert.equal(lines[lines.length - 1], 'END:VCALENDAR');
  const cal = {};
  const events = [];
  let cur = null;
  for (const l of lines.slice(1, -1)) {
    if (l === 'BEGIN:VEVENT') { assert.equal(cur, null, 'events do not nest'); cur = {}; continue; }
    if (l === 'END:VEVENT') { assert.ok(cur, 'END has its BEGIN'); events.push(cur); cur = null; continue; }
    assert.ok(!/^(BEGIN|END):/.test(l), `nothing but events inside: ${l}`);
    const p = parse(l);
    const target = cur ?? cal;
    assert.ok(!(p.name in target), `${p.name} appears once`);
    target[p.name] = p;
  }
  assert.equal(cur, null, 'every event is closed');

  assert.equal(cal.VERSION?.value, '2.0');
  assert.ok(cal.PRODID?.value, 'PRODID is there');
  const DATE = /^\d{8}$/;
  const UTC = /^\d{8}T\d{6}Z$/;
  const uids = new Set();
  for (const e of events) {
    for (const need of ['UID', 'DTSTAMP', 'DTSTART', 'DTEND', 'SUMMARY']) assert.ok(e[need], `an event has ${need}`);
    assert.match(e.DTSTAMP.value, UTC);
    assert.ok(!uids.has(e.UID.value), 'no two events share an id');
    uids.add(e.UID.value);
    if (e.DTSTART.params === 'VALUE=DATE') {
      assert.match(e.DTSTART.value, DATE);
      assert.equal(e.DTEND.params, 'VALUE=DATE');
      assert.match(e.DTEND.value, DATE);
    } else {
      assert.equal(e.DTSTART.params, '');
      assert.match(e.DTSTART.value, UTC);
      assert.match(e.DTEND.value, UTC);
    }
    assert.ok(e.DTEND.value > e.DTSTART.value, 'an event ends after it starts');
  }
  return { cal, events, byId: (id) => events.find((e) => e.UID.value === `follow-up-${id}@charitytooling.com`) };
}

// --- The checks ---------------------------------------------------------------

const checks = [];
const check = (name, fn) => checks.push([name, fn]);

check('an address in use answers with a calendar file, kept by nobody in between', async () => {
  const r = await get(`/${TOKEN}.ics`);
  assert.equal(r.status, 200);
  assert.equal(r.type, 'text/calendar; charset=utf-8');
  assert.match(r.cache, /no-store/);
  const { cal } = readCalendar(r.body);
  assert.equal(cal['X-WR-CALNAME'].value, 'Follow-ups, Riverbend Youth Fund');
});

check('it holds the rep’s own open and snoozed follow-ups in that charity, and nothing else', async () => {
  const { events, byId } = readCalendar((await get(`/${TOKEN}.ics`)).body);
  for (const k of ['allDay', 'timed', 'summer', 'snoozed', 'overdue']) assert.ok(byId(F[k].id), `${k} is there`);
  for (const k of ['done', 'teammates', 'nobodys', 'elsewhere']) assert.equal(byId(F[k].id), undefined, `${k} is left out`);
  assert.equal(events.length, 5);
});

check('a follow-up with no time is an all-day event that does not mark the rep busy', async () => {
  const e = readCalendar((await get(`/${TOKEN}.ics`)).body).byId(F.allDay.id);
  assert.equal(e.DTSTART.value, '20261209');
  assert.equal(e.DTEND.value, '20261210');
  assert.equal(e.TRANSP.value, 'TRANSPARENT');
});

check('the title is the person and the sponsor; the reason and a link back are in the description', async () => {
  const e = readCalendar((await get(`/${TOKEN}.ics`)).body).byId(F.allDay.id);
  assert.equal(e.SUMMARY.value, 'Follow up: Dana Okafor at Harbor Street Bakery');
  const link = `https://charitytooling.com/#/contact/${sponsors.harbor.id}`;
  assert.equal(e.DESCRIPTION.value, `Ask about the spring auction, and the raffle; bring the\nsponsor sheet.\n\nOpen in CharityTooling: ${link}`);
  assert.equal(e.URL.value, link);
});

check('a scheduled Meet is not duplicated in the calendar subscription', async () => {
  F.timed.google_meeting_id = 'made-up-meeting';
  try {
    const { events } = readCalendar((await get(`/${TOKEN}.ics`)).body);
    assert.equal(events.length, 4);
    assert.ok(events.every((e) => !e.UID.value.includes(F.timed.id)));
  } finally { delete F.timed.google_meeting_id; }
});

check('a follow-up with a time is an event at that time in the charity’s zone, winter and summer', async () => {
  const { byId } = readCalendar((await get(`/${TOKEN}.ics`)).body);
  const winter = byId(F.timed.id);
  assert.equal(winter.DTSTART.value, '20261210T193000Z');
  assert.equal(winter.DTEND.value, '20261210T200000Z');
  assert.equal(winter.TRANSP, undefined);
  assert.equal(byId(F.summer.id).DTSTART.value, '20270701T130000Z');
});

check('a follow-up with no person leads with the sponsor, with its punctuation intact', async () => {
  const e = readCalendar((await get(`/${TOKEN}.ics`)).body).byId(F.timed.id);
  assert.equal(e.SUMMARY.value, 'Follow up: North; Field, Hardware \\ Supply');
});

check('a long title with accents folds and reads back whole', async () => {
  const e = readCalendar((await get(`/${TOKEN}.ics`)).body).byId(F.snoozed.id);
  assert.equal(e.SUMMARY.value, `Follow up: Rémy Lefèvre at ${sponsors.long.display_name}`);
});

check('no phone number, email address or job title is in the file, or asked of the database', async () => {
  asked.length = 0;
  const body = (await get(`/${TOKEN}.ics`)).body.replace(/\r\n[ \t]/g, '');
  for (const p of Object.values(people)) {
    for (const secret of [p.email, p.phone, p.title]) if (secret) assert.ok(!body.includes(secret), `${secret} is not in the file`);
  }
  assert.ok(!body.includes('@example.test'));
  assert.ok(!body.includes(TOKEN), 'the secret is not in the file');
  // A person saved with only an email is not named by it.
  assert.equal(readCalendar((await get(`/${TOKEN}.ics`)).body).byId(F.summer.id).SUMMARY.value, 'Follow up: Harbor Street Bakery');
  for (const [, cols] of asked) assert.ok(!/email|phone|title/.test(cols), `not asked for: ${cols}`);
});

check('the same follow-up keeps its id when it moves to another day', async () => {
  const before = readCalendar((await get(`/${TOKEN}.ics`)).body).byId(F.allDay.id);
  F.allDay.due_date = '2026-12-15';
  const after = readCalendar((await get(`/${TOKEN}.ics`)).body);
  assert.equal(after.byId(F.allDay.id).UID.value, before.UID.value);
  assert.equal(after.byId(F.allDay.id).DTSTART.value, '20261215');
  assert.equal(after.events.length, 5);
  F.allDay.due_date = '2026-12-09';
});

check('a follow-up marked done drops out', async () => {
  F.overdue.status = 'done';
  const after = readCalendar((await get(`/${TOKEN}.ics`)).body);
  assert.equal(after.byId(F.overdue.id), undefined);
  assert.equal(after.events.length, 4);
  F.overdue.status = 'open';
});

check('on a database with no time column every follow-up is all-day', async () => {
  db.hasDueTime = false;
  const { events, byId } = readCalendar((await get(`/${TOKEN}.ics`)).body);
  assert.equal(events.length, 5);
  assert.equal(byId(F.timed.id).DTSTART.params, 'VALUE=DATE');
  assert.equal(byId(F.timed.id).DTSTART.value, '20261210');
  db.hasDueTime = true;
});

check('a teammate’s address shows the teammate’s own, not the rep’s', async () => {
  const { events, byId } = readCalendar((await get(`/${TEAMMATE_TOKEN}.ics`)).body);
  assert.equal(events.length, 1);
  assert.ok(byId(F.teammates.id));
});

check('a deactivated member’s address, and one that is nobody’s, answer the same empty calendar', async () => {
  // Their follow-ups are still theirs in the database.
  db.tables.follow_ups.push(followUp({ customer_id: sponsors.harbor.id, due_date: '2026-12-09', assigned_to: LEFT, reason: 'Left behind' }));
  const left = await get(`/${LEFT_TOKEN}.ics`);
  const nobody = await get(`/${NOBODYS_TOKEN}.ics`);
  assert.equal(left.status, 200);
  assert.equal(readCalendar(left.body).events.length, 0);
  assert.equal(left.body, nobody.body);
  assert.ok(!left.body.includes('Riverbend'), 'it does not name the charity');
});

check('a member removed from the charity gets the empty calendar too', async () => {
  const kept = db.tables.charity_members;
  db.tables.charity_members = kept.filter((m) => m.user_id !== REP);
  assert.equal(readCalendar((await get(`/${TOKEN}.ics`)).body).events.length, 0);
  db.tables.charity_members = kept;
});

check('a replaced secret stops working at once', async () => {
  const row = db.tables.calendar_feeds.find((f) => f.user_id === REP);
  row.token = 'e5'.repeat(32);
  assert.equal(readCalendar((await get(`/${TOKEN}.ics`)).body).events.length, 0);
  assert.equal(readCalendar((await get(`/${'e5'.repeat(32)}.ics`)).body).events.length, 5);
  row.token = TOKEN;
});

check('the secret is also read from ?t=, and without .ics', async () => {
  assert.equal(readCalendar((await get(`?t=${TOKEN}`)).body).events.length, 5);
  assert.equal(readCalendar((await get(`/${TOKEN}`)).body).events.length, 5);
});

check('an address of the wrong shape is not found, and reads nothing', async () => {
  asked.length = 0;
  for (const path of ['', '/', '/abc.ics', `/${TOKEN.toUpperCase()}.ics`, `/${TOKEN}0.ics`, '?t=', `?t=${TOKEN.slice(1)}`, `/${TOKEN}%27%20or%201=1.ics`]) {
    const r = await get(path);
    assert.equal(r.status, 404, path);
    assert.equal(r.body, 'not-found');
  }
  assert.equal(asked.length, 0);
});

check('only GET and HEAD are answered, and HEAD has no body', async () => {
  assert.equal((await get(`/${TOKEN}.ics`, 'POST')).status, 405);
  assert.equal((await get(`/${TOKEN}.ics`, 'DELETE')).status, 405);
  const head = await get(`/${TOKEN}.ics`, 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
});

check('when the database cannot answer, the phone is told to try later and nothing is emptied', async () => {
  for (const t of ['calendar_feeds', 'charity_members', 'charities', 'follow_ups']) {
    db.down = t;
    const r = await get(`/${TOKEN}.ics`);
    assert.equal(r.status, 503, t);
    assert.ok(!r.body.includes('VCALENDAR'));
  }
  db.down = null;
  for (const line of logged) assert.ok(!line.includes(TOKEN), 'the secret is not logged');
});

check('local times turn into the right instant, on the days the clocks change too', () => {
  const at = (...a) => shared.zonedToUtc(...a)?.toISOString();
  assert.equal(at(2026, 12, 10, 14, 30, 'America/New_York'), '2026-12-10T19:30:00.000Z');
  assert.equal(at(2027, 7, 1, 9, 0, 'America/Los_Angeles'), '2027-07-01T16:00:00.000Z');
  assert.equal(at(2027, 3, 14, 9, 0, 'America/New_York'), '2027-03-14T13:00:00.000Z'); // clocks went forward at 2am
  assert.equal(at(2027, 11, 7, 9, 0, 'America/New_York'), '2027-11-07T14:00:00.000Z'); // clocks went back at 2am
  assert.equal(at(2027, 1, 1, 0, 15, 'Asia/Kolkata'), '2026-12-31T18:45:00.000Z'); // the day before, in UTC
  assert.equal(at(2026, 12, 10, 14, 30, 'UTC'), '2026-12-10T14:30:00.000Z');
  assert.equal(shared.zonedToUtc(2026, 12, 10, 14, 30, 'Not/AZone'), null);
});

check('a time zone the runtime does not know gives the clock time as written', () => {
  const body = shared.buildCalendar({
    charityName: 'Riverbend Youth Fund', tz: 'Not/AZone', now: new Date('2026-12-07T12:00:00Z'), appBase: 'https://charitytooling.com',
    rows: [{ id: 'x', due_date: '2026-12-10', due_time: '14:30', reason: null, customer_id: 'c', person: null, sponsor: 'Harbor Street Bakery' }],
  });
  assert.match(body, /\r\nDTSTART:20261210T143000\r\n/);
  assert.match(body, /\r\nDTEND:20261210T150000\r\n/);
});

check('the last day of a month and of a year end on the first of the next', () => {
  const body = shared.buildCalendar({
    charityName: 'Riverbend Youth Fund', tz: 'America/New_York', now: new Date('2026-12-07T12:00:00Z'), appBase: 'https://charitytooling.com',
    rows: [
      { id: 'a', due_date: '2026-12-31', reason: null, customer_id: 'c', person: null, sponsor: 'S' },
      { id: 'b', due_date: '2028-02-29', reason: null, customer_id: 'c', person: null, sponsor: 'S' },
    ],
  });
  const { events } = readCalendar(body);
  assert.deepEqual(events.map((e) => [e.DTSTART.value, e.DTEND.value]), [['20261231', '20270101'], ['20280229', '20280301']]);
  assert.equal(events[0].DTSTAMP.value, '20261207T120000Z');
});

let failed = 0;
for (const [name, fn] of checks) {
  try {
    await fn();
    console.log(`ok    ${name}`);
  } catch (err) {
    failed += 1;
    console.log(`FAIL  ${name}\n      ${err.message}`);
  }
}
console.log(failed ? `\n${failed} of ${checks.length} checks failed.` : `\nAll ${checks.length} checks pass.`);

// One file to look at, or to hand to another reader: `--print`.
if (process.argv.includes('--print')) process.stdout.write('\n' + (await get(`/${TOKEN}.ics`)).body);
process.exit(failed ? 1 : 0);
