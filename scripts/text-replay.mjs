// Tries the text functions (to-do card #7, step 5) without Twilio, without a
// database and without a real text.
//
//   node scripts/text-replay.mjs
//
// It bundles supabase/functions/phone-text and text-webhook as they are,
// swaps the Supabase client for a small one that keeps its rows in memory,
// answers Twilio's addresses itself, and then plays texts through: a send
// Twilio takes, a send it refuses, the delivery reports Twilio would send,
// signed the way Twilio signs them, in order, out of order and twice, and
// texts coming in. Every number, id and token in here is made up.
//
// It proves the functions' own logic. It cannot prove that Twilio behaves as
// its documentation says: one real text does that.

import { build } from 'esbuild';
import { createHmac, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// --- Made-up fixtures ---------------------------------------------------------

const MAIN = { sid: 'AC' + 'a'.repeat(32), token: 'main-token-made-up' };
const SUB = { sid: 'AC' + 'b'.repeat(32), token: 'sub-token-made-up' };
const STRANGER = { sid: 'AC' + 'c'.repeat(32), token: 'stranger-token-made-up' };
const BASE = 'https://project.example.test';
const HOOK = `${BASE}/functions/v1/text-webhook`;
const LINE_NUMBER = '+15552010100';
const SPONSOR_NUMBER = '+15553010177';
const UNKNOWN_NUMBER = '+15554010199';
const CHARITY = randomUUID();
const REP = randomUUID();
const ADMIN = randomUUID();
const CUSTOMER = randomUUID();
const OTHER_CUSTOMER = randomUUID();
const CONTACT = randomUUID();
const LINE = randomUUID();

// --- A Supabase client that keeps its rows in memory --------------------------

const db = { tables: {}, asked: [], missing: new Set() };
const table = (name) => (db.tables[name] ??= []);

class Query {
  constructor(name) {
    this.name = name;
    this.op = 'select';
    this.filters = [];
    this.returning = false;
    this.one = null;
    this.max = null;
    this.sort = null;
  }
  select() {
    if (this.op !== 'select') this.returning = true;
    return this;
  }
  insert(rows) {
    this.op = 'insert';
    this.rows = Array.isArray(rows) ? rows : [rows];
    return this;
  }
  upsert(row, opts) {
    this.op = 'upsert';
    this.rows = [row];
    this.conflict = (opts?.onConflict ?? 'id').split(',');
    return this;
  }
  delete() { this.op = 'delete'; return this; }
  update(patch) {
    this.op = 'update';
    this.patch = patch;
    return this;
  }
  // SQL's rules: a comparison with an empty value is never true.
  eq(c, v) { this.filters.push((r) => r[c] != null && r[c] === v); return this; }
  // Postgres's ILIKE: % is anything, and case does not count.
  ilike(c, pattern) {
    const re = new RegExp('^' + pattern.split('%').map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$', 'i');
    this.filters.push((r) => r[c] != null && re.test(String(r[c])));
    return this;
  }
  in(c, vs) { this.filters.push((r) => r[c] != null && vs.includes(r[c])); return this; }
  is(c, v) { assert.equal(v, null); this.filters.push((r) => r[c] == null); return this; }
  not(c, op, v) { assert.equal(op, 'is'); assert.equal(v, null); this.filters.push((r) => r[c] != null); return this; }
  gte(c, v) { this.filters.push((r) => r[c] != null && r[c] >= v); return this; }
  order(c, o) { this.sort = [c, o?.ascending !== false]; return this; }
  limit(n) { this.max = n; return this; }
  maybeSingle() { this.one = 'maybe'; return this; }
  single() { this.one = 'single'; return this; }
  then(resolve, reject) {
    return Promise.resolve(this.run()).then(resolve, reject);
  }
  run() {
    // Every question put to the database, so a check can say none was.
    db.asked.push(`${this.op} ${this.name}`);
    // A table the migration has not made yet: the API refuses the question.
    if (db.missing.has(this.name)) return { data: null, error: { message: `relation "${this.name}" does not exist` } };
    const rows = table(this.name);
    const match = (r) => this.filters.every((f) => f(r));
    let out = [];
    if (this.op === 'insert') {
      for (const r of this.rows) {
        // The database's own rule: one row for each of Twilio's message ids.
        if (this.name === 'text_messages' && r.twilio_message_sid && rows.some((x) => x.twilio_message_sid === r.twilio_message_sid)) {
          return { data: null, error: { message: 'duplicate key value violates unique constraint "text_messages_twilio_sid"' } };
        }
        // The columns the database fills in by itself.
        const now = new Date().toISOString();
        const row = {
          id: randomUUID(),
          created_at: now,
          ...(this.name === 'text_messages'
            ? { status: 'starting', body: '', media_count: 0, segments: null, keyword: null, error_code: null, refused_for: null, sent_at: null, delivered_at: null, twilio_message_sid: null, last_error: null }
            : {}),
          ...r,
        };
        rows.push(row);
        out.push(row);
      }
    } else if (this.op === 'upsert') {
      const r = this.rows[0];
      const had = rows.find((x) => this.conflict.every((c) => x[c] === r[c]));
      // Only the columns that were sent are written over.
      if (had) Object.assign(had, r);
      else rows.push({ agreed_at: null, agreed_by: null, opted_out_at: null, opted_in_at: null, ...r });
      out = [had ?? r];
    } else if (this.op === 'delete') {
      db.tables[this.name] = rows.filter((r) => !match(r));
    } else if (this.op === 'update') {
      out = rows.filter(match);
      for (const r of out) Object.assign(r, this.patch);
    } else {
      out = rows.filter(match);
      if (this.sort) {
        const [c, asc] = this.sort;
        out = [...out].sort((a, b) => (a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0) * (asc ? 1 : -1));
      }
      if (this.max != null) out = out.slice(0, this.max);
    }
    const copy = out.map((r) => ({ ...r }));
    if (this.one) {
      if (copy.length > 1) return { data: null, error: { message: 'more than one row' } };
      if (copy.length === 0) {
        return this.one === 'single' ? { data: null, error: { message: 'no row' } } : { data: null, error: null };
      }
      return { data: copy[0], error: null };
    }
    return { data: this.op === 'select' || this.returning ? copy : null, error: null };
  }
}

function fakeClient(_url, _key, opts) {
  const bearer = opts?.global?.headers?.Authorization ?? '';
  return {
    from: (name) => new Query(name),
    // The real RPC and its expiry are exercised in outreach-guard-check.
    async rpc(name, { p_charity_id: charity_id, p_fingerprint: fingerprint, p_attempt_id: attempt_id }) {
      assert.equal(name, 'claim_outreach');
      assert.equal(_key, 'service-key');
      const claims = table('outreach_claims');
      if (claims.some(c => c.charity_id === charity_id && c.fingerprint === fingerprint)) return { data: false };
      claims.push({ charity_id, fingerprint, attempt_id });
      return { data: true };
    },
    auth: {
      getUser: async () => {
        const id = bearer.startsWith('Bearer user:') ? bearer.slice('Bearer user:'.length) : null;
        return id ? { data: { user: { id } }, error: null } : { data: { user: null }, error: { message: 'no user' } };
      },
    },
  };
}

// --- Twilio, answered here -----------------------------------------------------

// `refuse`: the error Twilio answers a send with, or null to take it.
const twilio = { requests: [], refuse: null, firstStatus: 'queued' };
const basicOf = (a) => 'Basic ' + Buffer.from(`${a.sid}:${a.token}`).toString('base64');
const jsonAnswer = (status, body) =>
  new Response(body == null ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const SM = () => 'SM' + randomUUID().replace(/-/g, '');

globalThis.fetch = async (input, init = {}) => {
  const url = String(input);
  const method = init.method ?? 'GET';
  const auth = init.headers?.Authorization ?? '';
  const body = init.body instanceof URLSearchParams ? Object.fromEntries(init.body) : null;
  twilio.requests.push({ url, method, auth, body });

  if (url.startsWith('https://api.twilio.com/2010-04-01/')) {
    // The main account's credentials reach every account under it.
    if (auth !== basicOf(MAIN)) return jsonAnswer(401, { code: 20003, message: 'Authenticate' });
    if (method === 'GET' && url.endsWith(`/Accounts/${SUB.sid}.json`)) return jsonAnswer(200, { sid: SUB.sid, auth_token: SUB.token });
    if (method === 'GET' && /\/Accounts\/AC[0-9a-f]{32}\.json$/.test(url)) return jsonAnswer(404, { code: 20404, message: 'Not found' });
    if (method === 'POST' && url.endsWith(`/Accounts/${SUB.sid}/Messages.json`)) {
      if (twilio.refuse) return jsonAnswer(400, twilio.refuse);
      return jsonAnswer(201, { sid: SM(), status: twilio.firstStatus, num_segments: '1', error_code: null, error_message: null });
    }
    return jsonAnswer(404, { code: 20404, message: 'Not found' });
  }
  throw new Error(`unexpected request: ${method} ${url}`);
};

// --- Load the functions as they are --------------------------------------------

const handlers = {};
let loading = '';
const env = {
  SUPABASE_URL: BASE,
  SUPABASE_ANON_KEY: 'anon-key',
  SUPABASE_SERVICE_ROLE_KEY: 'service-key',
  TWILIO_ACCOUNT_SID: MAIN.sid,
  TWILIO_AUTH_TOKEN: MAIN.token,
  VAPID_PUBLIC_KEY: 'vapid-public-made-up',
  VAPID_PRIVATE_KEY: 'vapid-private-made-up',
};
// Push messages, kept here and sent nowhere.
const pushes = [];
globalThis.__fakeWebPush = {
  setVapidDetails: () => {},
  sendNotification: async (sub, payload) => { pushes.push({ to: sub.endpoint, ...JSON.parse(payload) }); },
};
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handlers[loading] = h; } };
const background = [];
globalThis.EdgeRuntime = { waitUntil: (p) => background.push(p) };
globalThis.__fakeSupabase = { createClient: fakeClient };
const settle = async () => { while (background.length) await background.pop(); };

const out = mkdtempSync(join(tmpdir(), 'text-replay-'));
const fakes = {
  name: 'fakes',
  setup(b) {
    b.onResolve({ filter: /^npm:@supabase\/supabase-js/ }, () => ({ path: 'fake', namespace: 'fake' }));
    b.onLoad({ filter: /.*/, namespace: 'fake' }, () => ({
      contents: 'export const createClient = (...a) => globalThis.__fakeSupabase.createClient(...a);',
    }));
    b.onResolve({ filter: /^npm:web-push/ }, () => ({ path: 'push', namespace: 'fake-push' }));
    b.onLoad({ filter: /.*/, namespace: 'fake-push' }, () => ({
      contents: 'export default { setVapidDetails: (...a) => globalThis.__fakeWebPush.setVapidDetails(...a), sendNotification: (...a) => globalThis.__fakeWebPush.sendNotification(...a) };',
    }));
  },
};
for (const name of ['phone-text', 'text-webhook']) {
  const file = join(out, `${name}.mjs`);
  await build({ entryPoints: [join(root, 'supabase/functions', name, 'index.ts')], bundle: true, format: 'esm', platform: 'node', outfile: file, logLevel: 'silent', plugins: [fakes] });
  loading = name;
  await import(pathToFileURL(file).href);
}
const sharedFile = join(out, 'texts.mjs');
await build({ entryPoints: [join(root, 'supabase/functions/_shared/texts.ts')], bundle: true, format: 'esm', platform: 'node', outfile: sharedFile, logLevel: 'silent' });
const shared = await import(pathToFileURL(sharedFile).href);
rmSync(out, { recursive: true, force: true });

// --- Helpers --------------------------------------------------------------------

// Twilio's signature, worked out here on its own and not with the code under test.
function sign(token, url, fields) {
  let data = url;
  for (const k of Object.keys(fields).sort()) data += k + fields[k];
  return createHmac('sha1', token).update(data).digest('base64');
}

// A message from Twilio. It arrives at an inside address; the signature is
// over the public one. `signature`: left out, the message is signed as Twilio
// signs it; null, it carries none at all; anything else is sent as it is.
async function hook(query, fields, { token = SUB.token, account = SUB.sid, signature } = {}) {
  const all = { AccountSid: account, ...fields };
  const signed = signature === undefined ? sign(token, HOOK + query, all) : signature;
  const res = await handlers['text-webhook'](new Request(`http://inside.local/text-webhook${query}`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', ...(signed == null ? {} : { 'x-twilio-signature': signed }) },
    body: new URLSearchParams(all).toString(),
  }));
  return { status: res.status, text: await res.text(), type: res.headers.get('content-type') ?? '' };
}

