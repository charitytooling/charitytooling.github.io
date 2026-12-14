// #40. Both real handlers, one in-memory Postgres and no network. Force both
// attempts past their reads before either claims. PGlite serializes SQL calls.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { build } from 'esbuild';

const lake = '40000000-0000-4000-8000-000000000001';
const pine = '40000000-0000-4000-8000-000000000002';
const number = '+15553010177';
const recipient = 'alex@example.test';
const target = { charity_id: lake, customer_id: 'birch' };
const email = { ...target, subject: 'Dinner', body_html: '<p>Tuesday?</p>' };
const sms = { ...target, action: 'send', body: 'Tuesday?\nAt six?' };
const saved = {
  ...target, id: '30000000-0000-4000-8000-000000000001', direction: 'in', from_sponsor: true,
  from_email: 'Alex@example.test', rfc_message_id: '<fundraiser@example.test>', subject: 'Fundraiser',
  // Match the nested PostgREST filters against the joined thread.
  'thread.charity_id': lake, 'thread.customer_id': 'birch', 'thread.contact_id': 'alex',
};
const reply = { ...target, contact_id: 'alex', reply_to_message_id: saved.id,
  reply_subject: 'Re: Fundraiser', body_html: '<p>See you there!</p>' };
const data = {
  sponsor_mail_messages: [saved],
  charities: [lake, pine].map(id => ({ id, name: 'Sample fund' })),
  profiles: [],
  charity_members: [lake, pine].flatMap(charity_id => ['maya', 'lee'].map(user_id => ({ charity_id, user_id }))),
  customers: [{ id: 'birch', charity_id: lake }, { id: 'ash', charity_id: pine }],
  customer_contacts: [
    { id: 'alex', customer_id: 'birch', is_primary: true, email: recipient, phone: '(555) 301-0177' },
    { id: 'alias', customer_id: 'birch', email: ' ALEX@example.test ', phone: number },
    { id: 'sam', customer_id: 'birch', email: 'sam@example.test', phone: '555-301-0123' },
    { id: 'alex2', customer_id: 'ash', is_primary: true, email: recipient, phone: number },
  ],
  materials: ['a', 'b'].map(id => ({ id, charity_id: lake, kind: 'file', file_name: id, storage_path: id })),
  phone_lines: [{ id: 'line', active: true, charity_id: lake, texts_enabled: true, phone_number: '+15552010123' }],
  text_numbers: [{ charity_id: lake, phone_number: number, agreed_at: '2026-01-01' }],
  text_messages: [], email_log: [], notes: [], meetings: [],
};
const files = { a: 'Lake', b: 'Pine' };
const db = await PGlite.create();
await db.exec('create role service_role bypassrls; create role anon; create role authenticated;' +
  'create table public.charities(id uuid primary key); grant usage on schema public to service_role;');
await db.query('insert into public.charities values ($1), ($2)', [lake, pine]);
await db.exec(readFileSync('supabase/migrations/20261214010000_outreach_guard.sql', 'utf8'));
await db.exec('set role service_role');

