// Tries the email-webhook function (delivery status for the emails the app
// sends) without the mail service and without a database.
//
//   node scripts/email-webhook-replay.mjs
//
// It bundles supabase/functions/email-webhook as it is, swaps the Supabase
// client for a small one that keeps its rows in memory, and then sends it the
// messages the mail service would: signed the way the mail service signs
// them, unsigned, signed with the wrong secret, changed after signing, too
// old, twice, and out of order. Every id, address and secret in here is made up.
//
// It proves the function's own logic. It cannot prove that the mail service
// behaves as its documentation says: one real send, watched, does that.

import { build } from 'esbuild';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// --- Made-up fixtures ---------------------------------------------------------

const SECRET_BYTES = randomBytes(24);
const SECRET = `whsec_${SECRET_BYTES.toString('base64')}`;
const OTHER_SECRET_BYTES = randomBytes(24);

// --- A Supabase client that keeps its rows in memory --------------------------

const db = { email_log: [], other_table: [{ id: 'x', status: 'untouched' }], writes: [], failReads: false };

class Query {
  constructor(name) {
    this.name = name;
    this.op = 'select';
    this.filters = [];
    this.patch = null;
    this.max = null;
  }
  select() { return this; }
  update(patch) { this.op = 'update'; this.patch = patch; return this; }
  insert() { throw new Error('the function must never add a row'); }
  delete() { throw new Error('the function must never delete a row'); }
  upsert() { throw new Error('the function must never add a row'); }
  eq(col, val) { this.filters.push((r) => r[col] === val); return this; }
  is(col, val) { this.filters.push((r) => r[col] === val); return this; }
  limit(n) { this.max = n; return this; }
  then(resolve) {
    if (this.name !== 'email_log') throw new Error(`the function must touch email_log only, not ${this.name}`);
    if (db.failReads && this.op === 'select') return resolve({ data: null, error: { message: 'made-up failure' } });
    let rows = db[this.name].filter((r) => this.filters.every((f) => f(r)));
    if (this.max != null) rows = rows.slice(0, this.max);
    if (this.op === 'update') {
      assert.deepEqual(Object.keys(this.patch), ['status'], 'only the status column is ever written');
      for (const r of rows) {
        db.writes.push({ id: r.id, from: r.status, to: this.patch.status });
        Object.assign(r, this.patch);
      }
    }
    return resolve({ data: rows.map((r) => ({ ...r })), error: null });
  }
}
globalThis.__fakeSupabase = { createClient: () => ({ from: (name) => new Query(name) }) };

// --- The function, bundled as it is ---------------------------------------------

const env = {
  SUPABASE_URL: 'https://project.example.test',
  SUPABASE_ANON_KEY: 'anon-made-up',
  SUPABASE_SERVICE_ROLE_KEY: 'service-made-up',
};
let handler = null;
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };

const out = mkdtempSync(join(tmpdir(), 'email-webhook-replay-'));
const file = join(out, 'email-webhook.mjs');
await build({
  entryPoints: [join(root, 'supabase/functions/email-webhook/index.ts')],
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
const sharedFile = join(out, 'email_status.mjs');
await build({ entryPoints: [join(root, 'supabase/functions/_shared/email_status.ts')], bundle: true, format: 'esm', platform: 'node', outfile: sharedFile, logLevel: 'silent' });
const shared = await import(pathToFileURL(sharedFile).href);
rmSync(out, { recursive: true, force: true });
assert.ok(handler, 'the function serves');

// --- Helpers --------------------------------------------------------------------

// The mail service's signature, worked out here on its own and not with the
// code under test.
function sign(keyBytes, id, timestamp, body) {
  return `v1,${createHmac('sha256', keyBytes).update(`${id}.${timestamp}.${body}`).digest('base64')}`;
}
const nowSecs = () => Math.floor(Date.now() / 1000);

// A message from the mail service about one email.
async function post(type, emailId, opts = {}) {
  const body = opts.body ?? JSON.stringify({ type, created_at: new Date().toISOString(), data: { email_id: emailId, to: ['dana@example.com'], subject: 'Made up' } });
  const id = opts.id ?? `msg_${randomUUID()}`;
  const timestamp = String(opts.timestamp ?? nowSecs());
  const headers = { 'content-type': 'application/json' };
  if (!opts.unsigned) {
    headers['svix-id'] = id;
    headers['svix-timestamp'] = timestamp;
    headers['svix-signature'] = opts.signature ?? sign(opts.key ?? SECRET_BYTES, id, timestamp, opts.signedBody ?? body);
  }
  const res = await handler(new Request('http://inside.local/email-webhook', { method: opts.method ?? 'POST', headers, body: opts.method === 'GET' ? undefined : body }));
  return { status: res.status, text: await res.text() };
}

const row = (resendId, status = 'sent') => {
  const r = { id: randomUUID(), resend_id: resendId, status, subject: 'Made up', to_email: 'dana@example.com', body_html: '<p>Made up</p>' };
  db.email_log.push(r);
  return r;
};
const untouched = (r, before) => assert.deepEqual({ ...r, status: undefined }, { ...before, status: undefined }, 'no other column moves');

let passed = 0;
async function check(name, fn) {
  await fn();
  passed += 1;
  console.log(`ok    ${name}`);
}

// --- Before the secret is set: harmless -------------------------------------------

await check('with no secret set, it does nothing, even for a message that would be good', async () => {
  const r = row('re_before');
  for (const res of [await post('email.delivered', 're_before'), await post('email.bounced', 're_before', { unsigned: true })]) {
    assert.equal(res.status, 503);
    assert.equal(res.text, 'not-configured');
  }
  env.RESEND_WEBHOOK_SECRET = '   ';
  assert.equal((await post('email.delivered', 're_before')).status, 503, 'a blank secret is no secret');
  assert.equal(r.status, 'sent');
  assert.equal(db.writes.length, 0);
});

env.RESEND_WEBHOOK_SECRET = SECRET;

// --- Who may speak ----------------------------------------------------------------

await check('a message with no signature is refused', async () => {
  const r = row('re_unsigned');
  const res = await post('email.bounced', 're_unsigned', { unsigned: true });
  assert.equal(res.status, 401);
  assert.equal(r.status, 'sent');
});

await check('a message signed with another secret is refused', async () => {
  const r = row('re_wrong');
  assert.equal((await post('email.bounced', 're_wrong', { key: OTHER_SECRET_BYTES })).status, 401);
  assert.equal((await post('email.bounced', 're_wrong', { signature: 'v1,not-a-signature' })).status, 401);
  assert.equal((await post('email.bounced', 're_wrong', { signature: 'nonsense' })).status, 401);
  assert.equal(r.status, 'sent');
});

await check('a message changed after it was signed is refused', async () => {
  const r = row('re_changed');
  const signedBody = JSON.stringify({ type: 'email.delivered', data: { email_id: 're_changed' } });
  const body = JSON.stringify({ type: 'email.bounced', data: { email_id: 're_changed' } });
  assert.equal((await post('', '', { body, signedBody })).status, 401);
  assert.equal(r.status, 'sent');
});

await check('a message older or newer than five minutes is refused, so none can be played back later', async () => {
  const r = row('re_old');
  assert.equal((await post('email.bounced', 're_old', { timestamp: nowSecs() - 301 })).status, 401);
  assert.equal((await post('email.bounced', 're_old', { timestamp: nowSecs() + 301 })).status, 401);
  assert.equal((await post('email.bounced', 're_old', { timestamp: 'yesterday' })).status, 401);
  assert.equal(r.status, 'sent');
  assert.equal((await post('email.delivered', 're_old', { timestamp: nowSecs() - 200 })).status, 200, 'one a few minutes old is taken');
  assert.equal(r.status, 'delivered');
});

await check('only a POST is taken', async () => {
  assert.equal((await post('email.delivered', 're_old', { method: 'GET' })).status, 405);
});

await check('a signed message that is not JSON is refused and changes nothing', async () => {
  const before = db.writes.length;
  assert.equal((await post('', '', { body: 'not json' })).status, 400);
  assert.equal(db.writes.length, before);
});

await check('while a secret is being changed, either signature in the list is enough', async () => {
  const r = row('re_two');
  const body = JSON.stringify({ type: 'email.delivered', data: { email_id: 're_two' } });
  const id = 'msg_two';
  const ts = String(nowSecs());
  const signature = `${sign(OTHER_SECRET_BYTES, id, ts, body)} ${sign(SECRET_BYTES, id, ts, body)}`;
  assert.equal((await post('', '', { body, id, timestamp: ts, signature })).status, 200);
  assert.equal(r.status, 'delivered');
});

// --- What a good message does -------------------------------------------------------

await check('delivered, delayed, bounced, marked as spam and failed are each written', async () => {
  for (const [type, status] of [['email.delivered', 'delivered'], ['email.delivery_delayed', 'delayed'], ['email.bounced', 'bounced'], ['email.complained', 'complained'], ['email.failed', 'failed']]) {
    const r = row(`re_${status}`);
    const before = { ...r };
    const res = await post(type, `re_${status}`);
    assert.deepEqual([res.status, res.text], [200, 'ok']);
    assert.equal(r.status, status);
    untouched(r, before);
  }
});

await check('a row with no status at all is filled in', async () => {
  const r = row('re_null', null);
  assert.equal((await post('email.delivered', 're_null')).text, 'ok');
  assert.equal(r.status, 'delivered');
});

await check('the same message twice changes nothing the second time', async () => {
  const r = row('re_twice');
  const id = 'msg_same';
  assert.equal((await post('email.delivered', 're_twice', { id })).text, 'ok');
  const writes = db.writes.length;
  const again = await post('email.delivered', 're_twice', { id });
  assert.deepEqual([again.status, again.text], [200, 'ok-no-change']);
  assert.equal(db.writes.length, writes);
  assert.equal(r.status, 'delivered');
});

await check('a status only moves forward, whatever order the messages come in', async () => {
  const late = row('re_order');
  await post('email.bounced', 're_order');
  assert.equal((await post('email.delivered', 're_order')).text, 'ok-no-change', 'delivered never undoes bounced');
  assert.equal((await post('email.sent', 're_order')).text, 'ok-no-change');
  assert.equal(late.status, 'bounced');

  const spam = row('re_spam');
  await post('email.delivery_delayed', 're_spam');
  assert.equal(spam.status, 'delayed');
  await post('email.delivered', 're_spam');
  assert.equal(spam.status, 'delivered');
  assert.equal((await post('email.delivery_delayed', 're_spam')).text, 'ok-no-change', 'a late "delayed" does not undo "delivered"');
  await post('email.complained', 're_spam');
  assert.equal(spam.status, 'complained', 'marked as spam after it arrived');
  assert.equal((await post('email.delivered', 're_spam')).text, 'ok-no-change');
  assert.equal(spam.status, 'complained');
});

await check('"sent" from the mail service changes nothing: the sender already wrote it', async () => {
  const r = row('re_sent');
  assert.equal((await post('email.sent', 're_sent')).text, 'ok-no-change');
  assert.equal(r.status, 'sent');
});

await check('opens, clicks and anything unknown are ignored', async () => {
  const r = row('re_open', 'delivered');
  for (const type of ['email.opened', 'email.clicked', 'email.scheduled', 'contact.created', 'something.new']) {
    const res = await post(type, 're_open');
    assert.deepEqual([res.status, res.text], [200, 'ok-ignored']);
  }
  assert.equal(r.status, 'delivered');
  assert.equal((await post('email.bounced', '')).text, 'ok-ignored', 'a message that names no email');
  assert.equal((await post('', '', { body: JSON.stringify({ type: 'email.bounced', data: { email_id: 42 } }) })).text, 'ok-ignored');
  assert.equal((await post('', '', { body: 'null' })).text, 'ok-ignored');
});

await check('mail the app has no row for is answered ok and touches nothing', async () => {
  const writes = db.writes.length;
  const res = await post('email.bounced', 're_someone_elses');
  assert.deepEqual([res.status, res.text], [200, 'ok-unknown-email']);
  assert.equal(db.writes.length, writes);
});

await check('one email’s message never touches another email’s row', async () => {
  const a = row('re_a');
  const b = row('re_b');
  await post('email.bounced', 're_a');
  assert.deepEqual([a.status, b.status], ['bounced', 'sent']);
  assert.deepEqual(db.other_table, [{ id: 'x', status: 'untouched' }]);
});

await check('when the database cannot be read the answer is a failure, so the mail service tries again', async () => {
  const r = row('re_retry');
  db.failReads = true;
  assert.equal((await post('email.delivered', 're_retry')).status, 500);
  db.failReads = false;
  assert.equal(r.status, 'sent');
  assert.equal((await post('email.delivered', 're_retry')).text, 'ok');
  assert.equal(r.status, 'delivered');
});

await check('a very long body is refused before anything is read', async () => {
  assert.equal((await post('', '', { body: 'x'.repeat(300_000) })).status, 413);
});

// --- The rules on their own ---------------------------------------------------------

await check('the rules: which word replaces which', async () => {
  assert.equal(shared.statusFromEvent('email.delivered'), 'delivered');
  assert.equal(shared.statusFromEvent('email.opened'), null);
  assert.equal(shared.statusFromEvent(undefined), null);
  assert.ok(shared.mayReplace(null, 'sent') && shared.mayReplace('sent', 'delivered') && shared.mayReplace('delivered', 'bounced'));
  assert.ok(shared.mayReplace('queued', 'delivered'), 'a word the app does not know is replaced');
  assert.ok(!shared.mayReplace('bounced', 'delivered') && !shared.mayReplace('delivered', 'delivered') && !shared.mayReplace('bounced', 'complained'));
  // A secret pasted without its "whsec_" start still works.
  const body = '{}';
  const ts = String(nowSecs());
  assert.ok(await shared.signedByMailService(body, { id: 'm', timestamp: ts, signature: sign(SECRET_BYTES, 'm', ts, body) }, SECRET_BYTES.toString('base64')));
  assert.ok(!(await shared.signedByMailService(body, { id: 'm', timestamp: ts, signature: sign(SECRET_BYTES, 'm', ts, body) }, 'whsec_***not base64***')));
  assert.ok(!(await shared.signedByMailService(body, { id: null, timestamp: ts, signature: 'v1,x' }, SECRET)));
});

console.log(`\n${passed} passed, 0 failed`);
