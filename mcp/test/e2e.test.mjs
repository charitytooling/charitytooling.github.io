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
import { ADMIN, CHARITY, INVITATION, REP, startMock, tokenFor } from './mock-supabase.mjs';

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
      'change_member_role', 'create_charity', 'decide_access_request', 'find_sponsors', 'find_user', 'get_charity',
      'invite_user', 'list_access_requests', 'list_charities', 'list_invitations', 'list_members', 'remove_member',
      'revoke_invitation', 'set_account_suspended', 'set_member_active', 'update_charity_facts', 'update_charity_settings', 'whoami',
    ]);
    for (const t of tools) assert.ok(t.description && t.description.length > 40, `${t.name} has a description`);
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
  } finally {
    await stop();
  }
});
