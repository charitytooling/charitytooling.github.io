// Tries the phone functions (to-do card #7: Call, and Talk here) without
// Twilio, without a database and without a real call.
//
//   node scripts/phone-replay.mjs
//
// It bundles supabase/functions/phone-call and phone-webhook as they are,
// swaps the Supabase client for a small one that keeps its rows in memory,
// answers Twilio's addresses itself, and then plays a call through: the
// messages Twilio would send, signed the way Twilio signs them, in order, out
// of order and twice. Every number, id and token in here is made up.
//
// It proves the functions' own logic. It cannot prove that Twilio behaves as
// its documentation says: one real call does that.

import { build } from 'esbuild';
import { createHmac, createHash, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// --- Made-up fixtures ---------------------------------------------------------

const MAIN = { sid: 'AC' + 'a'.repeat(32), token: 'main-token-made-up' };
const SUB = { sid: 'AC' + 'b'.repeat(32), token: 'sub-token-made-up' };
// Talk here: the API key made in the charity's own account, and the app
// Twilio makes for the line's browser calls.
const KEY = { sid: 'SK' + 'e'.repeat(32), secret: 'key-secret-made-up' };
const APP = 'AP' + 'f'.repeat(32);
const BASE = 'https://project.example.test';
const HOOK = `${BASE}/functions/v1/phone-webhook`;
const LINE_NUMBER = '+15550100100';
const REP_NUMBER = '+15552010142';
const SPONSOR_NUMBER = '+15553010177';
const CHARITY = randomUUID();
const OTHER_CHARITY = randomUUID();
const REP = randomUUID();
const CUSTOMER = randomUUID();
const CONTACT = randomUUID();
const LINE = randomUUID();

// --- A Supabase client that keeps its rows in memory --------------------------

const db = { tables: {}, files: new Map(), signals: [], asked: [] };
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
  select(columns) {
    if (this.op !== 'select') this.returning = true;
    else this.columns = columns ?? '';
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
    this.conflict = opts?.onConflict ?? 'id';
    this.keepFirst = opts?.ignoreDuplicates === true;
    return this;
  }
  update(patch) {
    this.op = 'update';
    this.patch = patch;
    return this;
  }
  delete() {
    this.op = 'delete';
    return this;
  }
  // SQL's rules: a comparison with an empty value is never true.
  eq(c, v) { this.filters.push((r) => r[c] != null && r[c] === v); return this; }
  neq(c, v) { this.filters.push((r) => r[c] != null && r[c] !== v); return this; }
  // Postgres's ILIKE: % is anything, and case does not count.
  ilike(c, pattern) {
    const re = new RegExp('^' + pattern.split('%').map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$', 'i');
    this.filters.push((r) => r[c] != null && re.test(String(r[c])));
    return this;
  }
  in(c, vs) { this.filters.push((r) => r[c] != null && vs.includes(r[c])); return this; }
  is(c, v) { assert.equal(v, null); this.filters.push((r) => r[c] == null); return this; }
  not(c, op, v) { assert.equal(op, 'is'); assert.equal(v, null); this.filters.push((r) => r[c] != null); return this; }
  lt(c, v) { this.filters.push((r) => r[c] != null && r[c] < v); return this; }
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
    const rows = table(this.name);
    const match = (r) => this.filters.every((f) => f(r));
    let out = [];
    if (this.op === 'insert') {
      for (const r of this.rows) {
        if (this.name === 'notes' && db.refuseNotes) return { data: null, error: { message: 'refused' } };
        // The columns the database fills in by itself.
        const now = new Date().toISOString();
        const row = { id: randomUUID(), created_at: now, ...(this.name === 'calls' ? { started_at: now, via: 'phone' } : {}), ...r };
        rows.push(row);
        out.push(row);
      }
    } else if (this.op === 'upsert') {
      const r = this.rows[0];
      // One column, or several with commas between: a row is the same row
      // when it matches on all of them.
      const keys = this.conflict.split(',').map((k) => k.trim());
      const had = rows.find((x) => keys.every((k) => x[k] === r[k]));
      // "ignoreDuplicates": the row already there is left as it is.
      if (had && !this.keepFirst) Object.assign(had, r);
      else if (!had) rows.push({ ...r });
      out = [had ?? r];
    } else if (this.op === 'update') {
      out = rows.filter(match);
      for (const r of out) Object.assign(r, this.patch);
    } else if (this.op === 'delete') {
      out = rows.filter(match);
      db.tables[this.name] = rows.filter((r) => !match(r));
    } else {
      // A database where the live-words migration has not run.
      if (db.noLiveColumn && /\blive_enabled\b/.test(this.columns ?? '')) {
        return { data: null, error: { message: 'column phone_lines.live_enabled does not exist' } };
      }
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

function fakeClient(_url, key, opts) {
  const bearer = opts?.global?.headers?.Authorization ?? '';
  return {
    from: (name) => new Query(name),
    rpc: async (fn) => (fn === 'approach_signals' ? { data: db.signals, error: null } : { data: null, error: { message: 'no such function' } }),
    auth: {
      getUser: async () => {
        const id = bearer.startsWith('Bearer user:') ? bearer.slice('Bearer user:'.length) : null;
        return id ? { data: { user: { id } }, error: null } : { data: { user: null }, error: { message: 'no user' } };
      },
    },
    storage: {
      from: (bucket) => ({
        upload: async (path, bytes) => {
          assert.equal(key, 'service-key', 'only the service role stores audio');
          db.files.set(`${bucket}/${path}`, bytes);
          return { data: { path }, error: null };
        },
        remove: async (paths) => {
          for (const p of paths) db.files.delete(`${bucket}/${p}`);
          return { data: [], error: null };
        },
      }),
    },
  };
}

// --- Twilio, answered here -----------------------------------------------------

const twilio = { requests: [], failCalls: false, failApps: false, answeredCalls: false, refuseTranscripts: false };
const basicOf = (a) => 'Basic ' + Buffer.from(`${a.sid}:${a.token}`).toString('base64');
const jsonAnswer = (status, body) =>
  new Response(body == null ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

globalThis.fetch = async (input, init = {}) => {
  const url = String(input);
  const method = init.method ?? 'GET';
  const auth = init.headers?.Authorization ?? '';
  const body = init.body instanceof URLSearchParams ? Object.fromEntries(init.body) : init.body ? JSON.parse(init.body) : null;
  twilio.requests.push({ url, method, auth, body });

  if (url.startsWith('https://api.twilio.com/2010-04-01/')) {
    // The main account's credentials reach every account's calls and recordings.
    if (auth !== basicOf(MAIN)) return jsonAnswer(401, { code: 20003, message: 'Authenticate' });
    if (method === 'GET' && url.endsWith(`/Accounts/${SUB.sid}.json`)) return jsonAnswer(200, { sid: SUB.sid, auth_token: SUB.token });
    if (method === 'POST' && url.endsWith('/Calls.json')) {
      if (twilio.failCalls) return jsonAnswer(400, { code: 21215, message: 'Not allowed' });
      return jsonAnswer(201, { sid: 'CA' + randomUUID().replace(/-/g, ''), status: 'queued' });
    }
    if (method === 'POST' && /\/Calls\/CA[0-9a-zA-Z]+\.json$/.test(url)) {
      // A call that was answered in the meantime cannot be canceled, only ended.
      if (twilio.answeredCalls && body.Status === 'canceled') return jsonAnswer(400, { code: 21220, message: 'Call is not in-progress. Cannot redirect.' });
      return jsonAnswer(200, { status: body.Status });
    }
    if (method === 'POST' && url.endsWith('/Applications.json')) {
      if (twilio.failApps) return jsonAnswer(400, { code: 20001, message: 'Not allowed' });
      return jsonAnswer(201, { sid: APP, voice_url: body.VoiceUrl });
    }
    if (method === 'GET' && /\/Recordings\/RE[0-9a-f]{32}\.mp3/.test(url)) return new Response(new Uint8Array([1, 2, 3, 4]), { status: 200 });
    if (method === 'DELETE' && /\/Recordings\/RE[0-9a-f]{32}\.json$/.test(url)) return new Response(null, { status: 204 });
    return jsonAnswer(404, { code: 20404, message: 'Not found' });
  }
  if (url.startsWith('https://voice.twilio.com/')) {
    // This address takes the owning account's own credentials.
    if (auth !== basicOf(SUB) && auth !== basicOf(MAIN)) return jsonAnswer(401, { code: 20003 });
    if (url.endsWith('/v2/Configurations/Transcription')) return jsonAnswer(201, { id: 'voice_transcriptionconfiguration_madeup' });
    if (url.endsWith('/v3/Transcriptions') && twilio.refuseTranscripts === 'addendum') {
      return jsonAnswer(403, { code: 46009, message: 'Account must accept the addendum' });
    }
    if (url.endsWith('/v3/Transcriptions') && twilio.refuseTranscripts) {
      return jsonAnswer(400, { code: 1308, message: 'Malformed request body', httpStatusCode: 400, userError: true, params: { field: 'participants', sourceId: 'RE' + 'd'.repeat(32), to: '+15553010177' } });
    }
    if (url.endsWith('/v3/Transcriptions')) return jsonAnswer(202, { status: 'PENDING', transcription: { id: 'voice_transcription_madeup' } });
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
  [`TWILIO_VOICE_KEY_${SUB.sid}`]: `${KEY.sid}:${KEY.secret}`,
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

const out = mkdtempSync(join(tmpdir(), 'phone-replay-'));
for (const name of ['phone-call', 'phone-webhook']) {
  const file = join(out, `${name}.mjs`);
  await build({
    entryPoints: [join(root, 'supabase/functions', name, 'index.ts')],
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
        b.onResolve({ filter: /^npm:web-push/ }, () => ({ path: 'push', namespace: 'fake-push' }));
        b.onLoad({ filter: /.*/, namespace: 'fake-push' }, () => ({
          contents: 'export default { setVapidDetails: (...a) => globalThis.__fakeWebPush.setVapidDetails(...a), sendNotification: (...a) => globalThis.__fakeWebPush.sendNotification(...a) };',
        }));
      },
    }],
  });
  loading = name;
  await import(pathToFileURL(file).href);
}
const sharedFile = join(out, 'twilio.mjs');
await build({ entryPoints: [join(root, 'supabase/functions/_shared/twilio.ts')], bundle: true, format: 'esm', platform: 'node', outfile: sharedFile, logLevel: 'silent' });
const shared = await import(pathToFileURL(sharedFile).href);
rmSync(out, { recursive: true, force: true });

// --- Helpers --------------------------------------------------------------------

// Twilio's signature, worked out here on its own and not with the code under test.
function sign(token, url, fields) {
  let data = url;
  if (fields) for (const k of Object.keys(fields).sort()) data += k + fields[k];
  return createHmac('sha1', token).update(data).digest('base64');
}

// A message from Twilio about a call. It arrives at an inside address; the
// signature is over the public one.
async function hook(step, callId, fields, { token = SUB.token, account = SUB.sid, signature, rep } = {}) {
  const all = { AccountSid: account, ...fields };
  const query = `?call=${callId}&step=${step}${rep ? `&rep=${rep}` : ''}`;
  const res = await handlers['phone-webhook'](new Request(`http://inside.local/phone-webhook${query}`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-twilio-signature': signature ?? sign(token, HOOK + query, all) },
    body: new URLSearchParams(all).toString(),
  }));
  return { status: res.status, text: await res.text() };
}

// A message from Twilio about a browser call. The app's two addresses carry
// no call id: the call is named in the message.
async function talkHook(step, fields, { token = SUB.token, account = SUB.sid, signature } = {}) {
  const all = { AccountSid: account, ...fields };
  const query = `?step=${step}`;
  const res = await handlers['phone-webhook'](new Request(`http://inside.local/phone-webhook${query}`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-twilio-signature': signature ?? sign(token, HOOK + query, all) },
    body: new URLSearchParams(all).toString(),
  }));
  return { status: res.status, text: await res.text() };
}

// What a token says, and whether the key's secret signed it. Worked out here
// on its own and not with the code under test.
function readToken(token, secret) {
  const [head, body, mac] = token.split('.');
  const from = (part) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
  return {
    head: from(head),
    body: from(body),
    signed: createHmac('sha256', secret).update(`${head}.${body}`).digest('base64url') === mac,
  };
}

// The name Twilio knows a rep's browser by, as it arrives in From.
const browserOf = (userId) => `client:rep_${userId.replace(/-/g, '')}`;
const CA = (c) => 'CA' + c.repeat(32);

// `signature`: left out, the message is signed as Twilio signs it; null, it
// carries no signature at all; anything else is sent as it is.
async function transcriptHook(payload, { token = SUB.token, tamper = false, signature } = {}) {
  const raw = JSON.stringify(payload);
  const hash = createHash('sha256').update(raw).digest('hex');
  const query = `?step=transcript&bodySHA256=${hash}`;
  const signed = signature === undefined ? sign(token, HOOK + query, null) : signature;
  const res = await handlers['phone-webhook'](new Request(`http://inside.local/phone-webhook${query}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(signed == null ? {} : { 'x-twilio-signature': signed }) },
    body: tamper ? raw.replace('spring', 'autumn') : raw,
  }));
  return res.status;
}

// A message from Twilio's live transcription about a call. `json`: written
// as a JSON body, which Twilio signs over the address and the body's hash;
// otherwise as a form, signed over its fields. `signature`: left out, signed
// as Twilio signs it; null, no signature at all; anything else, sent as it is.
async function liveHook(callId, fields, { token = SUB.token, account = SUB.sid, signature, json = false, tamper = false } = {}) {
  const all = { AccountSid: account, ...fields };
  let query = `?call=${callId}&step=live`;
  let body;
  let signed;
  if (json) {
    const raw = JSON.stringify(all);
    query += `&bodySHA256=${createHash('sha256').update(raw).digest('hex')}`;
    signed = signature === undefined ? sign(token, HOOK + query, null) : signature;
    body = tamper ? raw.replace('morning', 'evening') : raw;
  } else {
    signed = signature === undefined ? sign(token, HOOK + query, all) : signature;
    body = new URLSearchParams(tamper ? { ...all, TranscriptionData: '{"transcript":"Something else."}' } : all).toString();
  }
  const res = await handlers['phone-webhook'](new Request(`http://inside.local/phone-webhook${query}`, {
    method: 'POST',
    headers: { 'content-type': json ? 'application/json' : 'application/x-www-form-urlencoded', ...(signed == null ? {} : { 'x-twilio-signature': signed }) },
    body,
  }));
  return res.status;
}

