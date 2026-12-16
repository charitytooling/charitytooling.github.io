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
  ADMIN, CHARITY, INVITATION, LONER, OTHER_CHARITY, OTHER_SPONSOR, OUTSIDER, PERSON, REP, SECRETS, SPONSOR, SPONSOR_ARCHIVED, SPONSOR_WEST, SUPER, startMock, tokenFor,
} from './mock-supabase.mjs';

const MOCK_PORT = 58731;
const WORKER_PORT = 58732;
const WORKER = `http://localhost:${WORKER_PORT}`;

let mock;
let server;
let outdir;
// The Worker's settings. REP_WORK_WRITES is switched by one test, to see both answers.
let env;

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
  env = { SUPABASE_URL: mock.base, SUPABASE_ANON_KEY: 'test-publishable-key', PUBLIC_URL: WORKER, REP_WORK_WRITES: 'on' };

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
  await new Promise((resolve) => server.listen(WORKER_PORT, 'localhost', resolve));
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

// Follow-ups in the stand-in: the rep's own, one that belongs to nobody, the admin's.
const FU_REPS = '66666666-6666-4666-8666-666666666661';
const FU_NOBODYS = '66666666-6666-4666-8666-666666666662';
const FU_ADMINS = '66666666-6666-4666-8666-666666666663';

// The verbs for a rep's daily work that only read.
const SPONSOR_VERBS = ['get_sponsor', 'list_donations', 'list_follow_ups', 'list_notes', 'list_sponsors'];

async function call(client, name, args = {}) {
  const result = await client.callTool({ name, arguments: args });
  const text = result.content?.[0]?.text ?? '';
  let data = text;
  try { data = JSON.parse(text); } catch { /* a refusal is plain words */ }
  return { isError: result.isError === true, data, text };
}

