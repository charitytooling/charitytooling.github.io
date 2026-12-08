// Tries the test-sign-in function (to-do card #12) without a database and
// without the Auth server.
//
//   node scripts/test-sign-in-replay.mjs
//
// It bundles supabase/functions/test-sign-in as it is, swaps the Supabase
// client for a small one that keeps its rows in memory, and plays the asks,
// approvals and collections through: the ones that should work and the ones
// that must be refused. Every id, address and token in here is made up.
//
// It proves the function's own logic. It cannot prove that the Auth server
// accepts the one-time sign-in the function hands over: one real sign-in on
// the live site does that.

import { build } from 'esbuild';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// --- Made-up fixtures ---------------------------------------------------------

const OWNER = randomUUID();
const REP = randomUUID();
const TEST_A = randomUUID();
const TEST_OUTSIDE = randomUUID();
const TEST_SUSPENDED = randomUUID();
const REAL = randomUUID();
const SANDBOX = randomUUID();

const db = { tables: {}, links: [], rateLimited: false };
const table = (name) => (db.tables[name] ??= []);

function reset({ testAccounts = true } = {}) {
  db.tables = {};
  db.links = [];
  db.rateLimited = false;
  table('charities').push({ id: REAL, name: 'Real Charity', is_sandbox: false }, { id: SANDBOX, name: 'Sandbox Charity', is_sandbox: true });
  table('profiles').push(
    { id: OWNER, email: 'owner@example.test', full_name: 'Owner', is_super_admin: true, is_test: false, suspended_at: null },
    { id: REP, email: 'rep@example.test', full_name: 'Real Rep', is_super_admin: false, is_test: false, suspended_at: null },
  );
  table('charity_members').push({ charity_id: REAL, user_id: REP, deactivated_at: null });
  if (testAccounts) {
    table('profiles').push(
      { id: TEST_A, email: 'test-a@example.test', full_name: null, is_super_admin: false, is_test: true, suspended_at: null },
      { id: TEST_OUTSIDE, email: 'test-out@example.test', full_name: null, is_super_admin: false, is_test: true, suspended_at: null },
      { id: TEST_SUSPENDED, email: 'test-sus@example.test', full_name: null, is_super_admin: false, is_test: true, suspended_at: '2026-01-01T00:00:00.000Z' },
    );
    table('charity_members').push(
      { charity_id: SANDBOX, user_id: TEST_A, deactivated_at: null },
      // The database would refuse this row. The function must refuse the
      // account anyway, in case the database's guard is ever missing.
      { charity_id: REAL, user_id: TEST_OUTSIDE, deactivated_at: null },
      { charity_id: SANDBOX, user_id: TEST_SUSPENDED, deactivated_at: null },
    );
  }
}

// --- A Supabase client that keeps its rows in memory --------------------------

class Query {
  constructor(name) {
    this.name = name;
    this.op = 'select';
    this.filters = [];
    this.returning = false;
    this.one = null;
    this.head = false;
    this.cols = '*';
    this.sort = null;
  }
  select(cols = '*', opts = {}) {
    if (this.op !== 'select') this.returning = true;
    else { this.cols = cols; this.head = opts.head === true; }
    return this;
  }
  insert(row) { this.op = 'insert'; this.row = row; return this; }
  update(patch) { this.op = 'update'; this.patch = patch; return this; }
  delete() { this.op = 'delete'; return this; }
  eq(k, v) { this.filters.push((r) => r[k] === v); return this; }
  gt(k, v) { this.filters.push((r) => r[k] > v); return this; }
  lt(k, v) { this.filters.push((r) => r[k] < v); return this; }
  is(k, v) { this.filters.push((r) => (r[k] ?? null) === v); return this; }
  in(k, vs) { this.filters.push((r) => vs.includes(r[k])); return this; }
  order(k) { this.sort = k; return this; }
  maybeSingle() { this.one = 'maybe'; return this; }
  single() { this.one = 'single'; return this; }
  then(resolve, reject) { return Promise.resolve(this.run()).then(resolve, reject); }

