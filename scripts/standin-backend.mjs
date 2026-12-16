// A stand-in for the backend, for opening the built site on this Mac with
// nothing live. It serves the files in dist/ and answers the Supabase paths
// the app calls (auth, REST, functions) from made-up rows held in memory.
// Written for card #18, to open Search in the iPhone simulator's Safari: an
// app in the simulator reaches a server on this Mac at localhost.
//
//   VITE_SUPABASE_URL=http://localhost:4318 VITE_SUPABASE_ANON_KEY=standin npm run build
//   node scripts/standin-backend.mjs
//   xcrun simctl openurl <udid> "http://localhost:4318/standin"
//
// /standin signs the browser in as a made-up rep of a made-up charity, with
// nothing typed, and lands on Search (?to=/ledger for another page). Every
// organization, the charity and the account are invented here. Nothing is
// read from or written to a real database. Search, its filters, the sheet
// and swipe to add are answered properly; other pages get empty lists.
//
// For checks:
//   LEDGER=3000          the made-up charity starts with that many sponsors in its ledger, for the Ledger page (/standin?to=/ledger)
//   NOTES=14             every one of those sponsors has that many made-up notes in its History (14 for a page that scrolls, 130 for "Show earlier")
//   BEAT=1               the page calls home once a second, so a page that died shows in /standin/stats
//   /standin?robot=1     the page then uses Search by itself (types, scrolls, swipes a row) and says how far it got
//   /standin?to=/me&faq=14   the made-up charity has that many FAQ questions (14 unless told; 0 to 20), for the FAQ dialog on My activity or on a sponsor's page
//   /standin?role=admin  the made-up rep is an admin of the charity (the FAQ then offers Reorder, Edit and Delete); role=rep puts it back
//   /standin?super=1     the made-up account is a super admin, for the pages only a super admin sees (Admin's Users, a line's Phone line card); Admin, Users lists it and one made-up teammate, and Test sign-ins has no device waiting (super=0 puts it back)
//   /standin?hold=1      in Safari the page stays put, to be added to the Home Screen; opened from there it signs the installed app in, which keeps its own storage
//   /standin?probe=1     every touch, tap, focus and move of the screen is written to this log and kept at /standin/probe/log, and a line at the top of the page shows where the screen stands (probe=0 ends it); also where a press fell against an open dialog, a key that is not a letter, and a dialog coming and going
//   /standin?calls=1     the made-up charity has a made-up phone line and the rep a proved phone, so Call on a sponsor's page opens the call screen; nothing is dialed, the call's row says "ringing" until "My phone is not ringing" ends it (calls=0 takes the line away)
//   /standin?calls=1&live=1   as calls=1, and the line has live words switched on: Call on a sponsor's page rings for three seconds, dials for three, is answered, and then made-up words arrive on the call screen, one phrase every two and a half seconds, both sides; a little after the last one the call ends with no transcript, so the sponsor's History offers "Read the live words". Nothing is dialed and nothing is heard. (live=0, or calls=1 alone, takes the switch's column away, as before the migration)
//   /standin?role=admin&logo=1&to=/admin/charities/00000000-0000-4000-8000-0000000000c1   the made-up charity's row has the column for a receipt logo, so Settings on its admin page shows the logo's box; files go to a bucket held in memory that follows the real one's rules (an admin, the charity's own folder, a JPEG of at most 512 KB), and /standin/storage lists what it holds (logo=0 takes the column away, as before the migration)
//   /standin/stress      a page with none of the app's code: thirty seconds of busy plain JavaScript (?m=dom for rows)
//   /standin/stats       counts: calls to search_bmf, rows added to the ledger, heartbeats, finished robot passes
//
// The app's service worker keeps its own copy of the page. After a rebuild,
// use another PORT (and the same number in VITE_SUPABASE_URL), or the
// simulator shows the old build.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT ?? 4318);
const ORGS = Number(process.env.ORGS ?? 60000);
const LATENCY_MS = Number(process.env.LATENCY_MS ?? 120);
const DIST = path.resolve(process.env.DIST ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist'));
const QUIET = process.env.QUIET === '1';
const LEDGER = Number(process.env.LEDGER ?? 0);
const NOTES = Number(process.env.NOTES ?? 0);
// BEAT=1 adds a once-a-second call home to the page, so a page that has died is plain to see in the log.
const BEAT = process.env.BEAT === '1';
let beats = 0;
let lastBeat = 0;
const stages = [];
process.on('uncaughtException', (e) => console.log('kept running after', e?.code ?? e?.message));
process.on('unhandledRejection', (e) => console.log('kept running after', e?.code ?? e?.message));

const USER_ID = '00000000-0000-4000-8000-000000000001';
const CHARITY_ID = '00000000-0000-4000-8000-0000000000c1';
const EMAIL = 'rep@standin.test';
const now = () => new Date().toISOString();

// ---- Made-up organizations --------------------------------------------------

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const A = ['Maple', 'Cedar', 'Harbor', 'Prairie', 'Granite', 'Willow', 'Juniper', 'Copper', 'Meadow', 'Summit', 'Lantern', 'Orchard', 'Riverbend', 'Foxglove', 'Tidewater', 'Birch'];
const B = ['Hollow', 'Ridge', 'Crossing', 'Valley', 'Point', 'Grove', 'Landing', 'Springs', 'Heights', 'Commons', 'Bluff', 'Fields'];
const C = ['Community Fund', 'Foundation', 'Food Pantry', 'Youth League', 'Arts Council', 'Housing Trust', 'Animal Rescue', 'Scholarship Fund', 'Health Clinic', 'Historical Society', 'Charitable Trust', 'Relief Society'];
const STATES = ['TX', 'CA', 'NY', 'FL', 'IL', 'OH', 'WA', 'GA', 'CO', 'MN', 'PA', 'AZ'];
const CITIES = ['Fairview', 'Riverton', 'Oakdale', 'Lakeside', 'Milltown', 'Ashford', 'Brookfield', 'Kingsport'];
const MAJORS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const rand = rng(18);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const orgs = [];
for (let i = 0; i < ORGS; i++) {
  const major = pick(MAJORS);
  const foundation = rand() < 0.2;
  const revenue = rand() < 0.08 ? null : Math.floor(Math.pow(rand(), 6) * 4e9);
  const assets = rand() < 0.08 ? null : Math.floor(Math.pow(rand(), 5) * 9e9);
  const name = `${pick(A)} ${pick(B)} ${pick(C)} ${String(i).padStart(5, '0')}`.toUpperCase();
  const city = pick(CITIES).toUpperCase();
  const state = pick(STATES);
  const ein = String(100000000 + i * 7 + 3).slice(0, 9);
  orgs.push({
    ein,
    name,
    city,
    state,
    zip: String(10000 + Math.floor(rand() * 89999)),
    subsection: rand() < 0.9 ? '03' : '04',
    foundation_code: foundation ? '04' : '15',
    status: rand() < 0.95 ? '01' : '02',
    ntee: `${major}${Math.floor(rand() * 9)}0`,
    ntee_major: major,
    ruling: `${1950 + Math.floor(rand() * 75)}${String(1 + Math.floor(rand() * 12)).padStart(2, '0')}`,
    revenue,
    assets,
    income: revenue,
    street: `${1 + Math.floor(rand() * 9999)} MADE UP ST`,
    in_care_of: null,
    deductibility: '1',
    tax_period: '202512',
    is_daf_sponsor: rand() < 0.01,
    org_type: foundation ? 'private_foundation' : 'public_charity',
    search_text: `${name} ${city} ${ein}`.toLowerCase(),
  });
}

const sortVal = (o, key) =>
  key === 'assets' ? o.assets ?? 0 : key === 'name' ? o.name ?? '' : key === 'ein' ? o.ein : key === 'ruling' ? o.ruling ?? '' : o.revenue ?? 0;

const searchCache = new Map();
let searchCalls = 0;
function searchBmf(p) {
  searchCalls++;
  const key = JSON.stringify({ ...p, _limit: 0, _after_sortval: 0, _after_ein: 0 });
  let hit = searchCache.get(key);
  if (!hit) {
    const has = (list, v) => !list || list.length === 0 || list.includes(v);
    const q = (p._q ?? '').trim().toLowerCase();
    const list = orgs.filter(
      (o) =>
        has(p._states, o.state) &&
        has(p._ntee_majors, o.ntee_major) &&
        (!p._ntee_prefixes?.length || p._ntee_prefixes.some((x) => (o.ntee ?? '').startsWith(x))) &&
        has(p._subsections, o.subsection) &&
        has(p._statuses, o.status) &&
        has(p._foundations, o.foundation_code) &&
        (o.revenue ?? 0) >= (p._min_revenue ?? 0) &&
        (!p._org_type || o.org_type === p._org_type) &&
        (!p._daf_only || o.is_daf_sponsor) &&
        (!q || o.search_text.includes(q)),
    );
    const k = p._sort_key ?? 'revenue';
    const dir = p._sort_dir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      const x = sortVal(a, k);
      const y = sortVal(b, k);
      if (x !== y) return (x < y ? -1 : 1) * dir;
      return (a.ein < b.ein ? -1 : 1) * dir;
    });
    const stats = {
      count: list.length,
      total_revenue: list.reduce((n, o) => n + (o.revenue ?? 0), 0),
      total_assets: list.reduce((n, o) => n + (o.assets ?? 0), 0),
      public_charities: list.filter((o) => o.org_type === 'public_charity').length,
      private_foundations: list.filter((o) => o.org_type === 'private_foundation').length,
      daf_sponsor_count: list.filter((o) => o.is_daf_sponsor).length,
    };
    hit = { list, stats, at: new Map(list.map((o, i) => [o.ein, i])) };
    if (searchCache.size > 40) searchCache.clear();
    searchCache.set(key, hit);
  }
  const from = p._after_ein ? (hit.at.get(p._after_ein) ?? -1) + 1 : 0;
  const rows = hit.list.slice(from, from + (p._limit ?? 50));
  return [{ total: hit.list.length, stats: hit.stats, rows }];
}