// A text coming in to the line.
const comesIn = (from, body, extra = {}, opts) =>
  hook('?step=incoming', { MessageSid: SM(), SmsSid: 'ignored', From: from, To: LINE_NUMBER, Body: body, NumMedia: '0', NumSegments: '1', ...extra }, opts);

// A delivery report for one of ours.
const report = (text, status, extra = {}, opts) =>
  hook(`?step=status&text=${text.id}`, { MessageSid: text.twilio_message_sid, MessageStatus: status, SmsStatus: status, To: SPONSOR_NUMBER, From: LINE_NUMBER, ...extra }, opts);

async function send(body, { user = REP, bearer } = {}) {
  const res = await handlers['phone-text'](new Request('http://inside.local/phone-text', {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: bearer ?? `Bearer user:${user}` },
    body: JSON.stringify({ action: 'send', charity_id: CHARITY, customer_id: CUSTOMER, ...body }),
  }));
  const text = await res.text();
  let parsed = {};
  try { parsed = JSON.parse(text); } catch { parsed = { error: text }; }
  return { status: res.status, body: parsed };
}

const texts = () => table('text_messages');
const theText = (id) => texts().find((t) => t.id === id);
const numberRow = (n = SPONSOR_NUMBER) => table('text_numbers').find((r) => r.phone_number === n);
const sends = () => twilio.requests.filter((r) => r.url.endsWith('/Messages.json'));
// Lets the next text to the same number go without waiting out the gap.
const later = () => { for (const t of texts()) t.created_at = new Date(Date.now() - 60_000).toISOString(); };