  run() {
    const rows = table(this.name);
    const match = (r) => this.filters.every((f) => f(r));
    if (this.op === 'insert') {
      const row = this.name === 'test_sign_ins'
        ? { id: randomUUID(), created_at: new Date().toISOString(), approved_at: null, approved_by: null, user_id: null, token_hash: null, collected_at: null, device: null, ...this.row }
        : { ...this.row };
      rows.push(row);
      return this.shape([row]);
    }
    if (this.op === 'update') {
      const hit = rows.filter(match);
      for (const r of hit) Object.assign(r, this.patch);
      return this.shape(hit);
    }
    if (this.op === 'delete') {
      db.tables[this.name] = rows.filter((r) => !match(r));
      return { data: null, error: null };
    }
    let hit = rows.filter(match);
    if (this.sort) hit = [...hit].sort((a, b) => (a[this.sort] < b[this.sort] ? -1 : a[this.sort] > b[this.sort] ? 1 : 0));
    // The one embed the function asks for: a membership with its charity.
    if (this.name === 'charity_members' && /charities\(/.test(this.cols)) {
      hit = hit.map((m) => ({ ...m, charities: table('charities').find((c) => c.id === m.charity_id) ?? null }));
    }
    if (this.head) return { data: null, count: hit.length, error: null };
    // Only the columns that were asked for come back, as with the real API.
    if (this.cols !== '*') {
      const names = this.cols.replace(/\([^)]*\)/g, '').split(',').map((c) => c.trim()).filter(Boolean);
      hit = hit.map((r) => Object.fromEntries(names.map((n) => [n, r[n] ?? null])));
    }
    return this.shape(hit);
  }
  shape(hit) {
    const copy = hit.map((r) => ({ ...r }));
    if (this.one === 'single') return copy.length === 1 ? { data: copy[0], error: null } : { data: null, error: { message: 'not one row' } };
    if (this.one === 'maybe') return { data: copy[0] ?? null, error: null };
    return { data: copy, error: null };
  }
}

function fakeClient(_url, key, opts = {}) {
  const bearer = String(opts?.global?.headers?.Authorization ?? '').replace(/^Bearer\s+/i, '');
  const isService = key === 'service-key';
  return {
    from: (name) => new Query(name),
    rpc: async (name) => (name === 'code_attempt_allowed' ? { data: !db.rateLimited, error: null } : { data: null, error: null }),
    auth: {
      // A made-up session token is "user:<id>". Anything else is nobody.
      getUser: async () => {
        const m = /^user:(.+)$/.exec(bearer);
        return m ? { data: { user: { id: m[1] } }, error: null } : { data: { user: null }, error: { message: 'no session' } };
      },
      admin: {
        generateLink: async ({ type, email }) => {
          assert.ok(isService, 'only the service client makes a sign-in');
          const hashed_token = `hashed-${db.links.length + 1}`;
          db.links.push({ type, email, hashed_token });
          return { data: { properties: { hashed_token, action_link: 'https://never-sent.example.test/' } }, error: null };
        },
      },
    },
  };
}

// --- Load the function as it is ------------------------------------------------

let handler = null;
const env = { SUPABASE_URL: 'https://project.example.test', SUPABASE_ANON_KEY: 'anon-key', SUPABASE_SERVICE_ROLE_KEY: 'service-key' };
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
globalThis.__fakeSupabase = { createClient: fakeClient };

const out = mkdtempSync(join(tmpdir(), 'test-sign-in-replay-'));
const file = join(out, 'test-sign-in.mjs');
await build({
  entryPoints: [join(root, 'supabase/functions/test-sign-in/index.ts')],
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
rmSync(out, { recursive: true, force: true });

// --- Helpers --------------------------------------------------------------------

const sha = (s) => createHash('sha256').update(s).digest('hex');
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 Version/26.2 Mobile/15E148 Safari/604.1';

// `as`: a user id for a signed-in caller, null for a device that is not.
async function call(body, as = null) {
  const res = await handler(new Request('http://inside.local/test-sign-in', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'https://charitytooling.com',
      'user-agent': IPHONE,
      Authorization: as ? `Bearer user:${as}` : 'Bearer anon-key',
    },
    body: JSON.stringify(body),
  }));
  return { status: res.status, cors: res.headers.get('access-control-allow-origin'), body: await res.json() };
}
async function ask(secret = randomUUID(), installed = false) {
  const r = await call({ action: 'ask', secret_hash: sha(secret), installed });
  return { ...r, secret };
}

let checks = 0;
const check = (name, fn) => Promise.resolve(fn()).then(() => { checks += 1; console.log(`ok  ${name}`); });

