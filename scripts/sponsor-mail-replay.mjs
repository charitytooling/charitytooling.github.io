// Tries the sponsor-mail function (a rep's own Google Mail with a sponsor)
// without Google, without a database and without a real mailbox.
//
//   node scripts/sponsor-mail-replay.mjs
//
// It bundles supabase/functions/sponsor-mail as it is, swaps the Supabase
// client for a small one that keeps its rows in memory, and answers Google's
// two addresses itself: the token address, which checks the signed request
// the way Google would and remembers whose mailbox was asked for, and Gmail's
// reading addresses, over made-up mailboxes. Every name, address, id and key
// in here is made up; the key is made fresh on each run.
//
// It proves the function's own logic. It cannot prove that Google behaves as
// its documentation says: one real look at one's own mailbox does that.

import { SignJWT } from 'jose';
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
const REP_MAIL = `rep.one@${WORKSPACE}`;
const REP_TWO_MAIL = `rep.two@${WORKSPACE}`;
const OUTSIDE_MAIL = 'pat@mailbox.example';
const SPONSOR_MAIL = 'dana@harlow.example';
const SPONSOR_MAIL_2 = 'grants@harlow.example';
const STRANGER_MAIL = 'someone@elsewhere.example';

const CHARITY = randomUUID();
const OTHER_CHARITY = randomUUID();
const REP = randomUUID();
const REP_TWO = randomUUID();
const OUTSIDE_REP = randomUUID();
const UNPROVED_REP = randomUUID();
const OTHER_CHARITY_REP = randomUUID();
const CUSTOMER = randomUUID();
const QUIET_CUSTOMER = randomUUID();
const NO_ADDRESS_CUSTOMER = randomUUID();
const DANA = randomUUID();
const ADMIN = randomUUID();
const OWNER = randomUUID();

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

const db = { tables: {}, users: {}, asked: [], writes: [], noTables: false, refuseMail: false, refuseSwitch: false };
const table = (name) => (db.tables[name] ??= []);

class Query {
  constructor(name, key, caller) {
    this.name = name;
    this.key = key;
    this.caller = caller;
    this.op = 'select';
    this.filters = [];
    this.one = null;
    this.max = null;
  }
  select() { if (this.op !== 'select') this.returning = true; return this; }
  gt(c, v) { this.filters.push((r) => r[c] != null && r[c] > v); return this; }
  upsert(row, { onConflict }) {
    assert.equal(this.name, 'sponsor_mail_choices');
    assert.equal(onConflict, 'user_id,charity_id');
    if (table(this.name).some((r) => r.user_id === row.user_id && r.charity_id === row.charity_id)) {
      return this.update(row).eq('user_id', row.user_id).eq('charity_id', row.charity_id);
    }
    return this.insert(row);
  }
  insert(rows) { this.op = 'insert'; this.rows = Array.isArray(rows) ? rows : [rows]; return this; }
  update(patch) { this.op = 'update'; this.patch = patch; return this; }
  delete() { this.op = 'delete'; return this; }
  // SQL's rules: a comparison with an empty value is never true.
  eq(c, v) { this.filters.push((r) => r[c] != null && r[c] === v); return this; }
  in(c, vs) { this.filters.push((r) => r[c] != null && vs.includes(r[c])); return this; }
  not(c, op, v) { assert.equal(op, 'is'); assert.equal(v, null); this.filters.push((r) => r[c] != null); return this; }
  limit(n) { this.max = n; return this; }
  order(c, o) { this.sort = [c, o?.ascending === false ? -1 : 1]; return this; }
  range(from, to) { this.slice = [from, to + 1]; return this; }
  maybeSingle() { this.one = 'maybe'; return this; }
  then(resolve, reject) { return Promise.resolve(this.run()).then(resolve, reject); }
  run() {
    db.asked.push(`${this.op} ${this.name}`);
    if (this.op !== 'select') db.writes.push({ op: this.op, table: this.name, key: this.key });
    // Before the migration is run the two tables are not there.
    if (db.noTables && this.name.startsWith('sponsor_mail_')) return { data: null, error: { code: 'PGRST205', message: 'Could not find the table in the schema cache' } };
    if (db.refuseMail && this.op === 'insert' && this.name === 'sponsor_mail_messages') return { data: null, error: { code: '57014', message: 'canceled' } };
    // A rep's own switch for mail reading: nobody signed in may read or write
    // that table, only the service role. And a read of it that fails.
    if (this.name === 'sponsor_mail_off') {
      assert.equal(this.key, 'service-key', 'the switch table is read and written with the service role only');
      if (db.refuseSwitch) return { data: null, error: { code: '57014', message: 'canceled' } };
    }
    if (this.name === 'sponsor_mail_choices') assert.equal(this.key, 'service-key');
    const rows = table(this.name);
    const match = (r) => this.filters.every((f) => f(r));
    let out = [];
    if (this.op === 'insert') {
      for (const r of this.rows) {
        // The table's own rule: one row per rep, sponsor and conversation.
        if (this.name === 'sponsor_mail_threads' && rows.some((x) => x.user_id === r.user_id && x.customer_id === r.customer_id && x.gmail_thread_id === r.gmail_thread_id)) {
          return { data: null, error: { code: '23505', message: 'duplicate key' } };
        }
        // One row per charity and domain, and only for a charity that exists.
        if (this.name === 'sponsor_mail_domains') {
          if (![CHARITY, OTHER_CHARITY].includes(r.charity_id)) return { data: null, error: { code: '23503', message: 'no such charity' } };
          if (rows.some((x) => x.charity_id === r.charity_id && x.domain === r.domain)) return { data: null, error: { code: '23505', message: 'duplicate key' } };
          assert.match(r.domain, /^[a-z0-9-]+(\.[a-z0-9-]+)+$/, 'the table takes a plain lower-case domain');
        }
        // One row per person who turned mail reading off, and nothing in it
        // but who and when.
        if (this.name === 'sponsor_mail_off') {
          assert.deepEqual(Object.keys(r), ['user_id'], 'the switch row holds who, and nothing else');
          if (rows.some((x) => x.user_id === r.user_id)) return { data: null, error: { code: '23505', message: 'duplicate key' } };
        }
        // And one row per rep, charity and conversation set aside.
        if (this.name === 'sponsor_mail_set_aside' && rows.some((x) => x.user_id === r.user_id && x.charity_id === r.charity_id && x.gmail_thread_id === r.gmail_thread_id)) {
          return { data: null, error: { code: '23505', message: 'duplicate key' } };
        }
        // Nobody signed in may write that table: only the service role.
        if (this.name === 'sponsor_mail_set_aside') assert.equal(this.key, 'service-key', 'the set-aside table is written with the service role only');
        if (this.name === 'sponsor_mail_messages') assert.ok(!rows.some((x) => x.thread_id === r.thread_id && x.gmail_message_id === r.gmail_message_id), 'a mail is never written twice');
        const row = { id: randomUUID(), ...r };
        if (this.name === 'sponsor_mail_choices') {
          row.inbox_revision ??= randomUUID();
          row.active_inbox_id ??= randomUUID();
          row.other_inboxes ??= [];
        }
        // The table's own default.
        if (this.name === 'sponsor_mail_set_aside') row.set_aside_at ??= new Date(Date.now() + rows.length).toISOString();
        rows.push(row);
        out.push(row);
      }
    } else if (this.op === 'update') {
      out = rows.filter(match);
      for (const r of out) Object.assign(r, this.patch);
    } else if (this.op === 'delete') {
      if (this.name === 'sponsor_mail_set_aside') assert.equal(this.key, 'service-key', 'the set-aside table is written with the service role only');
      out = rows.filter(match);
      db.tables[this.name] = rows.filter((r) => !match(r));
    } else {
      // Nobody signed in may read the set-aside table either.
      if (this.name === 'sponsor_mail_set_aside') assert.equal(this.key, 'service-key', 'the set-aside table is read with the service role only');
      out = rows.filter(match);
      // The database's rule for a charity's list of domains: a signed-in
      // person reads it only for a charity they are a member of.
      if (this.name === 'sponsor_mail_domains' && this.key !== env.SUPABASE_SERVICE_ROLE_KEY) {
        out = out.filter((r) => table('charity_members').some((m) => m.charity_id === r.charity_id && m.user_id === this.caller));
      }
      if (this.sort) out.sort((x, y) => (String(x[this.sort[0]] ?? '') < String(y[this.sort[0]] ?? '') ? -1 : 1) * this.sort[1]);
      if (this.slice) out = out.slice(...this.slice);
      if (this.max != null) out = out.slice(0, this.max);
    }
    const copy = out.map((r) => ({ ...r }));
    if (this.one) {
      if (copy.length > 1) return { data: null, error: { message: 'more than one row' } };
      return { data: copy[0] ?? null, error: null };
    }
    return { data: copy, error: null };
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
        // The Auth server reads who the token is for. Here: its `sub`.
        let id = null;
        try { id = JSON.parse(Buffer.from(bearer.split('.')[1] ?? '', 'base64url').toString('utf8')).sub ?? null; } catch { id = null; }
        const user = id ? db.users[id] : null;
        return user ? { data: { user: { id, ...user } }, error: null } : { data: { user: null }, error: { message: 'no user' } };
      },
    },
  };
}

// --- Google, answered here ------------------------------------------------------

const google = { requests: [], tokensFor: [], refuseToken: null, profileSays: null, mailboxes: {} };
const jsonAnswer = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const b64 = (text) => Buffer.from(text, 'utf8').toString('base64url');

// One made-up mail as Gmail's API answers it.
function mail(id, { from, to, cc, subject, at, text, html, labels = ['INBOX'], files = [], snippet }) {
  const parts = [];
  if (text != null) parts.push({ mimeType: 'text/plain', headers: [{ name: 'Content-Type', value: 'text/plain; charset="UTF-8"' }], body: { data: b64(text), size: text.length } });
  if (html != null) parts.push({ mimeType: 'text/html', headers: [{ name: 'Content-Type', value: 'text/html; charset=UTF-8' }], body: { data: b64(html), size: html.length } });
  for (const f of files) parts.push({ mimeType: 'application/pdf', filename: f.name, body: { attachmentId: `att-${id}`, size: f.size } });
  return {
    id,
    labelIds: labels,
    internalDate: String(Date.parse(at)),
    snippet: snippet ?? (text ?? '').slice(0, 60),
    payload: {
      mimeType: 'multipart/mixed',
      headers: [
        { name: 'From', value: from },
        { name: 'To', value: to },
        ...(cc ? [{ name: 'Cc', value: cc }] : []),
        { name: 'Subject', value: subject },
        { name: 'Message-ID', value: `<${id}@mail.example>` },
      ],
      parts,
    },
  };
}