// ---- Made-up account, charity and ledger ------------------------------------

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function makeSession() {
  const exp = Math.floor(Date.now() / 1000) + 10 * 365 * 24 * 3600;
  const user = {
    id: USER_ID,
    aud: 'authenticated',
    role: 'authenticated',
    email: EMAIL,
    email_confirmed_at: '2026-01-01T00:00:00Z',
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: {},
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
  const access_token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER_ID, role: 'authenticated', aud: 'authenticated', email: EMAIL, exp })}.standin`;
  return { access_token, token_type: 'bearer', expires_in: exp - Math.floor(Date.now() / 1000), expires_at: exp, refresh_token: 'standin-refresh', user };
}

const tables = {
  charities: [{ id: CHARITY_ID, name: 'Stand-in Charity', default_tz: 'America/Chicago', is_sandbox: true, created_at: '2026-01-01T00:00:00Z' }],
  charity_members: [{ charity_id: CHARITY_ID, user_id: USER_ID, role: 'rep', accepted_at: '2026-01-01T00:00:00Z', deactivated_at: null }],
  profiles: [{ id: USER_ID, email: EMAIL, full_name: 'Stand-in Rep', avatar_url: null, is_super_admin: false, is_test: true, contact_queue_sort: 'stalest_first', must_change_password: false, email_signature: null }],
  customers: [],
};
let nextId = 1;
const newId = () => `00000000-0000-4000-8000-${String(nextId++).padStart(12, '0')}`;

// LEDGER sponsors already in the ledger, in the order the Ledger asks for: by name.
// One in three has a person with an email and a phone, so the rows differ in height.
// Three in four were last contacted some days ago, up to two years, so the
// Ledger's sorts and its Last contact filter have something to show.
for (const [i, o] of orgs.slice(0, LEDGER).entries()) {
  const id = newId();
  tables.customers.push({
    id,
    charity_id: CHARITY_ID,
    display_name: o.name,
    ein: o.ein,
    city: o.city,
    state: o.state,
    website: null,
    tags: i % 5 === 0 ? ['made-up'] : [],
    fit: null,
    fit_note: null,
    filing_revenue: o.revenue,
    filing_assets: o.assets,
    last_contacted_at: i % 4 === 0 ? null : new Date(Date.now() - ((i * 37) % 730) * 86_400_000).toISOString(),
    archived_at: null,
    created_at: new Date(Date.parse('2026-01-01T00:00:00Z') + i * 60_000).toISOString(),
    customer_contacts:
      i % 3 === 0
        ? [{ id: newId(), customer_id: id, first_name: 'Made', last_name: `Up ${i}`, title: null, email: `person${i}@standin.test`, phone: `555-01${String(i % 100).padStart(2, '0')}`, note: null, is_primary: true, created_at: '2026-01-01T00:00:00Z' }]
        : [],
  });
}
tables.customers.sort((a, b) => a.display_name.localeCompare(b.display_name));

// NOTES made-up notes on every one of those sponsors. The stand-in does not
// sort, and History asks for the newest first, so they are kept newest first.
tables.notes = [];
const KINDS = ['call', 'email', 'meeting', 'research', 'other'];
for (const c of tables.customers) {
  for (let n = NOTES; n >= 1; n--) {
    tables.notes.push({
      id: newId(),
      customer_id: c.id,
      charity_id: CHARITY_ID,
      kind: KINDS[n % KINDS.length],
      body: `Made-up note ${n} of ${NOTES}. Nothing here happened.`,
      contact_id: null,
      created_by: USER_ID,
      created_at: new Date(Date.parse('2026-01-02T00:00:00Z') + n * 3_600_000).toISOString(),
      author: { id: USER_ID, email: EMAIL },
    });
  }
}

// A small part of PostgREST's filters: eq, in, is, not.is, and gt on a
// number. The rest are let through, which is enough for the pages a stand-in
// is opened for.
function applyFilters(rows, params) {
  let out = rows;
  for (const [col, raw] of params) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(col)) continue;
    const m = /^(not\.)?(eq|in|is|gt)\.(.*)$/s.exec(raw);
    if (!m) continue;
    const [, not, op, val] = m;
    const test = (r) => {
      const v = r[col];
      if (op === 'eq') return String(v) === val;
      if (op === 'gt') return Number(v) > Number(val);
      if (op === 'in') return val.replace(/^\(|\)$/g, '').split(',').map((s) => s.replace(/^"|"$/g, '')).includes(String(v));
      return val === 'null' ? v === null || v === undefined : String(v) === val;
    };
    out = out.filter((r) => (not ? !test(r) : test(r)));
  }
  return out;
}

// Made-up questions for the FAQ dialog, numbered so that a look at the screen
// says which row opened. The answers to the second and the fourth name a fact
// the made-up charity has not filled in, so those rows carry the "needs a
// fact" tag.
const FAQ_QUESTIONS = ['Who is this for?', 'Can you give an example?', 'What is your tax number?', 'How big is the made-up budget?', 'Who runs it?', 'What do you need from us?', 'Is there a receipt?', 'Do you report back?', 'What does the made-up charity do?', 'How much goes to the work?', 'What are you asking for?', 'Our donors decide. We do not pick.', 'How did you get this number?', 'Please do not call again.', 'Where are you based?', 'How old is the charity?', 'Can we visit?', 'Do you take stock?', 'Is there a newsletter?', 'Who do I write to?'];
function setFaq(n) {
  tables.faq_entries = FAQ_QUESTIONS.slice(0, Math.max(0, Math.min(n, FAQ_QUESTIONS.length))).map((q, i) => ({
    id: `00000000-0000-4000-8000-0000000fa${String(i + 1).padStart(3, '0')}`,
    charity_id: CHARITY_ID,
    question: `Q${String(i + 1).padStart(2, '0')} ${q}`,
    answer: `Made-up answer ${i + 1}, first line.\nIts second line${i === 1 ? ', with {{charity.ein}}' : i === 3 ? ', with {{charity.story_1}}' : ''}.\nAnd a third, so an open row is plainly taller than a shut one.`,
    sort_order: (i + 1) * 10,
    created_by: USER_ID,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  }));
}
setFaq(Number(process.env.FAQ ?? 14));

// With /standin?calls=1 the made-up charity has a phone line and the made-up
// rep a proved phone, both made-up numbers, and every made-up person's number
// is one the line would dial. Call on a sponsor's page then goes through the
// app and the call screen comes up. Nothing is dialed: "phone-call" below
// writes a row that says the rep's phone is ringing and leaves it there.
//
// With &live=1 as well, the line has live words switched on (the
// phone_live_words migration), and a call plays itself through: it rings,
// dials, is answered, and made-up phrases arrive for the call screen to read,
// as the phone-webhook function would keep them. A little after the last
// phrase the call ends, with no recording and no transcript, so the phrases
// stay and History offers them. Without live=1 the line has no such column,
// as on a database where the migration has not run.
const LINE_ID = '00000000-0000-4000-8000-0000000000d1';
let liveCalls = false;
// When each made-up live call was started, by its id.
const liveStarted = new Map();
let nextWordId = 1;
const LIVE_RING_MS = 3000;
const LIVE_DIAL_MS = 3000;
const LIVE_PHRASE_MS = 2500;
const LIVE_AFTER_MS = 6000;
// Every word here is made up. Two phrases in a row from one side, a long
// one, and one with no spaces to break on, so the panel's turns, wrapping and
// scrolling have something to show.
const LIVE_SCRIPT = [
  ['rep', 'Good morning, this is the stand-in rep calling from Stand-in Charity.'],
  ['other', 'Good morning.'],
  ['rep', 'Thank you for taking the call.'],
  ['rep', 'Is this a good moment to talk for two minutes?'],
  ['other', 'It is. Go ahead.'],
  ['rep', 'We are putting together this spring’s sponsor list, and your foundation supported a programme much like ours last year, so I wanted to ask whether a short written summary would be useful to your committee before it meets.'],
  ['other', 'It would. When does the round open?'],
  ['rep', 'On the first of March.'],
  ['other', 'Send it to grants at made-up-foundation dot example, and put the reference in the subject line: STANDIN-REFERENCE-0000-0000-0000-0000-MADEUP.'],
  ['rep', 'I will do that today.'],
  ['other', 'Thank you.'],
  ['other', 'Is there anything else you need from us?'],
  ['rep', 'No, that is everything. Thank you for your time.'],
  ['other', 'Goodbye.'],
];
function setCalls(on, live = false) {
  liveCalls = on && live;
  liveStarted.clear();
  tables.call_live_words = [];
  tables.phone_lines = on ? [{ id: LINE_ID, charity_id: CHARITY_ID, phone_number: '+12025550100', recording_notice: 'This call is recorded.', active: true, talk_enabled: false, notice_enabled: true, ...(live ? { live_enabled: true } : {}) }] : [];
  tables.rep_phones = on ? [{ user_id: USER_ID, phone_number: '+12025550101', verified_at: '2026-01-01T00:00:00Z' }] : [];
  tables.calls = [];
  for (const c of tables.customers) for (const person of c.customer_contacts) person.phone = on ? `(202) 555-01${person.phone.slice(-2)}` : `555-01${person.phone.slice(-2)}`;
}
function phoneCall(body) {
  const talk = body?.action === 'talk-start' && tables.phone_lines[0]?.talk_enabled;
  if (body?.action === 'talk-end') {
    const call = tables.calls.find(c => c.id === body.call_id);
    if (call) Object.assign(call, { status: 'completed', ended_at: now() });
    return { ok: true, closed: !!call };
  }
  if (body?.action === 'start' || talk) {
    const person = tables.customers.find((c) => c.id === body.customer_id)?.customer_contacts.find((x) => x.id === body.contact_id);
    const call = { id: newId(), charity_id: CHARITY_ID, line_id: LINE_ID, customer_id: body.customer_id ?? null, contact_id: body.contact_id ?? null, rep_id: USER_ID, direction: 'outbound', status: 'ringing_rep', other_number: person ? `+1${person.phone.replace(/\D/g, '')}` : null, started_at: now(), answered_at: null, ended_at: null, duration_seconds: null, notice_played_at: null, notice_off: false, recording_status: null, recording_path: null, recording_seconds: null, transcript_status: null, transcript: null, summary: null, note_id: null, created_at: now() };
    (tables.calls ??= []).push(call);
    if (talk) {
      Object.assign(call, { status: 'answered', answered_at: now() });
      return { ok: true, call_id: call.id, token: 'preview-only' };
    }
    if (liveCalls) liveStarted.set(call.id, Date.now());
    return { ok: true, call_id: call.id };
  }
  if (body?.action === 'not-ringing') {
    const call = (tables.calls ?? []).find((c) => c.id === body.call_id);
    if (call) Object.assign(call, { status: 'canceled', ended_at: now() });
    return { ok: true, stopped: !!call };
  }
  return {};
}

// Moves every made-up live call on to where the clock says it is. Called
// before the calls or their phrases are read, so the page sees the call ring,
// dial, be answered, gather its words and end, with nothing running between
// reads.
function playLiveCalls() {
  for (const [id, started] of liveStarted) {
    const call = (tables.calls ?? []).find((c) => c.id === id);
    if (!call || call.ended_at) { liveStarted.delete(id); continue; }
    const t = Date.now() - started;
    if (t < LIVE_RING_MS) continue;
    if (t < LIVE_RING_MS + LIVE_DIAL_MS) { call.status = 'dialing'; continue; }
    const answered = started + LIVE_RING_MS + LIVE_DIAL_MS;
    if (!call.answered_at) Object.assign(call, { status: 'answered', answered_at: new Date(answered).toISOString(), notice_played_at: new Date(answered).toISOString() });
    const said = Math.min(LIVE_SCRIPT.length, Math.floor((Date.now() - answered) / LIVE_PHRASE_MS));
    const have = tables.call_live_words.filter((w) => w.call_id === id).length;
    for (let i = have; i < said; i++) {
      const [side, words] = LIVE_SCRIPT[i];
      tables.call_live_words.push({ id: nextWordId++, call_id: id, charity_id: CHARITY_ID, seq: i + 1, side, words, said_at: new Date(answered + (i + 1) * LIVE_PHRASE_MS).toISOString() });
    }
    const over = answered + LIVE_SCRIPT.length * LIVE_PHRASE_MS + LIVE_AFTER_MS;
    if (Date.now() >= over) {
      Object.assign(call, { status: 'completed', ended_at: new Date(over).toISOString(), duration_seconds: Math.round((over - answered) / 1000), recording_status: 'none', transcript_status: 'failed' });
      liveStarted.delete(id);
    }
  }
}

// With /standin?probe=1 the page says what each touch did: where the finger
// was, what lay under it, what the tap was counted on, what took or lost the
// focus, and every move of the screen (the page's scroll and the part of it
// in view, which an iPhone's keyboard changes). Each line goes to this log
// and to /standin/probe/log, and a line at the top of the page shows the
// same numbers for a screenshot. Test help only; it lives in the stand-in.
const probeLines = [];
const PROBE = `<script>(() => {
  if (localStorage.getItem('standin.probe') !== '1') return;
  const t0 = performance.now();
  const vv = window.visualViewport;
  const r = (n) => Math.round(n * 10) / 10;
  const dialog = () => document.querySelector('[role=dialog]');
  const state = () => 'sy=' + r(scrollY) + ' ih=' + innerHeight + ' vvh=' + r(vv.height) + ' off=' + r(vv.offsetTop) + ' pt=' + r(vv.pageTop) + (dialog() ? ' dlgTop=' + r(dialog().getBoundingClientRect().top) + ' dlgScroll=' + r(dialog().scrollTop) : '') + ' focus=' + (document.activeElement ? document.activeElement.tagName : '-');
  const name = (el) => {
    if (!el || !el.closest) return '-';
    const b = el.closest('button, a, input, textarea, li, h2') || el;
    return b.tagName + ':' + ((b.getAttribute('aria-label') || b.placeholder || b.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 26) || '(none)');
  };
  let n = 0;
  const say = (s) => fetch('/standin/probe?m=' + encodeURIComponent(String(++n).padStart(3, '0') + ' +' + Math.round(performance.now() - t0) + 'ms ' + s)).catch(() => {});
  const under = (x, y) => name(document.elementFromPoint(x, y));
  const touch = (e) => {
    const t = e.changedTouches[0];
    say(e.type + ' y=' + r(t.clientY) + ' pageY=' + r(t.pageY) + ' screenY=' + r(t.screenY) + ' on=' + name(e.target) + ' under=' + under(t.clientX, t.clientY) + ' | ' + state());
  };
  addEventListener('touchstart', touch, { capture: true, passive: true });
  addEventListener('touchend', touch, { capture: true, passive: true });
  addEventListener('click', (e) => {
    const b = (e.target.closest && e.target.closest('button, a, input, textarea, li')) || e.target;
    const box = b.getBoundingClientRect();
    say('CLICK y=' + r(e.clientY) + ' on=' + name(e.target) + ' its box ' + r(box.top) + '-' + r(box.bottom) + ' under=' + under(e.clientX, e.clientY) + ' | ' + state());
  }, true);
  addEventListener('focusin', (e) => say('focusin ' + name(e.target) + ' | ' + state()), true);
  addEventListener('focusout', (e) => say('focusout ' + name(e.target) + ' | ' + state()), true);
  // What a tap is made of, and what else can close a dialog: where a press
  // fell against an open dialog (its dim layer, inside it, or behind it),
  // what the pointer is counted as being over (an iPhone leaves it on the
  // last thing tapped), a key that is not a letter, the window changing
  // size, the page starting again, and a dialog coming and going.
  const where = (el) => !dialog() ? '' : el === dialog().parentElement ? ' DIM' : dialog().contains(el) ? ' in-dialog' : ' behind';
  addEventListener('pointerdown', (e) => say('pointerdown ' + e.pointerType + ' y=' + r(e.clientY) + ' on=' + name(e.target) + where(e.target)), true);
  addEventListener('mousedown', (e) => say('mousedown y=' + r(e.clientY) + ' on=' + name(e.target) + where(e.target)), true);
  addEventListener('click', (e) => { if (where(e.target)) say('click fell' + where(e.target)); }, true);
  let over = '';
  addEventListener('mouseover', (e) => { const n = name(e.target) + where(e.target); if (n !== over) { over = n; say('mouseover ' + n); } }, true);
  addEventListener('keydown', (e) => { if (e.key.length > 1) say('keydown ' + e.key); }, true);
  addEventListener('resize', () => say('window resized | ' + state()));
  addEventListener('pageshow', (e) => say('pageshow persisted=' + e.persisted));
  let up = false;
  new MutationObserver(() => { const now = !!dialog(); if (now !== up) { up = now; say((now ? 'DIALOG UP' : 'DIALOG GONE') + ' | ' + state()); } }).observe(document.documentElement, { childList: true, subtree: true });
  let last = '';
  let due = false;
  const moved = (why) => () => {
    if (due) return;
    due = true;
    requestAnimationFrame(() => { due = false; const s = state(); if (s !== last) { last = s; say(why + ' | ' + s); } });
  };
  vv.addEventListener('resize', moved('view resized'));
  vv.addEventListener('scroll', moved('view moved'));
  addEventListener('scroll', moved('page scrolled'), { passive: true });
  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;top:env(safe-area-inset-top);left:0;z-index:2147483647;pointer-events:none;font:10px/12px ui-monospace,monospace;background:#fde047;color:#000;padding:0 3px;opacity:.85';
  const draw = () => { bar.textContent = state(); if (!bar.isConnected && document.body) document.body.appendChild(bar); };
  setInterval(draw, 250);
  say('probe on ' + (navigator.standalone ? 'installed app' : 'browser') + ' ' + screen.width + 'x' + screen.height + ' | ' + state());
})();</script>`;

const rpc = {
  search_bmf: (p) => searchBmf(p),
  charity_access_state: () => ({ state: 'member', note: null, requested_at: null }),
  approach_signals: () => [],
  research_status: p => {
    const item = tables.research_findings?.find(c => c.charity_id === p.team && c.status === 'pending');
    if (!item) return null;
    return { daily: 10, target: 140, ready: 24, queued: 34, working: 2, checked: 17, review: 1, retry: 0,
      measured_at: now(), suggestions: [{ id: item.customer_id, name: 'North Lake Fund',
        person: item.proposed_value.name, title: item.proposed_value.title }] };
  },
  review_agent_contact: p => {
    const item = tables.research_findings.find(c => c.id === p.finding && c.customer_id === p.sponsor && c.charity_id === p.team);
    if (!item || p.decision !== 'reject') return null;
    item.status = 'rejected';
    return JSON.stringify(item.status);
  },
  accept_prepared_contact: p => {
    const match = tables.prepared_contacts.find(c => c.finding_id === p.p_finding && c.email === p.p_email &&
      c.customer_id === p.p_customer && c.charity_id === p.p_charity && c.full_name === p.p_name &&
      c.title === p.p_title && c.for_day === p.p_day);
    if (!match) return null;
    const id = newId();
    tables.customers.find(c => c.id === match.customer_id).customer_contacts.push({
      id, charity_id: match.charity_id, customer_id: match.customer_id, email: match.email,
      first_name: 'Maya', last_name: 'Nguyen', title: match.title, is_primary: true });
    Object.assign(match, { contact_id: id, finding_id: null, source_kind: 'saved', source_url: null });
    return JSON.stringify(id);
  },
  list_charity_members: ({ c_id }) => preview?.members(c_id) ?? [],
  save_outreach_follow_up: (p) => JSON.stringify(preview?.saveTask(p) ?? null),
  can_leave_charity: () => false,
  // Admin, Users: the made-up account and one made-up teammate. The real
  // function answers no rows to anyone but a super admin.
  super_admin_user_overview: () =>
    tables.profiles[0].is_super_admin
      ? [
          { user_id: USER_ID, email: EMAIL, full_name: 'Stand-in Rep', app_seconds: 5400, visit_seconds: 1800, active_days: 4, note_count: NOTES * LEDGER, call_count: 0 },
          { user_id: '00000000-0000-4000-8000-0000000000a2', email: 'teammate@standin.test', full_name: 'Made-up Teammate', app_seconds: 600, visit_seconds: 120, active_days: 1, note_count: 0, call_count: 0 },
        ]
      : [],
};

// ---- The server -------------------------------------------------------------

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.map': 'application/json', '.txt': 'text/plain', '.xml': 'text/xml' };

// With /standin?robot=1 the page then uses Search by itself, the way a rep would: it types, scrolls and
// swipes a row, and says how far it got. Test help only; it lives in the stand-in, not in the site.
const ROBOT = `<script>(async () => {
  if (localStorage.getItem('standin.robot') !== '1') return;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const say = (s) => fetch('/standin/beat?stage=' + encodeURIComponent(s)).catch(() => {});
  const rows = () => [...document.querySelectorAll('[data-index]')];
  const count = () => [...document.querySelectorAll('span')].map((s) => s.textContent).find((t) => /shown( ·|$)/.test(t)) || '?';
  const until = async (f, ms = 20000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('timeout'); await sleep(100); } };
  try {
    await until(() => location.hash.startsWith('#/search') && rows().length > 0);
    say('open ' + count() + ' drawn=' + rows().length);
    await sleep(1500);
    const input = document.querySelector('input[type=search]');
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    const put = (v) => { set.call(input, v); input.dispatchEvent(new Event('input', { bubbles: true })); };
    let v = '';
    for (const ch of 'maple') { v += ch; put(v); await sleep(120); }
    await sleep(1500);
    say('typed ' + count());
    put('');
    await sleep(1500);
    for (let i = 0; i < 14; i++) { window.scrollBy(0, 700); await sleep(250); }
    say('scrolled ' + count() + ' y=' + Math.round(scrollY) + ' drawn=' + rows().length);
    window.scrollTo(0, 0);
    await sleep(1000);
    const row = rows().find((r) => !r.querySelector('[data-in-ledger]'));
    const el = row.querySelector('[style*="pan-y"]');
    const b = el.getBoundingClientRect();
    const x = b.left + 60, y = b.top + b.height / 2;
    const pe = (type, dx) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x + dx, clientY: y }));
    pe('pointerdown', 0);
    for (let i = 1; i <= 12; i++) { pe('pointermove', i * 12); await sleep(16); }
    pe('pointerup', 144);
    await sleep(1500);
    say('swiped inLedger=' + !!row.querySelector('[data-in-ledger]'));
    say('done');
  } catch (e) { say('error ' + e.message); }
})();</script>`;

// The charity in view is left unremembered, as it is for anyone who has not
// picked one in the top bar. Until 2026-12-10 this page stored it, and that hid
// a fault the live site had: Back from a sponsor landed at the top of the Ledger.
const SIGN_IN_PAGE = (to, robot, probe, hold, tutorial) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">
<title>Stand-in</title><body style="font: 16px system-ui; padding: 2rem">
<p id="s">Signing the made-up rep in…</p>
<script>
  const session = ${JSON.stringify(makeSession())};
  localStorage.setItem('sb-localhost-auth-token', JSON.stringify(session));
  localStorage.setItem('sb-127-auth-token', JSON.stringify(session));
  if (!${tutorial}) localStorage.setItem('ct.access.${USER_ID}', 'member');
  localStorage.removeItem('ct.activeCharityId');
  ${robot ? "localStorage.setItem('standin.robot', '1');" : "localStorage.removeItem('standin.robot');"}
  ${probe === '1' ? "localStorage.setItem('standin.probe', '1');" : probe === '0' ? "localStorage.removeItem('standin.probe');" : ''}
  if (${hold ? 'true' : 'false'} && !navigator.standalone) document.getElementById('s').textContent = 'Add this page to the Home Screen, and open it from there.';
  else location.replace('/#${to}');
</script>`;