let gate, rpcFailure, failInsert, failHistory;
const requests = [];
function fixture(_url, key, options) {
  const rep = options?.global?.headers.Authorization;
  return {
    auth: { getUser: async () => ({ data: { user: { id: rep } } }) },
    storage: { from: () => ({ download: async path => ({ data: new Blob([files[path]]) }) }) },
    async rpc(name, args) {
      assert.equal(key, 'service');
      assert.equal(name, 'claim_outreach');
      requests.push(args);
      if (gate) await gate();
      if (rpcFailure) return rpcFailure;
      const result = await db.query('select public.claim_outreach($1,$2,$3) as won',
        [args.p_charity_id, args.p_fingerprint, args.p_attempt_id]);
      return { data: result.rows[0].won };
    },
    from(table) {
      const eq = {};
      let rows = data[table], change, remove;
      return {
        select(columns) {
          if (table === 'sponsor_mail_messages') {
            assert.equal(key, 'anon');
            assert.match(columns, /thread:sponsor_mail_threads!inner/);
          }
          return this;
        },
        eq(field, value) { eq[field] = value; return this; },
        in(field, values) { rows = rows.filter(row => values.includes(row[field])); return this; },
        order() { return this; }, limit() { return this; }, gte() { return this; },
        not(field) { rows = rows.filter(row => row[field] != null); return this; },
        insert(row) {
          if (failInsert && table === 'text_messages') return { select: () => ({ single: () => ({ error: {} }) }) };
          const made = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...row };
          rows.push(made);
          rows = [made];
          return this;
        },
        update(values) { change = values; return this; },
        delete() { remove = true; return this; },
        async run() {
          if (failHistory && table === 'text_messages') return { error: { message: 'History unavailable' } };
          if (remove) {
            assert.equal(key, 'service');
            assert.equal(table, 'outreach_claims');
            return db.query('delete from public.outreach_claims where charity_id=$1 and fingerprint=$2 and attempt_id=$3',
              [eq.charity_id, eq.fingerprint, eq.attempt_id]);
          }
          const matches = rows.filter(r => Object.keys(eq).every(field => r[field] === eq[field]));
          if (change) matches.forEach(r => Object.assign(r, change));
          return { data: matches };
        },
        async maybeSingle() { return { data: (await this.run()).data[0] }; },
        single() { return this.maybeSingle(); },
        then(resolve, reject) { return this.run().then(resolve, reject); },
      };
    },
  };
}

const calls = [];
let providerStatus = 200, beforeReply;
async function provider(url, init) {
  const text = url.endsWith('/Messages.json');
  calls.push(text ? init.body.get('Body') : JSON.parse(init.body));
  if (beforeReply) await beforeReply();
  if (!providerStatus) throw new Error('Lost response');
  return Response.json(providerStatus === 200 ? { id: 'mail', sid: 'text' } : { code: 21614, message: 'Refused' },
    { status: providerStatus });
}
const env = { SUPABASE_SERVICE_ROLE_KEY: 'service', SUPABASE_ANON_KEY: 'anon', SUPABASE_URL: 'https://example.test',
  RESEND_API_KEY: 'fake', TWILIO_ACCOUNT_SID: 'fake', TWILIO_AUTH_TOKEN: 'fake' };
const handlers = {};
for (const name of ['send-email', 'phone-text']) {
  globalThis.Deno = { env: { get: k => env[k] }, serve: fn => { handlers[name] = fn; } };
  const result = await build({
    entryPoints: ['supabase/functions/' + name + '/index.ts'], write: false, bundle: true, format: 'iife',
    plugins: [{ name: 'fixture', setup(b) {
      b.onResolve({ filter: /^npm:@supabase\/supabase-js/ }, () => ({ path: 'fixture', namespace: 'fake' }));
      b.onLoad({ filter: /.*/, namespace: 'fake' }, () => ({ contents: 'export const createClient = fixture' }));
    } }],
  });
  new Function('fixture', 'fetch', result.outputFiles[0].text)(fixture, provider);
}
async function send(body, rep = 'maya') {
  const fn = handlers[body.action ? 'phone-text' : 'send-email'];
  const response = await fn(new Request('https://example.test', {
    method: 'POST', headers: { Authorization: rep }, body: JSON.stringify(body),
  }));
  return { ...await response.json(), status: response.status };
}

let count = 0;
function check(actual, expected) { assert.deepEqual(actual, expected); count++; }
async function simultaneous(a, b, rep) {
  let unlock;
  const ready = new Promise(resolve => { unlock = resolve; });
  let arrived = 0;
  gate = () => { if (++arrived === 2) unlock(); return ready; };
  const before = calls.length;
  const timer = setTimeout(unlock, 5000);
  const pair = await Promise.all([send(a), send(b, rep)]);
  clearTimeout(timer);
  gate = null;
  check(arrived, 2);
  check(pair.map(r => r.status).sort(), [200, 409]);
  const blocked = pair.find(r => r.status === 409);
  check(blocked.error, 'duplicate-outreach');
  assert.match(blocked.detail, /History/);
  check(calls.length - before, 1);
  return pair[0].ok ? 'maya' : rep;
}
const pastGap = () => data.text_messages.forEach(t => { t.created_at = new Date(Date.now() - 15000).toISOString(); });