const addressesIn = (value) => [...String(value ?? '').toLowerCase().matchAll(/[a-z0-9._%+'-]+@[a-z0-9.-]+/g)].map((m) => m[0]);
const headerOf = (m, name) => m.payload.headers.find((h) => h.name === name)?.value ?? '';

// Gmail's search, as much of it as the function uses: one group of who the
// mail is from and to, {from:x to:x cc:x bcc:x ...}, with the four boxes
// taken out. x is an address, a domain, or (words of a name). After the
// group there may be newer_than:Nd.
function searchMatches(thread, q) {
  const group = q.match(/^\{([^}]*)\}/);
  assert.ok(group, `the search is one group of who the mail is from and to: ${q}`);
  for (const box of ['drafts', 'spam', 'trash', 'chats']) assert.ok(q.includes(`-in:${box}`), `the search leaves out ${box}`);
  const rest = q.slice(group[0].length).trim().split(' ').filter((t) => !t.startsWith('-in:'));
  const newer = rest.find((t) => /^newer_than:\d+d$/.test(t));
  assert.deepEqual(rest.filter((t) => t !== newer), [], `nothing else is in the search: ${q}`);
  const terms = [...group[1].matchAll(/(\S+?):(\([^)]*\)|\S+)/g)].map((m) => [m[1], m[2]]);
  assert.equal(terms.map(([f, v]) => `${f}:${v}`).join(' '), group[1], `the group holds nothing but its terms: ${q}`);
  const since = newer ? Date.now() - Number(newer.match(/\d+/)[0]) * 86_400_000 : 0;
  return thread.messages.some((m) => {
    if (m.labelIds.some((l) => ['DRAFT', 'SPAM', 'TRASH'].includes(l))) return false;
    if (Number(m.internalDate) < since) return false;
    return terms.some(([field, value]) => {
      const name = { from: 'From', to: 'To', cc: 'Cc', bcc: 'Bcc' }[field];
      assert.ok(name, `the search looks only at who the mail is from and to: ${field}`);
      const said = headerOf(m, name).toLowerCase();
      if (value.startsWith('(')) return value.slice(1, -1).toLowerCase().split(' ').every((w) => said.includes(w));
      if (value.includes('@')) return addressesIn(said).includes(value);
      return addressesIn(said).some((x) => x.endsWith(`@${value}`));
    });
  });
}

function checkAssertion(assertion) {
  const [head, claims, sig] = assertion.split('.');
  const ok = createVerify('RSA-SHA256').update(`${head}.${claims}`).verify(publicKey, Buffer.from(sig, 'base64url'));
  return { ok, claims: JSON.parse(Buffer.from(claims, 'base64url').toString('utf8')) };
}

globalThis.fetch = async (input, init = {}) => {
  const url = String(input);
  const method = init.method ?? 'GET';
  google.requests.push({ url, method });

  if (url === 'https://www.googleapis.com/oauth2/v3/certs') {
    return jsonAnswer(200, { keys: [{ ...publicKey.export({format: 'jwk'}), kid: 'demo' }] });
  }
  if (url === 'https://oauth2.googleapis.com/token') {
    assert.equal(method, 'POST');
    const form = Object.fromEntries(init.body);
    assert.equal(form.grant_type, 'urn:ietf:params:oauth:grant-type:jwt-bearer');
    const { ok, claims } = checkAssertion(form.assertion);
    if (!ok) return jsonAnswer(400, { error: 'invalid_grant', error_description: 'Invalid JWT Signature.' });
    google.tokensFor.push(claims);
    if (google.refuseToken) return jsonAnswer(google.refuseToken.status, { error: google.refuseToken.error });
    // Google hands out a token only for a user of the Workspace.
    if (!google.mailboxes[claims.sub]) return jsonAnswer(400, { error: 'invalid_grant' });
    return jsonAnswer(200, { access_token: `tok:${claims.sub}`, expires_in: 600, token_type: 'Bearer' });
  }

  if (url.startsWith('https://gmail.googleapis.com/gmail/v1/users/me/')) {
    assert.equal(method, 'GET', 'the function only ever reads Gmail');
    const bearer = init.headers?.Authorization ?? '';
    const owner = bearer.startsWith('Bearer tok:') ? bearer.slice('Bearer tok:'.length) : null;
    const box = owner ? google.mailboxes[owner] : null;
    if (!box) return jsonAnswer(401, { error: { message: 'Invalid Credentials' } });
    const u = new URL(url);
    const path = u.pathname.replace('/gmail/v1/users/me', '');
    if (path === '/profile') {
      google.onProfile?.();
      return jsonAnswer(200, { emailAddress: google.profileSays ?? owner });
    }
    if (path === '/threads') {
      const found = box.filter((t) => searchMatches(t, u.searchParams.get('q')));
      return jsonAnswer(200, found.length ? { threads: found.map((t) => ({ id: t.id })) } : { resultSizeEstimate: 0 });
    }
    const one = path.match(/^\/threads\/([^/]+)$/);
    if (one) {
      google.onThread?.();
      const t = box.find((x) => x.id === one[1]);
      if (!t) return jsonAnswer(404, { error: { message: 'Requested entity was not found.' } });
      if (u.searchParams.get('format') === 'metadata') {
        // Headers only: Gmail sends no words under this format.
        return jsonAnswer(200, { id: t.id, messages: t.messages.map((m) => ({ ...m, payload: { headers: m.payload.headers } })) });
      }
      assert.equal(u.searchParams.get('format'), 'full');
      return jsonAnswer(200, t);
    }
    return jsonAnswer(404, { error: { message: 'Not found' } });
  }
  throw new Error(`unexpected request: ${method} ${url}`);
};

// --- Load the function as it is --------------------------------------------------

const env = { SUPABASE_URL: BASE, SUPABASE_ANON_KEY: 'anon-key', SUPABASE_SERVICE_ROLE_KEY: 'service-key' };
let handler = null;
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
globalThis.__fakeSupabase = { createClient: fakeClient };
// What the function writes to its log, kept so a check can read it.
const logged = [];
console.log = (...a) => { logged.push(a.join(' ')); };
const say = (line) => process.stdout.write(line + '\n');

const out = mkdtempSync(join(tmpdir(), 'sponsor-mail-replay-'));
const file = join(out, 'sponsor-mail.mjs');
await build({
  entryPoints: [join(root, 'supabase/functions/sponsor-mail/index.ts')],
  bundle: true,
  alias: { 'npm:jose@6.3.0': 'jose' },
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

// Exercise the app's Google callback and edgeFunctions wrapper against this
// same handler. Replace only Google's button and the Supabase transport.
const clientFile = join(out, 'client.cjs');
await build({
  entryPoints: [join(root, 'src/lib/mailboxChoice.ts')],
  bundle: true, platform: 'node', format: 'cjs', outfile: clientFile,
  plugins: [{
    name: 'local-mail-transport',
    setup(b) {
      b.onLoad({ filter: /lib[/\\]supabase\.ts$/ }, () => ({
        contents: 'export const supabase = { functions: { invoke: (...args) => globalThis.localInvoke(...args) } };',
      }));
    },
  }],
});
const { startMailboxChoice } = (await import(pathToFileURL(clientFile).href)).default;
rmSync(out, { recursive: true, force: true });

// --- Helpers --------------------------------------------------------------------

// A session's token as the Auth server makes it: who it is for, and how the
// session was made (`amr`). Signed in with Google unless a check says otherwise.
const sessionToken = (user, methods = ['oauth']) =>
  `head.${b64(JSON.stringify({ sub: user, amr: methods.map((method) => ({ method, timestamp: 1767600000 })) }))}.sig`;

async function fn(body, { user = REP, bearer, methods } = {}) {
  const res = await handler(new Request('http://inside.local/sponsor-mail', {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: bearer ?? `Bearer ${sessionToken(user, methods)}` },
    body: JSON.stringify(body),
  }));
  return { status: res.status, body: await res.json() };
}

const gmailRequests = () => google.requests.filter((r) => r.url.includes('gmail.googleapis.com'));
const writes = () => db.asked.filter((a) => !a.startsWith('select '));
const savedRows = () => table('sponsor_mail_threads');
const savedMail = () => table('sponsor_mail_messages');
const save = (threadId = 'thread0001', opts) => fn({ action: 'save', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: threadId }, opts);

function reset({ setUp = true } = {}) {
  db.tables = {};
  db.asked = [];
  db.writes = [];
  db.noTables = false;
  db.refuseMail = false;
  db.refuseSwitch = false;
  logged.length = 0;
  google.onProfile = undefined;
  google.onThread = undefined;
  google.requests = [];
  google.tokensFor = [];
  google.refuseToken = null;
  google.profileSays = null;
  env.SPONSOR_MAIL_CLIENT_ID = undefined;
  env.SPONSOR_MAIL_GOOGLE_KEY = setUp ? KEY_JSON : undefined;
  env.SPONSOR_MAIL_DOMAINS = setUp ? ` ${WORKSPACE.toUpperCase()}, ` : undefined;
  const proved = '2026-01-05T10:00:00Z';
  db.users = {
    [REP]: { email: REP_MAIL, email_confirmed_at: proved },
    [REP_TWO]: { email: REP_TWO_MAIL, email_confirmed_at: proved },
    [OUTSIDE_REP]: { email: OUTSIDE_MAIL, email_confirmed_at: proved },
    // An address on the Workspace that nobody has proved is theirs.
    [UNPROVED_REP]: { email: `not.proved@${WORKSPACE}`, email_confirmed_at: null },
    [OTHER_CHARITY_REP]: { email: `other@${WORKSPACE}`, email_confirmed_at: proved },
    // An admin of the charity whose own mailbox is not on the Workspace.
    [ADMIN]: { email: 'admin@mailbox.example', email_confirmed_at: proved },
    // The app's owner: a super admin, a member of no charity.
    [OWNER]: { email: 'owner@mailbox.example', email_confirmed_at: proved },
  };
  // Each has signed in with Google as their own address at some time.
  for (const u of Object.values(db.users)) u.identities = [{ provider: 'email', identity_data: { email: u.email } }, { provider: 'google', identity_data: { email: u.email } }];
  for (const id of Object.keys(db.users)) table('profiles').push({ id, is_super_admin: id === OWNER });
  for (const id of [REP, REP_TWO, OUTSIDE_REP, UNPROVED_REP]) table('charity_members').push({ charity_id: CHARITY, user_id: id, role: 'rep', deactivated_at: null });
  table('charity_members').push({ charity_id: OTHER_CHARITY, user_id: OTHER_CHARITY_REP, role: 'admin', deactivated_at: null });
  table('charity_members').push({ charity_id: CHARITY, user_id: ADMIN, role: 'admin', deactivated_at: null });
  table('customers').push({ id: CUSTOMER, charity_id: CHARITY, display_name: 'Harlow Community Foundation' });
  table('customers').push({ id: QUIET_CUSTOMER, charity_id: CHARITY, display_name: 'Quiet Trust' });
  table('customers').push({ id: NO_ADDRESS_CUSTOMER, charity_id: CHARITY, display_name: 'No Address Fund' });
  table('customer_contacts').push({ id: DANA, customer_id: CUSTOMER, charity_id: CHARITY, email: 'Dana@Harlow.example ' });
  table('customer_contacts').push({ id: randomUUID(), customer_id: CUSTOMER, charity_id: CHARITY, email: SPONSOR_MAIL_2 });
  // A person with no address, one whose address is the rep's own, and one
  // whose "address" tries to widen the search.
  table('customer_contacts').push({ id: randomUUID(), customer_id: CUSTOMER, charity_id: CHARITY, email: null });
  table('customer_contacts').push({ id: randomUUID(), customer_id: CUSTOMER, charity_id: CHARITY, email: REP_MAIL });
  table('customer_contacts').push({ id: randomUUID(), customer_id: CUSTOMER, charity_id: CHARITY, email: 'x@y.example} in:anywhere {from:boss@brightside.example' });
  table('customer_contacts').push({ id: randomUUID(), customer_id: QUIET_CUSTOMER, charity_id: CHARITY, email: 'nobody@quiet.example' });
  table('customer_contacts').push({ id: randomUUID(), customer_id: NO_ADDRESS_CUSTOMER, charity_id: CHARITY, email: null });

  google.mailboxes = {
    [REP_MAIL]: [
      {
        id: 'thread0001',
        messages: [
          mail('m1', { from: `Rep One <${REP_MAIL}>`, to: `"Harlow, Dana" <${SPONSOR_MAIL}>`, subject: 'Spring gala sponsorship', at: '2026-03-02T15:00:00Z', text: 'Would the foundation sponsor a table this spring?' }),
          mail('m2', { from: `Dana Harlow <${SPONSOR_MAIL}>`, to: REP_MAIL, cc: SPONSOR_MAIL_2, subject: 'Re: Spring gala sponsorship', at: '2026-03-03T09:30:00Z', html: '<html><head><style>p{color:red}</style></head><body><p>Yes &amp; gladly.</p><script>alert(1)</script><p>Send the form.</p></body></html>', files: [{ name: 'pledge-form.pdf', size: 48213 }], snippet: 'Yes & gladly.' }),
          // A reply among colleagues that the sponsor never saw.
          mail('m3', { from: `Rep Two <${REP_TWO_MAIL}>`, to: REP_MAIL, subject: 'Re: Spring gala sponsorship', at: '2026-03-03T10:00:00Z', text: 'Between us: ask for two tables.' }),
          // A colleague writes to the rep and copies the sponsor in.
          mail('m3b', { from: `Rep Two <${REP_TWO_MAIL}>`, to: REP_MAIL, cc: SPONSOR_MAIL, subject: 'Re: Spring gala sponsorship', at: '2026-03-03T10:30:00Z', text: 'Copying Dana so she has the dates.' }),
          // A draft and a binned mail in the same conversation.
          mail('m4', { from: REP_MAIL, to: SPONSOR_MAIL, subject: 'Re: Spring gala sponsorship', at: '2026-03-03T11:00:00Z', text: 'A draft never sent.', labels: ['DRAFT'] }),
          mail('m5', { from: SPONSOR_MAIL, to: REP_MAIL, subject: 'Re: Spring gala sponsorship', at: '2026-03-03T12:00:00Z', text: 'Binned.', labels: ['TRASH'] }),
        ],
      },
      {
        id: 'thread0002',
        messages: [mail('m6', { from: STRANGER_MAIL, to: REP_MAIL, subject: 'Nothing to do with the sponsor', at: '2026-03-04T08:00:00Z', text: 'A private matter.' })],
      },
      {
        id: 'thread0003',
        messages: [mail('m7', { from: SPONSOR_MAIL, to: REP_MAIL, subject: 'In Spam', at: '2026-03-05T08:00:00Z', text: 'Spam.', labels: ['SPAM'] })],
      },
    ],
    [REP_TWO_MAIL]: [
      { id: 'thread0900', messages: [mail('m90', { from: REP_TWO_MAIL, to: STRANGER_MAIL, subject: 'Rep two only', at: '2026-03-01T08:00:00Z', text: 'Rep two’s own.' })] },
    ],
    [`other@${WORKSPACE}`]: [],
  };
}

let passed = 0;
async function check(name, run) {
  reset();
  await run();
  passed += 1;
  say(`ok  ${name}`);
}

// --- The checks -------------------------------------------------------------------

await check('with no secrets set, nobody is offered anything and Google is never asked', async () => {
  reset({ setUp: false });
  const s = await fn({ action: 'status' });
  assert.deepEqual([s.status, s.body], [200, { ok: true, available: false }]);
  const l = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER });
  assert.deepEqual([l.status, l.body.error], [403, 'not-available']);
  assert.equal(google.requests.length, 0);
});

await check('a rep whose domain is not allowed: not available, said quietly, Google never asked', async () => {
  const s = await fn({ action: 'status' }, { user: OUTSIDE_REP });
  assert.deepEqual([s.status, s.body], [200, { ok: true, available: false }]);
  const l = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER }, { user: OUTSIDE_REP });
  assert.deepEqual([l.status, l.body.error], [403, 'not-available']);
  const o = await fn({ action: 'open', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: 'thread0001' }, { user: OUTSIDE_REP });
  assert.deepEqual([o.status, o.body.error], [403, 'not-available']);
  assert.equal(google.requests.length, 0);
});

await check('an address nobody has proved is theirs is not read, even on the Workspace', async () => {
  const s = await fn({ action: 'status' }, { user: UNPROVED_REP });
  assert.deepEqual(s.body, { ok: true, available: false });
  assert.equal(google.requests.length, 0);
});

await check('an allowed rep: Google is asked for a read-only token for their own mailbox, at Google’s own address', async () => {
  const s = await fn({ action: 'status' });
  assert.deepEqual([s.status, s.body], [200, { ok: true, available: true, address: REP_MAIL }]);
  assert.equal(google.tokensFor.length, 1);
  const c = google.tokensFor[0];
  assert.equal(c.sub, REP_MAIL);
  assert.equal(c.iss, SERVICE_ACCOUNT);
  assert.equal(c.scope, 'https://www.googleapis.com/auth/gmail.readonly');
  assert.equal(c.aud, 'https://oauth2.googleapis.com/token');
  assert.ok(c.exp - c.iat <= 3600);
  assert.ok(!google.requests.some((r) => r.url.includes('elsewhere.example')), 'the key file’s own token address is not used');
});

await check('a session an admin opened (a sign-in link, a temporary password) reads no mail: only a Google sign-in does', async () => {
  for (const methods of [['password'], ['otp'], ['magiclink'], ['recovery'], ['invite'], ['oauth', 'password'], ['sso/saml'], []]) {
    const s = await fn({ action: 'status' }, { methods });
    assert.deepEqual([s.status, s.body], [200, { ok: true, available: false, sign_in_with_google: true }], methods.join('+'));
    for (const action of ['list', 'open']) {
      const r = await fn({ action, charity_id: CHARITY, customer_id: CUSTOMER, thread_id: 'thread0001' }, { methods });
      assert.deepEqual([r.status, r.body], [403, { error: 'not-available' }], `${action} by ${methods.join('+')}`);
    }
  }
  assert.equal(google.requests.length, 0);
  const kept = await fn({ action: 'status' }, { methods: ['oauth', 'token_refresh'] });
  assert.deepEqual(kept.body, { ok: true, available: true, address: REP_MAIL }, 'a Google sign-in that has been kept going still counts');
});

await check('a Google sign-in as some other address, or none on the account, reads no mail', async () => {
  db.users[REP].identities = [{ provider: 'email', identity_data: { email: REP_MAIL } }];
  const none = await fn({ action: 'status' });
  assert.deepEqual(none.body, { ok: true, available: false, sign_in_with_google: true });
  db.users[REP].identities = [{ provider: 'google', identity_data: { email: OUTSIDE_MAIL } }];
  const other = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER });
  assert.deepEqual([other.status, other.body], [403, { error: 'not-available' }]);
  assert.equal(google.requests.length, 0);
  // How to get in is said only to a rep whose mailbox could be read.
  const outside = await fn({ action: 'status' }, { user: OUTSIDE_REP, methods: ['password'] });
  assert.deepEqual(outside.body, { ok: true, available: false });
});