function reset({ on = true } = {}) {
  pushes.length = 0;
  db.tables = {};
  db.asked = [];
  db.missing = new Set();
  twilio.requests = [];
  twilio.refuse = null;
  twilio.firstStatus = 'queued';
  for (const id of [REP, ADMIN]) table('profiles').push({ id, is_super_admin: false });
  table('charities').push({ id: CHARITY, name: 'Brightside Fund' });
  table('charity_members').push({ charity_id: CHARITY, user_id: REP, role: 'rep' });
  table('charity_members').push({ charity_id: CHARITY, user_id: ADMIN, role: 'admin' });
  table('customers').push({ id: CUSTOMER, charity_id: CHARITY, display_name: 'Harlow Community Foundation', archived_at: null, website_phone: null, filing_phone: null });
  // The database fills a person's charity in from their sponsor.
  table('customer_contacts').push({ id: CONTACT, customer_id: CUSTOMER, charity_id: CHARITY, phone: '(555) 301-0177', is_primary: true });
  table('phone_lines').push({ id: LINE, charity_id: CHARITY, phone_number: LINE_NUMBER, twilio_account_sid: SUB.sid, active: true, texts_enabled: on });
  table('push_subscriptions').push({ user_id: REP, endpoint: 'push:rep', p256dh: 'k', auth: 'a' });
  table('push_subscriptions').push({ user_id: ADMIN, endpoint: 'push:admin', p256dh: 'k', auth: 'a' });
}

// One text Twilio took, with the agreement ticked.
async function sentText(words = 'Thank you for meeting with us on Tuesday.') {
  const r = await send({ body: words, agreed: true });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return theText(r.body.text_id);
}

let passed = 0;
async function check(name, run) {
  await run();
  passed += 1;
  console.log(`ok  ${name}`);
}

// --- The checks -------------------------------------------------------------------