// --- The run --------------------------------------------------------------------

await check('off until an account is marked as a test account', async () => {
  reset({ testAccounts: false });
  const r = await ask();
  assert.deepEqual(r.body, { ok: false, reason: 'off' });
  assert.equal(table('test_sign_ins').length, 0);
});

await check('a bad ask is refused and keeps nothing', async () => {
  reset();
  assert.equal((await call({ action: 'ask', secret_hash: 'not-a-hash' })).status, 400);
  assert.equal((await call({ action: 'nonsense' })).status, 400);
  assert.equal(table('test_sign_ins').length, 0);
});

await check('too many tries from one place are turned away', async () => {
  reset();
  db.rateLimited = true;
  assert.deepEqual((await ask()).body, { ok: false, reason: 'too-many-attempts' });
  assert.equal(table('test_sign_ins').length, 0);
});

await check('an ask gets a label, keeps only the hash, and waits', async () => {
  reset();
  const a = await ask('my-secret', true);
  assert.equal(a.body.ok, true);
  assert.match(a.body.label, /^[a-z]+-[a-z]+-\d\d$/);
  const row = table('test_sign_ins')[0];
  assert.equal(row.secret_hash, sha('my-secret'));
  assert.ok(!JSON.stringify(row).includes('my-secret'));
  assert.equal(row.device, 'iPhone, installed app');
  assert.deepEqual((await call({ action: 'collect', id: a.body.id, secret: 'my-secret' })).body, { ok: true, status: 'waiting' });
});

await check('a wrong secret or a made-up id learns nothing', async () => {
  reset();
  const a = await ask('right');
  assert.deepEqual((await call({ action: 'collect', id: a.body.id, secret: 'wrong' })).body, { ok: true, status: 'gone' });
  assert.deepEqual((await call({ action: 'collect', id: randomUUID(), secret: 'right' })).body, { ok: true, status: 'gone' });
});

await check('only a super admin lists, approves or dismisses', async () => {
  reset();
  const a = await ask();
  for (const action of ['list', 'approve', 'dismiss']) {
    const signedOut = await call({ action, id: a.body.id, user_id: TEST_A });
    assert.equal(signedOut.status, 401);
    assert.equal(signedOut.cors, 'https://charitytooling.com');
    const rep = await call({ action, id: a.body.id, user_id: TEST_A }, REP);
    assert.equal(rep.status, 403);
    assert.equal(rep.body.error, 'forbidden');
    const testAccount = await call({ action, id: a.body.id, user_id: TEST_A }, TEST_A);
    assert.equal(testAccount.status, 403);
  }
  assert.equal(table('test_sign_ins').length, 1);
  assert.equal(db.links.length, 0);
});

await check('the list names who is waiting and which accounts can be picked, and no sign-in', async () => {
  reset();
  const a = await ask();
  const r = await call({ action: 'list' }, OWNER);
  assert.equal(r.body.waiting.length, 1);
  assert.equal(r.body.waiting[0].label, a.body.label);
  assert.deepEqual(Object.keys(r.body.waiting[0]).sort(), ['created_at', 'device', 'expires_at', 'id', 'label']);
  const ready = Object.fromEntries(r.body.accounts.map((x) => [x.email, x.ready]));
  assert.deepEqual(ready, { 'test-a@example.test': true, 'test-out@example.test': false, 'test-sus@example.test': false });
  assert.ok(!r.body.accounts.some((x) => x.email === 'rep@example.test' || x.email === 'owner@example.test'));
});

await check('a real account, a suspended one and one outside a sandbox are refused, and no sign-in is made', async () => {
  reset();
  const a = await ask();
  assert.equal((await call({ action: 'approve', id: a.body.id, user_id: REP }, OWNER)).body.reason, 'not-a-test-account');
  assert.equal((await call({ action: 'approve', id: a.body.id, user_id: OWNER }, OWNER)).body.reason, 'not-a-test-account');
  assert.equal((await call({ action: 'approve', id: a.body.id, user_id: TEST_SUSPENDED }, OWNER)).body.reason, 'not-a-test-account');
  assert.equal((await call({ action: 'approve', id: a.body.id, user_id: TEST_OUTSIDE }, OWNER)).body.reason, 'not-in-sandbox');
  assert.equal((await call({ action: 'approve', id: a.body.id, user_id: randomUUID() }, OWNER)).body.reason, 'not-a-test-account');
  assert.equal(db.links.length, 0);
  assert.equal(table('test_sign_ins')[0].approved_at, null);
  assert.equal(table('audit_log').length, 0);
});