await check('a token Google refuses: status says not available and shows no error', async () => {
  google.refuseToken = { status: 401, error: 'unauthorized_client' };
  const s = await fn({ action: 'status' });
  assert.deepEqual([s.status, s.body], [200, { ok: true, available: false }]);
  assert.equal(gmailRequests().length, 0);
});

await check('a token Google refuses: a search answers google-refused and reads nothing', async () => {
  google.refuseToken = { status: 400, error: 'invalid_grant' };
  const l = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER });
  assert.deepEqual([l.status, l.body], [502, { error: 'google-refused' }]);
  const o = await fn({ action: 'open', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: 'thread0001' });
  assert.deepEqual([o.status, o.body], [502, { error: 'google-refused' }]);
  assert.equal(gmailRequests().length, 0);
});

await check('Google being down is said as google-busy', async () => {
  google.refuseToken = { status: 503, error: 'temporarily_unavailable' };
  const l = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER });
  assert.deepEqual([l.status, l.body], [502, { error: 'google-busy' }]);
});

await check('if Google names any other mailbox for the token, nothing is offered', async () => {
  google.profileSays = REP_TWO_MAIL;
  const s = await fn({ action: 'status' });
  assert.deepEqual(s.body, { ok: true, available: false });
});

await check('a sponsor with no address on file: an empty list, and Google is not asked', async () => {
  const l = await fn({ action: 'list', charity_id: CHARITY, customer_id: NO_ADDRESS_CUSTOMER });
  assert.deepEqual([l.status, l.body], [200, { ok: true, addresses: 0, threads: [], next_page_token: null, can_save: false }]);
  assert.equal(google.requests.length, 0);
});

await check('a rep with no mail for the sponsor: an empty list', async () => {
  const l = await fn({ action: 'list', charity_id: CHARITY, customer_id: QUIET_CUSTOMER });
  assert.deepEqual([l.status, l.body], [200, { ok: true, addresses: 1, threads: [], next_page_token: null, can_save: true }]);
});

await check('a conversation is found by the sponsor’s addresses, by its headers alone', async () => {
  const l = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER });
  assert.equal(l.status, 200);
  // Two clean addresses: not the empty one, not the rep's own, not the one that tried to widen the search.
  assert.equal(l.body.addresses, 2);
  assert.equal(l.body.threads.length, 1, 'not the stranger’s mail, and not the one in Spam');
  const t = l.body.threads[0];
  assert.equal(t.thread_id, 'thread0001');
  assert.equal(t.subject, 'Spring gala sponsorship');
  assert.equal(t.count, 3, 'the colleague’s private reply, the draft and the binned mail are not counted');
  assert.equal(t.last_direction, 'in');
  assert.equal(t.last_from_email, REP_TWO_MAIL);
  assert.equal(t.last_at, '2026-03-03T10:30:00.000Z');
  assert.equal(t.snippet, 'Copying Dana so she has the dates.');
  const search = new URL(gmailRequests().find((r) => r.url.includes('/threads?')).url).searchParams.get('q');
  assert.ok(search.includes(`from:${SPONSOR_MAIL}`) && search.includes(`to:${SPONSOR_MAIL_2}`));
  assert.ok(!search.includes(REP_MAIL) && !search.includes('boss@') && !search.includes('anywhere'), search);
  assert.ok(gmailRequests().filter((r) => /\/threads\/[^?]+\?/.test(r.url)).every((r) => r.url.includes('format=metadata')), 'a list never asks for the words');
});

await check('a conversation is opened: the words of the mail the sponsor is on, as plain text', async () => {
  const o = await fn({ action: 'open', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: 'thread0001' });
  assert.equal(o.status, 200);
  assert.equal(o.body.subject, 'Spring gala sponsorship');
  assert.deepEqual(o.body.mail.map((m) => m.id), ['m1', 'm2', 'm3b']);
  assert.equal(o.body.left_out, 1, 'the colleague’s reply is counted and not shown');
  const [first, second] = o.body.mail;
  assert.equal(o.body.mail[2].direction, 'in', 'a colleague\u2019s mail the sponsor was copied on is shown');
  assert.deepEqual([first.direction, first.from_email, first.to_emails], ['out', REP_MAIL, [SPONSOR_MAIL]]);
  assert.equal(first.body_text, 'Would the foundation sponsor a table this spring?');
  assert.deepEqual([second.direction, second.from_name, second.cc_emails], ['in', 'Dana Harlow', [SPONSOR_MAIL_2]]);
  assert.equal(second.body_text, 'Yes & gladly.\nSend the form.', 'a web-page mail comes back as words: no tags, no script, no style');
  assert.deepEqual(second.attachments, [{ name: 'pledge-form.pdf', size: 48213 }]);
  assert.ok(!JSON.stringify(o.body).includes('Between us'), 'no word of the colleague’s reply');
  assert.ok(!google.requests.some((r) => r.url.includes('/attachments/')), 'no file is fetched');
});

await check('a conversation the sponsor is not on cannot be opened through a sponsor, whatever its id', async () => {
  const o = await fn({ action: 'open', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: 'thread0002' });
  assert.deepEqual([o.status, o.body], [404, { error: 'not-found' }]);
  const gone = await fn({ action: 'open', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: 'thread9999' });
  assert.deepEqual([gone.status, gone.body], [404, { error: 'not-found' }]);
  const spam = await fn({ action: 'open', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: 'thread0003' });
  assert.deepEqual([spam.status, spam.body], [404, { error: 'not-found' }]);
});

await check('one rep asking for another rep’s mailbox is refused before anything is read', async () => {
  for (const key of ['mailbox', 'as', 'email', 'user_id', 'sub', 'impersonate']) {
    for (const action of ['status', 'list', 'open', 'save', 'untag']) {
      const r = await fn({ action, charity_id: CHARITY, customer_id: CUSTOMER, thread_id: 'thread0900', [key]: key === 'user_id' ? REP_TWO : REP_TWO_MAIL });
      assert.deepEqual([r.status, r.body], [400, { error: 'own-mailbox-only' }], `${action} with ${key}`);
    }
  }
  assert.equal(google.requests.length, 0);
  assert.equal(db.asked.length, 0);
});

await check('each rep’s search runs in their own mailbox and no other', async () => {
  const mine = await fn({ action: 'open', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: 'thread0900' });
  assert.equal(mine.status, 404, 'rep one cannot open a conversation that is in rep two’s mailbox');
  const theirs = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER }, { user: REP_TWO });
  assert.deepEqual(theirs.body.threads, [], 'rep two sees nothing of rep one’s mail with the sponsor');
  assert.deepEqual(google.tokensFor.map((c) => c.sub), [REP_MAIL, REP_TWO_MAIL]);
});

await check('a rep of another charity cannot search through this charity’s sponsor', async () => {
  const l = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER }, { user: OTHER_CHARITY_REP });
  assert.deepEqual([l.status, l.body], [403, { error: 'forbidden' }]);
  const wrong = await fn({ action: 'list', charity_id: OTHER_CHARITY, customer_id: CUSTOMER }, { user: OTHER_CHARITY_REP });
  assert.deepEqual([wrong.status, wrong.body], [404, { error: 'not-found' }]);
  assert.equal(google.requests.length, 0);
});

await check('a member switched off in the charity is refused', async () => {
  table('charity_members').find((m) => m.user_id === REP).deactivated_at = '2026-02-01T00:00:00Z';
  const l = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER });
  assert.deepEqual([l.status, l.body], [403, { error: 'forbidden' }]);
  assert.equal(google.requests.length, 0);
});

await check('nobody signed in, and an agent connected for a person, are refused', async () => {
  const none = await fn({ action: 'status' }, { bearer: '' });
  assert.equal(none.status, 401);
  const agentToken = `head.${b64(JSON.stringify({ sub: REP, client_id: 'an-agent', amr: [{ method: 'oauth' }] }))}.sig`;
  const agent = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER }, { bearer: `Bearer ${agentToken}` });
  assert.deepEqual([agent.status, agent.body], [403, { error: 'forbidden' }]);
  assert.equal(google.requests.length, 0);
});

await check('a request with a field missing or malformed is refused', async () => {
  for (const body of [
    { action: 'list', charity_id: CHARITY },
    { action: 'list', charity_id: 'x', customer_id: CUSTOMER },
    { action: 'open', charity_id: CHARITY, customer_id: CUSTOMER },
    { action: 'open', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: '../messages/m6' },
    { action: 'list', charity_id: CHARITY, customer_id: CUSTOMER, page_token: 'a b' },
    { action: 'save', charity_id: CHARITY, customer_id: CUSTOMER },
    { action: 'untag' },
    { action: 'untag', saved_id: 'thread0001' },
  ]) {
    const r = await fn(body);
    assert.deepEqual([r.status, r.body], [400, { error: 'missing-fields' }], JSON.stringify(body));
  }
  const unknown = await fn({ action: 'send' });
  assert.deepEqual([unknown.status, unknown.body], [400, { error: 'unknown-action' }]);
  assert.equal(gmailRequests().length, 0);
});

await check('listing and opening keep nothing, change nothing in Gmail, and log no address, subject or word', async () => {
  await fn({ action: 'status' });
  await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER });
  await fn({ action: 'open', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: 'thread0001' });
  google.refuseToken = { status: 400, error: 'invalid_grant' };
  await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER });
  assert.deepEqual(writes(), [], 'nothing is written to the database');
  assert.ok(google.requests.every((r) => r.method === 'GET' || r.url === 'https://oauth2.googleapis.com/token'));
  assert.ok(logged.length >= 4);
  const all = logged.join('\n');
  assert.ok(!all.includes('@'), 'no address in the log');
  for (const word of ['Spring', 'gala', 'gladly', 'Harlow', 'Dana']) assert.ok(!all.includes(word), `"${word}" is not in the log`);
});

// --- Saving a conversation on a sponsor, and taking it off -------------------------

await check('a conversation is saved: its row, and one row per mail the sponsor is on, as plain words', async () => {
  const r = await save();
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual([r.body.mail, r.body.added, r.body.left_out], [3, 3, 1]);
  assert.equal(savedRows().length, 1);
  const row = savedRows()[0];
  assert.equal(r.body.saved_id, row.id);
  assert.deepEqual(
    [row.charity_id, row.customer_id, row.user_id, row.gmail_thread_id, row.contact_id, row.subject],
    [CHARITY, CUSTOMER, REP, 'thread0001', DANA, 'Spring gala sponsorship'],
  );
  assert.deepEqual([row.mail_count, row.in_count, row.last_direction], [3, 1, 'in'], 'one of the three is the sponsor’s own');
  assert.deepEqual([row.first_mail_at, row.last_mail_at], ['2026-03-02T15:00:00.000Z', '2026-03-03T10:30:00.000Z']);
  assert.deepEqual(savedMail().map((m) => m.gmail_message_id), ['m1', 'm2', 'm3b'], 'not the colleague’s private reply, the draft or the binned mail');
  assert.deepEqual(savedMail().map((m) => [m.direction, m.from_sponsor]), [['out', false], ['in', true], ['in', false]], 'a colleague who copied the sponsor in is not the sponsor');
  const second = savedMail()[1];
  assert.deepEqual([second.thread_id, second.charity_id, second.customer_id], [row.id, CHARITY, CUSTOMER]);
  assert.deepEqual([second.direction, second.from_email, second.rfc_message_id], ['in', SPONSOR_MAIL, '<m2@mail.example>']);
  assert.equal(second.body_text, 'Yes & gladly.\nSend the form.');
  assert.deepEqual(second.attachments, [{ name: 'pledge-form.pdf', size: 48213 }]);
  assert.ok(!('everyone' in second) && !JSON.stringify(savedMail()).includes('Between us'));
  assert.ok(db.writes.length > 0 && db.writes.every((w) => w.key === 'service-key'), 'only the function, as the service role, writes');
  assert.ok(google.requests.every((r) => r.method === 'GET' || r.url === 'https://oauth2.googleapis.com/token'), 'nothing is changed in Gmail');
  assert.ok(!google.requests.some((r) => r.url.includes('/attachments/')), 'no file is fetched');
  assert.equal(google.tokensFor[0].sub, REP_MAIL);
});

await check('a saved conversation is marked in the list for the rep who saved it', async () => {
  const r = await save();
  const mine = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER });
  assert.equal(mine.body.threads[0].saved_id, r.body.saved_id);
  assert.equal(mine.body.can_save, true);
});

await check('saving again brings in mail that has arrived since, and writes nothing twice', async () => {
  const first = await save();
  google.mailboxes[REP_MAIL][0].messages.push(
    mail('m8', { from: REP_MAIL, to: SPONSOR_MAIL, subject: 'Re: Spring gala sponsorship', at: '2026-03-06T14:00:00Z', text: 'The form is attached.' }),
  );
  const again = await save();
  assert.deepEqual([again.body.saved_id, again.body.mail, again.body.added], [first.body.saved_id, 4, 1]);
  assert.equal(savedRows().length, 1);
  assert.deepEqual(savedMail().map((m) => m.gmail_message_id), ['m1', 'm2', 'm3b', 'm8']);
  assert.deepEqual([savedRows()[0].mail_count, savedRows()[0].last_direction, savedRows()[0].last_mail_at], [4, 'out', '2026-03-06T14:00:00.000Z']);
  const third = await save();
  assert.deepEqual([third.body.mail, third.body.added], [4, 0]);
  assert.equal(savedMail().length, 4);
});

await check('a save that stops half-way is finished by saving again', async () => {
  db.refuseMail = true;
  const stopped = await save();
  assert.deepEqual([stopped.status, stopped.body], [500, { error: 'failed' }]);
  assert.equal(savedRows().length, 1);
  assert.equal(savedMail().length, 0);
  db.refuseMail = false;
  const again = await save();
  assert.deepEqual([again.status, again.body.mail, again.body.added], [200, 3, 3]);
  assert.equal(savedRows().length, 1);
});

await check('only a conversation the sponsor is on, in the caller’s own mailbox, can be saved', async () => {
  for (const id of ['thread0002', 'thread0003', 'thread0900', 'thread9999']) {
    const r = await save(id);
    assert.deepEqual([r.status, r.body], [404, { error: 'not-found' }], id);
  }
  const two = await save('thread0001', { user: REP_TWO });
  assert.deepEqual([two.status, two.body], [404, { error: 'not-found' }], 'rep two cannot save a conversation from rep one’s mailbox');
  assert.deepEqual(db.writes, []);
});

await check('nothing is saved for a rep whose domain is not allowed, for another charity’s rep, or when Google refuses', async () => {
  const outside = await save('thread0001', { user: OUTSIDE_REP });
  assert.deepEqual([outside.status, outside.body], [403, { error: 'not-available' }]);
  const other = await save('thread0001', { user: OTHER_CHARITY_REP });
  assert.deepEqual([other.status, other.body], [403, { error: 'forbidden' }]);
  const link = await save('thread0001', { methods: ['otp'] });
  assert.deepEqual([link.status, link.body], [403, { error: 'not-available' }], 'a session opened by a sign-in link saves nothing');
  google.refuseToken = { status: 400, error: 'invalid_grant' };
  const refused = await save();
  assert.deepEqual([refused.status, refused.body], [502, { error: 'google-refused' }]);
  assert.deepEqual(db.writes, []);
});