try {
  const winner = await simultaneous(email, { ...email, contact_id: 'alias', template_id: 'copy' }, 'lee');
  check(data.email_log.map(row => row.sent_by), [winner]);
  check(data.notes.map(row => row.created_by), [winner]);
  check('headers' in calls.at(-1), false);
  console.log('Two reps, same email → one provider request, one log, one note.');
  await simultaneous(sms, { ...sms, body: '  Tuesday?\r\nAt six?', contact_id: 'alias' }, 'maya');
  check(data.text_messages.length, 1);
  assert.match(calls.at(-1), /Reply STOP/);
  check((await send(sms)).error, 'too-soon');
  pastGap();
  check((await send(sms, 'lee')).error, 'duplicate-outreach');
  check(data.text_messages.length, 1);
  check((await send({ ...sms, body: 'How about Friday?' }, 'lee')).ok, true);
  console.log('Two devices, same SMS → one provider request. A changed follow-up passes after the normal gap.');

  check((await send({ ...email, subject: 'Lunch' })).ok, true);
  check((await send({ ...email, body_html: 'Wednesday?' })).ok, true);
  check((await send({ ...email, contact_id: 'sam' })).ok, true);
  check((await send({ ...email, charity_id: pine, customer_id: 'ash' })).ok, true);
  const attached = { ...email, material_ids: ['a', 'b'] };
  check((await send(attached)).attached, 2);
  data.materials.reverse();
  check((await send({ ...attached, material_ids: ['b', 'a'] })).error, 'duplicate-outreach');
  files.a = 'Changed bytes';
  check((await send(attached)).ok, true);
  check((await send(email)).error, 'duplicate-outreach');
  await db.exec("update public.outreach_claims set claimed_at = statement_timestamp() - interval '61 seconds'");
  await simultaneous(email, email, 'lee');

  // Only the saved inbound mail supplies headers. No draft or caller header
  // can forge them, and a stale or mismatched parent must stop before a claim.
  const spoofed = { ...reply, rfc_message_id: '<ignored@example.test>', headers: { References: 'ignored' } };
  check((await send(spoofed, 'lee')).ok, true);
  check(calls.at(-1).headers, { 'In-Reply-To': saved.rfc_message_id, References: saved.rfc_message_id });
  check(calls.at(-1).to, recipient);
  check(calls.at(-1).subject, reply.reply_subject);
  check(data.email_log.at(-1).subject, reply.reply_subject);
  check((await send(reply)).error, 'duplicate-outreach');
  const before = requests.length;
  const mailCount = calls.length;
  const unavailable = { error: 'reply-unavailable', status: 409 };
  for (const changed of [
    { contact_id: undefined }, { contact_id: 'alias' }, { contact_id: 'gone' }, { subject: 'New mail' },
    { reply_subject: undefined }, { reply_subject: 'Re: Other' }, { reply_to_message_id: undefined },
    { reply_to_message_id: lake }, { reply_to_message_id: saved.rfc_message_id },
  ]) check(await send({ ...reply, ...changed }), unavailable);
  for (const changed of [
    { charity_id: pine }, { customer_id: 'ash' }, { 'thread.charity_id': pine }, { 'thread.customer_id': 'ash' },
    { 'thread.contact_id': null }, { direction: 'out' }, { from_sponsor: false }, { from_email: 'other@example.test' },
    { rfc_message_id: null }, { rfc_message_id: '<bad@example.test>\r\nCc: x@example.test' },
  ]) {
    data.sponsor_mail_messages = [{ ...saved, ...changed }];
    check(await send(reply), unavailable);
  }
  data.sponsor_mail_messages = [saved];
  check(calls.length, mailCount);
  check(requests.length, before);
  console.log('Saved incoming email → threaded reply. Stale, mismatched or malformed replies stop before delivery.');
  const sent = calls.length;
  check((await send(email, 'stranger')).status, 403);
  check((await send(sms, 'stranger')).status, 403);
  check((await send({ ...email, charity_id: pine })).error, 'customer-not-found');
  check((await send({ ...email, contact_id: 'alex2' })).error, 'customer-missing-email');
  check((await send({ ...email, subject: '{{name}}' })).error, 'unfilled-field');
  check((await send({ ...email, material_ids: ['gone'] })).error, 'material-unavailable');
  check((await send({ ...sms, contact_id: 'sam' })).error, 'need-agreement');
  data.text_numbers[0].opted_out_at = '2026-01-02';
  check((await send(sms)).error, 'opted-out');
  check(data.text_messages.at(-1).status, 'refused');
  data.text_numbers[0].opted_out_at = null;
  pastGap();
  check((await send({ ...sms, meeting_id: 'gone' })).error, 'meeting-changed');
  check((await send({ ...email, meeting_id: 'gone' })).error, 'meeting-changed');
  check(requests.length, before);
  check(calls.length, sent);

  failHistory = true;
  check((await send(sms)).error, 'texts-not-ready');
  failHistory = false;
  for (const failure of [{ error: { message: 'Missing RPC' } }, { data: null }, { data: 'true' }]) {
    rpcFailure = failure;
    for (const message of [email, sms]) {
      const refusal = await send(message);
      check(refusal.status, 503);
      check(refusal.error, 'outreach-check-unavailable');
    }
  }
  check(calls.length, sent);
  check(data.text_messages.length, 3);

  // A verified Meet must still work even with the ordinary-send RPC down.
  for (const channel of ['email', 'text']) {
    const meet = { ...target, id: channel, contact_id: 'alex', rep_id: 'maya', channel, guest_email: recipient,
      starts_at: '2030-01-01T12:00Z', minutes: 30, time_zone: 'UTC', meet_url: 'https://example.test/meet' };
    data.meetings.push(meet);
    const invite = channel === 'email' ? { ...email, body_html: meet.meet_url } : { ...sms, body: meet.meet_url };
    check((await send({ ...invite, contact_id: 'alex', meeting_id: channel, meeting_start: meet.starts_at,
      meeting_minutes: meet.minutes, meeting_recipient: channel === 'email' ? recipient : number })).ok, true);
  }
  check(requests.length, before + 6);
  rpcFailure = null;
  pastGap();
  failInsert = true;
  check((await send(sms)).error, 'text-not-saved');
  failInsert = false;
  const retry = { ...email, subject: 'New date' };
  for (const message of [retry, sms]) {
    providerStatus = 400;
    check((await send(message)).status, 502);
    providerStatus = 200;
    check((await send(message)).ok, true);
  }
  pastGap();
  for (const [message, status] of [[{ ...email, subject: 'Lost' }, 0], [{ ...sms, body: 'Lost' }, 503]]) {
    providerStatus = status;
    const start = calls.length;
    check((await send(message)).status, status ? 502 : 500);
    providerStatus = 200;
    check((await send(message)).error, 'duplicate-outreach');
    check(calls.length, start + 1);
  }
  // First request is still waiting when its lease expires. Let the second
  // attempt win, then deliver the first one's late, definite refusal.
  const delayed = { ...email, subject: 'Late reply' };
  beforeReply = async () => {
    beforeReply = null;
    await db.exec("update public.outreach_claims set claimed_at = statement_timestamp() - interval '61 seconds'");
    check((await send(delayed, 'lee')).ok, true);
    providerStatus = 400;
  };
  check((await send(delayed)).status, 502);
  providerStatus = 200;
  check((await send(delayed)).error, 'duplicate-outreach');
  console.log(count + ' checks passed.');
} finally {
  await db.close();
}