// One finished phrase, as Twilio's page shows a content message.
const phrase = (callSid, seq, track, words, more = {}) => ({
  CallSid: callSid,
  TranscriptionSid: 'GT' + 'a'.repeat(32),
  TranscriptionEvent: 'transcription-content',
  SequenceId: String(seq),
  Track: track,
  Final: 'true',
  LanguageCode: 'en-US',
  Timestamp: '2026-12-12T15:04:05.123Z',
  TranscriptionData: JSON.stringify({ transcript: words, confidence: 0.98 }),
  ...more,
});
const liveWords = (id) => table('call_live_words').filter((w) => w.call_id === id);

async function fn(body, { user = REP, bearer } = {}) {
  const res = await handlers['phone-call'](new Request('http://inside.local/phone-call', {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: bearer ?? `Bearer user:${user}` },
    body: JSON.stringify(body),
  }));
  // A refusal for not being a member is one plain word, not JSON.
  const text = await res.text();
  let parsed = {};
  try { parsed = JSON.parse(text); } catch { parsed = { error: text }; }
  return { status: res.status, body: parsed };
}

const theCall = (id) => table('calls').find((c) => c.id === id);
const notesFor = () => table('notes').filter((n) => n.customer_id === CUSTOMER);
const requestsTo = (part) => twilio.requests.filter((r) => r.url.includes(part));

function reset({ lineAccount = SUB.sid, talk = false, inbound = false, live = false } = {}) {
  pushes.length = 0;
  db.tables = {};
  db.files = new Map();
  db.signals = [];
  db.asked = [];
  db.refuseNotes = false;
  db.noLiveColumn = false;
  twilio.requests = [];
  twilio.failCalls = false;
  twilio.failApps = false;
  twilio.answeredCalls = false;
  twilio.refuseTranscripts = false;
  table('profiles').push({ id: REP, is_super_admin: false });
  table('charities').push({ id: CHARITY, name: 'Brightside Fund' });
  table('charity_members').push({ charity_id: CHARITY, user_id: REP, role: 'rep' });
  table('customers').push({ id: CUSTOMER, charity_id: CHARITY, display_name: 'Harlow Community Foundation', ein: '12-3456789', archived_at: null, website_phone: null, filing_phone: null });
  // The database fills a person's charity in from their sponsor.
  table('customer_contacts').push({ id: CONTACT, customer_id: CUSTOMER, charity_id: CHARITY, phone: '(555) 301-0177', is_primary: true });
  table('phone_lines').push({ id: LINE, charity_id: CHARITY, phone_number: LINE_NUMBER, twilio_account_sid: lineAccount, active: true, recording_notice: null, talk_enabled: talk, twilio_app_sid: null, inbound_enabled: inbound, notice_enabled: true, live_enabled: live });
  table('rep_phones').push({ user_id: REP, phone_number: REP_NUMBER, verified_at: new Date().toISOString() });
}

async function startTalk() {
  const r = await fn({ action: 'talk-start', charity_id: CHARITY, customer_id: CUSTOMER });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body;
}

async function startCall() {
  const r = await fn({ action: 'start', charity_id: CHARITY, customer_id: CUSTOMER });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body.call_id;
}

let passed = 0;
async function check(name, run) {
  await run();
  passed += 1;
  console.log(`ok  ${name}`);
}

// --- The checks -------------------------------------------------------------------

await check("the signature matches the worked example in Twilio's documentation", async () => {
  const sig = await shared.signatureFor('12345', 'https://example.com/myapp.php?foo=1&bar=2', [
    ['To', '+18005551212'], ['From', '+14158675310'], ['Digits', '1234'], ['Caller', '+14158675310'], ['CallSid', 'CA1234567890ABCDE'],
  ]);
  assert.equal(sig, 'L/OH5YylLD5NRKLltdqwSvS0BnU=');
});

await check('only a ten-digit US number is dialled', async () => {
  assert.equal(shared.usNumber('(555) 301-0177'), '+15553010177');
  assert.equal(shared.usNumber('1-555-301-0177 ext. 12'), '+15553010177');
  assert.equal(shared.usNumber('555 301 017'), null);
  assert.equal(shared.usNumber('+44 20 7946 0958'), null);
  assert.equal(shared.usNumber('900-555-0100'), null);
  assert.equal(shared.usNumber('155-301-0177'), null);
});