await check('before the tables exist: the list still works and offers no save, and a save says not-ready', async () => {
  db.noTables = true;
  const l = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER });
  assert.deepEqual([l.status, l.body.threads.length, l.body.can_save], [200, 1, false]);
  const quiet = await fn({ action: 'list', charity_id: CHARITY, customer_id: QUIET_CUSTOMER });
  assert.deepEqual([quiet.status, quiet.body.can_save], [200, false]);
  const s = await save();
  assert.deepEqual([s.status, s.body], [503, { error: 'not-ready' }]);
  const u = await fn({ action: 'untag', saved_id: randomUUID() });
  assert.deepEqual([u.status, u.body], [503, { error: 'not-ready' }]);
});

await check('untag: the rep who saved it takes it off, and the saved copy is deleted', async () => {
  const r = await save();
  await save('thread0001');
  google.requests = [];
  const u = await fn({ action: 'untag', saved_id: r.body.saved_id });
  assert.deepEqual([u.status, u.body], [200, { ok: true, removed: 3 }]);
  assert.deepEqual([savedRows().length, savedMail().length], [0, 0]);
  assert.equal(google.requests.length, 0, 'taking it off asks Google nothing');
  const l = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER });
  assert.equal(l.body.threads[0].saved_id, null);
  const twice = await fn({ action: 'untag', saved_id: r.body.saved_id });
  assert.deepEqual([twice.status, twice.body], [404, { error: 'not-found' }]);
});

await check('untag: an admin of the charity may; another rep, another charity’s admin and a member switched off may not', async () => {
  const r = await save();
  for (const user of [REP_TWO, OTHER_CHARITY_REP]) {
    const no = await fn({ action: 'untag', saved_id: r.body.saved_id }, { user });
    assert.deepEqual([no.status, no.body], [403, { error: 'forbidden' }]);
  }
  table('charity_members').find((m) => m.user_id === REP).deactivated_at = '2026-04-01T00:00:00Z';
  const off = await fn({ action: 'untag', saved_id: r.body.saved_id });
  assert.deepEqual([off.status, off.body], [403, { error: 'forbidden' }]);
  assert.deepEqual([savedRows().length, savedMail().length], [1, 3]);
  const admin = await fn({ action: 'untag', saved_id: r.body.saved_id }, { user: ADMIN });
  assert.deepEqual([admin.status, admin.body], [200, { ok: true, removed: 3 }]);
  assert.deepEqual([savedRows().length, savedMail().length], [0, 0]);
});

await check('untag still works after the mailbox can no longer be read', async () => {
  const r = await save();
  env.SPONSOR_MAIL_DOMAINS = undefined;
  const u = await fn({ action: 'untag', saved_id: r.body.saved_id });
  assert.deepEqual([u.status, u.body], [200, { ok: true, removed: 3 }]);
});

await check('saving and taking off log no address, subject or word', async () => {
  const r = await save();
  await fn({ action: 'untag', saved_id: r.body.saved_id });
  const all = logged.join('\n');
  assert.ok(logged.length >= 2 && !all.includes('@'));
  for (const word of ['Spring', 'gala', 'gladly', 'Harlow', 'Dana']) assert.ok(!all.includes(word));
});

// --- A charity's own list of mail domains ---------------------------------------

const domainsOf = (charity = CHARITY, opts = { user: OWNER }) => fn({ action: 'domains', charity_id: charity }, opts);
const addDomain = (domain, charity = CHARITY, opts = { user: OWNER }) => fn({ action: 'domain_add', charity_id: charity, domain }, opts);

await check('a super admin puts a domain on a charity’s list, reads it back and takes it off', async () => {
  const empty = await domainsOf();
  assert.deepEqual([empty.status, empty.body], [200, { ok: true, ready: true, key_set: true, domains: [] }]);
  const a = await addDomain(' @Mailbox.Example ');
  assert.equal(a.status, 200);
  assert.deepEqual(a.body.domains.map((d) => d.domain), ['mailbox.example']);
  // Again: still once. A second one: both, in order.
  await addDomain('mailbox.example');
  const b = await addDomain('aardvark.example');
  assert.deepEqual(b.body.domains.map((d) => d.domain), ['aardvark.example', 'mailbox.example']);
  assert.equal(table('sponsor_mail_domains').find((r) => r.domain === 'mailbox.example').added_by, OWNER);
  // The other charity's list is its own.
  assert.deepEqual((await domainsOf(OTHER_CHARITY)).body.domains, []);
  const gone = await fn({ action: 'domain_remove', charity_id: CHARITY, domain_id: b.body.domains[0].id }, { user: OWNER });
  assert.deepEqual(gone.body.domains.map((d) => d.domain), ['mailbox.example']);
  // A row cannot be taken off through another charity.
  const wrong = await fn({ action: 'domain_remove', charity_id: OTHER_CHARITY, domain_id: gone.body.domains[0].id }, { user: OWNER });
  assert.equal(wrong.status, 200);
  assert.equal(table('sponsor_mail_domains').length, 1);
  assert.equal(google.requests.length, 0, 'the list is kept without asking Google anything');
});

await check('only a super admin keeps the list: a charity’s admin, a rep and an agent are refused', async () => {
  for (const user of [ADMIN, REP, OTHER_CHARITY_REP]) {
    for (const body of [{ action: 'domains', charity_id: CHARITY }, { action: 'domain_add', charity_id: CHARITY, domain: 'mailbox.example' }, { action: 'domain_remove', charity_id: CHARITY, domain_id: randomUUID() }]) {
      const r = await fn(body, { user });
      assert.deepEqual([r.status, r.body.error], [403, 'forbidden']);
    }
  }
  assert.equal(table('sponsor_mail_domains').length, 0);
  assert.equal(writes().length, 0);
});

await check('what is put on the list is one plain domain: an address, two at once or a made-up charity are refused', async () => {
  for (const domain of ['', 'not a domain', 'pat@mailbox.example', 'one.example, two.example', 'localhost', 'https://mailbox.example/']) {
    const r = await addDomain(domain);
    assert.deepEqual([r.status, r.body.error], [400, 'bad-domain'], domain);
  }
  const none = await addDomain('mailbox.example', randomUUID());
  assert.deepEqual([none.status, none.body.error], [404, 'not-found']);
  for (const body of [{ action: 'domains' }, { action: 'domain_add', domain: 'mailbox.example' }, { action: 'domain_remove', charity_id: CHARITY, domain_id: 'nope' }]) {
    const r = await fn(body, { user: OWNER });
    assert.deepEqual([r.status, r.body.error], [400, 'missing-fields']);
  }
  for (let i = 0; i < 20; i += 1) table('sponsor_mail_domains').push({ id: randomUUID(), charity_id: CHARITY, domain: `d${i}.example` });
  const full = await addDomain('mailbox.example');
  assert.deepEqual([full.status, full.body.error], [400, 'too-many']);
  assert.equal(table('sponsor_mail_domains').length, 20);
});

await check('a domain on a charity’s list: a rep on it is offered their own mail in that charity, and in no other', async () => {
  google.mailboxes[OUTSIDE_MAIL] = [];
  // Before: not offered, and Google is not asked.
  assert.equal((await fn({ action: 'status', charity_id: CHARITY }, { user: OUTSIDE_REP })).body.available, false);
  assert.equal(google.requests.length, 0);
  await addDomain('mailbox.example');
  const s = await fn({ action: 'status', charity_id: CHARITY }, { user: OUTSIDE_REP });
  assert.deepEqual([s.status, s.body], [200, { ok: true, available: true, address: OUTSIDE_MAIL }]);
  assert.deepEqual(google.tokensFor.map((c) => c.sub), [OUTSIDE_MAIL]);
  assert.equal(google.tokensFor[0].scope, 'https://www.googleapis.com/auth/gmail.readonly');
  const l = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER }, { user: OUTSIDE_REP });
  assert.deepEqual([l.status, l.body.threads], [200, []]);
  // No charity named, or a charity whose list does not have it: not offered.
  const asked = google.requests.length;
  assert.equal((await fn({ action: 'status' }, { user: OUTSIDE_REP })).body.available, false);
  assert.equal((await fn({ action: 'status', charity_id: OTHER_CHARITY }, { user: OUTSIDE_REP })).body.available, false);
  assert.equal(google.requests.length, asked);
});

await check('a rep cannot borrow the list of a charity they are not in', async () => {
  google.mailboxes[OUTSIDE_MAIL] = [];
  await addDomain('mailbox.example', OTHER_CHARITY);
  const s = await fn({ action: 'status', charity_id: OTHER_CHARITY }, { user: OUTSIDE_REP });
  assert.deepEqual(s.body, { ok: true, available: false });
  const l = await fn({ action: 'list', charity_id: OTHER_CHARITY, customer_id: CUSTOMER }, { user: OUTSIDE_REP });
  assert.deepEqual([l.status, l.body.error], [403, 'not-available']);
  assert.equal(google.requests.length, 0);
});

await check('a domain on the list loosens no other fence: still only a Google sign-in as that very address', async () => {
  google.mailboxes[OUTSIDE_MAIL] = [];
  await addDomain('mailbox.example');
  const link = await fn({ action: 'status', charity_id: CHARITY }, { user: OUTSIDE_REP, methods: ['otp'] });
  assert.deepEqual(link.body, { ok: true, available: false, sign_in_with_google: true });
  const other = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER, mailbox: REP_MAIL }, { user: OUTSIDE_REP });
  assert.deepEqual([other.status, other.body.error], [400, 'own-mailbox-only']);
  assert.equal(google.requests.length, 0);
});

await check('with no domains secret at all, a charity’s list is enough; with no key, nothing is', async () => {
  env.SPONSOR_MAIL_DOMAINS = undefined;
  assert.equal((await fn({ action: 'status', charity_id: CHARITY })).body.available, false);
  await addDomain(WORKSPACE);
  assert.equal((await fn({ action: 'status', charity_id: CHARITY })).body.available, true);
  const l = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER });
  assert.equal(l.status, 200);
  assert.ok(l.body.threads.length > 0);
  env.SPONSOR_MAIL_GOOGLE_KEY = undefined;
  assert.equal((await fn({ action: 'status', charity_id: CHARITY })).body.available, false);
  assert.equal((await domainsOf()).body.key_set, false);
});

await check('before the domains table exists: the secret’s list works as before, and the admin page is told not ready', async () => {
  db.noTables = true;
  assert.equal((await fn({ action: 'status', charity_id: CHARITY })).body.available, true);
  assert.equal((await fn({ action: 'status', charity_id: CHARITY }, { user: OUTSIDE_REP })).body.available, false);
  const d = await domainsOf();
  assert.deepEqual([d.status, d.body], [200, { ok: true, ready: false, key_set: false, domains: [] }]);
  const a = await addDomain('mailbox.example');
  assert.deepEqual([a.status, a.body.error], [503, 'not-ready']);
  const r = await fn({ action: 'domain_remove', charity_id: CHARITY, domain_id: randomUUID() }, { user: OWNER });
  assert.deepEqual([r.status, r.body.error], [503, 'not-ready']);
});

await check('keeping the list logs a count and no domain', async () => {
  await addDomain('mailbox.example');
  await domainsOf();
  const all = logged.join('\n');
  assert.ok(logged.length >= 2 && !all.includes('mailbox.example') && !all.includes('@'));
});

// --- Unfiled mail: the rep's own mail that no sponsor has yet ------------------------

const RIVER = randomUUID();
const RIVER_PERSON = randomUUID();
const LEE = 'lee.reyes@harlow.example';
const ago = (days) => new Date(Date.now() - days * 86_400_000).toISOString();
const asideRows = () => table('sponsor_mail_set_aside');
const unfiledList = (opts, more = {}) => fn({ action: 'unfiled', charity_id: CHARITY, ...more }, opts);
const offeredIds = async (opts) => (await unfiledList(opts)).body.threads.map((t) => t.thread_id);

// More made-up mail, of these days: the checks above are about mail from March.
function unfiledSetUp() {
  // A sponsor known by its website, with one person on file.
  table('customers').push({ id: RIVER, charity_id: CHARITY, display_name: 'Riverbend Fund', website: 'https://www.riverbend.example/about', archived_at: null });
  table('customer_contacts').push({ id: RIVER_PERSON, customer_id: RIVER, charity_id: CHARITY, email: 'known@riverbend.example' });
  // A sponsor's person with a personal address on a public mail domain.
  table('customer_contacts').push({ id: randomUUID(), customer_id: QUIET_CUSTOMER, charity_id: CHARITY, email: 'pat.personal@gmail.com' });
  google.mailboxes[REP_MAIL].push(
    {
      id: '19aa0101',
      messages: [
        mail('u1', { from: `Rep One <${REP_MAIL}>`, to: `"Reyes, Lee" <${LEE}>`, subject: 'Autumn dinner table', at: ago(6), text: 'Would Harlow take a table this autumn?' }),
        mail('u2', { from: `Lee Reyes <${LEE}>`, to: REP_MAIL, cc: 'assistant@harlow.example', subject: 'Re: Autumn dinner table', at: ago(5), text: 'Gladly. Copying my assistant.' }),
        mail('u3', { from: `Rep Two <${REP_TWO_MAIL}>`, to: REP_MAIL, subject: 'Re: Autumn dinner table', at: ago(4), text: 'Between us: ask for two.' }),
      ],
    },
    // A stranger on a public mail domain a sponsor's person also uses.
    { id: '19aa0102', messages: [mail('u4', { from: 'A Stranger <a.stranger@gmail.com>', to: REP_MAIL, subject: 'Private matter', at: ago(2), text: 'Nothing to do with work.' })] },
    // Somebody new at the sponsor known by its website.
    { id: '19aa0103', messages: [mail('u5', { from: 'Grants Desk <grants@riverbend.example>', to: REP_MAIL, subject: 'Your application', at: ago(1), text: 'We have your application.' })] },
    // The same person at Harlow, long ago.
    { id: '19aa0004', messages: [mail('u6', { from: `Lee Reyes <${LEE}>`, to: REP_MAIL, subject: 'Last year', at: ago(200), text: 'An old conversation.' })] },
    // An address on file: it shows on that sponsor's page already.
    { id: '19aa0105', messages: [mail('u7', { from: 'known@riverbend.example', to: REP_MAIL, subject: 'On file', at: ago(1), text: 'From somebody on file.' })] },
    // A domain no sponsor has.
    { id: '19aa0106', messages: [mail('u8', { from: STRANGER_MAIL, to: REP_MAIL, subject: 'Elsewhere', at: ago(1), text: 'From elsewhere.' })] },
  );
  // A teammate's own mail with somebody new at the same sponsor.
  google.mailboxes[REP_TWO_MAIL].push({
    id: '19aa0901',
    messages: [mail('u90', { from: 'Somebody Else <somebody@harlow.example>', to: REP_TWO_MAIL, subject: 'Rep two’s own unfiled mail', at: ago(1), text: 'For rep two only.' })],
  });
}