await check('the reserved words are read the way the carriers read them', async () => {
  for (const w of ['STOP', 'stop', ' Stop. ', 'STOPALL', 'unsubscribe', 'Cancel', 'END', 'quit', 'REVOKE', 'OptOut']) {
    assert.equal(shared.keywordOf(w), 'stop', w);
  }
  for (const w of ['START', 'unstop', 'Yes']) assert.equal(shared.keywordOf(w), 'start', w);
  for (const w of ['HELP', 'info']) assert.equal(shared.keywordOf(w), 'help', w);
  for (const w of ['Please stop by on Friday', 'Yes, Tuesday works', 'stop it', '', 'the end']) assert.equal(shared.keywordOf(w), null, w);
  // What Twilio itself says wins over the words.
  assert.equal(shared.keywordOf('ARRET', 'STOP'), 'stop');
});

await check('a status is only ever taken from one that comes before it', async () => {
  assert.deepEqual(shared.statusesBefore('queued'), ['starting']);
  assert.deepEqual(shared.statusesBefore('sent'), ['starting', 'queued', 'sending']);
  assert.deepEqual(shared.statusesBefore('delivered'), ['starting', 'queued', 'sending', 'sent']);
  assert.deepEqual(shared.statusesBefore('failed'), ['starting', 'queued', 'sending', 'sent']);
  assert.deepEqual(shared.statusesBefore('received'), []);
  assert.equal(shared.statusFromTwilio('accepted'), 'queued');
  assert.equal(shared.statusFromTwilio('read'), 'delivered');
  assert.equal(shared.statusFromTwilio('canceled'), 'failed');
  assert.equal(shared.statusFromTwilio('receiving'), null);
});

await check('a text Twilio takes: the row, what Twilio was asked, and the answer', async () => {
  reset();
  const r = await send({ body: '  Thank you for meeting with us on Tuesday.  ', agreed: true });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.status, 'queued');
  const asked = sends();
  assert.equal(asked.length, 1);
  assert.ok(asked[0].url.includes(`/Accounts/${SUB.sid}/`), 'sent from the account that holds the line');
  assert.equal(asked[0].auth, basicOf(MAIN));
  assert.equal(asked[0].body.To, SPONSOR_NUMBER);
  assert.equal(asked[0].body.From, LINE_NUMBER);
  // The first text to a number says who it is from and how to stop it.
  assert.equal(asked[0].body.Body, 'Thank you for meeting with us on Tuesday.\nBrightside Fund. Reply STOP to opt out.');
  assert.equal(asked[0].body.StatusCallback, `${HOOK}?step=status&text=${r.body.text_id}`);
  const row = theText(r.body.text_id);
  assert.equal(row.status, 'queued');
  assert.equal(row.direction, 'outbound');
  assert.equal(row.customer_id, CUSTOMER);
  assert.equal(row.contact_id, CONTACT);
  assert.equal(row.rep_id, REP);
  assert.equal(row.other_number, SPONSOR_NUMBER);
  assert.equal(row.body, asked[0].body.Body, 'History keeps the words as they were sent');
  assert.equal(row.segments, 1);
  assert.match(row.twilio_message_sid, /^SM[0-9a-f]{32}$/);
  assert.ok(numberRow().agreed_at, 'the tick is remembered');
  assert.equal(numberRow().agreed_by, REP);
  assert.ok(!JSON.stringify(r.body).includes('AC') && !JSON.stringify(r.body).includes('SM'), 'none of Twilio\'s ids goes back to the screen');

  // The next one needs no tick and carries no tail.
  later();
  const again = await send({ body: 'See you then.' });
  assert.equal(again.status, 200, JSON.stringify(again.body));
  assert.equal(sends().at(-1).body.Body, 'See you then.');
});

await check('a text is refused before Twilio is asked when it should be', async () => {
  reset({ on: false });
  assert.equal((await send({ body: 'Hello', agreed: true })).body.error, 'texts-off');
  reset();
  db.tables.phone_lines = [];
  assert.equal((await send({ body: 'Hello', agreed: true })).body.error, 'no-line');
  reset();
  assert.equal((await send({ body: 'Hello', agreed: true }, { user: randomUUID() })).status, 403);
  // An agent acting for a person: a text is sent by a person, in the app.
  const claims = Buffer.from(JSON.stringify({ sub: REP, client_id: 'an-agent' })).toString('base64url');
  assert.equal((await send({ body: 'Hello', agreed: true }, { bearer: `Bearer x.${claims}.y` })).status, 403);
  assert.equal((await send({ body: '   ', agreed: true })).body.error, 'empty');
  assert.equal((await send({ body: 'x'.repeat(481), agreed: true })).body.error, 'too-long');
  assert.equal((await send({ body: 'x'.repeat(480) })).body.error, 'need-agreement');
  assert.equal((await send({ body: 'Hello', agreed: 'yes' })).body.error, 'need-agreement', 'the tick is true or it is not there');
  assert.equal((await send({ body: 'Hello', agreed: true, customer_id: randomUUID() })).body.error, 'customer-not-found');
  table('customers')[0].archived_at = new Date().toISOString();
  assert.equal((await send({ body: 'Hello', agreed: true })).body.error, 'customer-archived');
  reset();
  table('customer_contacts')[0].phone = null;
  assert.equal((await send({ body: 'Hello', agreed: true })).body.error, 'no-number');
  table('customer_contacts')[0].phone = '+44 20 7946 0958';
  assert.equal((await send({ body: 'Hello', agreed: true })).body.error, 'not-us-number');
  table('customer_contacts')[0].phone = LINE_NUMBER;
  assert.equal((await send({ body: 'Hello', agreed: true })).body.error, 'same-number');
  assert.equal(sends().length, 0, 'Twilio was never asked');
  assert.equal(texts().length, 0, 'and nothing was written');
  assert.equal(table('text_numbers').length, 0);
});

