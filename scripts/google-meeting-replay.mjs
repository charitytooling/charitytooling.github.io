// Tries the google-meeting function (a new Google Meet for each meeting, card
// #25) without Google, without a database and without a real calendar.
//
//   node scripts/google-meeting-replay.mjs
//
// It bundles supabase/functions/google-meeting as it is, swaps the Supabase
// client for a small one that keeps its rows in memory, and answers Google's
// addresses itself: the token address, which checks the signed request the
// way Google would and remembers whose account and which scope were asked for,
// and Calendar's, over made-up calendars. Every name, address, id and key in
// here is made up; the key is made fresh on each run.
//
// It proves the function's own logic. It cannot prove that Google behaves as
// its documentation says: the first real try, after the owner's Google step,
// does that.

import { build } from 'esbuild';
import { createVerify, generateKeyPairSync, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// --- Made-up fixtures ---------------------------------------------------------

const BASE = 'https://project.example.test';
const WORKSPACE = 'brightside.example';
const OTHER_WORKSPACE = 'lantern.example';
const REP_MAIL = `rep.one@${WORKSPACE}`;
const SECOND_MAIL = `rep.one@${OTHER_WORKSPACE}`;
const OUTSIDE_MAIL = 'pat@mailbox.example';

const CHARITY = randomUUID();
const CUSTOMER = randomUUID(), PERSON = randomUUID();
const LISTED_CHARITY = randomUUID();
const REP = randomUUID();
const OUTSIDE_REP = randomUUID();
const UNPROVED_REP = randomUUID();
const NEVER_GOOGLE_REP = randomUUID();
const TWO_MAILBOX_REP = randomUUID();

const CALENDAR_EVENTS = 'https://www.googleapis.com/auth/calendar.events.owned';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const SERVICE_ACCOUNT = 'reader@made-up-project.example';
const KEY_JSON = JSON.stringify({
  type: 'service_account',
  client_email: SERVICE_ACCOUNT,
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
  // A key file may name another token address. The function must not use it.
  token_uri: 'https://elsewhere.example/token',
});

// --- A Supabase client that keeps its rows in memory --------------------------

const db = { tables: {}, users: {}, asked: [] };
const table = (name) => (db.tables[name] ??= []);

class Query {
  constructor(name, key, caller) {
    this.name = name;
    this.key = key;
    this.caller = caller;
    this.op = 'select';
    this.filters = [];
    this.max = null;
  }
  select() { return this; }
  insert(data) { this.data = data; this.op = 'insert'; return this; }
  update(data) { this.data = data; this.op = 'update'; return this; }
  delete() { this.op = 'delete'; return this; }
  eq(c, v) { this.filters.push((r) => r[c] != null && r[c] === v); return this; }
  is(c, v) { this.filters.push((r) => r[c] === v); return this; }
  async maybeSingle() {
    const r = this.run();
    return { ...r, data: r.data?.[0] ?? null };
  }
  limit(n) { this.max = n; return this; }
  then(resolve, reject) { return Promise.resolve(this.run()).then(resolve, reject); }
  run() {
    db.asked.push(`${this.op} ${this.name} as ${this.key === env.SUPABASE_SERVICE_ROLE_KEY ? 'service' : 'caller'}`);

    let out = table(this.name).filter((r) => this.filters.every((f) => f(r)));
    // The database's rule for a charity's list of domains: a signed-in person
    // reads it only for a charity they are a member of.
    if (this.name === 'sponsor_mail_domains' && this.key !== env.SUPABASE_SERVICE_ROLE_KEY) {
      out = out.filter((r) => table('charity_members').some((m) => m.charity_id === r.charity_id && m.user_id === this.caller));
    }
    if (this.op !== 'select') {
      assert.equal(this.key, env.SUPABASE_SERVICE_ROLE_KEY);
      assert.equal(this.name, 'meetings');
      if (this.op === 'insert') {
        if (table(this.name).some((r) => r.id === this.data.id)) return { error: {} };
        const made = { ...this.data, meet_url: null, event_id: randomUUID().replaceAll('-', '') };
        table(this.name).push(made);
        out = [made];
      }
      if (this.op === 'update') {
        if (db.failSave) return { error: {} };
        for (const m of out) Object.assign(m, this.data);
      }
      if (this.op === 'delete') db.tables[this.name] = table(this.name).filter((r) => !out.includes(r));
    }
    if (this.max != null) out = out.slice(0, this.max);
    return { data: out.map((r) => ({ ...r })), error: null };
  }
}

function fakeClient(_url, key, opts) {
  const bearer = opts?.global?.headers?.Authorization ?? '';
  let caller = null;
  try { caller = JSON.parse(Buffer.from(bearer.split('.')[1] ?? '', 'base64url').toString('utf8')).sub ?? null; } catch { caller = null; }
  return {
    from: (name) => new Query(name, key, caller),
    auth: {
      getUser: async () => {
        const user = caller ? db.users[caller] : null;
        return user ? { data: { user: { id: caller, ...user } }, error: null } : { data: { user: null }, error: { message: 'no user' } };
      },
    },
  };
}

// --- Google, answered here ------------------------------------------------------

// `granted`: the scopes the Workspace's delegation entry holds. `calendars`:
// the Workspace's users, each with a primary calendar.
const google = { requests: [], tokensFor: [], granted: [], busy: false, calendarSays: null, calendars: {} };
const jsonAnswer = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const b64 = (text) => Buffer.from(text, 'utf8').toString('base64url');

function checkAssertion(assertion) {
  const [head, claims, sig] = assertion.split('.');
  const ok = createVerify('RSA-SHA256').update(`${head}.${claims}`).verify(publicKey, Buffer.from(sig, 'base64url'));
  return { ok, claims: JSON.parse(Buffer.from(claims, 'base64url').toString('utf8')) };
}

globalThis.fetch = async (input, init = {}) => {
  const url = String(input);
  const method = init.method ?? 'GET';
  google.requests.push({ url, method });

  if (url === 'https://oauth2.googleapis.com/token') {
    assert.equal(method, 'POST');
    const form = Object.fromEntries(init.body);
    assert.equal(form.grant_type, 'urn:ietf:params:oauth:grant-type:jwt-bearer');
    const { ok, claims } = checkAssertion(form.assertion);
    if (!ok) return jsonAnswer(400, { error: 'invalid_grant', error_description: 'Invalid JWT Signature.' });
    google.tokensFor.push(claims);
    if (google.busy) return jsonAnswer(503, { error: 'backend_error' });
    // Google's answer when the delegation entry lacks the scope.
    if (!google.granted.includes(claims.scope)) {
      return jsonAnswer(401, { error: 'unauthorized_client', error_description: 'Client is unauthorized to retrieve access tokens using this method, or client not authorized for any of the scopes requested.' });
    }
    // Google hands out a token only for a user of the Workspace.
    if (!google.calendars[claims.sub]) return jsonAnswer(400, { error: 'invalid_grant', error_description: 'Invalid email or User ID' });
    return jsonAnswer(200, { access_token: `tok:${claims.sub}`, expires_in: 600, token_type: 'Bearer' });
  }

  if (url.startsWith('https://www.googleapis.com/calendar/v3/')) {
    const bearer = init.headers?.Authorization ?? '';
    const owner = bearer.startsWith('Bearer tok:') ? bearer.slice('Bearer tok:'.length) : null;
    if (!owner || !google.calendars[owner]) return jsonAnswer(401, { error: { message: 'Invalid Credentials' } });
    const path = new URL(url).pathname.replace('/calendar/v3', '');
    if (path === '/calendars/' + encodeURIComponent(owner) + '/events' && method === 'GET') {
      assert.equal(new URL(url).searchParams.get('fields'), 'accessRole');
      return jsonAnswer(200, { accessRole: google.calendarSays ? 'reader' : 'owner' });
    }
    const root = '/calendars/' + encodeURIComponent(owner) + '/events';
    const params = new URL(url).searchParams;
    const body = init.body ? JSON.parse(init.body) : {};
    if (path === root && method === 'POST') {
      if (google.deny) return jsonAnswer(403, {});
      if (google.event) return jsonAnswer(409, {});
      assert.equal(params.get('conferenceDataVersion'), '1');
      assert.equal(params.get('sendUpdates'), body.attendees ? 'all' : 'none');
      assert.equal(body.conferenceData.createRequest.conferenceSolutionKey.type, 'hangoutsMeet');
      assert.equal(body.conferenceData.createRequest.requestId, body.id);
      const made = { ...body, hangoutLink: 'https://meet.google.com/abc-defg-hij' };
      google.event = made;
      if (google.lost) throw new Error('Lost response');
      if (google.pending || google.failed) return jsonAnswer(200, {
        ...body, conferenceData: { createRequest: { status: { statusCode: google.failed ? 'failure' : 'pending' } } },
      });
      return jsonAnswer(200, made);
    }
    if (path.startsWith(root + '/')) {
      if (!google.event || path !== root + '/' + google.event.id) return jsonAnswer(404, {});
      if (method === 'DELETE') {
        google.event = null;
        return new Response(null, { status: 204 });
      }
      if (method === 'PATCH') Object.assign(google.event, body);
      return jsonAnswer(200, google.event);
    }
    throw new Error(`status asked Calendar for more than its own calendar: ${method} ${path}`);
  }
  throw new Error(`unexpected request: ${method} ${url}`);
};

// --- Load the function as it is --------------------------------------------------

const env = { SUPABASE_URL: BASE, SUPABASE_ANON_KEY: 'anon-key', SUPABASE_SERVICE_ROLE_KEY: 'service-key' };
let handler = null;
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
globalThis.__fakeSupabase = { createClient: fakeClient };
const logged = [];
console.log = (...a) => { logged.push(a.join(' ')); };
const say = (line) => process.stdout.write(line + '\n');

const out = mkdtempSync(join(tmpdir(), 'google-meeting-replay-'));
const file = join(out, 'google-meeting.mjs');
await build({
  entryPoints: [join(root, 'supabase/functions/google-meeting/index.ts')],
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
const helper = join(out, 'message.mjs');
await build({
  entryPoints: [join(root, 'supabase/functions/_shared/meeting_message.ts')],
  bundle: true, format: 'esm', platform: 'node', outfile: helper,
});
const { meetingForMessage } = await import(pathToFileURL(helper).href);
const clock = join(out, 'clock.mjs');
await build({
  entryPoints: [join(root, 'supabase/functions/_shared/meeting_time.ts')],
  bundle: true, format: 'esm', platform: 'node', outfile: clock,
});
const { meetingOverlap } = await import(pathToFileURL(clock).href);
rmSync(out, { recursive: true, force: true });

// --- Helpers --------------------------------------------------------------------

// A session's token as the Auth server makes it: who it is for, how the
// session was made (`amr`), and for an agent, its OAuth client.
const sessionToken = (user, methods = ['oauth'], extra = {}) =>
  `head.${b64(JSON.stringify({ sub: user, amr: methods.map((method) => ({ method, timestamp: 1767600000 })), ...extra }))}.sig`;

async function fn(body, { user = REP, methods, extra, method = 'POST' } = {}) {
  const res = await handler(new Request('http://inside.local/google-meeting', {
    method,
    headers: { 'content-type': 'application/json', Authorization: `Bearer ${sessionToken(user, methods, extra)}` },
    ...(method === 'POST' ? { body: JSON.stringify(body) } : {}),
  }));
  return { status: res.status, body: await res.json() };
}
const status = (opts, extraBody = {}) => fn({ action: 'status', charity_id: CHARITY, ...extraBody }, opts);
const googleAsked = () => google.requests.length;

function reset({ setUp = true, granted = true } = {}) {
  db.failSave = false;
  db.tables = {
    charities: [{ id: CHARITY, name: 'Fictional Fund', default_tz: 'America/Chicago' }],
    customers: [{ id: CUSTOMER, display_name: 'Sample Sponsor', charity_id: CHARITY }],
    customer_contacts: [{ id: PERSON, customer_id: CUSTOMER, charity_id: CHARITY, first_name: 'Kit', email: OUTSIDE_MAIL }],
  };
  Object.assign(google, { event: null, deny: false, pending: false, failed: false, lost: false });
  db.asked = [];
  logged.length = 0;
  google.requests = [];
  google.tokensFor = [];
  google.granted = granted ? ['https://www.googleapis.com/auth/gmail.readonly', CALENDAR_EVENTS] : ['https://www.googleapis.com/auth/gmail.readonly'];
  google.busy = false;
  google.calendarSays = null;
  env.SPONSOR_MAIL_GOOGLE_KEY = setUp ? KEY_JSON : undefined;
  env.SPONSOR_MAIL_DOMAINS = setUp ? ` ${WORKSPACE.toUpperCase()}, ` : undefined;
  const proved = '2026-01-05T10:00:00Z';
  const googleIdentity = (email) => [{ provider: 'email', identity_data: { email } }, { provider: 'google', identity_data: { email } }];
  db.users = {
    [REP]: { email: REP_MAIL, email_confirmed_at: proved, identities: googleIdentity(REP_MAIL) },
    [OUTSIDE_REP]: { email: OUTSIDE_MAIL, email_confirmed_at: proved, identities: googleIdentity(OUTSIDE_MAIL) },
    // An address on the Workspace that nobody has proved is theirs.
    [UNPROVED_REP]: { email: `not.proved@${WORKSPACE}`, email_confirmed_at: null, identities: googleIdentity(`not.proved@${WORKSPACE}`) },
    // On the Workspace, and has never signed in with Google.
    [NEVER_GOOGLE_REP]: { email: `password.only@${WORKSPACE}`, email_confirmed_at: proved, identities: [{ provider: 'email', identity_data: { email: `password.only@${WORKSPACE}` } }] },
    // Signs in at one Workspace and has connected a mailbox at another.
    [TWO_MAILBOX_REP]: {
      email: `two@${WORKSPACE}`,
      email_confirmed_at: proved,
      identities: [...googleIdentity(`two@${WORKSPACE}`), { provider: 'google', identity_data: { email: SECOND_MAIL } }],
    },
  };
  for (const id of Object.keys(db.users)) table('charity_members').push({ charity_id: CHARITY, user_id: id, role: 'rep', deactivated_at: null });
  table('charity_members').push({ charity_id: LISTED_CHARITY, user_id: REP, role: 'rep', deactivated_at: null });
  table('charity_members').push({ charity_id: LISTED_CHARITY, user_id: TWO_MAILBOX_REP, role: 'rep', deactivated_at: null });
  // The second charity has a list of its own: the other Workspace.
  table('sponsor_mail_domains').push({ id: randomUUID(), charity_id: LISTED_CHARITY, domain: OTHER_WORKSPACE });
  // Mail reading switched off for the rep: meetings do not read it.
  table('sponsor_mail_off').push({ user_id: REP });
  google.calendars = { [REP_MAIL]: true, [`two@${WORKSPACE}`]: true, [SECOND_MAIL]: true, [`password.only@${WORKSPACE}`]: true };
}

let checks = 0;
async function check(name, run) {
  reset();
  await run();
  // Whatever happened, the log never holds an address.
  for (const line of logged) assert.ok(!/@/.test(line), `the log holds no address: ${line}`);
  checks++;
  say(`ok  ${name}`);
}

// --- The checks -------------------------------------------------------------------

await check('a rep on the Workspace, signed in with Google: available, with their own address', async () => {
  const r = await status();
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { ok: true, available: true, scheduling: true, address: REP_MAIL });
  assert.equal(google.tokensFor.length, 1);
  const claims = google.tokensFor[0];
  assert.equal(claims.sub, REP_MAIL, 'the token is asked for as the rep');
  assert.equal(claims.scope, CALENDAR_EVENTS, 'the Calendar events scope and nothing else');
  assert.equal(claims.iss, SERVICE_ACCOUNT);
  assert.equal(claims.aud, 'https://oauth2.googleapis.com/token', 'Google\'s own token address, not the key file\'s');
  assert.ok(google.requests.every((q) => !q.url.includes('elsewhere.example')));
  // One token and one read of the calendar's access role, nothing more.
  assert.deepEqual(google.requests.map((q) => `${q.method} ${new URL(q.url).pathname}`), ['POST /token', 'GET /calendar/v3/calendars/' + encodeURIComponent(REP_MAIL) + '/events']);
});

await check('mail reading switched off: meetings are still available (call 6), and the switch is not read', async () => {
  const r = await status();
  assert.equal(r.body.available, true);
  assert.ok(!db.asked.some((a) => a.includes('sponsor_mail_off')), 'the mail-reading switch is not read');
});

await check('status writes nothing to the database', async () => {
  await status();
  assert.ok(db.asked.every((a) => a.startsWith('select ')));
  assert.ok(db.asked.every((a) => a.endsWith('as caller')), 'every read is as the caller, none with the service role');
});

await check('before the owner\'s Google step: not granted, said so', async () => {
  google.granted = ['https://www.googleapis.com/auth/gmail.readonly'];
  const r = await status();
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { ok: true, available: false, not_granted: true });
  assert.equal(google.tokensFor.length, 1);
  assert.ok(logged.some((l) => l.includes('"why":"not-granted"')));
});

await check('Google busy: not available, and not called "not granted"', async () => {
  google.busy = true;
  const r = await status();
  assert.deepEqual(r.body, { ok: true, available: false });
});

await check('Google does not know the address: not available, not "not granted"', async () => {
  delete google.calendars[REP_MAIL];
  const r = await status();
  assert.deepEqual(r.body, { ok: true, available: false });
});

await check('the calendar Google opens is somebody else\'s: not available', async () => {
  google.calendarSays = `boss@${WORKSPACE}`;
  const r = await status();
  assert.deepEqual(r.body, { ok: true, available: false });
  assert.ok(logged.some((l) => l.includes('"why":"other-calendar"')));
});

await check('no key set: not available, Google never asked', async () => {
  env.SPONSOR_MAIL_GOOGLE_KEY = undefined;
  const r = await status();
  assert.deepEqual(r.body, { ok: true, available: false });
  assert.equal(googleAsked(), 0);
});

await check('no domains anywhere: not available, Google never asked', async () => {
  env.SPONSOR_MAIL_DOMAINS = undefined;
  const r = await status();
  assert.deepEqual(r.body, { ok: true, available: false });
  assert.equal(googleAsked(), 0);
});

await check('a key file that is not JSON: not available', async () => {
  env.SPONSOR_MAIL_GOOGLE_KEY = '{not json';
  const r = await status();
  assert.deepEqual(r.body, { ok: true, available: false });
  assert.equal(googleAsked(), 0);
});

await check('a rep whose address is on no allowed domain: not available, Google never asked', async () => {
  const r = await status({ user: OUTSIDE_REP });
  assert.deepEqual(r.body, { ok: true, available: false });
  assert.equal(googleAsked(), 0);
});

await check('an address nobody has proved: not available, Google never asked', async () => {
  const r = await status({ user: UNPROVED_REP });
  assert.deepEqual(r.body, { ok: true, available: false });
  assert.equal(googleAsked(), 0);
});

await check('on the Workspace and never signed in with Google: told to sign in with Google', async () => {
  const r = await status({ user: NEVER_GOOGLE_REP });
  assert.deepEqual(r.body, { ok: true, available: false, sign_in_with_google: true });
  assert.equal(googleAsked(), 0);
});

await check('a session made by a password, a sign-in link or a recovery: told to sign in with Google', async () => {
  for (const methods of [['password'], ['otp'], ['magiclink'], ['recovery'], ['oauth', 'otp'], []]) {
    const r = await status({ methods });
    assert.deepEqual(r.body, { ok: true, available: false, sign_in_with_google: true }, `amr ${methods.join(',') || 'none'}`);
  }
  assert.equal(googleAsked(), 0);
});

await check('a Google session kept going by a refresh: available', async () => {
  const r = await status({ methods: ['oauth', 'token_refresh'] });
  assert.equal(r.body.available, true);
});

await check('a charity with its own list: its domain is used, and the connected mailbox there', async () => {
  const r = await status({ user: TWO_MAILBOX_REP }, { charity_id: LISTED_CHARITY });
  assert.deepEqual(r.body, { ok: true, available: true, scheduling: true, address: SECOND_MAIL });
  assert.equal(google.tokensFor[0].sub, SECOND_MAIL);
  // In the other charity the same rep's sign-in address is used.
  google.tokensFor = [];
  const s = await status({ user: TWO_MAILBOX_REP });
  assert.deepEqual(s.body, { ok: true, available: true, scheduling: true, address: `two@${WORKSPACE}` });
});

await check('a charity with its own list and no proved address on it: told to connect, with the list', async () => {
  table('sponsor_mail_domains').length = 0;
  table('sponsor_mail_domains').push({ id: randomUUID(), charity_id: LISTED_CHARITY, domain: 'nowhere.example' });
  env.SPONSOR_MAIL_DOMAINS = undefined;
  const r = await status({}, { charity_id: LISTED_CHARITY });
  assert.deepEqual(r.body, { ok: true, available: false, connect: true, domains: ['nowhere.example'] });
  assert.equal(googleAsked(), 0);
});

await check('a charity the rep is not in: its list is not read, the secret\'s list is used', async () => {
  const r = await status({ user: OUTSIDE_REP }, { charity_id: LISTED_CHARITY });
  assert.deepEqual(r.body, { ok: true, available: false });
});

await check('a charity id that is not an id: the secret\'s list alone', async () => {
  const r = await status({}, { charity_id: 'x\' or 1=1' });
  assert.deepEqual(r.body, { ok: true, available: true, scheduling: true, address: REP_MAIL });
  assert.ok(!db.asked.some((a) => a.includes('sponsor_mail_domains')));
});

await check('a request that names an address or a calendar is refused before anything is read', async () => {
  for (const k of ['mailbox', 'as', 'email', 'user_id', 'user', 'sub', 'impersonate', 'calendar_id', 'calendar']) {
    const r = await status({}, { [k]: `boss@${WORKSPACE}` });
    assert.equal(r.status, 400, k);
    assert.deepEqual(r.body, { error: 'own-calendar-only' });
  }
  assert.equal(googleAsked(), 0);
  assert.equal(db.asked.length, 0);
});

await check('an agent connected for a person (an OAuth client\'s token) is refused', async () => {
  const r = await status({ extra: { client_id: 'made-up-agent' } });
  assert.equal(r.status, 403);
  assert.deepEqual(r.body, { error: 'forbidden' });
  assert.equal(googleAsked(), 0);
});

await check('nobody signed in: unauthorized', async () => {
  const r = await status({ user: randomUUID() });
  assert.equal(r.status, 401);
  assert.deepEqual(r.body, { error: 'unauthorized' });
});

await check('an action it does not have: refused, Google never asked', async () => {
  for (const action of ['list', '', undefined]) {
    const r = await fn({ action, charity_id: CHARITY });
    assert.equal(r.status, 400, String(action));
    assert.deepEqual(r.body, { error: 'unknown-action' });
  }
  assert.equal(googleAsked(), 0);
});

await check('only POST', async () => {
  const r = await fn(null, { method: 'GET' });
  assert.equal(r.status, 405);
});

const draft = () => ({
  action: 'make', charity_id: CHARITY, customer_id: CUSTOMER, contact_id: PERSON, meeting_id: randomUUID(),
  channel: 'email', guest_email: OUTSIDE_MAIL, day: '2040-01-10', time: '09:30', minutes: 30,
});
await check('email schedules a single guest and returns only public meeting details', async () => {
  const d = draft();
  const r = await fn(d);
  assert.equal(r.status, 200);
  assert.equal(r.body.meeting.starts_at, '2040-01-10T15:30:00.000Z');
  assert.equal(r.body.meeting.meet_url, google.event.hangoutLink);
  assert.equal(google.event.summary, 'Call with Kit about Fictional Fund');
  assert.deepEqual(google.event.attendees, [{ email: OUTSIDE_MAIL }]);
  assert.equal(google.event.end.dateTime, '2040-01-10T16:00:00.000Z');
  assert.equal(r.body.meeting.calendar_owner, undefined);
  assert.equal(r.body.meeting.guest_email, undefined);
  assert.deepEqual(await fn(d), r);
  assert.equal(google.requests.filter(q => q.method === 'POST' && q.url.includes('events')).length, 1);
});
await check('text makes no guest and never emails, even with an address on file', async () => {
  const d = { ...draft(), channel: 'text' };
  assert.equal((await fn(d)).status, 400);
  delete d.guest_email;
  assert.equal((await fn(d)).status, 200);
  assert.equal(google.event.attendees, undefined);
});
await check('pending conference is fetched from its event, then confirmed', async () => {
  google.pending = true;
  assert.ok((await fn(draft())).body.meeting.meet_url);
});
await check('failed conference removes the event and reservation', async () => {
  google.failed = true;
  assert.equal((await fn(draft())).body.error, 'conference-failed');
  assert.equal(google.event, null);
  assert.equal(table('meetings').length, 0);
});
await check('denied insert leaves no reservation', async () => {
  google.deny = true;
  assert.equal((await fn(draft())).body.error, 'google-refused');
  assert.equal(table('meetings').length, 0);
});
for (const why of ['lost Google response', 'database save failed']) {
  await check(why + ' recovers the original link on retry', async () => {
    const d = draft();
    google.lost = why.startsWith('lost');
    db.failSave = !google.lost;
    assert.equal((await fn(d)).body.error, 'retry-meeting');
    const first = google.event.id;
    db.failSave = false;
    assert.equal((await fn(d)).status, 200);
    assert.equal(google.event.id, first);
    assert.equal(table('meetings').length, 1);
  });
}
await check('move changes the time and duration, preserving the link, then cancel removes both', async () => {
  const d = draft();
  const { meeting } = (await fn(d)).body;
  const move = { ...d, action: 'move', previous: meeting.starts_at, previous_minutes: meeting.minutes, day: '2040-07-10', time: '23:45', minutes: 45 };
  const newTime = (await fn(move)).body.meeting;
  assert.equal(newTime.meet_url, meeting.meet_url);
  assert.equal(newTime.starts_at, '2040-07-11T04:45:00.000Z');
  assert.equal(google.event.end.dateTime, '2040-07-11T05:30:00.000Z');
  assert.equal((await fn({ ...move, time: '14:00' })).status, 409);
  assert.equal((await fn({ ...d, action: 'cancel' })).status, 200);
  assert.equal(google.event, null);
  assert.equal(table('meetings').length, 0);
});
await check('move save failure restores the previous Google time', async () => {
  const d = draft();
  const { meeting } = (await fn(d)).body;
  db.failSave = true;
  assert.equal((await fn({ ...d, action: 'move', previous: meeting.starts_at, previous_minutes: meeting.minutes, time: '10:00' })).status, 409);
  assert.equal(google.event.start.dateTime, meeting.starts_at);
});
await check('already absent event can still be cleared in the app', async () => {
  const d = draft();
  await fn(d);
  google.event = null;
  assert.equal((await fn({ ...d, action: 'cancel' })).status, 200);
  assert.equal(table('meetings').length, 0);
});
await check('wrong charity, wrong person, changed address, archived sponsor, inactive rep', async () => {
  for (const change of [{ charity_id: LISTED_CHARITY }, { customer_id: randomUUID() }, { contact_id: randomUUID() },
    { guest_email: REP_MAIL }, { channel: 'other' }]) {
    assert.ok((await fn({ ...draft(), ...change })).status >= 400);
  }
  table('customers')[0].archived_at = 'yesterday';
  assert.equal((await fn(draft())).status, 400);
  table('charity_members')[0].deactivated_at = 'yesterday';
  assert.equal((await fn(draft())).status, 403);
  assert.equal(google.event, null);
});
await check('reopening an interrupted draft never recreates a canceled meeting', async () => {
  const d = draft();
  const recovered = { ...d, recover_only: true };
  assert.equal((await fn(recovered)).status, 404);
  assert.deepEqual(await fn(d), await fn(recovered));
  await fn({ ...d, action: 'cancel' });
  assert.equal((await fn(recovered)).status, 404);
  assert.equal(table('meetings').length, 0);
});
await check('a meeting can cross midnight or touch the next one without a false overlap', async () => {
  const other = { starts_at: '2040-01-10T23:45Z', minutes: 45 };
  assert.equal(meetingOverlap('2040-01-10T23:15Z', 30, other), false);
  assert.equal(meetingOverlap('2040-01-10T23:15Z', 45, other), true);
  assert.equal(meetingOverlap('2040-01-11T00:15Z', 15, other), true);
  assert.equal(meetingOverlap('2040-01-11T00:30Z', 15, other), false);
});
await check('a stale duration cannot overwrite a newer decision', async () => {
  const d = draft();
  const { meeting } = (await fn(d)).body;
  const move = { ...d, action: 'move', previous: meeting.starts_at, previous_minutes: 30 };
  assert.equal((await fn({ ...move, minutes: 45 })).status, 200);
  assert.equal((await fn({ ...move, minutes: 60 })).body.error, 'changed');
  assert.equal((await fn({ ...move, action: 'cancel' })).body.error, 'changed');
  assert.equal(google.event.end.dateTime, '2040-01-10T16:15:00.000Z');
});
for (const channel of ['email', 'text']) {
  await check(channel + ' rechecks the rep, guest, link and time before sending', async () => {
    const d = { ...draft(), channel, guest_email: channel === 'email' ? OUTSIDE_MAIL : undefined };
    const { meeting } = (await fn(d)).body;
    const db = fakeClient('', 'anon-key');
    const recipient = channel === 'email' ? OUTSIDE_MAIL : '+13125550100';
    const target = { charity: CHARITY, sponsor: CUSTOMER, contact: PERSON, rep: REP, channel, recipient, message: meeting.meet_url };
    const args = { meeting_id: meeting.id, meeting_start: meeting.starts_at, meeting_minutes: 30, meeting_recipient: recipient };
    assert.ok(await meetingForMessage(db, args, target));
    if (channel === 'email') {
      const changed = 'new.person@example.test';
      assert.equal(await meetingForMessage(db, { ...args, meeting_recipient: changed }, { ...target, recipient: changed }), null);
    }
    for (const change of [{ recipient: 'changed' }, { contact: null }, { rep: randomUUID() },
      { message: 'no link' }, { sponsor: randomUUID() }, { charity: randomUUID() }]) {
      assert.equal(await meetingForMessage(db, args, { ...target, ...change }), null);
    }
    assert.equal(await meetingForMessage(db, { ...args, meeting_minutes: 45 }, target), null);
    assert.equal(await meetingForMessage(db, { ...args, meeting_start: '2040-01-11T10:00Z' }, target), null);
    await fn({ ...d, action: 'cancel' });
    assert.equal(await meetingForMessage(db, args, target), null);
  });
}
await check('a teammate cannot cancel even knowing the meeting id', async () => {
  const d = draft();
  await fn(d);
  assert.equal((await fn({ ...d, action: 'cancel' }, { user: TWO_MAILBOX_REP })).status, 404);
  assert.ok(google.event);
});
await check('bad dates, past dates, DST gaps and folds, and invalid lengths make nothing', async () => {
  for (const change of [{ day: '2040-02-31' }, { day: '2000-05-01' }, { time: '24:00' },
    { day: '2040-03-11', time: '02:30' }, { day: '2040-11-04', time: '01:30' }, { minutes: -1 }]) {
    assert.equal((await fn({ ...draft(), ...change })).body.error, 'invalid-time', JSON.stringify(change));
  }
  assert.equal(google.event, null);
});
say(`\n${checks} checks passed.`);