async function unfiledCheck(name, run) {
  await check(name, async () => {
    unfiledSetUp();
    await run();
  });
}

await unfiledCheck('unfiled mail: a matching domain is offered; an address on file, a public mail domain, a stranger and old mail are not', async () => {
  const r = await unfiledList();
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.threads.map((t) => t.thread_id), ['19aa0103', '19aa0101'], 'newest first');
  const [river, harlow] = r.body.threads;
  assert.deepEqual(river.other, { address: 'grants@riverbend.example', name: 'Grants Desk' });
  assert.deepEqual(river.suggest, [RIVER]);
  assert.deepEqual(harlow.other, { address: LEE, name: 'Lee Reyes' });
  assert.deepEqual([harlow.subject, harlow.count, harlow.others, harlow.last_direction], ['Autumn dinner table', 3, 1, 'in']);
  assert.deepEqual(harlow.suggest, [CUSTOMER]);
  assert.deepEqual([harlow.on_file, harlow.filed, harlow.aside], [null, null, false]);
  assert.deepEqual([r.body.searched, r.body.more, r.body.can_file, r.body.can_set_aside, r.body.set_aside], [false, false, true, true, 0]);
  // The list is headers alone, and nothing is kept.
  const all = JSON.stringify(r.body);
  for (const word of ['Gladly', 'Would Harlow', 'Between us', 'application.']) assert.ok(!all.includes(word), `"${word}" is not in the list`);
  assert.ok(gmailRequests().every((q) => !q.url.includes('format=full')), 'no mail is read whole for the list');
  assert.deepEqual(writes(), [], 'nothing is written');
  assert.equal(google.tokensFor.at(-1).sub, REP_MAIL);
  assert.equal(google.tokensFor.at(-1).scope, 'https://www.googleapis.com/auth/gmail.readonly');
});

await unfiledCheck('unfiled mail: a request that names a mailbox is refused before anything is read', async () => {
  const asks = [
    { action: 'unfiled', charity_id: CHARITY },
    { action: 'unfiled_open', charity_id: CHARITY, thread_id: '19aa0901', other: 'somebody@harlow.example' },
    { action: 'file', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: '19aa0901', other: 'somebody@harlow.example' },
    { action: 'aside', charity_id: CHARITY, thread_id: '19aa0901' },
    { action: 'aside_list', charity_id: CHARITY },
  ];
  for (const ask of asks) {
    for (const key of ['mailbox', 'as', 'email', 'user_id', 'user', 'sub', 'impersonate']) {
      const r = await fn({ ...ask, [key]: key === 'user_id' ? REP_TWO : REP_TWO_MAIL });
      assert.deepEqual([r.status, r.body], [400, { error: 'own-mailbox-only' }], `${ask.action} with ${key}`);
    }
  }
  assert.equal(google.requests.length, 0, 'Google is never asked');
  assert.deepEqual(db.asked, [], 'and neither is the database');
});

await unfiledCheck('unfiled mail: each rep sees their own mailbox and no teammate’s, an admin included', async () => {
  assert.deepEqual(await offeredIds(), ['19aa0103', '19aa0101']);
  assert.deepEqual(await offeredIds({ user: REP_TWO }), ['19aa0901']);
  assert.deepEqual(google.tokensFor.map((c) => c.sub), [REP_MAIL, REP_TWO_MAIL], 'the token is always for the caller’s own address');
  // A teammate's conversation, asked for by its id: not found, and nothing written.
  const open = await fn({ action: 'unfiled_open', charity_id: CHARITY, thread_id: '19aa0901', other: 'somebody@harlow.example' });
  assert.deepEqual([open.status, open.body], [404, { error: 'not-found' }]);
  const file = await fn({ action: 'file', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: '19aa0901', other: 'somebody@harlow.example' });
  assert.deepEqual([file.status, file.body], [404, { error: 'not-found' }]);
  const aside = await fn({ action: 'aside', charity_id: CHARITY, thread_id: '19aa0901' });
  assert.deepEqual([aside.status, aside.body], [404, { error: 'not-found' }]);
  assert.deepEqual(writes(), []);
  assert.ok(google.tokensFor.every((c) => c.sub !== REP_TWO_MAIL || google.tokensFor.indexOf(c) === 1), 'rep one never gets a token for rep two’s mailbox');

  // An admin of the charity reads no rep's unfiled mail: their own mailbox is
  // not on the Workspace, so there is nothing for them here at all.
  const before = google.requests.length;
  for (const ask of [{ action: 'unfiled' }, { action: 'aside_list' }, { action: 'unfiled_open', thread_id: '19aa0101', other: LEE }, { action: 'aside', thread_id: '19aa0101' }]) {
    const r = await fn({ ...ask, charity_id: CHARITY }, { user: ADMIN });
    assert.deepEqual([r.status, r.body], [403, { error: 'not-available' }], `admin: ${ask.action}`);
  }
  // Even a super admin gets only their own mailbox.
  table('profiles').find((x) => x.id === ADMIN).is_super_admin = true;
  const top = await unfiledList({ user: ADMIN });
  assert.deepEqual([top.status, top.body], [403, { error: 'not-available' }]);
  assert.equal(google.requests.length, before, 'Google is not asked for them');
});

await unfiledCheck('unfiled mail: not for a session that did not sign in with Google, an agent, or somebody outside the charity', async () => {
  const link = await unfiledList({ methods: ['otp'] });
  assert.deepEqual([link.status, link.body], [403, { error: 'not-available' }]);
  const password = await fn({ action: 'file', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: '19aa0101', other: LEE }, { methods: ['password'] });
  assert.deepEqual([password.status, password.body], [403, { error: 'not-available' }]);
  const agentToken = `head.${b64(JSON.stringify({ sub: REP, client_id: 'an-agent', amr: [{ method: 'oauth' }] }))}.sig`;
  const agent = await unfiledList({ bearer: `Bearer ${agentToken}` });
  assert.deepEqual([agent.status, agent.body], [403, { error: 'forbidden' }]);
  // On the Workspace, but a member of another charity.
  const other = await unfiledList({ user: OTHER_CHARITY_REP });
  assert.deepEqual([other.status, other.body], [403, { error: 'forbidden' }]);
  // Switched off in this one.
  table('charity_members').find((m) => m.user_id === REP).deactivated_at = ago(1);
  const off = await unfiledList();
  assert.deepEqual([off.status, off.body], [403, { error: 'forbidden' }]);
  assert.equal(google.requests.length, 0);
  assert.deepEqual(writes(), []);
});

await unfiledCheck('unfiled mail: "Not a sponsor" keeps Google’s id and nothing else, and the conversation stays away until it is put back', async () => {
  const r = await fn({ action: 'aside', charity_id: CHARITY, thread_id: '19aa0101' });
  assert.deepEqual([r.status, r.body], [200, { ok: true, aside: true }]);
  assert.equal(asideRows().length, 1);
  assert.deepEqual(Object.keys(asideRows()[0]).sort(), ['charity_id', 'gmail_thread_id', 'id', 'set_aside_at', 'user_id']);
  assert.deepEqual([asideRows()[0].user_id, asideRows()[0].charity_id, asideRows()[0].gmail_thread_id], [REP, CHARITY, '19aa0101']);
  // Pressed twice, from two tabs: still one row.
  assert.equal((await fn({ action: 'aside', charity_id: CHARITY, thread_id: '19aa0101' })).status, 200);
  assert.equal(asideRows().length, 1);

  const after = await unfiledList();
  assert.deepEqual(after.body.threads.map((t) => t.thread_id), ['19aa0103'], 'it stays away');
  assert.equal(after.body.set_aside, 1);
  const before = gmailRequests().length;
  await unfiledList();
  assert.ok(!gmailRequests().slice(before).some((q) => q.url.includes('/threads/19aa0101')), 'and is not read again');

  // The list for putting back is read live, and is the rep's own.
  const mine = await fn({ action: 'aside_list', charity_id: CHARITY });
  assert.deepEqual(mine.body.threads.map((t) => [t.thread_id, t.other.address, t.subject, t.aside]), [['19aa0101', LEE, 'Autumn dinner table', true]]);
  const theirs = await fn({ action: 'aside_list', charity_id: CHARITY }, { user: REP_TWO });
  assert.deepEqual([theirs.body.threads, theirs.body.set_aside], [[], 0], 'a teammate sees none of it');
  // A teammate cannot put it back for them, by the same id.
  const meddle = await fn({ action: 'aside', charity_id: CHARITY, thread_id: '19aa0101', back: true }, { user: REP_TWO });
  assert.equal(meddle.status, 200);
  assert.equal(asideRows().length, 1, 'the rep’s row is untouched');
  // A search still finds it, and says it was set aside.
  const found = await unfiledList(undefined, { q: 'lee reyes' });
  assert.deepEqual(found.body.threads.map((t) => [t.thread_id, t.aside]), [['19aa0101', true], ['19aa0004', false]]);

  const back = await fn({ action: 'aside', charity_id: CHARITY, thread_id: '19aa0101', back: true });
  assert.deepEqual([back.status, back.body], [200, { ok: true, aside: false }]);
  assert.equal(asideRows().length, 0);
  assert.deepEqual(await offeredIds(), ['19aa0103', '19aa0101'], 'put back, it is offered again');
});

await unfiledCheck('unfiled mail: before the migration is run the list still works, and offers no "Not a sponsor"', async () => {
  db.noTables = true;
  const r = await unfiledList();
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.threads.map((t) => t.thread_id), ['19aa0103', '19aa0101']);
  assert.deepEqual([r.body.can_set_aside, r.body.can_file, r.body.set_aside], [false, false, 0]);
  const aside = await fn({ action: 'aside', charity_id: CHARITY, thread_id: '19aa0101' });
  assert.deepEqual([aside.status, aside.body], [503, { error: 'not-ready' }]);
  const back = await fn({ action: 'aside', charity_id: CHARITY, thread_id: '19aa0101', back: true });
  assert.deepEqual([back.status, back.body], [503, { error: 'not-ready' }]);
  const file = await fn({ action: 'file', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: '19aa0101', other: LEE });
  assert.deepEqual([file.status, file.body], [503, { error: 'not-ready' }]);
});

await unfiledCheck('unfiled mail: opening one shows the mail the other party’s organization is on, and keeps nothing', async () => {
  const r = await fn({ action: 'unfiled_open', charity_id: CHARITY, thread_id: '19aa0101', other: LEE });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.mail.map((m) => m.id), ['u1', 'u2'], 'the reply among colleagues is left out');
  assert.equal(r.body.left_out, 1);
  assert.equal(r.body.mail[1].body_text, 'Gladly. Copying my assistant.');
  assert.deepEqual(writes(), []);
  // The other party has to be on the conversation, and outside the rep's organization.
  const wrong = await fn({ action: 'unfiled_open', charity_id: CHARITY, thread_id: '19aa0101', other: 'grants@riverbend.example' });
  assert.deepEqual([wrong.status, wrong.body], [404, { error: 'not-found' }]);
  for (const other of [REP_MAIL, REP_TWO_MAIL, 'not an address', '', `${LEE}} in:anywhere`]) {
    const no = await fn({ action: 'unfiled_open', charity_id: CHARITY, thread_id: '19aa0101', other });
    assert.deepEqual([no.status, no.body], [400, { error: 'missing-fields' }], `other: ${other}`);
  }
});

await unfiledCheck('unfiled mail: filing saves the conversation on the sponsor the way Save does, and it is not offered again', async () => {
  const r = await fn({ action: 'file', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: '19aa0101', other: LEE });
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.mail, r.body.added, r.body.left_out], [2, 2, 1]);
  assert.equal(savedRows().length, 1);
  const row = savedRows()[0];
  assert.deepEqual([row.charity_id, row.customer_id, row.user_id, row.gmail_thread_id, row.subject], [CHARITY, CUSTOMER, REP, '19aa0101', 'Autumn dinner table']);
  assert.deepEqual([row.mail_count, row.in_count, row.last_direction, row.contact_id], [2, 1, 'in', null]);
  assert.deepEqual(savedMail().map((m) => [m.gmail_message_id, m.direction, m.from_sponsor]), [['u1', 'out', false], ['u2', 'in', true]]);
  assert.ok(!savedMail().some((m) => m.body_text.includes('Between us')), 'the colleagues’ reply is not kept');
  assert.deepEqual(table('customer_contacts').filter((p) => p.email === LEE), [], 'the function adds no person: that is the rep’s choice, made in the app');
  assert.deepEqual(await offeredIds(), ['19aa0103'], 'filed, it is not offered again');
  const found = await unfiledList(undefined, { q: LEE });
  assert.deepEqual(found.body.threads.map((t) => [t.thread_id, t.filed]), [['19aa0101', CUSTOMER], ['19aa0004', null]], 'a search says where it was filed');
  // Filing again brings in nothing twice.
  const again = await fn({ action: 'file', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: '19aa0101', other: LEE });
  assert.deepEqual([again.body.mail, again.body.added], [2, 0]);
  assert.equal(savedMail().length, 2);
});

await unfiledCheck('unfiled mail: filing can name the sponsor’s person, and only one of that sponsor’s', async () => {
  const r = await fn({ action: 'file', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: '19aa0101', other: LEE, contact_id: DANA });
  assert.equal(r.status, 200);
  assert.equal(savedRows()[0].contact_id, DANA);
  // A person of another sponsor.
  const wrong = await fn({ action: 'file', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: '19aa0103', other: 'grants@riverbend.example', contact_id: RIVER_PERSON });
  assert.deepEqual([wrong.status, wrong.body], [404, { error: 'not-found' }]);
  // Once the rep has added the address as a person, the conversation is theirs without being told.
  const added = randomUUID();
  table('customer_contacts').push({ id: added, customer_id: RIVER, charity_id: CHARITY, email: 'grants@riverbend.example' });
  const river = await fn({ action: 'file', charity_id: CHARITY, customer_id: RIVER, thread_id: '19aa0103', other: 'grants@riverbend.example' });
  assert.equal(river.status, 200);
  assert.equal(savedRows().find((x) => x.customer_id === RIVER).contact_id, added);
});

await unfiledCheck('unfiled mail: filing refuses a sponsor of another charity, an address not on the conversation, and writes nothing', async () => {
  const elsewhere = randomUUID();
  table('customers').push({ id: elsewhere, charity_id: OTHER_CHARITY, display_name: 'Another charity’s sponsor' });
  const cases = [
    [{ customer_id: elsewhere, thread_id: '19aa0101', other: LEE }, 404, 'not-found'],
    [{ customer_id: CUSTOMER, thread_id: '19aa0101', other: 'grants@riverbend.example' }, 404, 'not-found'],
    [{ customer_id: CUSTOMER, thread_id: 'nosuchthread', other: LEE }, 404, 'not-found'],
    [{ customer_id: CUSTOMER, thread_id: '19aa0101', other: REP_TWO_MAIL }, 400, 'missing-fields'],
    [{ customer_id: CUSTOMER, thread_id: '19aa0101' }, 400, 'missing-fields'],
    [{ customer_id: 'not-an-id', thread_id: '19aa0101', other: LEE }, 400, 'missing-fields'],
    [{ customer_id: CUSTOMER, thread_id: '../19aa0101', other: LEE }, 400, 'missing-fields'],
  ];
  for (const [ask, status, word] of cases) {
    const r = await fn({ action: 'file', charity_id: CHARITY, ...ask });
    assert.deepEqual([r.status, r.body], [status, { error: word }], JSON.stringify(ask));
  }
  assert.deepEqual(writes(), []);
});