await check('before the migration has run every send is refused and nothing is written', async () => {
  reset();
  db.missing.add('phone_lines');
  const r = await send({ body: 'Hello', agreed: true });
  assert.equal(r.status, 503);
  assert.equal(r.body.error, 'texts-not-ready');
  reset();
  db.missing.add('text_numbers');
  assert.equal((await send({ body: 'Hello', agreed: true })).body.error, 'texts-not-ready');
  assert.equal(sends().length, 0);
});

await check('a second press seconds later sends nothing, and a line has a day\'s limit', async () => {
  reset();
  await sentText();
  assert.equal((await send({ body: 'Thank you for meeting with us on Tuesday.' })).body.error, 'too-soon');
  assert.equal(sends().length, 1);
  later();
  for (let i = 0; i < shared.TEXTS_A_DAY; i++) {
    texts().push({ id: randomUUID(), charity_id: CHARITY, line_id: LINE, direction: 'outbound', status: 'delivered', other_number: UNKNOWN_NUMBER, twilio_message_sid: SM(), created_at: new Date(Date.now() - 3_600_000).toISOString() });
  }
  assert.equal((await send({ body: 'One more.' })).body.error, 'too-many');
  assert.equal(sends().length, 1);
});

await check('a text Twilio refuses is kept as failed, with Twilio\'s reason', async () => {
  reset();
  twilio.refuse = { code: 21614, message: "'To' number is not a valid mobile number", status: 400 };
  const r = await send({ body: 'Hello there.', agreed: true });
  assert.equal(r.status, 502);
  assert.equal(r.body.error, 'twilio-failed');
  assert.equal(r.body.code, 21614);
  const row = theText(r.body.text_id);
  assert.equal(row.status, 'failed');
  assert.equal(row.error_code, 21614);
  assert.match(row.last_error, /^twilio 400 21614/);
  assert.equal(row.twilio_message_sid, null);
  assert.ok(!JSON.stringify(r.body).includes('AC'), 'no account id goes back to the screen');
  // A failed try does not make the rep wait, and the next one is still the first.
  twilio.refuse = null;
  const again = await send({ body: 'Hello there.' });
  assert.equal(again.status, 200, JSON.stringify(again.body));
  assert.ok(sends().at(-1).body.Body.endsWith('Reply STOP to opt out.'));
});

await check('Twilio refusing because the person said STOP marks the number', async () => {
  reset();
  twilio.refuse = { code: 21610, message: 'Attempt to send to unsubscribed recipient', status: 400 };
  const r = await send({ body: 'Hello there.', agreed: true });
  assert.equal(r.body.code, 21610);
  assert.ok(numberRow().opted_out_at);
  twilio.refuse = null;
  assert.equal((await send({ body: 'Hello again.' })).body.error, 'opted-out');
  assert.equal(sends().length, 1);
});

await check('each delivery report in order', async () => {
  reset();
  const t = await sentText();
  assert.equal((await report(t, 'sending')).status, 204);
  assert.equal(theText(t.id).status, 'sending');
  assert.equal((await report(t, 'sent')).status, 204);
  assert.equal(theText(t.id).status, 'sent');
  assert.ok(theText(t.id).sent_at);
  assert.equal(theText(t.id).delivered_at, null);
  assert.equal((await report(t, 'delivered', { RawDlrDoneDate: '2612110731' })).status, 204);
  assert.equal(theText(t.id).status, 'delivered');
  assert.ok(theText(t.id).delivered_at);
  assert.equal(theText(t.id).error_code, null);
});

await check('delivery reports out of order, and twice', async () => {
  reset();
  const t = await sentText();
  await report(t, 'delivered');
  const at = theText(t.id).status_at;
  for (const late of ['sent', 'sending', 'queued', 'delivered', 'undelivered', 'failed']) {
    assert.equal((await report(t, late, { ErrorCode: '30003' })).status, 204, late);
    assert.equal(theText(t.id).status, 'delivered', `a late "${late}" does not undo delivered`);
  }
  assert.equal(theText(t.id).status_at, at, 'nothing was written by the late ones');
  assert.equal(theText(t.id).error_code, null);
  assert.equal(theText(t.id).sent_at, null, 'a late "sent" writes no time either');

  // The carrier could not deliver it: the reason is kept, and stays.
  reset();
  const u = await sentText();
  await report(u, 'sent');
  await report(u, 'undelivered', { ErrorCode: '30003' });
  assert.equal(theText(u.id).status, 'undelivered');
  assert.equal(theText(u.id).error_code, 30003);
  await report(u, 'delivered');
  await report(u, 'sent');
  assert.equal(theText(u.id).status, 'undelivered');

  // Failed outright, with "sending" arriving after it.
  reset();
  const f = await sentText();
  await report(f, 'failed', { ErrorCode: '30034' });
  await report(f, 'sending');
  assert.equal(theText(f.id).status, 'failed');
  assert.equal(theText(f.id).error_code, 30034);

  // A status the app has no word for changes nothing.
  assert.equal((await report(f, 'partially_delivered')).status, 204);
  assert.equal(theText(f.id).status, 'failed');
});

