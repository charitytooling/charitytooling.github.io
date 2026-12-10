// End to end, on this machine: the Worker's own code, the official MCP client,
// and a stand-in for Supabase (mock-supabase.mjs). Nothing here touches the
// live project.
//
// The Worker is bundled and served from Node, not from Cloudflare's local
// runtime, so the test needs no particular Node version or Wrangler. Its code
// uses only web-standard APIs, so what runs here is what runs there.
//
//   npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { build } from 'esbuild';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import {
  ADMIN, CHARITY, INVITATION, OTHER_CHARITY, OTHER_SPONSOR, OUTSIDER, PERSON, REP, SECRETS, SPONSOR, SPONSOR_WEST, startMock, tokenFor,
} from './mock-supabase.mjs';

const MOCK_PORT = 58731;
const WORKER_PORT = 58732;
const WORKER = `http://localhost:${WORKER_PORT}`;

let mock;
let server;
let outdir;

async function start() {
  mock = await startMock(MOCK_PORT);
  outdir = await mkdtemp(join(tmpdir(), 'charitytooling-mcp-'));
  const outfile = join(outdir, 'worker.mjs');
  await build({
    entryPoints: [fileURLToPath(new URL('../src/index.ts', import.meta.url))],
    outfile,
    bundle: true,
    format: 'esm',
    platform: 'node',
    logLevel: 'silent',
    banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  });
  const worker = (await import(pathToFileURL(outfile).href)).default;
  const env = { SUPABASE_URL: mock.base, SUPABASE_ANON_KEY: 'test-publishable-key', PUBLIC_URL: WORKER };

  server = http.createServer(async (req, res) => {
    try {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
      const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
      const request = new Request(`${WORKER}${req.url}`, { method: req.method, headers, body: hasBody ? Buffer.concat(chunks) : undefined });
      const response = await worker.fetch(request, env);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      if (response.body) Readable.fromWeb(response.body).pipe(res);
      else res.end();
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end(String(err?.stack ?? err));
    }
  });
  await new Promise((resolve) => server.listen(WORKER_PORT, resolve));
}