await unfiledCheck('unfiled mail: the search box finds one conversation by address or name, whatever its domain', async () => {
  const name = await unfiledList(undefined, { q: 'Lee Reyes' });
  assert.equal(name.body.searched, true);
  assert.deepEqual(name.body.threads.map((t) => t.thread_id), ['19aa0101', '19aa0004'], 'older than thirty days too');
  const stranger = await unfiledList(undefined, { q: 'a.stranger@gmail.com' });
  assert.deepEqual(stranger.body.threads.map((t) => [t.thread_id, t.other.address, t.suggest]), [['19aa0102', 'a.stranger@gmail.com', []]]);
  const onFile = await unfiledList(undefined, { q: 'known@riverbend.example' });
  assert.deepEqual(onFile.body.threads.map((t) => [t.thread_id, t.on_file]), [['19aa0105', RIVER]], 'an address on file is shown with its sponsor');
  // What is typed cannot change what the search means.
  const sly = await unfiledList(undefined, { q: 'lee} in:anywhere {from:rep.two' });
  assert.equal(sly.status, 200);
  assert.deepEqual(sly.body.threads, []);
  const little = await unfiledList(undefined, { q: 'a' });
  assert.deepEqual([little.status, little.body], [400, { error: 'missing-fields' }]);
  // Mail among colleagues is nobody's, even when searched for.
  google.mailboxes[REP_MAIL].push({ id: '19aa0107', messages: [mail('u9', { from: `Rep Two <${REP_TWO_MAIL}>`, to: REP_MAIL, subject: 'Lunch', at: ago(1), text: 'Lunch?' })] });
  const colleague = await unfiledList(undefined, { q: 'rep two' });
  assert.ok(colleague.body.threads.length > 0 && !colleague.body.threads.some((t) => t.thread_id === '19aa0107'), 'only conversations somebody outside is on');
  assert.ok(colleague.body.threads.every((t) => !t.other.address.endsWith(`@${WORKSPACE}`)), 'and a colleague is never the other party');
  assert.deepEqual(writes(), []);
});

await unfiledCheck('unfiled mail: with no sponsor’s domain to go by, Google is not asked', async () => {
  db.tables.customer_contacts = [];
  for (const c of table('customers')) c.website = null;
  const r = await unfiledList();
  assert.deepEqual([r.status, r.body.threads, r.body.domains], [200, [], 0]);
  assert.equal(google.requests.length, 0);
});

await unfiledCheck('unfiled mail: the log holds counts, never an address, a subject or a word', async () => {
  await unfiledList();
  await unfiledList(undefined, { q: 'Lee Reyes' });
  await fn({ action: 'unfiled_open', charity_id: CHARITY, thread_id: '19aa0101', other: LEE });
  await fn({ action: 'aside', charity_id: CHARITY, thread_id: '19aa0103' });
  await fn({ action: 'aside_list', charity_id: CHARITY });
  await fn({ action: 'aside', charity_id: CHARITY, thread_id: '19aa0103', back: true });
  await fn({ action: 'file', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: '19aa0101', other: LEE });
  assert.ok(google.requests.every((q) => q.method === 'GET' || q.url === 'https://oauth2.googleapis.com/token'), 'Gmail is only ever read');
  const all = logged.join('\n');
  assert.ok(logged.length >= 7 && !all.includes('@'), 'no address in the log');
  for (const word of ['Autumn', 'dinner', 'Gladly', 'Harlow', 'harlow', 'Reyes', 'Lee', 'riverbend', 'Grants']) assert.ok(!all.includes(word), `"${word}" is not in the log`);
});

await unfiledCheck('unfiled mail: a rep let in by the charity’s own list of domains sees their own mail, and a colleague there is still a colleague', async () => {
  env.SPONSOR_MAIL_DOMAINS = undefined;
  table('sponsor_mail_domains').push({ id: randomUUID(), charity_id: CHARITY, domain: WORKSPACE });
  assert.deepEqual(await offeredIds(), ['19aa0103', '19aa0101']);
  assert.equal(google.tokensFor.at(-1).sub, REP_MAIL);
  const colleague = await fn({ action: 'unfiled_open', charity_id: CHARITY, thread_id: '19aa0101', other: REP_TWO_MAIL });
  assert.deepEqual([colleague.status, colleague.body], [400, { error: 'missing-fields' }]);
  // The list is that charity's: a member of another charity is not let in by it.
  const other = await unfiledList({ user: OTHER_CHARITY_REP });
  assert.equal(other.status, 403);
});

// --- A mailbox connected in Settings ----------------------------------------------

const HARBOR_MAIL = 'pat@harbor.example';
// What "Connect a Google mailbox" leaves on the account: one more Google
// identity, made by the Auth server after Google's own sign-in as that address.
const connect = (user, address, data = {}) => db.users[user].identities.push({ provider: 'google', identity_data: { email: address, email_verified: true, ...data } });

await check('a mailbox connected in Settings is read in the charity whose list has its domain', async () => {
  google.mailboxes[HARBOR_MAIL] = [];
  await addDomain('harbor.example');
  // Before connecting: told that one can be connected, and on which domain.
  const before = await fn({ action: 'status', charity_id: CHARITY }, { user: OUTSIDE_REP });
  assert.deepEqual(before.body, { ok: true, available: false, connect: true, domains: ['harbor.example'] });
  assert.equal(google.requests.length, 0);
  connect(OUTSIDE_REP, 'Pat@Harbor.example');
  const s = await fn({ action: 'status', charity_id: CHARITY }, { user: OUTSIDE_REP });
  assert.deepEqual(s.body, { ok: true, available: true, address: HARBOR_MAIL });
  assert.deepEqual(google.tokensFor.map((c) => c.sub), [HARBOR_MAIL]);
  const l = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER }, { user: OUTSIDE_REP });
  assert.deepEqual([l.status, l.body.threads], [200, []]);
  assert.ok(google.tokensFor.every((c) => c.sub === HARBOR_MAIL && c.scope === 'https://www.googleapis.com/auth/gmail.readonly'));
});

await check('in each charity a person reads the mailbox that belongs to it', async () => {
  const second = 'rep.one@second.example';
  google.mailboxes[second] = [];
  table('charity_members').push({ charity_id: OTHER_CHARITY, user_id: REP, role: 'rep', deactivated_at: null });
  await addDomain('second.example', OTHER_CHARITY);
  connect(REP, second);
  const here = await fn({ action: 'status', charity_id: CHARITY });
  assert.equal(here.body.address, REP_MAIL);
  // The other charity's own list comes before the secret's, though the
  // sign-in address is allowed there too.
  const there = await fn({ action: 'status', charity_id: OTHER_CHARITY });
  assert.equal(there.body.address, second);
  assert.deepEqual(google.tokensFor.map((c) => c.sub), [REP_MAIL, second]);
  // A search in this charity still runs in this charity's mailbox.
  const l = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER });
  assert.equal(l.status, 200);
  assert.equal(google.tokensFor.at(-1).sub, REP_MAIL);
});

await check('only Google’s own proof attaches a mailbox: no other kind of identity, and nothing in the request', async () => {
  google.mailboxes[HARBOR_MAIL] = [];
  await addDomain('harbor.example');
  const hint = { ok: true, available: false, connect: true, domains: ['harbor.example'] };
  // An address held by a password, a link or another provider is not proof.
  for (const provider of ['email', 'github', 'azure', 'apple']) {
    db.users[OUTSIDE_REP].identities = [{ provider: 'google', identity_data: { email: OUTSIDE_MAIL } }, { provider, identity_data: { email: HARBOR_MAIL, email_verified: true } }];
    assert.deepEqual((await fn({ action: 'status', charity_id: CHARITY }, { user: OUTSIDE_REP })).body, hint, provider);
  }
  // A Google identity whose address Google itself has not verified.
  db.users[OUTSIDE_REP].identities = [{ provider: 'google', identity_data: { email: OUTSIDE_MAIL } }, { provider: 'google', identity_data: { email: HARBOR_MAIL, email_verified: false } }];
  assert.deepEqual((await fn({ action: 'status', charity_id: CHARITY }, { user: OUTSIDE_REP })).body, hint);
  // Naming it in the request is refused, as ever.
  for (const k of ['mailbox', 'as', 'email']) {
    const r = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER, [k]: HARBOR_MAIL }, { user: OUTSIDE_REP });
    assert.deepEqual([r.status, r.body.error], [400, 'own-mailbox-only']);
  }
  // Someone else's proof is theirs alone.
  connect(REP_TWO, HARBOR_MAIL);
  assert.deepEqual((await fn({ action: 'status', charity_id: CHARITY }, { user: OUTSIDE_REP })).body, hint);
  assert.equal(google.requests.length, 0);
});

await check('a connected mailbox is still read only in a session made by signing in with Google', async () => {
  google.mailboxes[HARBOR_MAIL] = [];
  await addDomain('harbor.example');
  connect(OUTSIDE_REP, HARBOR_MAIL);
  for (const methods of [['password'], ['otp'], ['magiclink'], ['recovery'], []]) {
    const s = await fn({ action: 'status', charity_id: CHARITY }, { user: OUTSIDE_REP, methods });
    assert.deepEqual(s.body, { ok: true, available: false, sign_in_with_google: true }, methods.join('+'));
    const l = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER }, { user: OUTSIDE_REP, methods });
    assert.deepEqual([l.status, l.body.error], [403, 'not-available']);
  }
  assert.equal(google.requests.length, 0);
});

await check('where only the secret’s list allows domains, a rep on none of them is told nothing', async () => {
  const s = await fn({ action: 'status', charity_id: CHARITY }, { user: OUTSIDE_REP });
  assert.deepEqual(s.body, { ok: true, available: false });
  // And an account whose own address nobody has proved gets nothing by connecting.
  await addDomain('harbor.example');
  connect(UNPROVED_REP, HARBOR_MAIL);
  assert.deepEqual((await fn({ action: 'status', charity_id: CHARITY }, { user: UNPROVED_REP })).body, { ok: true, available: false });
  assert.equal(google.requests.length, 0);
});

// --- A rep's own switch for mail reading ----------------------------------------------

const switchRows = () => table('sponsor_mail_off');
const reading = (body = {}, opts) => fn({ action: 'reading', ...body }, opts);
// Every action that reads a mailbox, as the rep would ask it.
const READS = [
  { action: 'list', charity_id: CHARITY, customer_id: CUSTOMER },
  { action: 'open', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: 'thread0001' },
  { action: 'save', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: 'thread0001' },
  { action: 'unfiled', charity_id: CHARITY },
  { action: 'unfiled', charity_id: CHARITY, q: 'dana' },
  { action: 'unfiled_open', charity_id: CHARITY, thread_id: 'thread0001', other: SPONSOR_MAIL },
  { action: 'file', charity_id: CHARITY, customer_id: CUSTOMER, thread_id: 'thread0001', other: SPONSOR_MAIL },
  { action: 'aside', charity_id: CHARITY, thread_id: 'thread0001' },
  { action: 'aside_list', charity_id: CHARITY },
];

await check('the switch starts on: it reads as on, and a rep is offered their mail as before', async () => {
  const r = await reading();
  assert.deepEqual([r.status, r.body], [200, { ok: true, ready: true, off: false }]);
  assert.deepEqual(switchRows(), [], 'reading the switch writes nothing');
  assert.deepEqual((await fn({ action: 'status', charity_id: CHARITY })).body, { ok: true, available: true, address: REP_MAIL });
});

await check('a rep turns mail reading off: status says so and nothing else, and Google is never asked', async () => {
  const r = await reading({ off: true });
  assert.deepEqual([r.status, r.body], [200, { ok: true, ready: true, off: true }]);
  assert.deepEqual(switchRows().map((x) => x.user_id), [REP], 'one row: who');
  for (const charity_id of [CHARITY, OTHER_CHARITY, undefined]) {
    const s = await fn({ action: 'status', ...(charity_id ? { charity_id } : {}) });
    assert.deepEqual([s.status, s.body], [200, { ok: true, available: false, reading_off: true }]);
  }
  assert.equal(google.requests.length, 0, 'Google is not asked for a token, a profile or a mail');
});

await check('with reading off, every action that reads a mailbox is refused, in every charity, and nothing is kept', async () => {
  await reading({ off: true });
  const before = db.writes.length;
  for (const body of READS) {
    const r = await fn(body);
    assert.deepEqual([r.status, r.body.error], [403, 'not-available'], body.action);
  }
  assert.equal(google.requests.length, 0, 'Google is never asked');
  assert.equal(db.writes.length, before, 'and nothing is written');
  assert.deepEqual(savedRows(), []);
});

await check('with reading off, a charity’s own domain list and a connected mailbox change nothing', async () => {
  await addDomain(WORKSPACE);
  await reading({ off: true });
  const s = await fn({ action: 'status', charity_id: CHARITY });
  assert.deepEqual(s.body, { ok: true, available: false, reading_off: true }, 'no hint to connect or to sign in either');
  const other = await fn({ action: 'status', charity_id: CHARITY }, { methods: ['password'] });
  assert.deepEqual(other.body, { ok: true, available: false, reading_off: true });
  assert.equal(google.requests.length, 0);
});

await check('turning reading off touches nothing saved: it stays for the charity, and the rep can still take it off', async () => {
  const kept = await save();
  assert.equal(kept.status, 200);
  const mailKept = savedMail().length;
  await reading({ off: true });
  assert.equal(savedRows().length, 1, 'the saved conversation stays');
  assert.equal(savedMail().length, mailKept, 'and so does every mail under it');
  google.requests = [];
  const u = await fn({ action: 'untag', saved_id: kept.body.saved_id });
  assert.deepEqual([u.status, u.body.ok], [200, true]);
  assert.deepEqual(savedRows(), []);
  assert.equal(google.requests.length, 0);
});

await check('turning reading back on: the row is gone and the mailbox is read again', async () => {
  await reading({ off: true });
  // Twice is the same as once.
  assert.deepEqual((await reading({ off: true })).body, { ok: true, ready: true, off: true });
  assert.equal(switchRows().length, 1);
  const r = await reading({ off: false });
  assert.deepEqual([r.status, r.body], [200, { ok: true, ready: true, off: false }]);
  assert.deepEqual(switchRows(), []);
  assert.deepEqual((await reading({ off: false })).body, { ok: true, ready: true, off: false });
  assert.deepEqual((await fn({ action: 'status', charity_id: CHARITY })).body, { ok: true, available: true, address: REP_MAIL });
  const l = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER });
  assert.equal(l.body.threads.length, 1);
});