await check('a report that beats our own save still finds its row', async () => {
  reset();
  const t = await sentText();
  const sid = t.twilio_message_sid;
  // As if Twilio's report arrived before phone-text had written anything back.
  Object.assign(theText(t.id), { twilio_message_sid: null, status: 'starting' });
  assert.equal((await report({ id: t.id, twilio_message_sid: sid }, 'sent')).status, 204);
  assert.equal(theText(t.id).status, 'sent');
  assert.equal(theText(t.id).twilio_message_sid, sid);
});

await check('a report is refused when it is not this text\'s', async () => {
  reset();
  const t = await sentText();
  // Some other message's report, sent to this row's address.
  assert.equal((await report({ id: t.id, twilio_message_sid: SM() }, 'failed')).status, 409);
  // A row that does not exist, and a text that came in.
  assert.equal((await report({ id: randomUUID(), twilio_message_sid: SM() }, 'delivered')).status, 404);
  await comesIn(SPONSOR_NUMBER, 'Thanks!');
  const came = texts().find((x) => x.direction === 'inbound');
  assert.equal((await report(came, 'failed')).status, 404);
  assert.equal(theText(came.id).status, 'received');
  // Signed, truly, by the main account, but naming an account the row is not in.
  assert.equal((await report(t, 'failed', {}, { account: MAIN.sid, token: MAIN.token })).status, 403);
  assert.equal(theText(t.id).status, 'queued');
});

await check('a reply from a number we texted is filed on that sponsor, and the rep is told', async () => {
  reset();
  // The number is on no record at all: the thread is what says whose it is.
  const t = await sentText();
  table('customer_contacts')[0].phone = '555-000-0000';
  const r = await comesIn(SPONSOR_NUMBER, 'Tuesday works. See you then.');
  assert.equal(r.status, 200);
  assert.match(r.type, /text\/xml/);
  assert.equal(r.text, '<?xml version="1.0" encoding="UTF-8"?><Response></Response>', 'the app says nothing back');
  const came = texts().find((x) => x.direction === 'inbound');
  assert.equal(came.status, 'received');
  assert.equal(came.customer_id, CUSTOMER);
  assert.equal(came.contact_id, t.contact_id);
  assert.equal(came.rep_id, null);
  assert.equal(came.other_number, SPONSOR_NUMBER);
  assert.equal(came.body, 'Tuesday works. See you then.');
  assert.equal(came.keyword, null);
  assert.equal(came.line_id, LINE);
  await settle();
  assert.equal(pushes.length, 1);
  assert.equal(pushes[0].to, 'push:rep', 'the rep who texted them');
  assert.equal(pushes[0].url, `/contact/${CUSTOMER}`);
  assert.ok(pushes[0].body.includes('Harlow Community Foundation'));
  assert.ok(!JSON.stringify(pushes[0]).includes('555') && !pushes[0].body.includes('Tuesday'), 'a push never carries the number or the words');
});

await check('a first text from a number one sponsor has is filed on it, and the admins are told', async () => {
  reset();
  await comesIn(SPONSOR_NUMBER, 'Is this the right number for the fund?', { NumMedia: '2' });
  const came = texts()[0];
  assert.equal(came.customer_id, CUSTOMER);
  assert.equal(came.contact_id, CONTACT);
  assert.equal(came.media_count, 2, 'pictures are counted');
  await settle();
  assert.deepEqual(pushes.map((p) => p.to), ['push:admin'], 'nobody texted them and nobody is locked in');
  // The same number written on the sponsor's own record, in another shape.
  reset();
  table('customer_contacts')[0].phone = null;
  table('customers')[0].website_phone = '1 (555) 301-0177 ext 4';
  await comesIn(SPONSOR_NUMBER, 'Hello');
  assert.equal(texts()[0].customer_id, CUSTOMER);
  assert.equal(texts()[0].contact_id, null);
  await settle();
});

await check('a text from a number nobody has is kept, unfiled, and nobody is pinged', async () => {
  reset();
  const r = await comesIn(UNKNOWN_NUMBER, 'You have won a prize');
  assert.equal(r.status, 200);
  const came = texts()[0];
  assert.equal(came.customer_id, null);
  assert.equal(came.contact_id, null);
  assert.equal(came.charity_id, CHARITY);
  assert.equal(came.other_number, UNKNOWN_NUMBER);
  assert.equal(came.body, 'You have won a prize');
  // A number two sponsors share cannot be told apart either.
  table('customers').push({ id: OTHER_CUSTOMER, charity_id: CHARITY, display_name: 'Second Fund', archived_at: null, website_phone: '555.301.0177', filing_phone: null });
  await comesIn(SPONSOR_NUMBER, 'Which of you is this?');
  assert.equal(texts()[1].customer_id, null);
  // A number from outside the US is kept as Twilio wrote it.
  await comesIn('+442079460958', 'Hello from abroad');
  assert.equal(texts()[2].other_number, '+442079460958');
  assert.equal(texts()[2].customer_id, null);
  await settle();
  assert.equal(pushes.length, 0);
});

await check('the same text arriving twice is kept once', async () => {
  reset();
  const sid = SM();
  await comesIn(SPONSOR_NUMBER, 'Hello', { MessageSid: sid });
  const again = await comesIn(SPONSOR_NUMBER, 'Hello', { MessageSid: sid });
  assert.equal(again.status, 200);
  assert.equal(texts().length, 1);
  await settle();
  assert.equal(pushes.length, 1);
});