await check('a rep proves a phone with the code a call reads out', async () => {
  reset();
  db.tables.rep_phones = [];
  let r = await fn({ action: 'verify-start', charity_id: CHARITY, phone: 'not a number' });
  assert.equal(r.body.error, 'not-us-number');
  r = await fn({ action: 'verify-start', charity_id: CHARITY, phone: '555-201-0142' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const placed = requestsTo('/Calls.json').at(-1);
  assert.ok(placed.url.includes(SUB.sid), 'the call is placed in the account that holds the line');
  assert.equal(placed.body.To, REP_NUMBER);
  assert.equal(placed.body.From, LINE_NUMBER);
  const code = placed.body.Twiml.match(/(\d(?:, \d){5})/)[1].replace(/, /g, '');
  const row = table('rep_phones')[0];
  assert.equal(row.verified_at, null);
  assert.ok(row.code_hash && !JSON.stringify(row).includes(code), 'the code itself is never stored');
  assert.ok(!JSON.stringify(r.body).includes(code), 'the code is never sent back to the screen');

  assert.equal((await fn({ action: 'verify-start', charity_id: CHARITY, phone: '555-201-0142' })).body.error, 'too-soon');
  const wrong = code === '000000' ? '000001' : '000000';
  assert.equal((await fn({ action: 'verify-check', code: wrong })).body.error, 'wrong-code');
  assert.equal((await fn({ action: 'verify-check', code })).status, 200);
  assert.ok(table('rep_phones')[0].verified_at);
  assert.equal(table('rep_phones')[0].code_hash, null);

  // Somebody who is not a member of the charity cannot ring anything.
  assert.equal((await fn({ action: 'verify-start', charity_id: CHARITY, phone: '555-201-0142' }, { user: randomUUID() })).status, 403);
});

await check('a call is refused before anything rings when it should be', async () => {
  reset();
  table('rep_phones')[0].verified_at = null;
  assert.equal((await fn({ action: 'start', charity_id: CHARITY, customer_id: CUSTOMER })).body.error, 'no-rep-phone');
  reset();
  db.tables.phone_lines = [];
  assert.equal((await fn({ action: 'start', charity_id: CHARITY, customer_id: CUSTOMER })).body.error, 'no-line');
  reset();
  table('customer_contacts')[0].phone = '+44 20 7946 0958';
  assert.equal((await fn({ action: 'start', charity_id: CHARITY, customer_id: CUSTOMER })).body.error, 'not-us-number');
  reset();
  assert.equal((await fn({ action: 'start', charity_id: CHARITY, customer_id: CUSTOMER }, { user: randomUUID() })).status, 403);
  assert.equal(requestsTo('/Calls.json').length, 0, 'Twilio was never asked');
  assert.equal(table('calls').length, 0);
});

await check('a rep locked in with the sponsor for another charity is warned on the screen, and the call goes', async () => {
  // Card #6, pull request 70: warn, do not block. The function refuses nothing.
  reset();
  db.signals = [{ ein: '123456789', mine_charity_id: OTHER_CHARITY, mine_charity_name: 'Another Fund' }];
  const r = await fn({ action: 'start', charity_id: CHARITY, customer_id: CUSTOMER });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(requestsTo('/Calls.json').length, 1, 'Twilio was asked to ring the rep');
  assert.equal(table('calls').length, 1);
});

await check('a call that Twilio will not take is marked failed and tells the rep', async () => {
  reset();
  twilio.failCalls = true;
  const r = await fn({ action: 'start', charity_id: CHARITY, customer_id: CUSTOMER });
  assert.equal(r.body.error, 'twilio-failed');
  assert.equal(table('calls')[0].status, 'failed');
  assert.ok(table('calls')[0].ended_at);
  assert.ok(!JSON.stringify(r.body).includes('AC'), 'no account id goes back to the screen');
});

await check('an answered call, start to finish', async () => {
  reset();
  const id = await startCall();
  const placed = requestsTo('/Calls.json').at(-1);
  assert.equal(placed.body.To, REP_NUMBER, "the rep's own phone rings first");
  assert.equal(placed.body.From, LINE_NUMBER);
  assert.equal(placed.body.Url, `${HOOK}?call=${id}&step=answer`);
  assert.equal(theCall(id).status, 'ringing_rep');
  assert.equal((await fn({ action: 'start', charity_id: CHARITY, customer_id: CUSTOMER })).body.error, 'call-in-progress');

  // A message nobody signed, one signed with the wrong token, one for another account.
  assert.equal((await hook('answer', id, { CallSid: 'CAx', CallStatus: 'in-progress' }, { signature: 'nonsense' })).status, 403);
  assert.equal((await hook('answer', id, { CallSid: 'CAx', CallStatus: 'in-progress' }, { token: 'someone-else' })).status, 403);
  assert.equal((await hook('answer', id, { CallSid: 'CAx', CallStatus: 'in-progress' }, { account: 'AC' + 'c'.repeat(32) })).status, 403);
  assert.equal(theCall(id).status, 'ringing_rep');

  let r = await hook('answer', id, { CallSid: 'CAx', CallStatus: 'in-progress' });
  assert.equal(r.status, 200);
  assert.match(r.text, /<Gather numDigits="1"/);
  assert.match(r.text, /Press 1 to call Harlow Community Foundation\./);
  assert.ok(!r.text.includes('<Dial'), 'nobody is dialled until the rep presses 1');
  assert.equal(theCall(id).status, 'rep_answered');

  r = await hook('go', id, { Digits: '1' });
  assert.match(r.text, new RegExp(`<Dial callerId="\\${LINE_NUMBER}"`));
  assert.match(r.text, /record="record-from-answer-dual"/);
  assert.match(r.text, new RegExp(`<Number url="[^"]*step=whisper"[^>]*>\\${SPONSOR_NUMBER}</Number>`));
  assert.ok(r.text.includes('&amp;step=after'), 'an address inside the instructions is written safely');
  assert.equal(theCall(id).status, 'dialing');

  r = await hook('whisper', id, { CallSid: 'CAchild' });
  assert.match(r.text, /<Say>This call from Brightside Fund is recorded\.<\/Say>/);
  assert.equal(theCall(id).status, 'answered');
  assert.ok(theCall(id).notice_played_at, 'the notice is on record');

  r = await hook('after', id, { DialCallStatus: 'completed', DialCallDuration: '840', DialCallSid: 'CAchild' });
  assert.match(r.text, /<Hangup\/>/);
  let c = theCall(id);
  assert.equal(c.status, 'completed');
  assert.equal(c.duration_seconds, 840);
  assert.equal(c.recording_status, 'pending');
  assert.equal(notesFor().length, 1);
  const note = notesFor()[0];
  assert.deepEqual([note.kind, note.created_by, note.contact_id, note.charity_id], ['call', REP, CONTACT, CHARITY]);
  assert.equal(note.body, 'Call through the app, 14 min. Recorded.');
  assert.equal(c.note_id, note.id);
  assert.ok(table('customers')[0].last_contacted_at);

  // The same messages again, and the rep's side ending: still one note.
  await hook('after', id, { DialCallStatus: 'completed', DialCallDuration: '840', DialCallSid: 'CAchild' });
  await hook('status', id, { CallStatus: 'completed', CallDuration: '871' });
  assert.equal(notesFor().length, 1);
  assert.equal(theCall(id).status, 'completed');

  // The recording.
  const RE = 'RE' + 'd'.repeat(32);
  assert.equal((await hook('recording', id, { RecordingStatus: 'completed', RecordingSid: RE, RecordingDuration: '838', CallSid: 'CAx' })).status, 204);
  await settle();
  c = theCall(id);
  assert.equal(c.recording_status, 'stored');
  assert.equal(c.recording_path, `${CHARITY}/${id}.mp3`);
  assert.ok(db.files.has(`call-recordings/${CHARITY}/${id}.mp3`));
  assert.equal(c.transcript_status, 'pending');
  const config = requestsTo('/v2/Configurations/Transcription').at(-1);
  assert.equal(config.auth, basicOf(SUB), "the sub-account's own credentials, read from Twilio");
  assert.equal(config.body.configuration.transcriptionStatusCallback.url, `${HOOK}?step=transcript`);
  assert.deepEqual(config.body.configuration.participantDefaults[0], { audioChannelIndex: 1, type: 'HUMAN_AGENT' });
  assert.equal(requestsTo('/v3/Transcriptions').at(-1).body.sourceId, RE);
  assert.deepEqual(requestsTo('/v3/Transcriptions').at(-1).body.participants, [
    { audioChannelIndex: 1, type: 'HUMAN_AGENT' },
    { audioChannelIndex: 2, type: 'CUSTOMER' },
  ], "who is on which channel is said, as in Twilio's own example");
  assert.ok(!('inputSource' in requestsTo('/v3/Transcriptions').at(-1).body), "and no inputSource, which the example does not have");
  assert.equal(table('phone_lines')[0].twilio_transcription_config, 'voice_transcriptionconfiguration_madeup');
  assert.equal(requestsTo(`/Recordings/${RE}.json`).length, 0, "Twilio's copy stays until the transcript is in");

  await hook('recording', id, { RecordingStatus: 'completed', RecordingSid: RE, RecordingDuration: '838', CallSid: 'CAx' });
  await settle();
  assert.equal(requestsTo('/v3/Transcriptions').length, 1, 'a repeat asks for nothing twice');

  // The transcript.
  const payload = {
    // In capitals, as Twilio really sends it; its page shows small letters.
    id: 'voice_transcription_madeup', accountId: SUB.sid, status: 'COMPLETED', sourceId: RE,
    sentences: [
      { audioChannelIndex: 2, startTimeSeconds: 9.2, text: 'Of course.' },
      { audioChannelIndex: 1, startTimeSeconds: 2.1, text: 'Hi, thank you for taking the call.' },
      { audioChannelIndex: 2, startTimeSeconds: 11.0, text: 'The spring round opens on the first of March.' },
    ],
  };
  assert.equal(await transcriptHook(payload, { tamper: true }), 403, 'a body that was changed on the way is refused');
  assert.equal(await transcriptHook(payload, { token: 'someone-else' }), 403);
  assert.equal(theCall(id).transcript_status, 'pending');
  assert.equal(await transcriptHook(payload), 204);
  c = theCall(id);
  assert.equal(c.transcript_status, 'ready');
  assert.deepEqual(c.transcript, [
    { who: 'rep', at: 2, text: 'Hi, thank you for taking the call.' },
    { who: 'other', at: 9, text: 'Of course. The spring round opens on the first of March.' },
  ]);
  assert.equal(requestsTo(`/Recordings/${RE}.json`).filter((q) => q.method === 'DELETE').length, 1, "Twilio's copy is deleted");
  assert.equal(c.twilio_recording_sid, null);
  assert.equal(await transcriptHook(payload), 204, 'a repeat finds nothing to do');
});

await check('a line with its recording notice switched off: nothing is said, and the call is still recorded', async () => {
  reset();
  table('phone_lines')[0].notice_enabled = false;
  const RE = 'RE' + 'f'.repeat(32);
  const id = await startCall();
  await hook('answer', id, { CallSid: 'CAx' });
  await hook('go', id, { Digits: '1' });
  const r = await hook('whisper', id, { CallSid: 'CAchild' });
  assert.equal(r.status, 200);
  assert.ok(!r.text.includes('<Say>'), 'nothing is spoken to the other side');
  assert.match(r.text, /<Response>\s*<\/Response>|<Response\/>/);
  let c = theCall(id);
  assert.equal(c.status, 'answered');
  assert.ok(c.answered_at);
  assert.equal(c.notice_off, true, 'the row says the notice was off');
  assert.equal(c.notice_played_at ?? null, null, 'and does not say it was played');
  await hook('after', id, { DialCallStatus: 'completed', DialCallDuration: '65', DialCallSid: 'CAchild' });
  await hook('recording', id, { RecordingStatus: 'completed', RecordingSid: RE, RecordingDuration: '65', CallSid: 'CAx' });
  await settle();
  c = theCall(id);
  assert.equal(c.status, 'completed');
  assert.equal(c.recording_status, 'stored');
  assert.equal(notesFor().length, 1);

  // Switched back on, the next call hears it.
  reset();
  table('phone_lines')[0].notice_enabled = true;
  const next = await startCall();
  await hook('answer', next, { CallSid: 'CAx' });
  await hook('go', next, { Digits: '1' });
  const said = await hook('whisper', next, { CallSid: 'CAchild' });
  assert.match(said.text, /<Say>This call from Brightside Fund is recorded\.<\/Say>/);
  assert.ok(theCall(next).notice_played_at);
  assert.ok(!theCall(next).notice_off);
});

await check('no answer: a note, and nothing recorded', async () => {
  reset();
  const id = await startCall();
  await hook('answer', id, { CallSid: 'CAx' });
  await hook('go', id, { Digits: '1' });
  // The rep's side can be reported first.
  await hook('after', id, { DialCallStatus: 'no-answer', DialCallSid: 'CAchild' });
  await hook('status', id, { CallStatus: 'completed' });
  const c = theCall(id);
  assert.equal(c.status, 'no_answer');
  assert.equal(c.recording_status, 'none');
  assert.equal(c.notice_played_at ?? null, null);
  assert.equal(notesFor()[0].body, 'Called through the app. No answer.');
});

await check('the rep never picks up, or presses nothing: nobody is called and no note is written', async () => {
  reset();
  let id = await startCall();
  await hook('status', id, { CallStatus: 'no-answer' });
  assert.equal(theCall(id).status, 'rep_missed');
  assert.equal(notesFor().length, 0);

  reset();
  id = await startCall();
  await hook('answer', id, { CallSid: 'CAx' });
  const r = await hook('go', id, { Digits: '5' });
  assert.ok(!r.text.includes('<Dial'));
  await hook('status', id, { CallStatus: 'completed' });
  assert.equal(theCall(id).status, 'rep_missed');
  assert.equal(notesFor().length, 0);
  assert.equal((await fn({ action: 'start', charity_id: CHARITY, customer_id: CUSTOMER })).status, 200, 'the next call is free to start');
});

await check('"My phone is not ringing": the call is stopped at once, nobody else is rung, and no note is written', async () => {
  reset();
  let id = await startCall();
  const sid = theCall(id).twilio_call_sid;
  // Someone else cannot stop it.
  const teammate = randomUUID();
  table('charity_members').push({ charity_id: CHARITY, user_id: teammate, role: 'rep' });
  assert.deepEqual((await fn({ action: 'not-ringing', call_id: id }, { user: teammate })).body, { ok: true, stopped: false });
  assert.equal(theCall(id).status, 'ringing_rep');
  let r = await fn({ action: 'not-ringing', call_id: id });
  assert.deepEqual(r.body, { ok: true, stopped: true });
  let c = theCall(id);
  assert.equal(c.status, 'rep_missed');
  assert.ok(c.ended_at);
  assert.equal(c.last_error, 'rep: phone not ringing');
  assert.deepEqual(requestsTo(`/Calls/${sid}.json`).map((x) => x.body.Status), ['canceled']);
  // Twilio's own word that it ended changes nothing, and no note is written.
  await hook('status', id, { CallStatus: 'canceled' });
  assert.equal(theCall(id).status, 'rep_missed');
  assert.equal(theCall(id).last_error, 'rep: phone not ringing');
  assert.equal(notesFor().length, 0);
  // A second press finds nothing to stop, and the next call is free to start.
  assert.deepEqual((await fn({ action: 'not-ringing', call_id: id })).body, { ok: true, stopped: false });
  assert.equal(requestsTo(`/Calls/${sid}.json`).length, 1);
  assert.equal((await fn({ action: 'start', charity_id: CHARITY, customer_id: CUSTOMER })).status, 200);

  // The phone was picked up in the same moment: it cannot be canceled, so it is hung up.
  reset();
  twilio.answeredCalls = true;
  id = await startCall();
  r = await fn({ action: 'not-ringing', call_id: id });
  assert.deepEqual(r.body, { ok: true, stopped: true });
  assert.deepEqual(requestsTo(`/Calls/${theCall(id).twilio_call_sid}.json`).map((x) => x.body.Status), ['canceled', 'completed']);
  // Its messages arrive late and place no call.
  const late = await hook('go', id, { Digits: '1' });
  assert.ok(!late.text.includes('<Dial'));

  // Once the rep has answered, the phone rang after all: theirs is the way to stop.
  reset();
  id = await startCall();
  await hook('answer', id, { CallSid: 'CAx' });
  assert.deepEqual((await fn({ action: 'not-ringing', call_id: id })).body, { ok: true, stopped: false });
  assert.equal(theCall(id).status, 'rep_answered');

  // A call talked on through the page has no phone to ring.
  reset({ talk: true });
  const talk = await startTalk();
  assert.deepEqual((await fn({ action: 'not-ringing', call_id: talk.call_id })).body, { ok: true, stopped: false });
  assert.equal(theCall(talk.call_id).status, 'starting');
});

await check("a transcript Twilio refuses keeps all of Twilio's reasons, with no id or number in them", async () => {
  reset();
  twilio.refuseTranscripts = true;
  const id = await startCall();
  await hook('answer', id, { CallSid: 'CAx' });
  await hook('go', id, { Digits: '1' });
  await hook('whisper', id, { CallSid: 'CAchild' });
  await hook('after', id, { DialCallStatus: 'completed', DialCallDuration: '65', DialCallSid: 'CAchild' });
  const RE = 'RE' + 'd'.repeat(32);
  await hook('recording', id, { RecordingStatus: 'completed', RecordingSid: RE, RecordingDuration: '65', CallSid: 'CAx' });
  await settle();
  const c = theCall(id);
  assert.equal(c.transcript_status, 'failed');
  const why = '400 1308 Malformed request body {"params":{"field":"participants","sourceId":"(id)","to":"(number)"}}';
  assert.equal(c.last_error, `transcript: request as the example: ${why}; the two fields alone: ${why}`);
  // A body called malformed is sent a second way, with the two required fields alone.
  const sent = requestsTo('/v3/Transcriptions').map((x) => Object.keys(x.body).sort().join(','));
  assert.deepEqual(sent, ['participants,sourceId,transcriptionConfigurationId', 'sourceId,transcriptionConfigurationId']);
  assert.equal(c.recording_status, 'stored', 'the audio is kept all the same');

  // Any other refusal is not a matter of how the request is written: asked once.
  reset();
  twilio.refuseTranscripts = 'addendum';
  const other = await startCall();
  await hook('answer', other, { CallSid: 'CAx' });
  await hook('go', other, { Digits: '1' });
  await hook('whisper', other, { CallSid: 'CAchild' });
  await hook('after', other, { DialCallStatus: 'completed', DialCallDuration: '65', DialCallSid: 'CAchild' });
  await hook('recording', other, { RecordingStatus: 'completed', RecordingSid: RE, RecordingDuration: '65', CallSid: 'CAx' });
  await settle();
  assert.equal(requestsTo('/v3/Transcriptions').length, 1);
  assert.equal(theCall(other).last_error, 'transcript: request as the example: 403 46009 Account must accept the addendum');
});

await check('a transcript message Twilio did not sign is refused before anything is looked up, whatever recording it names', async () => {
  reset();
  // A recording no call here has, in the charity's account and in one Twilio
  // does not know under the main account.
  const unknown = { id: 'voice_transcription_madeup', accountId: SUB.sid, status: 'COMPLETED', sourceId: 'RE' + 'c'.repeat(32), sentences: [{ audioChannelIndex: 1, startTimeSeconds: 1, text: 'The spring round.' }] };
  const stranger = { ...unknown, accountId: 'AC' + 'c'.repeat(32) };

  assert.equal(await transcriptHook(unknown, { signature: null }), 403, 'no signature at all');
  assert.equal(await transcriptHook(stranger, { signature: null }), 403);
  assert.deepEqual(db.asked, [], 'nothing is looked up');
  assert.deepEqual(twilio.requests, [], 'and nothing is asked of Twilio');

  assert.equal(await transcriptHook(unknown, { signature: 'nonsense' }), 403);
  assert.equal(await transcriptHook(unknown, { token: 'someone-else' }), 403);
  assert.equal(await transcriptHook(stranger, { token: 'someone-else' }), 403);
  assert.equal(await transcriptHook(unknown, { tamper: true }), 403, 'signed, and the body changed on the way');
  assert.deepEqual(db.asked, [], 'still nothing is looked up');

  // Signed by Twilio, about a recording that is not ours or is already filed: nothing to do.
  assert.equal(await transcriptHook(unknown), 204);
  assert.deepEqual(db.asked, ['select calls']);

  // The same holds for a recording a call here does have: unsigned, the call is not touched.
  const id = await startCall();
  await hook('answer', id, { CallSid: 'CAx' });
  await hook('go', id, { Digits: '1' });
  await hook('whisper', id, { CallSid: 'CAchild' });
  await hook('after', id, { DialCallStatus: 'completed', DialCallDuration: '65', DialCallSid: 'CAchild' });
  const RE = 'RE' + 'd'.repeat(32);
  await hook('recording', id, { RecordingStatus: 'completed', RecordingSid: RE, RecordingDuration: '65', CallSid: 'CAx' });
  await settle();
  const ours = { ...unknown, sourceId: RE, sentences: [{ audioChannelIndex: 1, startTimeSeconds: 1, text: 'Not said.' }] };
  const before = db.asked.length;
  assert.equal(await transcriptHook(ours, { signature: null }), 403);
  assert.equal(await transcriptHook(ours, { signature: 'nonsense' }), 403);
  assert.equal(db.asked.length, before);
  assert.equal(theCall(id).transcript_status, 'pending');
  assert.equal(theCall(id).transcript ?? null, null);
});

await check('a transcript is read whichever way its status is written, and one with no words says what did come', async () => {
  const RE = 'RE' + 'e'.repeat(32);
  const recorded = async () => {
    reset();
    const id = await startCall();
    await hook('answer', id, { CallSid: 'CAx' });
    await hook('go', id, { Digits: '1' });
    await hook('whisper', id, { CallSid: 'CAchild' });
    await hook('after', id, { DialCallStatus: 'completed', DialCallDuration: '65', DialCallSid: 'CAchild' });
    await hook('recording', id, { RecordingStatus: 'completed', RecordingSid: RE, RecordingDuration: '65', CallSid: 'CAx' });
    await settle();
    assert.equal(theCall(id).transcript_status, 'pending');
    return id;
  };
  const said = [{ audioChannelIndex: 1, startTimeSeconds: 1, text: 'Hello.' }];

  // Small letters, as Twilio's page shows it.
  let id = await recorded();
  assert.equal(await transcriptHook({ id: 'voice_transcription_madeup', accountId: SUB.sid, status: 'completed', sourceId: RE, sentences: said }), 204);
  assert.equal(theCall(id).transcript_status, 'ready');
  assert.deepEqual(theCall(id).transcript, [{ who: 'rep', at: 1, text: 'Hello.' }]);

  // Finished, with no sentences: failed, and the row names what came, never a word of it.
  id = await recorded();
  assert.equal(await transcriptHook({ id: 'voice_transcription_madeup', accountId: SUB.sid, status: 'COMPLETED', sourceId: RE, duration: 65 }), 204);
  assert.equal(theCall(id).transcript_status, 'failed');
  assert.equal(theCall(id).last_error, 'transcript: COMPLETED, no sentences among: accountId, duration, id, sourceId, status');

  // Failed at Twilio: its code is kept.
  id = await recorded();
  assert.equal(await transcriptHook({ id: 'voice_transcription_madeup', accountId: SUB.sid, status: 'FAILED', sourceId: RE, error: { code: 17555, message: 'x', level: 'ERROR' } }), 204);
  assert.equal(theCall(id).transcript_status, 'failed');
  assert.equal(theCall(id).last_error, 'transcript: FAILED 17555');
});

await check("the rep hangs up while it rings, and only the rep's side is ever reported", async () => {
  reset();
  const id = await startCall();
  await hook('answer', id, { CallSid: 'CAx' });
  await hook('go', id, { Digits: '1' });
  await hook('status', id, { CallStatus: 'completed' });
  assert.equal(theCall(id).status, 'canceled');
  assert.equal(notesFor()[0].body, 'Called through the app. Hung up before an answer.');
  // The sponsor's side is reported late after all, and it had been answered.
  await hook('after', id, { DialCallStatus: 'completed', DialCallDuration: '65', DialCallSid: 'CAchild' });
  assert.equal(theCall(id).status, 'completed');
  assert.equal(notesFor().length, 1);
  assert.equal(notesFor()[0].body, 'Call through the app, 1 min. Recorded.');
});

await check('a call note the database will not save: the call stays, and the reason is kept', async () => {
  reset();
  const id = await startCall();
  await hook('answer', id, { CallSid: 'CAx' });
  await hook('go', id, { Digits: '1' });
  await hook('whisper', id, { CallSid: 'CAchild' });
  db.refuseNotes = true;
  await hook('after', id, { DialCallStatus: 'completed', DialCallDuration: '30', DialCallSid: 'CAchild' });
  const c = theCall(id);
  assert.equal(c.status, 'completed');
  assert.equal(c.note_id ?? null, null);
  assert.match(c.last_error, /^note:/);
});

await check("a line held in the main account is signed with the main account's token", async () => {
  reset({ lineAccount: MAIN.sid });
  const id = await startCall();
  assert.equal((await hook('answer', id, { CallSid: 'CAx' }, { account: MAIN.sid, token: SUB.token })).status, 403);
  assert.equal((await hook('answer', id, { CallSid: 'CAx' }, { account: MAIN.sid, token: MAIN.token })).status, 200);
});

await check("a sub-account's call signed with the main account's token is taken too", async () => {
  // Twilio's pages do not say which of the two signs a call the main account placed.
  reset();
  const id = await startCall();
  assert.equal((await hook('answer', id, { CallSid: 'CAx' }, { token: MAIN.token })).status, 200);
});

await check('the daily sweep deletes audio a year old, and only for the service role', async () => {
  reset();
  const old = randomUUID();
  const fresh = randomUUID();
  const longAgo = new Date(Date.now() - 400 * 86_400_000).toISOString();
  table('calls').push(
    { id: old, charity_id: CHARITY, started_at: longAgo, recording_path: `${CHARITY}/${old}.mp3`, recording_status: 'stored', transcript: [{ who: 'rep', at: 0, text: 'kept' }] },
    { id: fresh, charity_id: CHARITY, started_at: new Date().toISOString(), recording_path: `${CHARITY}/${fresh}.mp3`, recording_status: 'stored' },
  );
  db.files.set(`call-recordings/${CHARITY}/${old}.mp3`, new Uint8Array([1]));
  db.files.set(`call-recordings/${CHARITY}/${fresh}.mp3`, new Uint8Array([1]));
  assert.equal((await fn({ action: 'sweep' })).status, 403);
  const token = (role) => `Bearer x.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.y`;
  assert.equal((await fn({ action: 'sweep' }, { bearer: token('authenticated') })).status, 403);
  const r = await fn({ action: 'sweep' }, { bearer: token('service_role') });
  assert.equal(r.body.removed, 1);
  assert.ok(!db.files.has(`call-recordings/${CHARITY}/${old}.mp3`));
  assert.ok(db.files.has(`call-recordings/${CHARITY}/${fresh}.mp3`));
  assert.equal(theCall(old).recording_status, 'expired');
  assert.ok(theCall(old).transcript, 'the transcript stays');
});

// --- Talk here: the rep's side is their browser -----------------------------------

await check('Talk here is refused until the line has it switched on and its key is set', async () => {
  reset();
  assert.equal((await fn({ action: 'talk-start', charity_id: CHARITY, customer_id: CUSTOMER })).body.error, 'talk-not-ready');
  reset({ talk: true, lineAccount: MAIN.sid });
  assert.equal((await fn({ action: 'talk-start', charity_id: CHARITY, customer_id: CUSTOMER })).body.error, 'talk-not-ready', 'no key is set for that account');
  reset({ talk: true });
  db.tables.phone_lines = [];
  assert.equal((await fn({ action: 'talk-start', charity_id: CHARITY, customer_id: CUSTOMER })).body.error, 'no-line');
  reset({ talk: true });
  table('customer_contacts')[0].phone = '+44 20 7946 0958';
  assert.equal((await fn({ action: 'talk-start', charity_id: CHARITY, customer_id: CUSTOMER })).body.error, 'not-us-number');
  reset({ talk: true });
  assert.equal((await fn({ action: 'talk-start', charity_id: CHARITY, customer_id: CUSTOMER }, { user: randomUUID() })).status, 403);
  reset({ talk: true });
  twilio.failApps = true;
  // The function writes Twilio's refusal to its log. Kept off this script's output.
  const said = [];
  const log = console.error;
  console.error = (...a) => said.push(a.join(' '));
  try {
    assert.equal((await fn({ action: 'talk-start', charity_id: CHARITY, customer_id: CUSTOMER })).body.error, 'twilio-failed');
  } finally {
    console.error = log;
  }
  assert.match(said.join('\n'), /talk app twilio 400/);
  assert.equal(table('calls').length, 0, 'no call was made in any of these');
  assert.equal(requestsTo('/Calls.json').length, 0);
});

await check('Talk here: a token for the browser, then an answered call start to finish', async () => {
  reset({ talk: true });
  // No phone on the rep's side: none is rung, so none needs proving.
  db.tables.rep_phones = [];
  const started = await startTalk();
  const id = started.call_id;

  // The app is made once, in the account that holds the line, and kept.
  const app = requestsTo('/Applications.json').at(-1);
  assert.ok(app.url.includes(SUB.sid));
  assert.equal(app.body.VoiceUrl, `${HOOK}?step=talk`);
  assert.equal(app.body.StatusCallback, `${HOOK}?step=talk-status`);
  assert.equal(table('phone_lines')[0].twilio_app_sid, APP);

  // The token: signed with the key's secret, for this rep, this app, an hour.
  const t = readToken(started.token, KEY.secret);
  assert.ok(t.signed, "signed with the key's secret");
  assert.deepEqual(t.head, { typ: 'JWT', alg: 'HS256', cty: 'twilio-fpa;v=1' });
  assert.equal(t.body.iss, KEY.sid);
  assert.equal(t.body.sub, SUB.sid);
  assert.equal(t.body.exp - t.body.iat, 3600);
  assert.deepEqual(t.body.grants, { identity: `rep_${REP.replace(/-/g, '')}`, voice: { outgoing: { application_sid: APP } } });
  assert.ok(!started.token.includes(KEY.secret) && !JSON.stringify(t.body).includes(KEY.secret), 'the secret is not in it');
  assert.ok(!JSON.stringify(t.body).includes(SUB.token) && !JSON.stringify(t.body).includes(MAIN.token));

  let c = theCall(id);
  assert.deepEqual([c.via, c.status, c.other_number, c.rep_id], ['browser', 'starting', SPONSOR_NUMBER, REP]);
  assert.equal(requestsTo('/Calls.json').length, 0, "nothing rings on the rep's side");
  assert.equal((await fn({ action: 'talk-start', charity_id: CHARITY, customer_id: CUSTOMER })).body.error, 'call-in-progress');
  assert.equal((await fn({ action: 'start', charity_id: CHARITY, customer_id: CUSTOMER })).body.error, 'no-rep-phone');

  // The browser connects. Twilio asks the app's address what to do.
  const hello = { call: id, From: browserOf(REP), CallSid: CA('1'), ApplicationSid: APP, CallStatus: 'ringing' };
  assert.equal((await talkHook('talk', hello, { signature: 'nonsense' })).status, 403);
  assert.equal((await talkHook('talk', hello, { token: 'someone-else' })).status, 403);
  assert.equal(theCall(id).status, 'starting');
  let r = await talkHook('talk', hello);
  assert.equal(r.status, 200);
  assert.match(r.text, new RegExp(`<Dial callerId="\\${LINE_NUMBER}"`));
  assert.match(r.text, /record="record-from-answer-dual"/);
  assert.match(r.text, new RegExp(`<Number url="[^"]*step=whisper"[^>]*>\\${SPONSOR_NUMBER}</Number>`));
  assert.ok(!r.text.includes('<Gather'), 'there is no 1 to press');
  c = theCall(id);
  assert.deepEqual([c.status, c.twilio_call_sid], ['dialing', CA('1')]);
  // Twilio asking again about the same connection gets the same answer.
  assert.match((await talkHook('talk', hello)).text, /<Dial /);

  // From here it is the same call as Call: the notice, the ending, the note.
  r = await hook('whisper', id, { CallSid: 'CAchild' });
  assert.match(r.text, /<Say>This call from Brightside Fund is recorded\.<\/Say>/);
  assert.equal(theCall(id).status, 'answered');
  await hook('after', id, { DialCallStatus: 'completed', DialCallDuration: '125', DialCallSid: 'CAchild' });
  await talkHook('talk-status', { CallSid: CA('1'), CallStatus: 'completed' });
  c = theCall(id);
  assert.equal(c.status, 'completed');
  assert.equal(c.duration_seconds, 125);
  assert.equal(notesFor().length, 1);
  assert.equal(notesFor()[0].body, 'Call through the app, 2 min. Recorded.');

  // A fresh token while it lasted would have been the rep's alone; now the call is over.
  assert.equal((await fn({ action: 'talk-token', call_id: id })).body.error, 'no-call');

  // The next call uses the app that is already there.
  await startTalk();
  assert.equal(requestsTo('/Applications.json').length, 1, 'the app is made once');
});

await check("Talk here: only the rep's own browser is joined to the call, and only once", async () => {
  reset({ talk: true });
  const OTHER_REP = randomUUID();
  table('charity_members').push({ charity_id: CHARITY, user_id: OTHER_REP, role: 'rep' });
  const { call_id: id } = await startTalk();
  const hello = { call: id, From: browserOf(REP), CallSid: CA('2'), ApplicationSid: APP };
  const dialled = (r) => r.text.includes('<Dial');

  assert.ok(!dialled(await talkHook('talk', { ...hello, From: browserOf(OTHER_REP) })), "a teammate's browser");
  assert.ok(!dialled(await talkHook('talk', { ...hello, From: '+15550100199' })), 'a phone');
  assert.ok(!dialled(await talkHook('talk', { ...hello, call: randomUUID() })), 'a call that does not exist');
  assert.ok(!dialled(await talkHook('talk', { ...hello, call: '' })), 'no call named');
  assert.ok(!dialled(await talkHook('talk', { ...hello, ApplicationSid: 'AP' + '0'.repeat(32) })), 'another app');
  assert.equal((await talkHook('talk', hello, { account: MAIN.sid, token: MAIN.token })).text.includes('<Dial'), false, 'another account');
  assert.equal(theCall(id).status, 'starting');

  // A fresh token is the rep's alone, while the call is going.
  assert.equal((await fn({ action: 'talk-token', call_id: id }, { user: OTHER_REP })).body.error, 'no-call');
  const again = await fn({ action: 'talk-token', call_id: id });
  assert.ok(readToken(again.body.token, KEY.secret).signed);

  assert.ok(dialled(await talkHook('talk', hello)));
  assert.ok(!dialled(await talkHook('talk', { ...hello, CallSid: CA('3') })), 'a second connection for the same call');

  // A call placed with Call is never joined by a browser.
  reset({ talk: true });
  const byPhone = await startCall();
  assert.ok(!dialled(await talkHook('talk', { ...hello, call: byPhone })));
  assert.equal(theCall(byPhone).status, 'ringing_rep');
});

await check('Talk here: the browser never connects, or the rep hangs up while it rings', async () => {
  // The browser never reached Twilio: the page closes the call, and nothing is noted.
  reset({ talk: true });
  let { call_id: id } = await startTalk();
  assert.equal((await fn({ action: 'talk-end', call_id: id, reason: 'no-connection' }, { user: randomUUID() })).body.closed, false, 'not by anyone else');
  assert.equal(theCall(id).status, 'starting');
  assert.equal((await fn({ action: 'talk-end', call_id: id, reason: 'no-connection' })).body.closed, true);
  let c = theCall(id);
  assert.deepEqual([c.status, c.last_error], ['failed', 'browser: no-connection']);
  assert.ok(c.ended_at);
  assert.equal(notesFor().length, 0);
  // The connection turning up late is not joined to a call that was closed.
  assert.ok(!(await talkHook('talk', { call: id, From: browserOf(REP), CallSid: CA('4'), ApplicationSid: APP })).text.includes('<Dial'));
  assert.equal((await fn({ action: 'talk-start', charity_id: CHARITY, customer_id: CUSTOMER })).status, 200, 'the next call is free to start');

  // Hang up pressed before the connection was made.
  reset({ talk: true });
  ({ call_id: id } = await startTalk());
  await fn({ action: 'talk-end', call_id: id, reason: 'hung-up' });
  assert.equal(theCall(id).status, 'canceled');
  assert.equal(notesFor().length, 0);

  // The rep hangs up while the sponsor's phone rings: Twilio says the browser's side is over.
  reset({ talk: true });
  ({ call_id: id } = await startTalk());
  await talkHook('talk', { call: id, From: browserOf(REP), CallSid: CA('5'), ApplicationSid: APP });
  // Once Twilio has the call the page's word changes nothing.
  assert.equal((await fn({ action: 'talk-end', call_id: id, reason: 'hung-up' })).body.closed, false);
  assert.equal(theCall(id).status, 'dialing');
  assert.equal((await talkHook('talk-status', { CallSid: CA('5'), CallStatus: 'completed' }, { signature: 'nonsense' })).status, 403);
  assert.equal((await talkHook('talk-status', { CallSid: CA('5'), CallStatus: 'completed' })).status, 204);
  assert.equal(theCall(id).status, 'canceled');
  assert.equal(notesFor()[0].body, 'Called through the app. Hung up before an answer.');
  // A connection we never heard of ending is nothing to us.
  assert.equal((await talkHook('talk-status', { CallSid: CA('6'), CallStatus: 'completed' })).status, 204);
  assert.equal(notesFor().length, 1);
});

// --- Calls coming in (step 2) -------------------------------------------------------

const ADMIN = randomUUID();
const ADMIN_TWO = randomUUID();
const ADMIN_NUMBER = '+15552010155';
const ADMIN_TWO_NUMBER = '+15552010166';
// A charity that takes calls: two admins with proved phones, and a way to push to everyone.
function resetIn({ lockedIn = true, ...rest } = {}) {
  reset({ inbound: true, ...rest });
  table('charity_members').push({ charity_id: CHARITY, user_id: ADMIN, role: 'admin' }, { charity_id: CHARITY, user_id: ADMIN_TWO, role: 'admin' });
  table('rep_phones').push({ user_id: ADMIN, phone_number: ADMIN_NUMBER, verified_at: new Date().toISOString() }, { user_id: ADMIN_TWO, phone_number: ADMIN_TWO_NUMBER, verified_at: new Date().toISOString() });
  for (const u of [REP, ADMIN, ADMIN_TWO]) table('push_subscriptions').push({ user_id: u, endpoint: `push:${u}`, p256dh: 'x', auth: 'y' });
  if (lockedIn) table('approaches').push({ id: randomUUID(), charity_id: CHARITY, customer_id: CUSTOMER, rep_id: REP, opened_at: new Date().toISOString(), closed_at: null });
}
const callIn = (sid, from = SPONSOR_NUMBER, more = {}) => talkHook('incoming', { From: from, To: LINE_NUMBER, CallSid: sid, CallStatus: 'ringing', Direction: 'inbound' }, more);
const cameIn = () => table('calls').filter((c) => c.direction === 'inbound');
const rung = (text) => [...text.matchAll(/<Number [^>]*>([^<]+)<\/Number>/g)].map((m) => m[1]);

await check('a call coming in is turned away until the line takes calls, and is never answered unsigned', async () => {
  reset();
  let r = await callIn(CA('1'));
  assert.equal(r.status, 200);
  assert.match(r.text, /<Response><Reject\/><\/Response>/, 'the switch is off: not answered, so not billed');
  assert.equal(cameIn().length, 0);

  resetIn();
  assert.equal((await callIn(CA('1'), SPONSOR_NUMBER, { signature: 'nonsense' })).status, 403);
  assert.equal((await callIn(CA('1'), SPONSOR_NUMBER, { token: 'someone-else' })).status, 403);
  r = await talkHook('incoming', { From: SPONSOR_NUMBER, To: '+15550100999', CallSid: CA('1') });
  assert.match(r.text, /<Reject\/>/, 'a number that is no line of ours');
  // A line whose switch cannot be read, as before the migration, takes no calls.
  delete table('phone_lines')[0].inbound_enabled;
  assert.match((await callIn(CA('1'))).text, /<Reject\/>/);
  assert.equal(cameIn().length, 0);
});

await check('a sponsor calls: the rep who is locked in is rung, presses 1, and the call is filed like any other', async () => {
  resetIn();
  let r = await callIn(CA('1'));
  assert.equal(r.status, 200);
  assert.match(r.text, /^<\?xml[^>]*><Response><Say>This call to Brightside Fund is recorded\.<\/Say><Dial /, 'the caller hears the notice before anything rings');
  assert.deepEqual(rung(r.text), [REP_NUMBER], 'only the rep who is locked in');
  assert.ok(r.text.includes(`callerId="${LINE_NUMBER}"`), "the rep's phone shows the charity's number");
  assert.ok(r.text.includes('timeout="20"') && r.text.includes('record="record-from-answer-dual"'));
  let [c] = cameIn();
  assert.equal(c.status, 'ringing_rep');
  assert.equal(c.customer_id, CUSTOMER);
  assert.equal(c.contact_id, CONTACT, 'the one person who has that number');
  assert.equal(c.other_number, SPONSOR_NUMBER);
  assert.equal(c.rep_id, null, 'nobody has taken it yet');
  assert.deepEqual(c.rang_user_ids, [REP]);
  assert.ok(c.notice_played_at);

  // Twilio asking again gets the same answer and makes no second call.
  assert.equal((await callIn(CA('1'))).text, r.text);
  assert.equal(cameIn().length, 1);

  // The rep's phone picks up. A person or a voicemail: nothing is joined yet.
  r = await hook('in-screen', c.id, { CallSid: CA('2') }, { rep: REP });
  assert.match(r.text, /<Gather numDigits="1"[^>]*step=in-take&amp;rep=/);
  assert.ok(r.text.includes('Call for Brightside Fund, from Harlow Community Foundation. Press 1 to take it.'));
  assert.equal(theCall(c.id).status, 'ringing_rep');
  // Someone whose phone was not rung cannot take it, and nor can a wrong key.
  assert.match((await hook('in-take', c.id, { Digits: '1', CallSid: CA('3') }, { rep: ADMIN })).text, /<Response><Hangup\/>/);
  assert.match((await hook('in-take', c.id, { Digits: '5', CallSid: CA('2') }, { rep: REP })).text, /<Response><Hangup\/>/);
  assert.equal((await hook('in-take', c.id, { Digits: '1', CallSid: CA('2') }, { rep: REP, signature: 'nonsense' })).status, 403);
  assert.equal(theCall(c.id).status, 'ringing_rep');

  r = await hook('in-take', c.id, { Digits: '1', CallSid: CA('2') }, { rep: REP });
  assert.match(r.text, /<Response><\/Response>/, 'nothing more is said: the two are joined');
  c = theCall(c.id);
  assert.equal(c.status, 'answered');
  assert.equal(c.rep_id, REP);
  assert.ok(c.answered_at);
  assert.match((await hook('in-take', c.id, { Digits: '1', CallSid: CA('2') }, { rep: REP })).text, /Someone else has taken this call/, 'a second press joins nobody');

  // They talk, and it ends.
  r = await hook('in-after', c.id, { DialCallStatus: 'completed', DialCallDuration: '185', DialCallSid: CA('2') });
  assert.match(r.text, /<Response><Hangup\/>/);
  c = theCall(c.id);
  assert.equal(c.status, 'completed');
  assert.equal(c.duration_seconds, 185);
  assert.equal(notesFor().length, 1);
  assert.equal(notesFor()[0].body, 'Took a call through the app, 3 min. Recorded.');
  assert.equal(notesFor()[0].created_by, REP, 'the note is the rep who took it');
  assert.equal(notesFor()[0].contact_id, CONTACT);
  assert.deepEqual(pushes, [], 'a call that was taken sends no push');

  // The recording and the transcript: the caller is the first channel of a call that came in.
  const RE = 'RE' + 'd'.repeat(32);
  await hook('recording', c.id, { RecordingStatus: 'completed', RecordingSid: RE, RecordingDuration: '185', CallSid: CA('1') });
  await settle();
  c = theCall(c.id);
  assert.equal(c.status, 'completed');
  assert.equal(c.recording_status, 'stored');
  assert.deepEqual(requestsTo('/v3/Transcriptions')[0].body.participants, [{ audioChannelIndex: 1, type: 'CUSTOMER' }, { audioChannelIndex: 2, type: 'HUMAN_AGENT' }]);
  assert.equal(await transcriptHook({ id: 'voice_transcription_madeup', accountId: SUB.sid, status: 'COMPLETED', sourceId: RE, sentences: [
    { audioChannelIndex: 1, startTimeSeconds: 1, text: 'Hello, is this Brightside?' },
    { audioChannelIndex: 2, startTimeSeconds: 4, text: 'It is.' },
  ] }), 204);
  assert.deepEqual(theCall(c.id).transcript, [{ who: 'other', at: 1, text: 'Hello, is this Brightside?' }, { who: 'rep', at: 4, text: 'It is.' }]);
});

await check('a sponsor calls and nobody is locked in: every admin with a proved phone rings at once, and the first to press 1 has it', async () => {
  resetIn({ lockedIn: false });
  // A third admin has no proved phone, and a plain rep is not rung at all.
  const unproved = randomUUID();
  table('charity_members').push({ charity_id: CHARITY, user_id: unproved, role: 'admin' });
  let r = await callIn(CA('1'));
  assert.deepEqual(rung(r.text).sort(), [ADMIN_NUMBER, ADMIN_TWO_NUMBER]);
  const [c] = cameIn();
  assert.deepEqual([...c.rang_user_ids].sort(), [ADMIN, ADMIN_TWO].sort());
  await hook('in-screen', c.id, { CallSid: CA('2') }, { rep: ADMIN });
  await hook('in-screen', c.id, { CallSid: CA('3') }, { rep: ADMIN_TWO });
  assert.match((await hook('in-take', c.id, { Digits: '1', CallSid: CA('3') }, { rep: ADMIN_TWO })).text, /<Response><\/Response>/);
  assert.match((await hook('in-take', c.id, { Digits: '1', CallSid: CA('2') }, { rep: ADMIN })).text, /Someone else has taken this call/);
  assert.match((await hook('in-screen', c.id, { CallSid: CA('2') }, { rep: ADMIN })).text, /taken, or has ended/);
  assert.equal(theCall(c.id).rep_id, ADMIN_TWO);

  // The rep who is locked in has no proved phone: the admins ring instead.
  resetIn();
  table('rep_phones')[0].verified_at = null;
  assert.deepEqual(rung((await callIn(CA('1'))).text).sort(), [ADMIN_NUMBER, ADMIN_TWO_NUMBER]);

  // An admin calling the line from their own proved phone does not ring themself.
  resetIn({ lockedIn: false });
  table('customer_contacts')[0].phone = '555.201.0155';
  assert.deepEqual(rung((await callIn(CA('1'), ADMIN_NUMBER)).text), [ADMIN_TWO_NUMBER]);
});

await check('nobody takes it: the line takes a message, the missed call and the voicemail are on record, and no note is written', async () => {
  resetIn();
  await callIn(CA('1'));
  let [c] = cameIn();
  // The rep's own voicemail picks up and presses nothing; the ringing runs out.
  await hook('in-screen', c.id, { CallSid: CA('2') }, { rep: REP });
  let r = await hook('in-after', c.id, { DialCallStatus: 'no-answer', DialCallSid: CA('2') });
  assert.match(r.text, /<Say>You have reached Brightside Fund\. Nobody can take your call right now\. Please leave a message after the tone\.<\/Say><Record maxLength="120"/);
  assert.ok(r.text.includes('step=in-voicemail') && r.text.includes('step=recording'));
  await settle();
  c = theCall(c.id);
  assert.equal(c.status, 'missed');
  assert.ok(c.ended_at);
  assert.equal(c.rep_id, null);
  assert.deepEqual(pushes, [{ to: `push:${REP}`, title: 'Missed call', body: 'Harlow Community Foundation called and nobody could take it.', url: `/contact/${CUSTOMER}` }], 'one push, to the rep who is locked in, with no number in it');
  // Told twice, by the dial and by the call ending: still one push.
  await hook('in-after', c.id, { DialCallStatus: 'no-answer', DialCallSid: CA('2') });
  assert.equal((await talkHook('in-status', { CallSid: CA('1'), CallStatus: 'completed' })).status, 204);
  await settle();
  assert.equal(pushes.length, 1);
  assert.match((await hook('in-take', c.id, { Digits: '1', CallSid: CA('2') }, { rep: REP })).text, /Someone else has taken this call/, 'too late to take it');

  // The caller leaves a message.
  assert.match((await hook('in-voicemail', c.id, { RecordingDuration: '42', Digits: 'hangup' })).text, /Thank you\. Goodbye\./);
  const RE = 'RE' + 'd'.repeat(32);
  await hook('recording', c.id, { RecordingStatus: 'completed', RecordingSid: RE, RecordingDuration: '42', CallSid: CA('1') });
  await settle();
  c = theCall(c.id);
  assert.equal(c.status, 'voicemail');
  assert.equal(c.recording_status, 'stored');
  assert.equal(c.transcript_status, 'pending');
  assert.equal(await transcriptHook({ id: 'voice_transcription_madeup', accountId: SUB.sid, status: 'COMPLETED', sourceId: RE, sentences: [{ audioChannelIndex: 1, startTimeSeconds: 1, text: 'The committee moved the date up a week.' }] }), 204);
  assert.deepEqual(theCall(c.id).transcript, [{ who: 'other', at: 1, text: 'The committee moved the date up a week.' }]);
  assert.equal(notesFor().length, 0, 'no note, so no approach opens and it is no contact');
  assert.equal(table('customers')[0].last_contacted_at ?? null, null);

  // A caller who hangs up at the tone leaves no voicemail, and Twilio's copy goes.
  resetIn();
  await callIn(CA('1'));
  [c] = cameIn();
  await hook('in-after', c.id, { DialCallStatus: 'no-answer' });
  const before = requestsTo('/Recordings/').length;
  await hook('recording', c.id, { RecordingStatus: 'completed', RecordingSid: RE, RecordingDuration: '1', CallSid: CA('1') });
  await settle();
  c = theCall(c.id);
  assert.equal(c.status, 'missed');
  assert.equal(c.recording_status, 'none');
  assert.deepEqual(requestsTo('/Recordings/').slice(before).map((q) => q.method), ['DELETE']);
  assert.equal(db.files.size, 0);

  // The caller hangs up while it rings, and only the call ending says so.
  resetIn();
  await callIn(CA('1'));
  [c] = cameIn();
  assert.equal((await talkHook('in-status', { CallSid: CA('1'), CallStatus: 'completed' }, { signature: 'nonsense' })).status, 403);
  assert.equal((await talkHook('in-status', { CallSid: CA('1'), CallStatus: 'completed' })).status, 204);
  await settle();
  assert.equal(theCall(c.id).status, 'missed');
  assert.equal(pushes.length, 1);
});

await check('a number the app cannot match rings nobody and waits to be filed, and the admins are told without the number', async () => {
  // No sponsor has it.
  resetIn();
  let r = await callIn(CA('1'), '+15554010188');
  assert.equal(rung(r.text).length, 0, 'nobody is rung');
  assert.match(r.text, /<Say>This call to Brightside Fund is recorded\.<\/Say><Say>You have reached Brightside Fund\./);
  assert.ok(!r.text.includes('<Dial'));
  await settle();
  let [c] = cameIn();
  assert.equal(c.customer_id, null);
  assert.equal(c.status, 'missed');
  assert.equal(c.other_number, '+15554010188');
  assert.deepEqual(c.rang_user_ids, []);
  assert.deepEqual(pushes.map((x) => x.to).sort(), [`push:${ADMIN}`, `push:${ADMIN_TWO}`].sort());
  assert.ok(pushes.every((x) => x.title === 'A call to file' && x.url === '/calls' && !/\d{4}/.test(x.body)));
  await hook('recording', c.id, { RecordingStatus: 'completed', RecordingSid: 'RE' + 'd'.repeat(32), RecordingDuration: '30', CallSid: CA('1') });
  await settle();
  assert.equal(theCall(c.id).status, 'voicemail');

  // Two sponsors share it: nothing is guessed.
  resetIn();
  const second = randomUUID();
  table('customers').push({ id: second, charity_id: CHARITY, display_name: 'Second Foundation', archived_at: null, website_phone: '555-301-0177 ext. 4', filing_phone: null });
  r = await callIn(CA('1'));
  assert.equal(rung(r.text).length, 0);
  assert.equal(cameIn()[0].customer_id, null);
  // The second one archived, it is the first sponsor's again.
  resetIn();
  table('customers').push({ id: second, charity_id: CHARITY, display_name: 'Second Foundation', archived_at: new Date().toISOString(), website_phone: '(555) 301-0177', filing_phone: null });
  await callIn(CA('1'));
  assert.equal(cameIn()[0].customer_id, CUSTOMER);
  // The same number on another charity's sponsor is nothing to this one.
  resetIn();
  table('customer_contacts')[0].phone = null;
  table('customers').push({ id: second, charity_id: OTHER_CHARITY, display_name: 'Elsewhere', archived_at: null, website_phone: '(555) 301-0177', filing_phone: null });
  await callIn(CA('1'));
  assert.equal(cameIn()[0].customer_id, null);
  // A sponsor known only by the number on its filing.
  resetIn();
  table('customer_contacts')[0].phone = null;
  table('customers')[0].filing_phone = '1 (555) 301-0177';
  await callIn(CA('1'));
  assert.equal(cameIn()[0].customer_id, CUSTOMER);
  assert.equal(cameIn()[0].contact_id, null);

  // A withheld number is kept as no number at all.
  resetIn();
  r = await callIn(CA('1'), 'anonymous');
  assert.equal(rung(r.text).length, 0);
  assert.equal(cameIn()[0].other_number, null);
});

await check('a line with its recording notice switched off says nothing to a caller, and still records', async () => {
  resetIn();
  table('phone_lines')[0].notice_enabled = false;
  let r = await callIn(CA('1'));
  assert.match(r.text, /^<\?xml[^>]*><Response><Dial /, 'nothing is said before it rings');
  assert.ok(r.text.includes('record="record-from-answer-dual"'));
  let [c] = cameIn();
  assert.equal(c.notice_off, true);
  assert.equal(c.notice_played_at ?? null, null);
  r = await hook('in-after', c.id, { DialCallStatus: 'no-answer' });
  assert.match(r.text, /^<\?xml[^>]*><Response><Say>You have reached Brightside Fund\./, 'the greeting is still said');
  // The line's own wording, when it is on.
  resetIn();
  table('phone_lines')[0].recording_notice = 'Calls are recorded for our records.';
  assert.match((await callIn(CA('1'))).text, /<Response><Say>Calls are recorded for our records\.<\/Say><Dial /);
});

// What move_phone_line() does to the rows (scripts/phone-line-admin-check.sh
// tries the function itself): the old row is retired and kept, and a new row
// for the same number is made on the other charity with every switch off.
await check('after the line is moved to another charity, calls follow the number and what was filed stays', async () => {
  resetIn();
  const before = await startCall();
  const NEW_CHARITY = randomUUID(), NEW_LINE = randomUUID(), NEW_REP = randomUUID(), NEW_SPONSOR = randomUUID();
  const NEW_REP_NUMBER = '+15556010123';
  table('profiles').push({ id: NEW_REP, is_super_admin: false });
  table('charities').push({ id: NEW_CHARITY, name: 'Larkspur Relief' });
  table('charity_members').push({ charity_id: NEW_CHARITY, user_id: NEW_REP, role: 'admin' });
  table('customers').push({ id: NEW_SPONSOR, charity_id: NEW_CHARITY, display_name: 'Harlow Community Foundation', ein: '12-3456789', archived_at: null, website_phone: null, filing_phone: null });
  table('customer_contacts').push({ id: randomUUID(), customer_id: NEW_SPONSOR, charity_id: NEW_CHARITY, phone: '(555) 301-0177', is_primary: true });
  table('rep_phones').push({ user_id: NEW_REP, phone_number: NEW_REP_NUMBER, verified_at: new Date().toISOString() });
  const old = table('phone_lines')[0];
  Object.assign(old, { active: false, retired_at: new Date().toISOString() });
  table('phone_lines').push({ id: NEW_LINE, charity_id: NEW_CHARITY, phone_number: LINE_NUMBER, twilio_account_sid: SUB.sid, active: true, recording_notice: null, talk_enabled: false, twilio_app_sid: null, inbound_enabled: false, notice_enabled: true, moved_from: LINE });

  // phone-webhook: the switch came back off, so a call to the number is turned away.
  assert.match((await callIn(CA('7'))).text, /<Reject\/>/);
  assert.equal(cameIn().length, 0);
  // Turned on there, the call is the new charity's, on its own sponsor, and rings its own people.
  table('phone_lines')[1].inbound_enabled = true;
  const r = await callIn(CA('7'));
  assert.match(r.text, /<Say>This call to Larkspur Relief is recorded\.<\/Say>/, 'the notice is on again, in the new charity\'s name');
  assert.deepEqual(rung(r.text), [NEW_REP_NUMBER], 'nobody at the old charity is rung');
  const [c] = cameIn();
  assert.equal(c.charity_id, NEW_CHARITY);
  assert.equal(c.line_id, NEW_LINE);
  assert.equal(c.customer_id, NEW_SPONSOR);

  // phone-call: the charity it left has no line; the one it went to calls from the number.
  assert.equal((await fn({ action: 'start', charity_id: CHARITY, customer_id: CUSTOMER })).body.error, 'no-line');
  assert.equal((await fn({ action: 'talk-start', charity_id: NEW_CHARITY, customer_id: NEW_SPONSOR }, { user: NEW_REP })).body.error, 'talk-not-ready', 'Call here came back off');
  const placed = await fn({ action: 'start', charity_id: NEW_CHARITY, customer_id: NEW_SPONSOR }, { user: NEW_REP });
  assert.equal(placed.status, 200, JSON.stringify(placed.body));
  assert.equal(theCall(placed.body.call_id).charity_id, NEW_CHARITY);
  assert.equal(theCall(placed.body.call_id).line_id, NEW_LINE);
  assert.equal(requestsTo('/Calls.json').at(-1).body.From, LINE_NUMBER);

  // The old charity's call is where it was, and a message that lands late for it still finds its line by id.
  const kept = theCall(before);
  assert.equal(kept.charity_id, CHARITY);
  assert.equal(kept.line_id, LINE);
  const late = await hook('go', before, { Digits: '1' });
  assert.equal(late.status, 200);
  assert.ok(late.text.includes(`callerId="${LINE_NUMBER}"`), 'the call that was going on is still joined from the number');
});

// --- Live words --------------------------------------------------------------------

const START = (id) => `<Start><Transcription statusCallbackUrl="${HOOK}?call=${id}&amp;step=live" track="both_tracks"/></Start>`;

await check('live words off, or a database without the switch: the dial instructions are word for word what they were', async () => {
  // Call, with the switch off.
  reset();
  let id = await startCall();
  await hook('answer', id, { CallSid: 'CAx' });
  const off = (await hook('go', id, { Digits: '1' })).text;
  assert.ok(off.startsWith('<?xml version="1.0" encoding="UTF-8"?><Response><Dial '), 'the dial comes first, with nothing before it');
  assert.ok(!off.includes('Transcription') && !off.includes('<Start'), 'Twilio is not asked to listen');

  // The switch on.
  reset({ live: true });
  id = await startCall();
  await hook('answer', id, { CallSid: 'CAx' });
  const on = (await hook('go', id, { Digits: '1' })).text;
  assert.ok(on.includes(START(id)), 'Twilio is asked to listen to both sides and to send what it hears to the live step');
  assert.ok(on.indexOf('<Start>') < on.indexOf('<Dial '), 'before the sponsor is dialled');
  assert.ok(!on.includes('partialResults'), 'finished phrases only');
  const anyCall = (text) => text.replaceAll(/call=[0-9a-f-]{36}/g, 'call=CALL');
  assert.equal(anyCall(on.replace(START(id), '')), anyCall(off), 'and nothing else differs');

  // The row says on, and the column cannot be read: off.
  reset({ live: true });
  db.noLiveColumn = true;
  id = await startCall();
  await hook('answer', id, { CallSid: 'CAx' });
  const unread = (await hook('go', id, { Digits: '1' })).text;
  assert.ok(unread.startsWith('<?xml version="1.0" encoding="UTF-8"?><Response><Dial '));
  assert.ok(!unread.includes('Transcription'), 'a switch that cannot be read is off');
  assert.equal(theCall(id).status, 'dialing', 'and the call goes on');

  // Call here, off and on.
  reset({ talk: true });
  db.tables.rep_phones = [];
  id = (await startTalk()).call_id;
  let r = await talkHook('talk', { call: id, From: browserOf(REP), CallSid: CA('1'), ApplicationSid: APP });
  assert.ok(r.text.includes('<Dial ') && !r.text.includes('Transcription'));
  reset({ talk: true, live: true });
  db.tables.rep_phones = [];
  id = (await startTalk()).call_id;
  r = await talkHook('talk', { call: id, From: browserOf(REP), CallSid: CA('1'), ApplicationSid: APP });
  assert.ok(r.text.includes(START(id)) && r.text.indexOf('<Start>') < r.text.indexOf('<Dial '));
});

await check('live words: a finished phrase Twilio signed is kept once the sponsor has answered, under the right side, and once', async () => {
  reset({ live: true });
  const id = await startCall();
  const sid = theCall(id).twilio_call_sid;
  assert.ok(sid, "the call's own connection is on its row");
  await hook('answer', id, { CallSid: sid });
  await hook('go', id, { Digits: '1' });

  // The sponsor's phone is still ringing: Twilio is listening, and nothing is kept.
  assert.equal(await liveHook(id, { CallSid: sid, TranscriptionEvent: 'transcription-started', SequenceId: '0', Track: 'both_tracks' }), 204);
  assert.equal(await liveHook(id, phrase(sid, 1, 'inbound_track', 'Come on, pick up.')), 204);
  assert.equal(liveWords(id).length, 0, 'words said before the sponsor answers are never stored');

  await hook('whisper', id, { CallSid: 'CAchild' });
  assert.equal(theCall(id).status, 'answered');

  assert.equal(await liveHook(id, phrase(sid, 2, 'inbound_track', '  Good morning, this is Dana from Brightside Fund.  ')), 204);
  assert.equal(await liveHook(id, phrase(sid, 3, 'outbound_track', 'Good morning.')), 204);
  let rows = liveWords(id);
  assert.deepEqual(rows.map((w) => [w.seq, w.side, w.words]), [
    [2, 'rep', 'Good morning, this is Dana from Brightside Fund.'],
    [3, 'other', 'Good morning.'],
  ]);
  assert.deepEqual(Object.keys(rows[0]).sort(), ['call_id', 'charity_id', 'said_at', 'seq', 'side', 'words'], 'the words and nothing else: no confidence, no id of Twilio');
  assert.equal(rows[0].charity_id, CHARITY);
  assert.equal(rows[0].said_at, '2026-12-12T15:04:05.123Z', "Twilio's own time for the phrase");

  // The same phrase again, and the same number on the other side.
  assert.equal(await liveHook(id, phrase(sid, 2, 'inbound_track', 'Something else entirely.')), 204);
  assert.equal(liveWords(id).length, 2, 'a repeat is kept once, as it first came');
  assert.equal(liveWords(id)[0].words, 'Good morning, this is Dana from Brightside Fund.');
  assert.equal(await liveHook(id, phrase(sid, 2, 'outbound_track', 'Who is calling?')), 204);
  assert.equal(liveWords(id).length, 3, "each side's phrases are numbered apart");

  // A JSON body, signed the way Twilio signs those.
  assert.equal(await liveHook(id, phrase(sid, 4, 'inbound_track', 'Is this a good morning to talk?'), { json: true }), 204);
  assert.equal(liveWords(id).at(-1).words, 'Is this a good morning to talk?');
  // Written as a real boolean and a real object, as a JSON sender might.
  assert.equal(await liveHook(id, phrase(sid, 5, 'outbound_track', '', { Final: true, TranscriptionData: { transcript: 'It is.', confidence: 0.9 }, SequenceId: 5 }), { json: true }), 204);
  assert.deepEqual([liveWords(id).at(-1).side, liveWords(id).at(-1).words], ['other', 'It is.']);
  assert.equal(liveWords(id).length, 5);

  // What is answered and not kept.
  const before = JSON.stringify(theCall(id));
  assert.equal(await liveHook(id, phrase(sid, 6, 'inbound_track', 'Half a', { Final: 'false', Stability: '0.8' })), 204);
  assert.equal(await liveHook(id, phrase(sid, 7, 'inbound_track', '   ')), 204);
  assert.equal(await liveHook(id, phrase(sid, 8, 'both_tracks', 'Whose words?')), 204);
  assert.equal(await liveHook(id, phrase(sid, 'nine', 'inbound_track', 'No number.')), 204);
  assert.equal(await liveHook(id, phrase(sid, 10, 'inbound_track', 'x', { TranscriptionData: 'not json' })), 204);
  assert.equal(await liveHook(id, phrase(CA('9'), 11, 'inbound_track', "Another connection's words.")), 204);
  assert.equal(await liveHook(id, { CallSid: sid, TranscriptionEvent: 'transcription-error', TranscriptionErrorCode: '32655', TranscriptionError: 'Provider Unavailable' }), 204);
  assert.equal(await liveHook(id, { CallSid: sid, TranscriptionEvent: 'transcription-stopped', SequenceId: '12' }), 204);
  assert.equal(await liveHook(randomUUID(), phrase(sid, 13, 'inbound_track', 'A call that is not ours.')), 204);
  assert.equal(liveWords(id).length, 5);
  assert.equal(table('call_live_words').length, 5);

  // What is refused: before anything is looked up.
  db.asked = [];
  assert.equal(await liveHook(id, phrase(sid, 20, 'inbound_track', 'Unsigned.'), { signature: null }), 403);
  assert.equal(await liveHook(id, phrase(sid, 21, 'inbound_track', 'Nonsense.'), { signature: 'nonsense' }), 403);
  assert.equal(await liveHook(id, phrase(sid, 22, 'inbound_track', 'Wrong token.'), { token: 'someone-else' }), 403);
  assert.equal(await liveHook(id, phrase(sid, 23, 'inbound_track', 'Changed on the way.'), { tamper: true }), 403);
  assert.equal(await liveHook(id, phrase(sid, 24, 'inbound_track', 'Good morning, changed.'), { json: true, tamper: true }), 403);
  assert.equal(await liveHook(id, phrase(sid, 25, 'inbound_track', 'Unsigned JSON.'), { json: true, signature: null }), 403);
  assert.equal(await liveHook(id, phrase(sid, 26, 'inbound_track', 'No account.', { AccountSid: '' })), 403);
  assert.deepEqual(db.asked.filter((q) => q.includes('calls') || q.includes('call_live_words')), [], 'no call is read and nothing is written for a message Twilio did not sign');
  // Signed, by the main account, for a call that is a sub-account's.
  assert.equal(await liveHook(id, phrase(sid, 27, 'inbound_track', 'Another account.'), { account: MAIN.sid, token: MAIN.token }), 403);
  assert.equal(liveWords(id).length, 5);
  assert.equal(JSON.stringify(theCall(id)), before, 'and no message here changes the call');
  assert.equal((await hook('live', 'not-a-call', {})).status, 400);

  // The call ends. Its last phrase may land a moment late; one much later is dropped.
  await hook('after', id, { DialCallStatus: 'completed', DialCallDuration: '61', DialCallSid: 'CAchild' });
  assert.equal(theCall(id).status, 'completed');
  assert.equal(await liveHook(id, phrase(sid, 30, 'outbound_track', 'Goodbye.')), 204);
  assert.equal(liveWords(id).length, 6);
  theCall(id).ended_at = new Date(Date.now() - 60_000).toISOString();
  assert.equal(await liveHook(id, phrase(sid, 31, 'inbound_track', 'Long after.')), 204);
  assert.equal(liveWords(id).length, 6);
});

await check('live words go when the transcript is filed, and stay when it fails', async () => {
  const play = async (RE) => {
    reset({ live: true });
    const id = await startCall();
    const sid = theCall(id).twilio_call_sid;
    await hook('answer', id, { CallSid: sid });
    await hook('go', id, { Digits: '1' });
    await hook('whisper', id, { CallSid: 'CAchild' });
    await liveHook(id, phrase(sid, 1, 'inbound_track', 'Hi, thank you for taking the call.'));
    await liveHook(id, phrase(sid, 2, 'outbound_track', 'Of course.'));
    await hook('after', id, { DialCallStatus: 'completed', DialCallDuration: '30', DialCallSid: 'CAchild' });
    assert.equal((await hook('recording', id, { RecordingStatus: 'completed', RecordingSid: RE, RecordingDuration: '29', CallSid: sid })).status, 204);
    await settle();
    assert.equal(theCall(id).transcript_status, 'pending');
    assert.equal(liveWords(id).length, 2, 'kept while the transcript is on its way');
    return id;
  };
  const sentences = [
    { audioChannelIndex: 1, startTimeSeconds: 2.1, text: 'Hi, thank you for taking the call.' },
    { audioChannelIndex: 2, startTimeSeconds: 9.2, text: 'Of course.' },
  ];

  // Filed: the record is in History, and the phrases go. Another call's stay.
  let RE = 'RE' + '1'.repeat(32);
  let id = await play(RE);
  const other = randomUUID();
  table('call_live_words').push({ call_id: other, charity_id: CHARITY, seq: 1, side: 'rep', words: "Another call's words." });
  assert.equal(await transcriptHook({ id: 'voice_transcription_madeup', accountId: SUB.sid, status: 'COMPLETED', sourceId: RE, sentences }), 204);
  assert.equal(theCall(id).transcript_status, 'ready');
  assert.equal(liveWords(id).length, 0);
  assert.equal(liveWords(other).length, 1);

  // Failed: the phrases are all there is, and they stay.
  RE = 'RE' + '2'.repeat(32);
  id = await play(RE);
  assert.equal(await transcriptHook({ id: 'voice_transcription_madeup', accountId: SUB.sid, status: 'FAILED', sourceId: RE }), 204);
  assert.equal(theCall(id).transcript_status, 'failed');
  assert.equal(liveWords(id).length, 2);

  // An unsigned transcript message deletes nothing.
  RE = 'RE' + '3'.repeat(32);
  id = await play(RE);
  assert.equal(await transcriptHook({ id: 'voice_transcription_madeup', accountId: SUB.sid, status: 'COMPLETED', sourceId: RE, sentences }, { signature: null }), 403);
  assert.equal(liveWords(id).length, 2);
});

console.log(`\n${passed} checks passed.`);