await check('one rep’s switch is theirs alone: a teammate still reads their own mail, and learns nothing of it', async () => {
  await reading({ off: true });
  const two = await fn({ action: 'status', charity_id: CHARITY }, { user: REP_TWO });
  assert.deepEqual(two.body, { ok: true, available: true, address: REP_TWO_MAIL });
  assert.deepEqual((await reading({}, { user: REP_TWO })).body, { ok: true, ready: true, off: false }, 'a teammate reads only their own switch');
  assert.deepEqual((await reading({}, { user: ADMIN })).body, { ok: true, ready: true, off: false }, 'and so does an admin');
  // A teammate turning theirs on or off does not move the rep's.
  await reading({ off: true }, { user: REP_TWO });
  await reading({ off: false }, { user: REP_TWO });
  assert.deepEqual(switchRows().map((x) => x.user_id), [REP]);
});

await check('nobody sets another person’s switch: a request that names someone, an agent, and nobody signed in are refused', async () => {
  for (const extra of [{ user_id: REP_TWO }, { user: REP_TWO }, { email: REP_TWO_MAIL }, { mailbox: REP_TWO_MAIL }]) {
    const r = await reading({ off: true, ...extra });
    assert.deepEqual([r.status, r.body.error], [400, 'own-mailbox-only'], Object.keys(extra)[0]);
  }
  const agent = `Bearer head.${b64(JSON.stringify({ sub: REP, client_id: 'an-agent', amr: [{ method: 'oauth' }] }))}.sig`;
  const a = await reading({ off: true }, { bearer: agent });
  assert.equal(a.status, 403, 'an agent connected for a person does not move their switch');
  const none = await reading({ off: true }, { bearer: '' });
  assert.equal(none.status, 401);
  for (const off of ['true', 1, null, 'off']) {
    const r = await reading({ off });
    assert.deepEqual([r.status, r.body.error], [400, 'missing-fields'], String(off));
  }
  assert.deepEqual(switchRows(), [], 'nothing was written');
});

await check('a rep signed in some other way than with Google can still turn reading off, and on', async () => {
  const r = await reading({ off: true }, { methods: ['password'] });
  assert.deepEqual(r.body, { ok: true, ready: true, off: true });
  assert.deepEqual((await reading({ off: false }, { methods: ['magiclink'] })).body, { ok: true, ready: true, off: false });
});

await check('if the switch cannot be read, nothing is read from Google either', async () => {
  db.refuseSwitch = true;
  const s = await fn({ action: 'status', charity_id: CHARITY });
  assert.deepEqual([s.status, s.body], [200, { ok: true, available: false }]);
  const l = await fn({ action: 'list', charity_id: CHARITY, customer_id: CUSTOMER });
  assert.deepEqual([l.status, l.body.error], [403, 'not-available']);
  assert.equal((await reading()).status, 500);
  assert.equal((await reading({ off: true })).status, 500);
  assert.equal(google.requests.length, 0);
});

await check('before the switch’s table exists: reading is on as before, and the switch says not ready', async () => {
  db.noTables = true;
  assert.deepEqual((await fn({ action: 'status', charity_id: CHARITY })).body, { ok: true, available: true, address: REP_MAIL });
  assert.deepEqual((await reading()).body, { ok: true, ready: false, off: false });
  for (const off of [true, false]) {
    const r = await reading({ off });
    assert.deepEqual([r.status, r.body.error], [503, 'not-ready']);
  }
});

await check('the switch logs that it was moved, and no address or id', async () => {
  await reading({ off: true });
  await fn({ action: 'status', charity_id: CHARITY });
  await reading({ off: false });
  const all = logged.join('\n');
  assert.ok(logged.length >= 3 && !all.includes('@') && !all.includes(REP));
  assert.ok(all.includes('switched-off'), 'status says why in the log');
});

// New Google proof is independent of both accounts' sign-in identities.
function setupChoice() {
  env.SPONSOR_MAIL_CLIENT_ID = 'demo-client';
  table('sponsor_mail_domains').push({ charity_id: CHARITY, domain: WORKSPACE });
}
const asRep = (action, fields = {}, user = OUTSIDE_REP) => fn({ action, charity_id: CHARITY, ...fields }, { user });
async function proof(nonce, email = REP_MAIL) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ iss: 'https://accounts.google.com', aud: 'demo-client', sub: 'fixture',
    email, email_verified: true, hd: WORKSPACE, nonce, iat: now, exp: now + 300 })
    .setProtectedHeader({ alg: 'RS256', kid: 'demo' }).sign(privateKey);
}
async function startChoice() {
  const start = await asRep('mailbox_begin');
  assert.equal(start.status, 200);
  return proof(start.body.nonce);
}
await check('a rep can use their existing second Google account without combining identities', async () => {
  setupChoice();
  const before = JSON.stringify(db.users);
  const credential = await startChoice();
  assert.equal((await asRep('mailbox_verify', { credential })).body.address, REP_MAIL);
  assert.equal((await asRep('mailbox_verify', { credential })).status, 400);
  assert.equal((await asRep('mailbox_setting')).body.selected, REP_MAIL);
  assert.equal((await asRep('status')).body.address, REP_MAIL);
  assert.equal((await asRep('list', { customer_id: CUSTOMER })).status, 200);
  assert.equal(JSON.stringify(db.users), before);
  assert.equal(table('sponsor_mail_choices').length, 1);
  assert.ok(!JSON.stringify(db.tables).includes(credential));
  assert.ok(!logged.join(' ').includes('@'));
});
async function addInbox(address) {
  const { body } = await asRep('mailbox_begin');
  const result = await asRep('mailbox_verify', { credential: await proof(body.nonce, address) });
  assert.equal(result.status, 200);
  return result.body.until;
}
const settings = async () => (await asRep('mailbox_setting')).body;
await check('add, switch, renew, and remove inboxes without losing earlier choices or extending other proofs', async () => {
  setupChoice();
  const until = await addInbox(REP_MAIL);
  const [first] = (await settings()).inboxes;
  assert.deepEqual(first, { id: first.id, address: REP_MAIL, until });
  const otherUntil = await addInbox(REP_TWO_MAIL);
  const [second, retained] = (await settings()).inboxes;
  assert.deepEqual(retained, first);
  assert.equal(second.address, REP_TWO_MAIL);
  assert.notEqual(first.id, second.id);
  assert.equal((await asRep('status')).body.address, REP_TWO_MAIL);
  assert.equal((await asRep('mailbox_reset')).body.error, 'switch-first');
  assert.equal((await asRep('mailbox_remove', { inbox_id: second.id })).body.error, 'switch-first');
  const pending = await startChoice();
  assert.equal((await asRep('mailbox_select', { inbox_id: first.id })).status, 200);
  assert.equal((await asRep('mailbox_verify', { credential: pending })).status, 400);
  assert.equal((await asRep('status')).body.address, REP_MAIL);
  assert.deepEqual((await settings()).inboxes, [first, second]);
  await addInbox(REP_TWO_MAIL);
  const fresh = await settings();
  assert.equal(fresh.inboxes.length, 2);
  assert.equal(fresh.inboxes[0].id, second.id);
  assert.ok(Date.parse(fresh.inboxes[0].until) >= Date.parse(otherUntil));
  assert.deepEqual(fresh.inboxes[1], first);
  assert.equal((await asRep('mailbox_remove', { inbox_id: first.id })).status, 200);
  assert.deepEqual((await settings()).inboxes, [fresh.inboxes[0]]);
  assert.equal((await asRep('mailbox_select', { inbox_id: first.id })).status, 409);
  assert.equal((await asRep('mailbox_remove', { inbox_id: second.id })).status, 200);
  assert.deepEqual((await settings()).inboxes, []);
  assert.equal((await settings()).selected, null);
  assert.ok(!logged.join(' ').includes('@'));
});
await check('an inbox ID is scoped to a single rep and charity and cannot be supplied as an address', async () => {
  setupChoice();
  await addInbox(REP_MAIL);
  await addInbox(REP_TWO_MAIL);
  const before = await settings();
  const target = { inbox_id: before.inboxes[1].id };
  table('charity_members').push({ charity_id: OTHER_CHARITY, user_id: OUTSIDE_REP, role: 'rep' });
  for (const action of ['mailbox_select', 'mailbox_remove']) {
    assert.equal((await asRep(action, target, REP_TWO)).status, 409);
    assert.equal((await asRep(action, { ...target, charity_id: OTHER_CHARITY })).status, 409);
    assert.equal((await asRep(action, { inbox_id: REP_MAIL })).status, 400);
    assert.equal((await asRep(action, { ...target, address: REP_MAIL })).status, 400);
    assert.equal((await asRep(action, target, OTHER_CHARITY_REP)).status, 403);
  }
  assert.deepEqual(await settings(), before);
});
await check('switching refuses revoked domains, expired proofs and reading off, and cannot replay a removed inbox', async () => {
  setupChoice();
  await addInbox(REP_MAIL);
  await addInbox(REP_TWO_MAIL);
  const target = { inbox_id: (await settings()).inboxes[1].id };
  table('sponsor_mail_domains')[0].domain = 'elsewhere.example';
  assert.equal((await asRep('mailbox_select', target)).body.error, 'wrong-domain');
  table('sponsor_mail_domains')[0].domain = WORKSPACE;
  await asRep('reading', { off: true });
  assert.equal((await asRep('mailbox_select', target)).body.error, 'reading-off');
  await asRep('reading', { off: false });
  const old = table('sponsor_mail_choices')[0].other_inboxes[0];
  old.until = '2000-01-01T00:00:00Z';
  assert.equal((await asRep('mailbox_select', target)).body.error, 'verify-again');
  assert.equal((await asRep('status')).body.address, REP_TWO_MAIL);
  const fresh = await startChoice();
  assert.equal((await asRep('mailbox_remove', target)).status, 200);
  assert.equal((await asRep('mailbox_verify', { credential: fresh })).status, 400);
  assert.equal((await settings()).inboxes.length, 1);
});
await check('a stale update cannot overwrite a newer inbox revision', async () => {
  setupChoice();
  await addInbox(REP_MAIL);
  const nonce = (await asRep('mailbox_begin')).body.nonce;
  const before = await settings();
  google.onProfile = () => { table('sponsor_mail_choices')[0].inbox_revision = randomUUID(); };
  assert.equal((await asRep('mailbox_verify', { credential: await proof(nonce, REP_TWO_MAIL) })).status, 400);
  assert.deepEqual(await settings(), before);
});
const scopedMail = (action, inbox_id, fields = {}) => asRep(action, {
  inbox_id, customer_id: CUSTOMER, thread_id: 'thread0001', ...fields,
});
await check('read and save two inboxes with identical Gmail thread ids, independently of the default', async () => {
  setupChoice();
  await addInbox(REP_MAIL);
  await addInbox(REP_TWO_MAIL);
  google.mailboxes[REP_TWO_MAIL].push({
    id: 'thread0001',
    messages: [mail('m1', { from: SPONSOR_MAIL, to: REP_TWO_MAIL, subject: 'Second inbox only',
      at: '2026-03-01T08:00:00Z', text: 'Separate test.' })],
  });
  const choices = await settings();
  const [second, first] = choices.sponsor_inboxes;
  assert.deepEqual(choices.inboxes, [second, first]);
  assert.equal((await scopedMail('inbox_open', first.id)).body.subject, 'Spring gala sponsorship');
  assert.equal((await scopedMail('inbox_open', second.id)).body.subject, 'Second inbox only');
  const savedFirst = (await scopedMail('inbox_save', first.id)).body.saved_id;
  assert.ok(savedFirst);
  const findThread = async (id) => (await scopedMail('inbox_list', id)).body.threads.find(t => t.thread_id === 'thread0001');
  assert.equal((await findThread(second.id)).saved_id, null);
  const savedSecond = (await scopedMail('inbox_save', second.id)).body.saved_id;
  assert.ok(savedSecond);
  assert.notEqual(savedFirst, savedSecond);
  assert.equal((await findThread(first.id)).saved_id, savedFirst);
  assert.equal((await findThread(second.id)).saved_id, savedSecond);
  assert.equal((await scopedMail('inbox_save', first.id)).body.added, 0);
  assert.equal(savedRows().length, 2);
  assert.equal((await settings()).selected, REP_TWO_MAIL);
  assert.equal((await asRep('open', { customer_id: CUSTOMER, thread_id: 'thread0001' })).body.subject, 'Second inbox only');
  assert.ok(!logged.join(' ').includes('@'));
});
await check('an expired default does not hide a valid secondary inbox and no implicit inbox is included', async () => {
  setupChoice();
  assert.deepEqual((await asRep('mailbox_setting', {}, REP)).body.sponsor_inboxes, []);
  await addInbox(REP_MAIL);
  await addInbox(REP_TWO_MAIL);
  const [second, first] = (await settings()).sponsor_inboxes;
  table('sponsor_mail_choices')[0].verified_until = '2000-01-01T00:00:00Z';
  assert.deepEqual((await settings()).sponsor_inboxes, [first]);
  assert.equal((await scopedMail('inbox_open', first.id)).status, 200);
  const before = google.requests.length;
  assert.equal((await scopedMail('inbox_list', second.id)).status, 403);
  await asRep('reading', { off: true });
  assert.equal((await settings()).reading_off, true);
  assert.deepEqual((await settings()).sponsor_inboxes, []);
  assert.equal((await scopedMail('inbox_list', first.id)).status, 403);
  await asRep('reading', { off: false });
  env.SPONSOR_MAIL_CLIENT_ID = undefined;
  assert.deepEqual((await settings()).sponsor_inboxes, []);
  assert.equal((await scopedMail('inbox_open', first.id)).status, 403);
  env.SPONSOR_MAIL_CLIENT_ID = 'demo-client';
  table('sponsor_mail_domains').length = 0;
  assert.deepEqual((await settings()).sponsor_inboxes, []);
  assert.equal((await scopedMail('inbox_save', first.id)).status, 403);
  assert.equal(google.requests.length, before);
});
await check('scoped reads require this user, charity and Google session, and never use an automatic fallback', async () => {
  setupChoice();
  await addInbox(REP_MAIL);
  const [first] = (await settings()).sponsor_inboxes;
  const before = google.requests.length;
  table('charity_members').push({ charity_id: OTHER_CHARITY, user_id: OUTSIDE_REP, role: 'rep' });
  for (const action of ['inbox_list', 'inbox_open', 'inbox_save']) {
    const ask = { action, inbox_id: first.id, customer_id: CUSTOMER, charity_id: CHARITY, thread_id: 'thread0001' };
    assert.equal((await fn(ask, { user: REP })).status, 403);
    assert.equal((await fn(ask, { user: OUTSIDE_REP, methods: ['password'] })).status, 403);
    assert.equal((await scopedMail(action, first.id, { charity_id: OTHER_CHARITY })).status, 403);
    assert.equal((await scopedMail(action, first.id, { address: REP_MAIL })).status, 400);
    assert.equal((await scopedMail(action, undefined)).status, 400);
    assert.equal((await scopedMail(action, REP_MAIL)).status, 400);
    assert.equal((await scopedMail(action, randomUUID())).status, 403);
  }
  for (const action of ['list','open','save','status','untag','unfiled','reading','mailbox_begin']) {
    assert.equal((await scopedMail(action, first.id)).status, 400);
  }
  assert.equal(google.requests.length, before);
});
await check('revocation during Google requests hides results and blocks shared saves', async () => {
  setupChoice();
  await addInbox(REP_MAIL);
  const [first] = (await settings()).sponsor_inboxes;
  for (const action of ['inbox_list', 'inbox_open', 'inbox_save']) {
    google.onThread = () => { table('sponsor_mail_choices')[0].verified_until = '2000-01-01T00:00:00Z'; };
    const result = await scopedMail(action, first.id);
    assert.equal(result.status, 403);
    assert.deepEqual(result.body, { error: 'not-available' });
    table('sponsor_mail_choices')[0].verified_until = first.until;
  }
  google.onThread = () => { table('sponsor_mail_choices').length = 0; };
  assert.equal((await scopedMail('inbox_save', first.id)).status, 403);
  assert.equal(savedRows().length, 0);
  assert.equal(savedMail().length, 0);
});
await check('the same rep uses separate choices even for two charities on one domain', async () => {
  setupChoice();
  table('charity_members').push({ charity_id: OTHER_CHARITY, user_id: OUTSIDE_REP, role: 'rep' });
  table('sponsor_mail_domains').push({ charity_id: OTHER_CHARITY, domain: WORKSPACE });
  const other = { charity_id: OTHER_CHARITY };
  const first = await startChoice();
  const second = (await asRep('mailbox_begin', other)).body.nonce;
  assert.equal((await asRep('mailbox_verify', { ...other, credential: first })).status, 400);
  assert.equal((await asRep('mailbox_verify', { credential: first })).status, 200);
  assert.equal((await asRep('mailbox_verify', { ...other, credential: await proof(second, REP_TWO_MAIL) })).status, 200);
  assert.equal((await asRep('status', other)).body.address, REP_TWO_MAIL);
  assert.equal((await asRep('status')).body.address, REP_MAIL);
  assert.equal((await asRep('mailbox_reset')).status, 200);
  assert.equal((await asRep('status')).body.available, false);
  assert.equal((await asRep('status', other)).body.address, REP_TWO_MAIL);
});
await check('cancellation, wrong domain, expired proof or Workspace mismatch preserves the previous choice', async () => {
  setupChoice();
  await asRep('mailbox_verify', { credential: await startChoice() });
  const stale = await startChoice();
  const fresh = (await asRep('mailbox_begin')).body.nonce;
  assert.equal((await asRep('mailbox_verify', { credential: stale })).status, 400);
  assert.equal((await asRep('mailbox_verify', { credential: await proof(fresh, OUTSIDE_MAIL) })).body.error, 'wrong-domain');
  google.profileSays = REP_MAIL;
  assert.equal((await asRep('mailbox_verify', { credential: await proof(fresh, REP_TWO_MAIL) })).body.error, 'mailbox-mismatch');
  table('sponsor_mail_choices')[0].challenge_until = '2000-01-01T00:00:00Z';
  assert.equal((await asRep('mailbox_verify', { credential: await proof(fresh) })).status, 400);
  assert.equal((await asRep('status')).body.address, REP_MAIL);
});
await check('only the signed-in member can confirm a choice, and mail off blocks it', async () => {
  setupChoice();
  const credential = await startChoice();
  assert.equal((await asRep('mailbox_verify', { credential }, REP_TWO)).status, 400);
  assert.equal((await asRep('mailbox_begin', {}, OTHER_CHARITY_REP)).status, 403);
  assert.equal((await fn({ action: 'mailbox_begin', charity_id: CHARITY }, { methods: ['password'] })).status, 403);
  await asRep('reading', { off: true });
  assert.equal((await asRep('mailbox_verify', { credential })).status, 403);
  assert.equal((await asRep('status')).body.reading_off, true);
  assert.equal(google.requests.length, 0);
});
await check('an expired or removed domain cannot silently fall back to the login mailbox', async () => {
  setupChoice();
  const nonce = (await asRep('mailbox_begin', {}, REP)).body.nonce;
  assert.equal((await asRep('mailbox_verify', { credential: await proof(nonce, REP_TWO_MAIL) }, REP)).status, 200);
  assert.equal((await asRep('status', {}, REP)).body.address, REP_TWO_MAIL);
  table('sponsor_mail_domains').length = 0;
  assert.equal((await asRep('status', {}, REP)).body.available, false);
  setupChoice();
  table('sponsor_mail_choices')[0].verified_until = '2000-01-01T00:00:00Z';
  assert.equal((await asRep('status', {}, REP)).body.available, false);
  assert.equal((await asRep('mailbox_reset', {}, REP)).status, 200);
  assert.equal((await asRep('status', {}, REP)).body.address, REP_MAIL);
});