function send(res, status, body, headers = {}) {
  const data = body === undefined ? '' : typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,HEAD,OPTIONS',
    'access-control-expose-headers': 'content-range',
    'cache-control': 'no-store',
    ...(typeof body === 'object' && !Buffer.isBuffer(body) ? { 'content-type': 'application/json' } : {}),
    ...headers,
  });
  res.end(data);
}

// ---- A bucket for receipt logos, held in memory --------------------------------

const files = new Map(); // "<bucket>/<path>" -> { bytes, type }
const storageRefusal = (res, status, message) => send(res, status, { statusCode: String(status), error: status === 403 ? 'Unauthorized' : 'Invalid', message });

async function readRaw(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}

// The file in an upload: the app sends a form with one file in it.
function fileIn(raw, contentType) {
  const boundary = /boundary=(?:"([^"]+)"|([^;]+))/.exec(contentType ?? '');
  if (!boundary) return { bytes: raw, type: contentType ?? '' };
  const mark = Buffer.from(`--${boundary[1] ?? boundary[2]}`);
  let at = raw.indexOf(mark);
  while (at > -1) {
    const next = raw.indexOf(mark, at + mark.length);
    if (next === -1) break;
    const part = raw.subarray(at + mark.length + 2, next - 2);
    const split = part.indexOf('\r\n\r\n');
    const head = part.subarray(0, split).toString('utf8');
    if (/filename=/i.test(head)) return { bytes: part.subarray(split + 4), type: /content-type:\s*([^\r\n]+)/i.exec(head)?.[1]?.trim() ?? '' };
    at = next;
  }
  return null;
}