await check('a text to a number that is no line of ours, or from the wrong account, keeps nothing', async () => {
  reset();
  await comesIn(SPONSOR_NUMBER, 'Hello', { To: '+15552010999' });
  assert.equal(texts().length, 0);
  // Signed, truly, by the main account: but the line is the sub-account's.
  const r = await comesIn(SPONSOR_NUMBER, 'Hello', {}, { account: MAIN.sid, token: MAIN.token });
  assert.equal(r.status, 200);
  assert.equal(texts().length, 0);
});

await check('a text coming in is kept while the line\'s switch is off', async () => {
  reset({ on: false });
  await comesIn(SPONSOR_NUMBER, 'STOP');
  assert.equal(texts().length, 1);
  assert.ok(numberRow().opted_out_at, 'and STOP is remembered for the day it is turned on');
});

await check('STOP, then a send, then START', async () => {
  reset();
  await sentText();
  const agreed = numberRow().agreed_at;
  await comesIn(SPONSOR_NUMBER, ' Stop ');
  const stop = texts().find((x) => x.direction === 'inbound');
  assert.equal(stop.keyword, 'stop');
  assert.equal(stop.customer_id, CUSTOMER, 'it shows in the sponsor\'s History');
  assert.ok(numberRow().opted_out_at);
  assert.equal(numberRow().agreed_at, agreed, 'what was known before is kept');
  await settle();
  assert.equal(pushes.length, 0, 'a reserved word pings nobody');

  later();
  const before = sends().length;
  const r = await send({ body: 'One more thing.', agreed: true });
  assert.equal(r.status, 409);
  assert.equal(r.body.error, 'opted-out');
  assert.equal(sends().length, before, 'Twilio is not asked');
  const kept = theText(r.body.text_id);
  assert.equal(kept.status, 'refused');
  assert.equal(kept.refused_for, 'opted-out');
  assert.equal(kept.body, 'One more thing.');
  assert.equal(kept.customer_id, CUSTOMER);
  assert.equal(kept.rep_id, REP);

  // Another rep of the same charity is refused the same way.
  assert.equal((await send({ body: 'Hello', agreed: true }, { user: ADMIN })).body.error, 'opted-out');

  await comesIn(SPONSOR_NUMBER, 'START');
  assert.equal(texts().at(-1).keyword, 'start');
  assert.equal(numberRow().opted_out_at, null);
  assert.ok(numberRow().opted_in_at);
  later();
  assert.equal((await send({ body: 'Welcome back.' })).status, 200);
  // The refused tries did not count as a first text, and the real one did.
  assert.equal(sends().at(-1).body.Body, 'Welcome back.');
});

await check('"Yes" is an ordinary answer unless the person had said STOP', async () => {
  reset();
  await sentText('Can we meet on Tuesday?');
  await comesIn(SPONSOR_NUMBER, 'Yes');
  assert.equal(texts().at(-1).keyword, null);
  assert.equal(numberRow().opted_in_at, null);
  await comesIn(SPONSOR_NUMBER, 'STOP');
  await comesIn(SPONSOR_NUMBER, 'yes');
  assert.equal(texts().at(-1).keyword, 'start');
  assert.equal(numberRow().opted_out_at, null);
  // HELP is kept and changes nothing. Twilio answers it.
  await comesIn(SPONSOR_NUMBER, 'HELP');
  assert.equal(texts().at(-1).keyword, 'help');
  assert.equal(numberRow().opted_out_at, null);
  // Twilio's own word for it, where its Advanced Opt-Out is on.
  await comesIn(SPONSOR_NUMBER, 'ARRET', { OptOutType: 'STOP' });
  assert.equal(texts().at(-1).keyword, 'stop');
  assert.ok(numberRow().opted_out_at);
});

await check('Twilio reporting 21610 on a text it had taken marks the number', async () => {
  reset();
  const t = await sentText();
  await report(t, 'failed', { ErrorCode: '21610' });
  assert.equal(theText(t.id).error_code, 21610);
  assert.ok(numberRow().opted_out_at);
});

await check('a message with a bad signature is refused and nothing is read or written', async () => {
  reset();
  const t = await sentText();
  const rows = JSON.stringify(db.tables);
  db.asked = [];
  const tries = [
    // No signature at all, a made-up one, and one made with the wrong secret.
    () => comesIn(SPONSOR_NUMBER, 'STOP', {}, { signature: null }),
    () => comesIn(SPONSOR_NUMBER, 'STOP', {}, { signature: 'bm90IGEgc2lnbmF0dXJl' }),
    () => comesIn(SPONSOR_NUMBER, 'STOP', {}, { token: 'guessed-token' }),
    () => report(t, 'delivered', {}, { signature: null }),
    () => report(t, 'failed', { ErrorCode: '21610' }, { token: 'guessed-token' }),
    // A real Twilio account that is not ours signs with its own secret.
    () => comesIn(SPONSOR_NUMBER, 'STOP', {}, { account: STRANGER.sid, token: STRANGER.token }),
    // Signed for one address and sent to another.
    () => hook(`?step=status&text=${t.id}`, { MessageSid: t.twilio_message_sid, MessageStatus: 'failed' }, { signature: sign(SUB.token, `${HOOK}?step=status&text=${randomUUID()}`, { AccountSid: SUB.sid, MessageSid: t.twilio_message_sid, MessageStatus: 'failed' }) }),
    // No account named.
    () => hook('?step=incoming', { AccountSid: '', From: SPONSOR_NUMBER, To: LINE_NUMBER, Body: 'STOP', MessageSid: SM() }),
  ];
  for (const attempt of tries) assert.equal((await attempt()).status, 403);
  assert.equal(JSON.stringify(db.tables), rows, 'not a row changed');
  assert.deepEqual(db.asked, [], 'the database was not even asked');
  // A changed word after signing fails the same way.
  const fields = { AccountSid: SUB.sid, MessageSid: SM(), From: SPONSOR_NUMBER, To: LINE_NUMBER, Body: 'Hello' };
  const tampered = await hook('?step=incoming', { ...fields, Body: 'STOP' }, { signature: sign(SUB.token, `${HOOK}?step=incoming`, fields) });
  assert.equal(tampered.status, 403);
  // And the same messages, signed properly, are taken: by the account's own
  // secret, or by the main account's for a message naming the sub-account.
  assert.equal((await report(t, 'delivered')).status, 204);
  assert.equal((await comesIn(SPONSOR_NUMBER, 'Thanks', {}, { token: MAIN.token })).status, 200);
  assert.equal(texts().filter((x) => x.direction === 'inbound').length, 1);
});