test('the Worker, end to end', async (t) => {
  // If the Worker cannot be built, say so and stop: a stand-in left listening
  // would keep this process alive for ever.
  try {
    await start();
  } catch (err) {
    await stop();
    throw err;
  }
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
    assert.match(await (await fetch(`${WORKER}/`)).text(), /version 0\.5\.0\. Notes and follow-ups: read and write\./);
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
      'add_follow_up', 'add_member', 'add_note', 'add_user', 'change_member_role', 'claim_research', 'complete_follow_up', 'create_charity', 'decide_access_request', 'find_sponsors',
      'find_user', 'finish_research', 'get_charity', 'get_sponsor', 'invite_user', 'list_access_requests', 'list_charities', 'list_donations', 'list_follow_ups',
      'list_invitations', 'list_members', 'list_notes', 'list_sponsors', 'remove_member', 'research_status', 'revoke_invitation', 'set_account_suspended',
      'set_member_active', 'update_charity_facts', 'update_charity_settings', 'whoami',
    ]);
    // Exactly these write. So nothing records a gift, sends a sponsor an email,
    // places a call, or deletes or archives a sponsor, a note or a follow-up.
    assert.deepEqual(tools.filter((t) => t.annotations?.readOnlyHint !== true).map((t) => t.name).sort(), [
      'add_follow_up', 'add_member', 'add_note', 'add_user', 'change_member_role', 'claim_research', 'complete_follow_up', 'create_charity', 'decide_access_request', 'finish_research', 'invite_user',
      'remove_member', 'revoke_invitation', 'set_account_suspended', 'set_member_active', 'update_charity_facts', 'update_charity_settings',
    ]);
    for (const t of tools) assert.ok(t.description && t.description.length > 40, `${t.name} has a description`);
    // The verbs for a rep's daily work only read, and say so to the agent's client.
    for (const name of SPONSOR_VERBS) assert.equal(tools.find((t) => t.name === name).annotations?.readOnlyHint, true, `${name} is marked read-only`);
    await client.close();
  });

  await t.test('research reservations use the member client and only return suggestions', async () => {
    const client = await connect(REP);
    const team = { charity_id: CHARITY };
    assert.equal((await call(client, 'research_status', team)).data.daily, 10);
    assert.equal((await call(client, 'claim_research', { charity_id: OTHER_CHARITY })).isError, true);
    const { ticket } = (await call(client, 'claim_research', team)).data;
    assert.equal(ticket, SPONSOR);
    const result = await call(client, 'finish_research', { ticket, outcome: 'found', name: 'Maya Lee',
      title: 'Grants Director', email: 'maya@example.test', source_url: 'https://example.test/team',
      evidence: 'Maya Lee, Grants Director, maya@example.test' });
    assert.deepEqual(result.data, { outcome: 'found', pending_review: true });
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

    // The one that was waiting and the one just made, and neither one's code.
    const pending = await call(client, 'list_invitations', { charity_id: CHARITY });
    assert.equal(pending.data.invitations.length, 2);
    assert.doesNotMatch(pending.text, /EXAM-1234|EXAM-9999/);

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

  await t.test('a super admin puts an account that exists straight into a charity, and nobody is emailed', async () => {
    await fetch(`${mock.base}/__reset`);
    const client = await connect(SUPER);

    // The account is found though it is in no charity.
    const found = await call(client, 'find_user', { query: 'loner' });
    assert.deepEqual(found.data.users.map((u) => [u.user_id, u.memberships.length]), [[LONER, 0]]);

    const added = await call(client, 'add_member', { charity_id: CHARITY, user_id: LONER, role: 'rep' });
    assert.equal(added.isError, false, added.text);
    assert.equal(added.data.member.role, 'rep');
    assert.equal(added.data.member.user_id, LONER);
    assert.deepEqual(added.data.person, { email: 'loner@example.test', full_name: 'Lou Loner' });
    assert.deepEqual(added.data.changed, { added: true });
    assert.equal(added.data.emailed, false);
    assert.match(added.data.note, /Nothing was emailed/);

    let state = await (await fetch(`${mock.base}/__state`)).json();
    const row = state.members.find((m) => m.user_id === LONER);
    // Written as Admin, Users writes it: by the signed-in person, joined now, in one charity only.
    assert.equal(row.charity_id, CHARITY);
    assert.equal(row.invited_by, SUPER);
    assert.ok(row.accepted_at && row.invited_at, 'joined now, so the Members screen lists them');
    assert.equal(row.deactivated_at, null);
    assert.equal(state.members.filter((m) => m.user_id === LONER).length, 1);
    assert.deepEqual(state.functionCalls, [], 'no function, so no email');

    // A second time changes nothing, and does not change the role either.
    const again = await call(client, 'add_member', { charity_id: CHARITY, user_id: LONER, role: 'admin' });
    assert.equal(again.isError, false);
    assert.deepEqual(again.data.changed, {});
    assert.match(again.data.note, /Already a member as rep\. Nothing was changed\./);

    // A member who was turned off is not let back in by this verb.
    await call(client, 'set_member_active', { charity_id: CHARITY, user_id: LONER, active: false });
    const off = await call(client, 'add_member', { charity_id: CHARITY, user_id: LONER, role: 'rep' });
    assert.match(off.data.note, /turned off\. set_member_active lets them back in\. Nothing was changed\./);
    state = await (await fetch(`${mock.base}/__state`)).json();
    assert.ok(state.members.find((m) => m.user_id === LONER).deactivated_at, 'still turned off');
    assert.equal(state.members.find((m) => m.user_id === LONER).role, 'rep');

    const self = await call(client, 'add_member', { charity_id: CHARITY, user_id: SUPER, role: 'admin' });
    assert.equal(self.isError, true);
    assert.match(self.text, /your own account/);

    const nobody = await call(client, 'add_member', { charity_id: CHARITY, user_id: '12121212-1212-4212-8212-121212121212', role: 'rep' });
    assert.equal(nobody.isError, true);
    assert.match(nobody.text, /No such account/);
    await client.close();
  });

  await t.test('add_member is held to who the person can see and where they are an admin', async () => {
    await fetch(`${mock.base}/__reset`);
    const before = await (await fetch(`${mock.base}/__state`)).json();

    // A charity's admin cannot see an account outside their charities, so cannot name it.
    const admin = await connect(ADMIN);
    const unseen = await call(admin, 'add_member', { charity_id: CHARITY, user_id: LONER, role: 'rep' });
    assert.equal(unseen.isError, true);
    assert.match(unseen.text, /No such account, or your account cannot see it\..*invite_user/);
    // And cannot put someone they do see into a charity they do not run.
    const elsewhere = await call(admin, 'add_member', { charity_id: OTHER_CHARITY, user_id: REP, role: 'admin' });
    assert.equal(elsewhere.isError, true);
    assert.match(elsewhere.text, /not allowed/);
    await admin.close();

    // The other charity's admin cannot put themself, or anyone, into this one.
    const outsider = await connect(OUTSIDER);
    const self = await call(outsider, 'add_member', { charity_id: CHARITY, user_id: OUTSIDER, role: 'admin' });
    assert.equal(self.isError, true);
    const other = await call(outsider, 'add_member', { charity_id: CHARITY, user_id: REP, role: 'admin' });
    assert.equal(other.isError, true);
    await outsider.close();

    // A rep adds nobody anywhere.
    const rep = await connect(REP);
    const byRep = await call(rep, 'add_user', { email: 'friend@example.test', charity_ids: [CHARITY], role: 'admin' });
    assert.equal(byRep.isError, true);
    assert.match(byRep.text, /not added to any charity: your account is not allowed/);
    await rep.close();

    const after = await (await fetch(`${mock.base}/__state`)).json();
    assert.deepEqual(after.members, before.members);
    assert.deepEqual(after.invitations, before.invitations);
    assert.deepEqual(after.profiles, before.profiles);
  });

  await t.test('a person is added to several charities at once, and no join code reaches the agent', async () => {
    await fetch(`${mock.base}/__reset`);
    const client = await connect(SUPER);
    const codes = /EXAM-9999|EXAM-7777|EXAM-1234/;

    // A new address: one email, for the first charity, and a place in each.
    const fresh = await call(client, 'add_user', { email: 'New.Person@Example.test', charity_ids: [CHARITY, OTHER_CHARITY, CHARITY], role: 'rep' });
    assert.equal(fresh.isError, false, fresh.text);
    assert.equal(fresh.data.email, 'new.person@example.test');
    assert.equal(fresh.data.account, 'invited');
    assert.equal(fresh.data.emailed, true);
    assert.deepEqual(fresh.data.charities, [{ charity_id: CHARITY, outcome: 'invited' }, { charity_id: OTHER_CHARITY, outcome: 'invited' }]);
    assert.match(fresh.data.note, /One invitation email/);
    assert.doesNotMatch(fresh.text, codes);

    let state = await (await fetch(`${mock.base}/__state`)).json();
    assert.deepEqual(state.functionCalls, [{ name: 'invite-user', body: { email: 'new.person@example.test', charity_id: CHARITY, role: 'rep' }, by: SUPER }], 'one email, not one for each charity');
    const account = state.profiles.find((p) => p.email === 'new.person@example.test');
    const theirs = state.members.filter((m) => m.user_id === account.id);
    assert.deepEqual(theirs.map((m) => [m.charity_id, m.role, m.accepted_at]), [[CHARITY, 'rep', null], [OTHER_CHARITY, 'rep', null]], 'in both, to show at the first sign-in');
    // Each charity's own admin page lists the person as waiting.
    assert.deepEqual(state.invitations.filter((i) => i.email === 'new.person@example.test').map((i) => i.charity_id), [CHARITY, OTHER_CHARITY]);

    // An account that already signs in: in each at once, and no email.
    const known = await call(client, 'add_user', { email: 'loner@example.test', charity_ids: [CHARITY, OTHER_CHARITY], role: 'admin' });
    assert.equal(known.data.account, 'already signs in');
    assert.equal(known.data.emailed, false);
    assert.deepEqual(known.data.charities, [{ charity_id: CHARITY, outcome: 'added' }, { charity_id: OTHER_CHARITY, outcome: 'added' }]);
    assert.match(known.data.note, /nothing was emailed/);
    assert.doesNotMatch(known.text, codes);
    state = await (await fetch(`${mock.base}/__state`)).json();
    const loners = state.members.filter((m) => m.user_id === LONER);
    assert.equal(loners.length, 2);
    assert.ok(loners.every((m) => m.role === 'admin' && m.accepted_at && m.invited_by === SUPER));
    assert.equal(state.invitations.filter((i) => i.email === 'loner@example.test').length, 0, 'no waiting line for a person who is already in');

    // Asked again: a membership that is there is said to be there, and left.
    const repeat = await call(client, 'add_user', { email: 'loner@example.test', charity_ids: [OTHER_CHARITY, CHARITY], role: 'rep' });
    assert.equal(repeat.data.charities[0].outcome, 'added');
    assert.equal(repeat.data.charities[1].outcome, 'already_member');
    assert.match(repeat.data.charities[1].note, /Already a member as admin\. Left as it is\./);
    await client.close();

    // A charity's admin gets the charity they run and is refused the other, and is told which.
    const admin = await connect(ADMIN);
    const partial = await call(admin, 'add_user', { email: 'helper@example.test', charity_ids: [CHARITY, OTHER_CHARITY], role: 'rep' });
    assert.equal(partial.isError, false);
    assert.equal(partial.data.charities[0].outcome, 'invited');
    assert.equal(partial.data.charities[1].outcome, 'failed');
    assert.match(partial.data.charities[1].note, /not allowed/);
    assert.match(partial.data.note, /1 of 2 charities failed/);
    state = await (await fetch(`${mock.base}/__state`)).json();
    const helper = state.profiles.find((p) => p.email === 'helper@example.test');
    assert.deepEqual(state.members.filter((m) => m.user_id === helper.id).map((m) => m.charity_id), [CHARITY]);

    // Their own address is refused before anything is sent.
    const calls = state.functionCalls.length;
    const self = await call(admin, 'add_user', { email: 'Admin@Example.test', charity_ids: [CHARITY], role: 'rep' });
    assert.equal(self.isError, true);
    assert.match(self.text, /your own account/);
    state = await (await fetch(`${mock.base}/__state`)).json();
    assert.equal(state.functionCalls.length, calls);
    await admin.close();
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
    assert.deepEqual(all.data.sponsors.map((s) => s.display_name), ['Lone Star Giving Fund', 'Pacific Donor Trust, Inc. (West)']);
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

    // A name typed whole, comma and parentheses included, finds its sponsor.
    // On the live site on 2026-12-13 such a search found nothing.
    for (const verb of ['list_sponsors', 'find_sponsors']) {
      const whole = await call(client, verb, { charity_id: CHARITY, query: 'Pacific Donor Trust, Inc. (West)' });
      assert.deepEqual(whole.data.sponsors.map((s) => s.id), [SPONSOR_WEST], `${verb} with a comma`);
      const part = await call(client, verb, { charity_id: CHARITY, query: 'Trust, Inc' });
      assert.deepEqual(part.data.sponsors.map((s) => s.id), [SPONSOR_WEST], `${verb} with part of the name`);
      // What a person types is never a wildcard for a run of characters.
      for (const query of ['Pac%West', 'Pac*West', 'Pacific__Trust']) {
        const none = await call(client, verb, { charity_id: CHARITY, query });
        assert.deepEqual(none.data.sponsors, [], `${verb} with ${query}`);
      }
    }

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
    // Added up from the gifts, as the sponsor's page does: the column of that
    // name holds 0 in the stand-in, as it does on the live database.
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
    assert.equal(quiet.data.giving_total_cents, 0);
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
    assert.deepEqual(mine.data.follow_ups.map((f) => f.id), [FU_REPS, FU_NOBODYS]);
    assert.ok(mine.data.follow_ups[0].days_overdue > 300, 'the January follow-up is overdue');
    assert.equal(mine.data.follow_ups[1].days_overdue, 0);
    assert.deepEqual(mine.data.follow_ups[0].sponsor, { id: SPONSOR, display_name: 'Lone Star Giving Fund' });
    assert.equal(mine.data.follow_ups[0].assigned_to.full_name, 'Rex Rep');
    assert.equal(mine.data.follow_ups[1].assigned_to, null);
    assert.equal(mine.data.follow_ups[1].status, 'snoozed');

    const onlyMine = await call(client, 'list_follow_ups', { charity_id: CHARITY, include_unassigned: false });
    assert.deepEqual(onlyMine.data.follow_ups.map((f) => f.id), [FU_REPS]);
    const admins = await call(client, 'list_follow_ups', { charity_id: CHARITY, user_id: ADMIN, include_unassigned: false });
    assert.deepEqual(admins.data.follow_ups.map((f) => f.id), [FU_ADMINS]);
    // Everyone's: the three still to do, and not the one that is done.
    const everyone = await call(client, 'list_follow_ups', { charity_id: CHARITY, everyone: true });
    assert.equal(everyone.data.whose, 'everyone');
    assert.deepEqual(everyone.data.follow_ups.map((f) => f.id), [FU_REPS, FU_NOBODYS, FU_ADMINS]);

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

  await t.test('with the switch off, the three writing verbs are not offered', async () => {
    await fetch(`${mock.base}/__reset`);
    const before = await (await fetch(`${mock.base}/__state`)).json();
    for (const setting of ['off', undefined, 'yes', 'ON']) {
      env.REP_WORK_WRITES = setting;
      try {
        assert.match(await (await fetch(`${WORKER}/`)).text(), /Notes and follow-ups: read only\./);
        const client = await connect(REP);
        const { tools } = await client.listTools();
        const names = tools.map((t) => t.name);
        assert.equal(names.length, 26);
        for (const name of ['add_note', 'add_follow_up', 'complete_follow_up', 'claim_research', 'finish_research']) assert.ok(!names.includes(name), `${name} is not offered when the switch is ${setting}`);
        assert.ok(names.includes('list_notes') && names.includes('list_follow_ups'), 'the reading verbs stay');
        assert.doesNotMatch(client.getInstructions() ?? '', /add_note/);
        // Asked for by name anyway, it is not there to run.
        const tried = await client.callTool({ name: 'add_note', arguments: { sponsor_id: SPONSOR, kind: 'other', body: 'x' } }).catch((err) => ({ isError: true, content: [{ text: String(err?.message ?? err) }] }));
        assert.equal(tried.isError, true);
        await client.close();
      } finally {
        env.REP_WORK_WRITES = 'on';
      }
    }
    const after = await (await fetch(`${mock.base}/__state`)).json();
    assert.deepEqual({ ...after, reads: [] }, { ...before, reads: [] });
  });

  await t.test('a rep\'s agent adds a note, and the note says an agent wrote it', async () => {
    await fetch(`${mock.base}/__reset`);
    const client = await connect(REP);

    // Research: words only. Nobody is marked as contacted and nobody is locked in.
    const research = await call(client, 'add_note', { sponsor_id: SPONSOR_WEST, kind: 'research', body: '  Their site lists a spring grant cycle.  ' });
    assert.equal(research.isError, false);
    assert.equal(research.data.added.body, 'Written by an agent.\nTheir site lists a spring grant cycle.');
    assert.equal(research.data.added.kind, 'research');
    assert.deepEqual(research.data.changed, {});
    assert.deepEqual(research.data.sponsor, { id: SPONSOR_WEST, display_name: 'Pacific Donor Trust, Inc. (West)' });
    assert.doesNotMatch(research.data.note, /locked in/);

    let state = await (await fetch(`${mock.base}/__state`)).json();
    const saved = state.notes.find((n) => n.id === research.data.added.id);
    assert.equal(saved.created_by, REP);
    assert.equal(saved.charity_id, CHARITY);
    assert.equal(state.customers.find((c) => c.id === SPONSOR_WEST).last_contacted_at, null);
    assert.equal(state.approaches.length, 1);

    // A call: the sponsor is marked as contacted, and the rep is locked in on it.
    const spoke = await call(client, 'add_note', { sponsor_id: SPONSOR_WEST, kind: 'call', body: 'Left a voicemail.' });
    assert.equal(spoke.isError, false);
    assert.match(spoke.data.added.body, /^Written by an agent\.\nLeft a voicemail\.$/);
    assert.equal(spoke.data.changed.last_contacted_at.from, null);
    assert.match(spoke.data.changed.last_contacted_at.to, /^\d{4}-\d{2}-\d{2}T/);
    assert.equal(spoke.data.changed.locked_in.to.rep_user_id, REP);
    assert.match(spoke.data.note, /locked in on this sponsor/);

    // On a sponsor the rep already holds, a call with one of its people opens nothing new.
    const again = await call(client, 'add_note', { sponsor_id: SPONSOR, kind: 'call', body: 'Grace has the one-pager.', person_id: PERSON });
    assert.deepEqual(again.data.added.with_person, { id: PERSON, name: 'Grace Grant', title: 'Program officer' });
    assert.equal(again.data.changed.locked_in, undefined);
    assert.equal(again.data.changed.last_contacted_at.from, '2026-12-01T15:00:00Z');

    state = await (await fetch(`${mock.base}/__state`)).json();
    assert.equal(state.approaches.length, 2);
    assert.equal(state.notes.length, 6);
    // Every note written from here opens with the line.
    for (const n of state.notes.filter((x) => x.id.startsWith('note-new-'))) assert.ok(n.body.startsWith('Written by an agent.\n'), 'the note says an agent wrote it');

    // The reading verb shows it to a teammate as it is.
    const read = await call(client, 'list_notes', { sponsor_id: SPONSOR, limit: 1 });
    assert.match(read.data.notes[0].body, /^Written by an agent\./);
    await client.close();
  });

  await t.test('a call locks in the rep without taking over a teammate’s follow-up', async (t) => {
    await fetch(`${mock.base}/__reset`);
    const rep = await connect(REP);
    t.after(() => rep.close());
    const ada = await connect(ADMIN);
    t.after(() => ada.close());
    const sponsor = { sponsor_id: SPONSOR_WEST };
    const before = await call(rep, 'get_sponsor', sponsor);
    assert.equal(before.data.locked_in, null);
    const intro = before.data.open_follow_ups.find((f) => f.id === FU_ADMINS);
    assert.equal(intro.assigned_to.user_id, ADMIN);

    const body = 'The fund asked Ada for a board introduction.';
    const callNote = await call(rep, 'add_note', { ...sponsor, kind: 'call', body });
    assert.equal(callNote.isError, false);
    const notes = await call(ada, 'list_notes', sponsor);
    assert.equal(notes.data.total, 1);
    const [saved] = notes.data.notes;
    assert.equal(saved.id, callNote.data.added.id);
    assert.equal(saved.kind, 'call');
    assert.equal(saved.written_by.user_id, REP);
    assert.equal(saved.body, 'Written by an agent.\n' + body);

    // Rex can see Ada's task, but taking the call did not make it his.
    const task = { follow_up_id: intro.id };
    const denied = await call(rep, 'complete_follow_up', task);
    assert.equal(denied.isError, true);
    assert.match(denied.text, /belongs to Ada Admin/);
    const shared = await call(ada, 'get_sponsor', sponsor);
    assert.equal(shared.data.last_contacted_at, callNote.data.changed.last_contacted_at.to);
    assert.equal(shared.data.locked_in.rep.user_id, REP);
    assert.deepEqual(shared.data.open_follow_ups, before.data.open_follow_ups);

    const done = await call(ada, 'complete_follow_up', task);
    assert.equal(done.isError, false);
    assert.deepEqual(done.data.changed, { status: { from: 'open', to: 'done' } });
    const after = await call(rep, 'get_sponsor', sponsor);
    assert.deepEqual(after.data.open_follow_ups, before.data.open_follow_ups.filter((f) => f.id !== intro.id));
    assert.deepEqual(after.data.locked_in, shared.data.locked_in);
    assert.equal(after.data.last_contacted_at, shared.data.last_contacted_at);
  });

  await t.test('a rep\'s agent adds a follow-up and marks its own done', async () => {
    await fetch(`${mock.base}/__reset`);
    const client = await connect(REP);

    const made = await call(client, 'add_follow_up', { sponsor_id: SPONSOR, due_date: '2099-05-01', reason: ' Call Grace back ', due_time: '9:05', person_id: PERSON });
    assert.equal(made.isError, false);
    assert.equal(made.data.added.due_date, '2099-05-01');
    assert.equal(made.data.added.due_time, '09:05:00');
    assert.equal(made.data.added.reason, 'Call Grace back');
    assert.equal(made.data.added.status, 'open');
    assert.equal(made.data.added.days_overdue, 0);
    assert.equal(made.data.added.assigned_to.user_id, REP);
    assert.deepEqual(made.data.added.with_person, { id: PERSON, name: 'Grace Grant', title: 'Program officer' });
    assert.equal(made.data.note, undefined);

    const late = await call(client, 'add_follow_up', { sponsor_id: SPONSOR, due_date: '2020-01-01' });
    assert.equal(late.isError, false);
    assert.equal(late.data.added.reason, null);
    assert.match(late.data.note, /already past/);

    // The rep's own, then one that belongs to nobody.
    const done = await call(client, 'complete_follow_up', { follow_up_id: FU_REPS });
    assert.equal(done.isError, false);
    assert.deepEqual(done.data.changed, { status: { from: 'open', to: 'done' } });
    assert.equal(done.data.follow_up.sponsor.display_name, 'Lone Star Giving Fund');
    const twice = await call(client, 'complete_follow_up', { follow_up_id: FU_REPS });
    assert.equal(twice.isError, false);
    assert.deepEqual(twice.data.changed, {});
    assert.match(twice.data.note, /already done/);
    const nobodys = await call(client, 'complete_follow_up', { follow_up_id: FU_NOBODYS });
    assert.deepEqual(nobodys.data.changed, { status: { from: 'snoozed', to: 'done' } });

    const state = await (await fetch(`${mock.base}/__state`)).json();
    assert.equal(state.follow_ups.find((f) => f.id === FU_REPS).status, 'done');
    assert.equal(state.follow_ups.find((f) => f.id === FU_NOBODYS).status, 'done');
    assert.equal(state.follow_ups.filter((f) => f.created_by === REP && f.id.startsWith('fu-new-')).length, 2);
    // A follow-up writes no note and locks nobody in.
    assert.equal(state.notes.length, 3);
    assert.equal(state.approaches.length, 1);
    await client.close();
  });

  await t.test('each writing verb\'s refusals, and nothing is written by any of them', async () => {
    await fetch(`${mock.base}/__reset`);
    const before = await (await fetch(`${mock.base}/__state`)).json();
    const rep = await connect(REP);

    // An archived sponsor is not added to.
    for (const [verb, args] of [['add_note', { kind: 'other', body: 'x' }], ['add_follow_up', { due_date: '2099-01-01' }]]) {
      const refused = await call(rep, verb, { sponsor_id: SPONSOR_ARCHIVED, ...args });
      assert.equal(refused.isError, true, `${verb} on an archived sponsor`);
      assert.match(refused.text, /archived/);
    }
    // A person of the sponsor's, or the database says no.
    const stranger = '55555555-5555-4555-8555-55555555ffff';
    const wrongPerson = await call(rep, 'add_note', { sponsor_id: SPONSOR_WEST, kind: 'call', body: 'x', person_id: PERSON });
    assert.equal(wrongPerson.isError, true);
    assert.match(wrongPerson.text, /must be a person on the same sponsor/);
    const noPerson = await call(rep, 'add_follow_up', { sponsor_id: SPONSOR, due_date: '2099-01-01', person_id: stranger });
    assert.equal(noPerson.isError, true);
    assert.match(noPerson.text, /must be a person on the same sponsor/);
    // A day that is a day, and a time that is a time.
    for (const due_date of ['2026-02-30', 'tomorrow', '2026-1-5']) {
      const bad = await call(rep, 'add_follow_up', { sponsor_id: SPONSOR, due_date });
      assert.equal(bad.isError, true, `${due_date} is refused`);
      assert.match(bad.text, /is not a day/);
    }
    const badTime = await call(rep, 'add_follow_up', { sponsor_id: SPONSOR, due_date: '2099-01-01', due_time: '25:00' });
    assert.equal(badTime.isError, true);
    assert.match(badTime.text, /is not a time of day/);
    // A teammate's follow-up is theirs to mark done.
    const admins = await call(rep, 'complete_follow_up', { follow_up_id: FU_ADMINS });
    assert.equal(admins.isError, true);
    assert.match(admins.text, /belongs to Ada Admin/);
    await rep.close();

    // A member of another charity: every one of them is as if the record were not there.
    const outsider = await connect(OUTSIDER);
    const note = await call(outsider, 'add_note', { sponsor_id: SPONSOR, kind: 'call', body: 'x' });
    assert.equal(note.isError, true);
    assert.match(note.text, /No such sponsor, or your account cannot see it/);
    const followUp = await call(outsider, 'add_follow_up', { sponsor_id: SPONSOR, due_date: '2099-01-01' });
    assert.equal(followUp.isError, true);
    assert.match(followUp.text, /No such sponsor, or your account cannot see it/);
    for (const id of [FU_REPS, FU_NOBODYS]) {
      const done = await call(outsider, 'complete_follow_up', { follow_up_id: id });
      assert.equal(done.isError, true);
      assert.match(done.text, /No such follow-up, or your account cannot see it/);
    }
    await outsider.close();

    const after = await (await fetch(`${mock.base}/__state`)).json();
    assert.deepEqual({ ...after, reads: [] }, { ...before, reads: [] });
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