async function storage(req, res, p) {
  const rest = p.slice('/storage/v1/object/'.length);
  // A link that works for a while, and the file behind it.
  if (rest.startsWith('sign/')) {
    const key = decodeURIComponent(rest.slice('sign/'.length));
    const file = files.get(key);
    if (!file) return storageRefusal(res, 400, 'Object not found');
    if (req.method === 'POST') return send(res, 200, { signedURL: `/object/sign/${key}?token=standin` });
    return send(res, 200, file.bytes, { 'content-type': file.type });
  }
  if (req.method === 'DELETE') {
    const gone = [];
    for (const name of (await readBody(req))?.prefixes ?? []) {
      if (files.delete(`${rest}/${name}`)) gone.push({ name, bucket_id: rest });
    }
    return send(res, 200, gone);
  }
  if (req.method === 'POST') {
    const key = decodeURIComponent(rest);
    const [bucket, folder] = key.split('/');
    const file = fileIn(await readRaw(req), req.headers['content-type']);
    if (!file) return storageRefusal(res, 400, 'no file in the upload');
    if (bucket === 'receipt-logos') {
      // The real bucket's rules, as the receipt_logo migration writes them.
      if (tables.charity_members[0].role !== 'admin' || folder !== CHARITY_ID) return storageRefusal(res, 403, 'new row violates row-level security policy');
      if (file.type !== 'image/jpeg') return storageRefusal(res, 415, `mime type ${file.type} is not supported`);
      if (file.bytes.length > 524288) return storageRefusal(res, 413, 'The object exceeded the maximum allowed size');
    }
    if (files.has(key) && req.headers['x-upsert'] !== 'true') return storageRefusal(res, 409, 'The resource already exists');
    files.set(key, { bytes: Buffer.from(file.bytes), type: file.type });
    return send(res, 200, { Key: key, path: key.slice(bucket.length + 1) });
  }
  return send(res, 405, { message: 'not in the stand-in' });
}