async function stop() {
  if (server) {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
  await mock?.close();
  if (outdir) await rm(outdir, { recursive: true, force: true });
}

async function connect(userId) {
  const client = new Client({ name: 'e2e', version: '0.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL(`${WORKER}/mcp`), {
    requestInit: { headers: { Authorization: `Bearer ${tokenFor(userId)}` } },
  });
  await client.connect(transport);
  return client;
}

// The verbs for a rep's daily work. All five only read.
const SPONSOR_VERBS = ['get_sponsor', 'list_donations', 'list_follow_ups', 'list_notes', 'list_sponsors'];

async function call(client, name, args = {}) {
  const result = await client.callTool({ name, arguments: args });
  const text = result.content?.[0]?.text ?? '';
  let data = text;
  try { data = JSON.parse(text); } catch { /* a refusal is plain words */ }
  return { isError: result.isError === true, data, text };
}

test('the Worker, end to end', async (t) => {
  await start();
  try {
  await t.test('a request with no token is told where to sign in', async () => {
    await fetch(`${mock.base}/__reset`);
    const res = await fetch(`${WORKER}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    assert.equal(res.status, 401);
    const challenge = res.headers.get('www-authenticate') ?? '';
    assert.match(challenge, /^Bearer /);
    assert.match(challenge, /resource_metadata="http:\/\/localhost:58732\/\.well-known\/oauth-protected-resource\/mcp"/);

    const meta = await (await fetch(`${WORKER}/.well-known/oauth-protected-resource/mcp`)).json();
    assert.equal(meta.resource, `${WORKER}/mcp`);
    assert.deepEqual(meta.authorization_servers, [`${mock.base}/auth/v1`]);

    // The root address names the version, so a deploy can be told from outside.
    assert.match(await (await fetch(`${WORKER}/`)).text(), /version 0\.2\.0/);
  });

  await t.test('a token that names nobody is refused', async () => {
    await fetch(`${mock.base}/__reset`);
    const res = await fetch(`${WORKER}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${tokenFor('nobody')}` },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    assert.equal(res.status, 401);
  });

  await t.test('the verbs are listed, and none hands out a way in', async () => {
    await fetch(`${mock.base}/__reset`);
    const client = await connect(ADMIN);
    const { tools } = await client.listTools();
    const names = tools.map((t) => t.name).sort();
    assert.deepEqual(names, [
      'change_member_role', 'create_charity', 'decide_access_request', 'find_sponsors', 'find_user', 'get_charity', 'get_sponsor',
      'invite_user', 'list_access_requests', 'list_charities', 'list_donations', 'list_follow_ups', 'list_invitations', 'list_members',
      'list_notes', 'list_sponsors', 'remove_member', 'revoke_invitation', 'set_account_suspended', 'set_member_active',
      'update_charity_facts', 'update_charity_settings', 'whoami',
    ]);
    for (const t of tools) assert.ok(t.description && t.description.length > 40, `${t.name} has a description`);
    // The verbs for a rep's daily work only read, and say so to the agent's client.
    for (const name of SPONSOR_VERBS) assert.equal(tools.find((t) => t.name === name).annotations?.readOnlyHint, true, `${name} is marked read-only`);
    await client.close();
  });

  await t.test('an admin reads and changes their charity', async () => {
    await fetch(`${mock.base}/__reset`);
    const client = await connect(ADMIN);

    const me = await call(client, 'whoami');
    assert.equal(me.data.email, 'admin@example.test');
    assert.deepEqual(me.data.memberships.map((m) => [m.charity_name, m.role]), [['Example Food Bank', 'admin']]);

    const members = await call(client, 'list_members', { charity_id: CHARITY });
    assert.equal(members.data.members.length, 2);

    const found = await call(client, 'find_user', { query: 'REX' });
    assert.equal(found.data.users[0].user_id, REP);
    assert.equal(found.data.users[0].memberships[0].role, 'rep');

    const saved = await call(client, 'update_charity_facts', { charity_id: CHARITY, fact_what_we_do: '  We feed people.  ', fact_people_helped: '' });
    assert.equal(saved.isError, false);
    assert.deepEqual(saved.data.changed, { fact_what_we_do: { from: null, to: 'We feed people.' } });

    const settings = await call(client, 'update_charity_settings', { charity_id: CHARITY, city: 'Dallas', default_tz: 'Not/AZone' });
    assert.equal(settings.isError, true);
    assert.match(settings.text, /not a time zone/);

    const promoted = await call(client, 'change_member_role', { charity_id: CHARITY, user_id: REP, role: 'admin' });
    assert.equal(promoted.data.member.role, 'admin');

    const self = await call(client, 'remove_member', { charity_id: CHARITY, user_id: ADMIN });
    assert.equal(self.isError, true);
    assert.match(self.text, /your own account/);

    await client.close();
  });

  await t.test('an invitation goes out, and its join code never reaches the agent', async () => {
    await fetch(`${mock.base}/__reset`);
    const client = await connect(ADMIN);

    const invited = await call(client, 'invite_user', { charity_id: CHARITY, email: 'Someone@Example.test', role: 'rep' });
    assert.equal(invited.isError, false);
    assert.equal(invited.data.invited, 'someone@example.test');
    assert.equal(invited.data.emailed, true);
    assert.equal(invited.data.added, false);
    assert.doesNotMatch(invited.text, /EXAM-9999/);

    const pending = await call(client, 'list_invitations', { charity_id: CHARITY });
    assert.equal(pending.data.invitations.length, 1);
    assert.doesNotMatch(pending.text, /EXAM-1234/);

    const revoked = await call(client, 'revoke_invitation', { charity_id: CHARITY, invitation_id: INVITATION });
    assert.equal(revoked.data.revoked.email, 'new@example.test');
    assert.doesNotMatch(revoked.text, /EXAM-1234/);

    const state = await (await fetch(`${mock.base}/__state`)).json();
    assert.deepEqual(state.functionCalls, [{ name: 'invite-user', body: { email: 'someone@example.test', charity_id: CHARITY, role: 'rep' }, by: ADMIN }]);

    // An address that already signs in is put in at once, and the agent is
    // not told an email went out.
    const added = await call(client, 'invite_user', { charity_id: CHARITY, email: 'rep@example.test', role: 'rep' });
    assert.equal(added.isError, false);
    assert.equal(added.data.added, true);
    assert.equal(added.data.emailed, false);
    assert.match(added.data.note, /No email was sent/);
    await client.close();
  });

  await t.test('a rep is held to what a rep may do', async () => {
    await fetch(`${mock.base}/__reset`);
    const client = await connect(REP);

    const members = await call(client, 'list_members', { charity_id: CHARITY });
    assert.deepEqual(members.data.members, []);

    const saved = await call(client, 'update_charity_settings', { charity_id: CHARITY, city: 'Dallas' });
    assert.equal(saved.isError, true);
    assert.match(saved.text, /Nothing was changed/);

    const invited = await call(client, 'invite_user', { charity_id: CHARITY, email: 'x@example.test', role: 'admin' });
    assert.equal(invited.isError, true);
    assert.match(invited.text, /not allowed/);

    const promoted = await call(client, 'change_member_role', { charity_id: CHARITY, user_id: ADMIN, role: 'rep' });
    assert.equal(promoted.isError, true);

    const created = await call(client, 'create_charity', { name: 'Another Charity' });
    assert.equal(created.isError, true);
    assert.match(created.text, /not allowed/);

    const suspended = await call(client, 'set_account_suspended', { user_id: ADMIN, suspended: true });
    assert.equal(suspended.isError, true);
    assert.match(suspended.text, /not allowed/);

    const state = await (await fetch(`${mock.base}/__state`)).json();
    assert.equal(state.charities[0].city, 'Austin');
    assert.equal(state.members.find((m) => m.user_id === ADMIN).role, 'admin');
    await client.close();
  });

  await t.test('a rep reads their charity\'s sponsors, by filter and one at a time', async () => {
    await fetch(`${mock.base}/__reset`);
    const client = await connect(REP);

    const all = await call(client, 'list_sponsors', { charity_id: CHARITY });
    assert.equal(all.data.total, 2);
    assert.deepEqual(all.data.sponsors.map((s) => s.display_name), ['Lone Star Giving Fund', 'Pacific Donor Trust']);
    assert.deepEqual(Object.keys(all.data.sponsors[0]), ['id', 'display_name', 'city', 'state', 'website', 'tags', 'fit', 'last_contacted_at', 'archived_at']);

    const texas = await call(client, 'list_sponsors', { charity_id: CHARITY, state: 'tx' });
    assert.deepEqual(texas.data.sponsors.map((s) => s.id), [SPONSOR]);
    const tagged = await call(client, 'list_sponsors', { charity_id: CHARITY, tag: 'National' });
    assert.deepEqual(tagged.data.sponsors.map((s) => s.id), [SPONSOR]);
    // A tag with a comma in it is one tag, not two.
    const comma = await call(client, 'list_sponsors', { charity_id: CHARITY, tag: 'Faith, family' });
    assert.deepEqual(comma.data.sponsors.map((s) => s.id), [SPONSOR]);
    const unjudged = await call(client, 'list_sponsors', { charity_id: CHARITY, fit: 'not_judged' });
    assert.deepEqual(unjudged.data.sponsors.map((s) => s.id), [SPONSOR_WEST]);
    const named = await call(client, 'list_sponsors', { charity_id: CHARITY, query: 'donor', fit: 'fit' });
    assert.equal(named.data.total, 0);
    assert.match(named.data.note, /No sponsor matched/);
    const withArchived = await call(client, 'list_sponsors', { charity_id: CHARITY, include_archived: true });
    assert.equal(withArchived.data.total, 3);

    const page = await call(client, 'list_sponsors', { charity_id: CHARITY, limit: 1 });
    assert.equal(page.data.total, 2);
    assert.equal(page.data.sponsors.length, 1);
    assert.match(page.data.note, /offset 1/);
    const next = await call(client, 'list_sponsors', { charity_id: CHARITY, limit: 1, offset: 1 });
    assert.deepEqual(next.data.sponsors.map((s) => s.id), [SPONSOR_WEST]);
    assert.equal(next.data.note, undefined);

    const one = await call(client, 'get_sponsor', { sponsor_id: SPONSOR });
    assert.equal(one.isError, false);
    assert.equal(one.data.display_name, 'Lone Star Giving Fund');
    assert.equal(one.data.charity_name, 'Example Food Bank');
    assert.equal(one.data.fit, 'fit');
    assert.equal(one.data.giving_total_cents, 150000);
    assert.deepEqual(one.data.people, [
      { id: PERSON, name: 'Grace Grant', title: 'Program officer', email: 'grace@lonestar.example.test', phone: '555-0101', note: null, is_primary: true },
    ]);
    // An archived extra field is not shown.
    assert.deepEqual(one.data.extra_fields, [{ label: 'Grant cycle', kind: 'text', value: 'Spring' }]);
    assert.equal(one.data.open_follow_ups.length, 1);
    assert.equal(one.data.open_follow_ups[0].reason, 'Send the one-pager');
    assert.equal(one.data.open_follow_ups[0].due_time, '14:30:00');
    assert.deepEqual(one.data.open_follow_ups[0].with_person, { id: PERSON, name: 'Grace Grant', title: 'Program officer' });
    assert.deepEqual(one.data.locked_in, { rep: { user_id: REP, full_name: 'Rex Rep', email: 'rep@example.test' }, since: '2026-12-01T15:00:00Z' });

    const quiet = await call(client, 'get_sponsor', { sponsor_id: SPONSOR_WEST });
    assert.deepEqual(quiet.data.people, []);
    assert.equal(quiet.data.locked_in, null);
    await client.close();
  });

  await t.test('a rep reads a sponsor\'s notes and donations, and their own follow-ups', async () => {
    await fetch(`${mock.base}/__reset`);
    const client = await connect(REP);

    const notes = await call(client, 'list_notes', { sponsor_id: SPONSOR });
    assert.equal(notes.isError, false);
    assert.deepEqual(notes.data.sponsor, { id: SPONSOR, display_name: 'Lone Star Giving Fund' });
    assert.equal(notes.data.total, 2);
    assert.deepEqual(notes.data.notes.map((n) => [n.kind, n.written_by.full_name]), [['call', 'Rex Rep'], ['research', 'Ada Admin']]);
    assert.deepEqual(notes.data.notes[0].with_person, { id: PERSON, name: 'Grace Grant', title: 'Program officer' });
    assert.equal(notes.data.notes[1].with_person, null);
    const newest = await call(client, 'list_notes', { sponsor_id: SPONSOR, limit: 1 });
    assert.equal(newest.data.notes.length, 1);
    assert.match(newest.data.note, /2 notes in all/);

    // Left alone: the rep's own, and the one that belongs to nobody.
    const mine = await call(client, 'list_follow_ups', { charity_id: CHARITY });
    assert.match(mine.data.today, /^\d{4}-\d{2}-\d{2}$/);
    assert.deepEqual(mine.data.whose, { user_id: REP, and_unassigned: true });
    assert.deepEqual(mine.data.follow_ups.map((f) => f.id), ['fu-1', 'fu-2']);
    assert.ok(mine.data.follow_ups[0].days_overdue > 300, 'the January follow-up is overdue');
    assert.equal(mine.data.follow_ups[1].days_overdue, 0);
    assert.deepEqual(mine.data.follow_ups[0].sponsor, { id: SPONSOR, display_name: 'Lone Star Giving Fund' });
    assert.equal(mine.data.follow_ups[0].assigned_to.full_name, 'Rex Rep');
    assert.equal(mine.data.follow_ups[1].assigned_to, null);
    assert.equal(mine.data.follow_ups[1].status, 'snoozed');

    const onlyMine = await call(client, 'list_follow_ups', { charity_id: CHARITY, include_unassigned: false });
    assert.deepEqual(onlyMine.data.follow_ups.map((f) => f.id), ['fu-1']);
    const admins = await call(client, 'list_follow_ups', { charity_id: CHARITY, user_id: ADMIN, include_unassigned: false });
    assert.deepEqual(admins.data.follow_ups.map((f) => f.id), ['fu-3']);
    // Everyone's: the three still to do, and not the one that is done.
    const everyone = await call(client, 'list_follow_ups', { charity_id: CHARITY, everyone: true });
    assert.equal(everyone.data.whose, 'everyone');
    assert.deepEqual(everyone.data.follow_ups.map((f) => f.id), ['fu-1', 'fu-2', 'fu-3']);

    const gifts = await call(client, 'list_donations', { sponsor_id: SPONSOR });
    assert.equal(gifts.isError, false);
    assert.equal(gifts.data.count, 2);
    assert.deepEqual(gifts.data.totals, [{ currency: 'usd', amount_cents: 150000, amount: '$1,500.00' }]);
    assert.deepEqual(gifts.data.donations.map((g) => [g.id, g.amount, g.method]), [['gift-2', '$500.00', 'card'], ['gift-1', '$1,000.00', 'check']]);
    // Exactly these, and so no Stripe id and no path to the receipt file.
    assert.deepEqual(Object.keys(gifts.data.donations[0]), [
      'id', 'amount_cents', 'amount', 'currency', 'method', 'received_date', 'reference', 'notes', 'receipt_number', 'receipt_sent_at', 'recorded_at',
    ]);
    // A check number a rep typed stays; Stripe's id for a card gift does not.
    assert.equal(gifts.data.donations[1].reference, 'CHK-1001');
    assert.equal(gifts.data.donations[0].reference, null);
    await client.close();
  });

  await t.test('another charity\'s member sees none of it', async () => {
    await fetch(`${mock.base}/__reset`);
    const client = await connect(OUTSIDER);

    const listed = await call(client, 'list_sponsors', { charity_id: CHARITY });
    assert.equal(listed.data.total, 0);
    assert.deepEqual(listed.data.sponsors, []);
    const found = await call(client, 'find_sponsors', { charity_id: CHARITY, query: 'Lone' });
    assert.deepEqual(found.data.sponsors, []);

    for (const verb of ['get_sponsor', 'list_notes', 'list_donations']) {
      const refused = await call(client, verb, { sponsor_id: SPONSOR });
      assert.equal(refused.isError, true, `${verb} is refused`);
      assert.match(refused.text, /No such sponsor, or your account cannot see it/);
      assert.doesNotMatch(refused.text, /Lone Star/);
    }

    const followUps = await call(client, 'list_follow_ups', { charity_id: CHARITY, everyone: true });
    assert.equal(followUps.data.total, 0);
    assert.deepEqual(followUps.data.follow_ups, []);
    // Naming a person of the other charity gets nothing of theirs either.
    const theirs = await call(client, 'list_follow_ups', { charity_id: CHARITY, user_id: REP });
    assert.deepEqual(theirs.data.follow_ups, []);

    // Their own charity answers as usual.
    const own = await call(client, 'list_sponsors', { charity_id: OTHER_CHARITY });
    assert.deepEqual(own.data.sponsors.map((s) => s.id), [OTHER_SPONSOR]);
    const ownNotes = await call(client, 'list_notes', { sponsor_id: OTHER_SPONSOR });
    assert.equal(ownNotes.data.total, 1);
    await client.close();
  });

  await t.test('the reading verbs change nothing and hand out no bank details, Stripe ids or join codes', async () => {
    await fetch(`${mock.base}/__reset`);
    const before = await (await fetch(`${mock.base}/__state`)).json();
    // An admin, who can see the most.
    const client = await connect(ADMIN);
    const answers = [
      await call(client, 'list_sponsors', { charity_id: CHARITY, include_archived: true }),
      await call(client, 'get_sponsor', { sponsor_id: SPONSOR }),
      await call(client, 'list_notes', { sponsor_id: SPONSOR }),
      await call(client, 'list_follow_ups', { charity_id: CHARITY, everyone: true }),
      await call(client, 'list_donations', { sponsor_id: SPONSOR }),
    ];
    for (const a of answers) {
      assert.equal(a.isError, false);
      for (const [what, secret] of Object.entries(SECRETS)) assert.ok(!a.text.includes(secret), `no ${what} in an answer`);
      assert.doesNotMatch(a.text, /stripe|routing|account_number|receipt_storage_path|join_code/i);
    }

    const after = await (await fetch(`${mock.base}/__state`)).json();
    // The columns that hold those were never asked for, of any table.
    const asked = new Set(after.reads.flatMap((r) => r.columns));
    for (const column of ['*', 'stripe_payment_intent_id', 'receipt_storage_path', 'stripe_account_id', 'ach_routing_number', 'ach_account_number', 'code']) {
      assert.ok(!asked.has(column), `${column} was never asked for`);
    }
    assert.ok(!after.reads.some((r) => r.table === 'join_codes' || r.table === 'invitations'), 'no join code table was read');
    // And nothing was written.
    assert.deepEqual({ ...after, reads: [] }, { ...before, reads: [] });
    await client.close();
  });

  await t.test('a database without the newer columns still answers', async () => {
    await fetch(`${mock.base}/__reset`);
    await fetch(`${mock.base}/__without?table=follow_ups&column=due_time`);
    await fetch(`${mock.base}/__without?table=customers&column=fit_scope`);
    await fetch(`${mock.base}/__without?table=customer_contacts&column=title`);
    const client = await connect(REP);
    const one = await call(client, 'get_sponsor', { sponsor_id: SPONSOR });
    assert.equal(one.isError, false);
    assert.equal(one.data.display_name, 'Lone Star Giving Fund');
    assert.equal(one.data.fit_scope, undefined);
    assert.equal(one.data.people[0].title, null);
    assert.equal(one.data.open_follow_ups[0].due_time, null);
    assert.equal(one.data.open_follow_ups[0].reason, 'Send the one-pager');
    await client.close();
  });
  } finally {
    await stop();
  }
});