await check('anything that is not a text step is turned away', async () => {
  reset();
  assert.equal((await hook('?step=answer', { MessageSid: SM() })).status, 400);
  assert.equal((await hook('?step=status&text=not-an-id', { MessageSid: SM(), MessageStatus: 'sent' })).status, 400);
  assert.equal((await hook('?step=incoming', { From: SPONSOR_NUMBER, To: LINE_NUMBER, Body: 'Hi', MessageSid: 'nonsense' })).status, 400);
  const got = await handlers['text-webhook'](new Request('http://inside.local/text-webhook?step=incoming'));
  assert.equal(got.status, 405);
});

// What move_phone_line() does to the rows (scripts/phone-line-admin-check.sh
// tries the function itself): the old row is retired and kept, and a new row
// for the same number is made on the other charity with its switch off.
await check('after the line is moved to another charity, texts follow the number and what was filed stays', async () => {
  reset();
  const before = await sentText();
  const NEW_CHARITY = randomUUID(), NEW_LINE = randomUUID(), NEW_REP = randomUUID(), NEW_SPONSOR = randomUUID();
  table('profiles').push({ id: NEW_REP, is_super_admin: false });
  table('charities').push({ id: NEW_CHARITY, name: 'Larkspur Relief' });
  table('charity_members').push({ charity_id: NEW_CHARITY, user_id: NEW_REP, role: 'rep' });
  table('customers').push({ id: NEW_SPONSOR, charity_id: NEW_CHARITY, display_name: 'Harlow Community Foundation', archived_at: null, website_phone: null, filing_phone: null });
  table('customer_contacts').push({ id: randomUUID(), customer_id: NEW_SPONSOR, charity_id: NEW_CHARITY, phone: '(555) 301-0177', is_primary: true });
  const old = table('phone_lines')[0];
  Object.assign(old, { active: false, retired_at: new Date().toISOString() });
  table('phone_lines').push({ id: NEW_LINE, charity_id: NEW_CHARITY, phone_number: LINE_NUMBER, twilio_account_sid: SUB.sid, active: true, texts_enabled: false, moved_from: LINE });
  const asNew = (body) => send({ charity_id: NEW_CHARITY, customer_id: NEW_SPONSOR, ...body }, { user: NEW_REP });

  // phone-text: the charity it left has no line; the one it went to has it, switched off.
  later();
  assert.equal((await send({ body: 'Hello', agreed: true })).body.error, 'no-line');
  assert.equal((await asNew({ body: 'Hello', agreed: true })).body.error, 'texts-off', 'the switch came back off');
  assert.equal(sends().length, 1, 'Twilio was not asked again');

  // text-webhook: a text to the number is filed under the charity that holds it now.
  assert.equal((await comesIn(SPONSOR_NUMBER, 'Is this still your number?')).status, 200);
  const cameIn = texts().at(-1);
  assert.equal(cameIn.charity_id, NEW_CHARITY);
  assert.equal(cameIn.line_id, NEW_LINE);
  assert.equal(cameIn.customer_id, NEW_SPONSOR, 'on that charity\'s own sponsor with the number');

  // Turned on there, the new charity texts from the same number, and asks for the agreement itself.
  table('phone_lines')[1].texts_enabled = true;
  assert.equal((await asNew({ body: 'Yes, it is.' })).body.error, 'need-agreement', 'who agreed stays with the old charity');
  const sent = await asNew({ body: 'Yes, it is.', agreed: true });
  assert.equal(sent.status, 200, JSON.stringify(sent.body));
  assert.equal(sends().at(-1).body.From, LINE_NUMBER);
  assert.equal(theText(sent.body.text_id).charity_id, NEW_CHARITY);
  assert.equal(theText(sent.body.text_id).line_id, NEW_LINE);

  // The old charity's text is where it was, and a report that lands late still reaches it.
  assert.equal((await report(before, 'delivered')).status, 204);
  const kept = theText(before.id);
  assert.equal(kept.status, 'delivered');
  assert.equal(kept.charity_id, CHARITY);
  assert.equal(kept.line_id, LINE);
  assert.equal(texts().filter((t) => t.charity_id === CHARITY).length, 1, 'nothing new was filed under the old charity');
});

console.log(`\n${passed} checks passed.`);