// Hold callback delivery at each boundary without opening a browser or
// talking to a provider. The fake chooser supplies a genuinely signed proof.
async function chooser({ user = OUTSIDE_REP, hold } = {}) {
  const actions = [];
  const events = [];
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  let ready;
  const button = new Promise((resolve) => { ready = resolve; });
  let reached;
  const paused = new Promise((resolve) => { reached = resolve; });
  const pending = [];
  globalThis.localInvoke = (name, { body }) => {
    assert.equal(name, 'sponsor-mail');
    actions.push(body.action);
    const response = fn(body, { user }).then(async (r) => {
      if (hold === body.action) { reached(); await held; }
      return r.status === 200 ? { data: r.body } : { error: r.body };
    });
    pending.push(response);
    return response;
  };
  globalThis.window = { google: { accounts: { id: {
    initialize: ready, renderButton() {},
  } } } };
  const attempt = startMailboxChoice(CHARITY, { replaceChildren() {} }, {
    choose: () => events.push('choose'),
    reviewing: () => events.push('reviewing'),
    review: (address) => events.push(address),
    failed: (error) => events.push(error?.error ?? 'incomplete'),
    expired: () => events.push('expired'),
  });
  return { attempt, actions, events, button, paused, release, drain: async () => {
    // Resume the app's awaiting callback before collecting its cancel request.
    await new Promise((resolve) => setImmediate(resolve));
    await Promise.all(pending);
  } };
}

await check('real chooser reviews a signed address before Gmail, and accepts only one confirmation', async () => {
  setupChoice();
  const users = structuredClone(db.users);
  const { attempt, actions, events, button } = await chooser();
  const { callback, nonce } = await button;
  const credential = await proof(nonce);
  await callback({ credential });
  await callback({ credential: await proof(nonce, REP_TWO_MAIL) });
  assert.deepEqual(events, ['choose', 'reviewing', REP_MAIL]);
  assert.equal(google.tokensFor.length, 0);
  assert.equal((await asRep('mailbox_setting')).body.selected, null);
  const result = attempt.confirm();
  assert.equal(attempt.confirm(), undefined);
  assert.equal((await result).address, REP_MAIL);
  assert.deepEqual(actions, ['mailbox_begin', 'mailbox_review', 'mailbox_verify']);
  assert.equal((await asRep('open', { thread_id: 'thread0001', customer_id: CUSTOMER })).body.mail.length, 3);
  assert.ok(google.tokensFor.every((t) => t.sub === REP_MAIL && t.scope === 'https://www.googleapis.com/auth/gmail.readonly'));
  assert.deepEqual(db.users, users);
  assert.ok(!JSON.stringify([logged, db.tables]).includes(credential));
});

await check('cancel during begin or review ignores late replies and discards only the pending challenge', async () => {
  setupChoice();
  await asRep('mailbox_verify', { credential: await startChoice() });
  for (const hold of ['mailbox_begin', 'mailbox_review']) {
    const c = await chooser({ hold });
    let reply;
    if (hold === 'mailbox_review') {
      const { callback, nonce } = await c.button;
      reply = callback({ credential: await proof(nonce, REP_TWO_MAIL) });
    }
    await c.paused;
    c.attempt.cancel();
    c.release();
    await reply;
    await c.drain();
    assert.equal(c.attempt.confirm(), undefined);
    assert.ok(!c.events.includes(REP_TWO_MAIL));
    assert.equal(c.actions.at(-1), 'mailbox_cancel');
    assert.equal(table('sponsor_mail_choices')[0].challenge, null);
    assert.equal((await asRep('mailbox_setting')).body.selected, REP_MAIL);
  }
});

await check('closing the chooser ignores a later Google callback and stale cancel cannot clear a newer challenge', async () => {
  setupChoice();
  const c = await chooser();
  const { callback, nonce } = await c.button;
  const fresh = await startChoice();
  c.attempt.cancel();
  await c.drain();
  await callback({ credential: await proof(nonce) });
  assert.deepEqual(c.actions, ['mailbox_begin', 'mailbox_cancel']);
  assert.equal((await asRep('mailbox_verify', { credential: fresh })).status, 200);
  const next = await chooser();
  const ready = await next.button;
  const credential = await proof(ready.nonce, REP_TWO_MAIL);
  await ready.callback({ credential });
  next.attempt.cancel();
  await next.drain();
  assert.equal((await asRep('mailbox_verify', { credential })).status, 400);
  assert.equal((await asRep('mailbox_setting')).body.selected, REP_MAIL);
});

await check('five-minute chooser timeout and empty Google callback leave no usable proof', async () => {
  setupChoice();
  for (const timeout of [true, false]) {
    const c = await chooser();
    const { callback, nonce } = await c.button;
    const now = Date.now;
    const credential = await proof(nonce);
    try {
      if (timeout) Date.now = () => now() + 300_000;
      await callback(timeout ? { credential } : {});
    } finally { Date.now = now; }
    await c.drain();
    assert.deepEqual(c.events, ['choose', timeout ? 'expired' : 'incomplete']);
    assert.equal(c.attempt.confirm(), undefined);
    assert.equal((await asRep('mailbox_verify', { credential })).status, 400);
  }
});

await check('90 days exactly: a matching automatic login stays blocked from expiry until explicit reset', async () => {
  setupChoice();
  const realNow = Date.now;
  const start = realNow();
  const end = start + 90 * 24 * 60 * 60 * 1000;
  try {
    Date.now = () => start;
    const begin = await asRep('mailbox_begin', {}, REP);
    assert.equal(Date.parse(table('sponsor_mail_choices')[0].challenge_until), start + 300_000);
    const credential = await proof(begin.body.nonce, REP_TWO_MAIL);
    const verified = await asRep('mailbox_verify', { credential }, REP);
    assert.equal(verified.body.until, new Date(end).toISOString());
    Date.now = () => end - 1;
    const active = await asRep('status', {}, REP);
    assert.equal(active.body.address, REP_TWO_MAIL);
    assert.equal(active.body.until, verified.body.until);
    const before = google.requests.length;
    for (const instant of [end, end + 1]) {
      Date.now = () => instant;
      assert.equal((await asRep('status', {}, REP)).body.available, false);
      for (const read of READS) assert.equal((await fn(read)).status, 403, read.action);
    }
    assert.equal(google.requests.length, before);
    assert.equal((await asRep('mailbox_setting', {}, REP)).body.selected, REP_TWO_MAIL);
    await asRep('mailbox_reset', {}, REP);
    assert.equal((await asRep('status', {}, REP)).body.address, REP_MAIL);
  } finally { Date.now = realNow; }
});

await check('disabled web client or revoked Workspace access never substitutes a matching Google login', async () => {
  setupChoice();
  const nonce = (await asRep('mailbox_begin', {}, REP)).body.nonce;
  const credential = await proof(nonce, REP_TWO_MAIL);
  assert.equal((await asRep('mailbox_verify', { credential }, REP)).status, 200);
  env.SPONSOR_MAIL_CLIENT_ID = undefined;
  const before = google.requests.length;
  assert.equal((await asRep('status', {}, REP)).body.available, false);
  for (const read of READS) assert.equal((await fn(read)).status, 403, read.action);
  assert.equal(google.requests.length, before);
  env.SPONSOR_MAIL_CLIENT_ID = 'demo-client';
  google.refuseToken = { status: 400, error: 'invalid_grant' };
  assert.equal((await asRep('status', {}, REP)).body.available, false);
  assert.equal((await fn(READS[0])).body.error, 'google-refused');
  assert.ok(google.tokensFor.every((t) => t.sub === REP_TWO_MAIL));
  assert.equal((await asRep('mailbox_setting', {}, REP)).body.selected, REP_TWO_MAIL);
});

await check('revocation during the profile check prevents replacing the existing choice', async () => {
  setupChoice();
  await asRep('mailbox_verify', { credential: await startChoice() });
  const member = table('charity_members').find((m) => m.user_id === OUTSIDE_REP);
  for (const reason of ['membership', 'off', 'domain', 'reset']) {
    const nonce = (await asRep('mailbox_begin')).body.nonce;
    google.onProfile = () => {
      if (reason === 'membership') member.deactivated_at = new Date().toISOString();
      if (reason === 'off') switchRows().push({ user_id: OUTSIDE_REP });
      if (reason === 'domain') table('sponsor_mail_domains').length = 0;
      if (reason === 'reset') table('sponsor_mail_choices').length = 0;
    };
    const result = await asRep('mailbox_verify', { credential: await proof(nonce, REP_TWO_MAIL) });
    assert.equal(result.status, reason === 'reset' || reason === 'domain' ? 400 : 403);
    assert.equal(table('sponsor_mail_choices')[0]?.address, reason === 'reset' ? undefined : REP_MAIL);
    member.deactivated_at = null;
    switchRows().length = 0;
    if (reason === 'domain') setupChoice();
  }
});

await check('reading off cancels pending proof and revoked members cannot access live mail or change saved History', async () => {
  setupChoice();
  await asRep('mailbox_verify', { credential: await startChoice() });
  assert.equal((await save('thread0001', { user: OUTSIDE_REP })).status, 200);
  const history = structuredClone([savedRows(), savedMail()]);
  const pending = await startChoice();
  await asRep('reading', { off: true });
  await asRep('reading', { off: false });
  assert.equal((await asRep('mailbox_verify', { credential: pending })).status, 400);
  const before = google.requests.length;
  for (const user of [OUTSIDE_REP, REP]) {
    table('charity_members').find((m) => m.user_id === user).deactivated_at = new Date().toISOString();
    for (const action of ['status', 'mailbox_begin', 'mailbox_setting', 'mailbox_reset']) {
      assert.equal((await asRep(action, {}, user)).status, 403, action);
    }
    for (const read of READS) assert.equal((await fn(read, { user })).status, 403, read.action);
  }
  assert.equal(google.requests.length, before);
  assert.deepEqual([savedRows(), savedMail()], history);
});

say(`\n${passed} checks passed.`);