async function readBody(req) {
  try {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const text = Buffer.concat(chunks).toString('utf8');
    return text ? JSON.parse(text) : null;
  } catch {
    return null; // the page went away mid-request, or sent something that is not JSON
  }
}

let preview;
if (process.env.MEETINGS === '1') {
  setCalls(true);
  const { meetingPreview } = await import('./standin-meetings.mjs');
  preview = await meetingPreview(tables, newId, USER_ID, CHARITY_ID, EMAIL, LINE_ID, now, files);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const p = url.pathname;
  if (!QUIET && p !== '/standin/beat' && !/\.(js|css|png|svg|ico|map|webmanifest)$/.test(p)) console.log(new Date().toISOString().slice(11, 23), req.method, p + (p.endsWith('search_bmf') ? ` #${searchCalls + 1}` : ''));
  if (req.method === 'OPTIONS') return send(res, 204);

  if (preview && p === '/preview/widths') {
    return send(res, 200, fs.readFileSync(new URL('./standin-widths.html', import.meta.url)), { 'content-type': TYPES['.html'] });
  }
  if (preview && p === '/preview/pipeline') {
    return send(res, 200, fs.readFileSync(new URL('./pipeline-preview.html', import.meta.url)), { 'content-type': TYPES['.html'] });
  }
  if (preview && p === '/walkthrough') {
    return send(res, 200, fs.readFileSync(new URL('./standin-walkthrough.html', import.meta.url)), { 'content-type': TYPES['.html'] });
  }
  if (preview && p === '/preview') return preview.route(req, res, url, send);
  if (preview && p === '/preview/reset' && req.method === 'POST') {
    preview.reset();
    liveStarted.clear();
    return send(res, 303, '', { location: '/walkthrough?fresh=1' });
  }
  if (preview && p.startsWith('/preview-room/')) return send(res, 200, 'Preview room. No camera, microphone or live call.', { 'content-type': 'text/plain' });
  if (preview && ['/functions/v1/sponsor-mail', '/functions/v1/google-meeting', '/functions/v1/send-email', '/functions/v1/phone-text', '/functions/v1/send-receipt'].includes(p)) {
    return preview.handle(p.split('/').pop(), (await readBody(req)) ?? {}, (code, body) => send(res, code, body));
  }
  if (p === '/standin' || p === '/standin/') {
    const faq = url.searchParams.get('faq');
    if (faq !== null && Number.isFinite(Number(faq))) setFaq(Number(faq));
    const role = url.searchParams.get('role');
    if (role === 'admin' || role === 'rep') tables.charity_members[0].role = role;
    const sup = url.searchParams.get('super');
    if (sup === '1' || sup === '0') tables.profiles[0].is_super_admin = sup === '1';
    const calls = url.searchParams.get('calls');
    if (calls === '1' || calls === '0') setCalls(calls === '1', url.searchParams.get('live') === '1');
    const logo = url.searchParams.get('logo');
    if (logo === '1' && !('receipt_logo_path' in tables.charities[0])) tables.charities[0].receipt_logo_path = null;
    if (logo === '0') delete tables.charities[0].receipt_logo_path;
    return send(res, 200, SIGN_IN_PAGE(url.searchParams.get('to') ?? '/search', url.searchParams.get('robot') === '1', url.searchParams.get('probe'), url.searchParams.get('hold') === '1', url.searchParams.get('tutorial') === '1'), { 'content-type': TYPES['.html'] });
  }
  if (p === '/standin/probe') {
    const line = `${new Date().toISOString().slice(11, 23)} ${url.searchParams.get('m') ?? ''}`;
    probeLines.push(line);
    console.log('PROBE', line);
    return send(res, 204);
  }
  if (p === '/standin/probe/log') return send(res, 200, probeLines.join('\n') + '\n', { 'content-type': TYPES['.txt'] });
  if (p === '/standin/stress') {
    const page = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'standin-stress.html'));
    return send(res, 200, page, { 'content-type': TYPES['.html'] });
  }
  if (p === '/standin/beat') {
    beats++;
    lastBeat = Date.now();
    const stage = url.searchParams.get('stage');
    if (stage) {
      stages.push(stage);
      console.log(new Date().toISOString().slice(11, 23), 'ROBOT', stage);
    }
    return send(res, 204);
  }
  if (p === '/standin/storage') return send(res, 200, { logo_path: tables.charities[0].receipt_logo_path, files: [...files].map(([key, f]) => ({ key, type: f.type, bytes: f.bytes.length, starts: f.bytes.subarray(0, 3).toString('hex'), ends: f.bytes.subarray(-2).toString('hex') })) });
  if (p.startsWith('/storage/v1/object/')) return storage(req, res, p);
  if (p === '/standin/stats') return send(res, 200, { searchCalls, customers: tables.customers.length, beats, sinceLastBeatMs: lastBeat ? Date.now() - lastBeat : null, done: stages.filter((x) => x === 'done').length, lastStage: stages[stages.length - 1] ?? null });

  if (p.startsWith('/auth/v1/')) {
    const s = makeSession();
    if (p === '/auth/v1/user') return send(res, 200, s.user);
    if (p === '/auth/v1/token') return send(res, 200, s);
    if (p === '/auth/v1/logout') return send(res, 204);
    return send(res, 200, {});
  }

  if (p === '/functions/v1/phone-call') return send(res, 200, phoneCall(await readBody(req)));
  // Admin's Test sign-ins card reads the list's two arrays; an empty answer
  // left Admin blank for a super admin. No device is ever waiting here.
  if (p === '/functions/v1/test-sign-in') return send(res, 200, { ok: true, waiting: [], accounts: [] });
  if (p.startsWith('/functions/v1/')) return send(res, 200, {});

  if (p.startsWith('/rest/v1/')) {
    const body = req.method === 'GET' || req.method === 'HEAD' ? null : await readBody(req);
    await new Promise((r) => setTimeout(r, LATENCY_MS));
    const wantsObject = (req.headers.accept ?? '').includes('vnd.pgrst.object');
    const answer = (rows) => {
      if (wantsObject) {
        if (rows.length === 1) return send(res, 200, rows[0]);
        return send(res, 406, { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned', details: `The result contains ${rows.length} rows`, hint: null });
      }
      return send(res, 200, rows, { 'content-range': rows.length ? `0-${rows.length - 1}/${rows.length}` : '*/0' });
    };
    if (p.startsWith('/rest/v1/rpc/')) {
      const fn = rpc[p.slice('/rest/v1/rpc/'.length)];
      return send(res, 200, fn ? fn(body ?? {}) : null);
    }
    const name = p.slice('/rest/v1/'.length);
    if (name === 'calls' || name === 'call_live_words') playLiveCalls();
    const rows = (tables[name] ??= []);
    const matched = applyFilters(rows, url.searchParams);
    if (req.method === 'GET' || req.method === 'HEAD') return answer(preview ? preview.pageRows(matched, url.searchParams) : matched);
    if (req.method === 'POST') {
      const made = (Array.isArray(body) ? body : [body ?? {}]).map((r) => ({ id: newId(), created_at: now(), ...r }));
      preview?.linkRows(name, made);
      rows.push(...made);
      return (req.headers.prefer ?? '').includes('return=representation') ? (wantsObject ? send(res, 201, made[0]) : send(res, 201, made)) : send(res, 201);
    }
    if (req.method === 'PATCH') {
      for (const r of matched) Object.assign(r, body ?? {});
      return (req.headers.prefer ?? '').includes('return=representation') ? answer(matched) : send(res, 204);
    }
    if (req.method === 'DELETE') {
      tables[name] = rows.filter((r) => !matched.includes(r));
      return send(res, 204);
    }
    return send(res, 405, { message: 'not in the stand-in' });
  }

  // The built site.
  const file = path.join(DIST, p === '/' ? 'index.html' : decodeURIComponent(p));
  if (!file.startsWith(DIST)) return send(res, 403, 'no');
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, 'not found');
    if (preview && file.endsWith('.html')) data = Buffer.from(data.toString('utf8')
      .replace(/<script[^>]*src="[^"]*registerSW.js"[^>]*><\/script>/g, '')
      .replace('<title>', '<title>PREVIEW · '));
    if (BEAT && file.endsWith('.html')) data = Buffer.from(data.toString('utf8').replace('</head>', `<script>setInterval(() => fetch('/standin/beat').catch(() => {}), 1000)</script>${ROBOT}</head>`));
    if (file.endsWith('.html')) data = Buffer.from(data.toString('utf8').replace('</head>', `${PROBE}</head>`));
    send(res, 200, data, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  });
});

server.listen(PORT, preview ? '127.0.0.1' : undefined, () => {
  if (preview) process.send?.('preview-ready');
  if (preview) return console.log('Charity Tooling preview · http://127.0.0.1:' + PORT + '/walkthrough');
  console.log(`Stand-in backend with ${orgs.length.toLocaleString()} made-up organizations, serving ${DIST}`);
  console.log(`Open http://localhost:${PORT}/standin to be signed in as the made-up rep and land on Search.`);
  if (tables.customers[0]) console.log(`A sponsor's page: http://localhost:${PORT}/standin?to=/contact/${tables.customers[0].id}`);
});