await check('approved once: the device that asked collects the sign-in once, and it is wiped', async () => {
  reset();
  const a = await ask('device-secret');
  const other = await ask('other-secret');
  const ok = await call({ action: 'approve', id: a.body.id, user_id: TEST_A }, OWNER);
  assert.deepEqual(ok.body, { ok: true });
  assert.deepEqual(db.links.map((l) => [l.type, l.email]), [['magiclink', 'test-a@example.test']]);
  assert.equal(table('audit_log').length, 1);
  assert.equal(table('audit_log')[0].actor_id, OWNER);
  assert.equal(table('audit_log')[0].entity_id, TEST_A);
  assert.ok(!JSON.stringify(table('audit_log')[0]).includes('hashed-1'));

  // It is no longer waiting, and a second approval makes no second sign-in.
  assert.equal((await call({ action: 'list' }, OWNER)).body.waiting.length, 1);
  assert.equal((await call({ action: 'approve', id: a.body.id, user_id: TEST_A }, OWNER)).body.reason, 'gone');
  assert.equal(db.links.length, 1);

  // The other device, and a wrong secret, get nothing.
  assert.deepEqual((await call({ action: 'collect', id: other.body.id, secret: 'other-secret' })).body, { ok: true, status: 'waiting' });
  assert.deepEqual((await call({ action: 'collect', id: a.body.id, secret: 'other-secret' })).body, { ok: true, status: 'gone' });

  const got = await call({ action: 'collect', id: a.body.id, secret: 'device-secret' });
  assert.deepEqual(got.body, { ok: true, status: 'approved', token_hash: 'hashed-1' });
  const row = table('test_sign_ins').find((r) => r.id === a.body.id);
  assert.equal(row.token_hash, null);
  assert.ok(row.collected_at);
  assert.deepEqual((await call({ action: 'collect', id: a.body.id, secret: 'device-secret' })).body, { ok: true, status: 'gone' });
});

await check('an ask that ran out cannot be approved or collected', async () => {
  reset();
  const a = await ask('s');
  table('test_sign_ins')[0].expires_at = new Date(Date.now() - 1000).toISOString();
  assert.equal((await call({ action: 'approve', id: a.body.id, user_id: TEST_A }, OWNER)).body.reason, 'gone');
  assert.equal(db.links.length, 0);
  assert.deepEqual((await call({ action: 'collect', id: a.body.id, secret: 's' })).body, { ok: true, status: 'gone' });
  assert.equal((await call({ action: 'list' }, OWNER)).body.waiting.length, 0);
});

await check('an approval that is not collected in time is lost', async () => {
  reset();
  const a = await ask('s');
  await call({ action: 'approve', id: a.body.id, user_id: TEST_A }, OWNER);
  table('test_sign_ins')[0].expires_at = new Date(Date.now() - 1000).toISOString();
  assert.deepEqual((await call({ action: 'collect', id: a.body.id, secret: 's' })).body, { ok: true, status: 'gone' });
});

await check('five can wait at once; the sixth is told to come back', async () => {
  reset();
  const labels = new Set();
  for (let i = 0; i < 5; i++) labels.add((await ask()).body.label);
  assert.equal(labels.size, 5);
  assert.deepEqual((await ask()).body, { ok: false, reason: 'busy' });
  assert.equal(table('test_sign_ins').length, 5);
});

await check('dismissed: the row goes and the device is told it is over', async () => {
  reset();
  const a = await ask('s');
  assert.deepEqual((await call({ action: 'dismiss', id: a.body.id }, OWNER)).body, { ok: true });
  assert.equal(table('test_sign_ins').length, 0);
  assert.deepEqual((await call({ action: 'collect', id: a.body.id, secret: 's' })).body, { ok: true, status: 'gone' });
});

await check('old rows are swept on the next ask', async () => {
  reset();
  await ask();
  table('test_sign_ins')[0].expires_at = new Date(Date.now() - 2 * 60 * 60_000).toISOString();
  await ask();
  assert.equal(table('test_sign_ins').length, 1);
});

console.log(`\n${checks} checks passed.`);
