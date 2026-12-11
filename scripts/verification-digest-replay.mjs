// Tries the verification block of the activity digest (to-do card #16, step 3)
// without a database, without the mail service and without sending anything.
//
//   node scripts/verification-digest-replay.mjs
//
// It bundles supabase/functions/activity-digest as it is, swaps the Supabase
// client for a small one that keeps its rows in memory, answers the mail
// service's address itself, and asks for a digest the way "Send test now"
// does. Every name, address and figure in here is made up.
//
// It proves the function's own logic: who gets the block, what it says, and
// that a digest still goes out when the table of checks is missing. It cannot
// prove the deployed function or the live table.

import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// --- Made-up fixtures ---------------------------------------------------------

const pad = (n) => String(n).padStart(2, '0');
const TODAY = '2026-12-10';
function day(offset) {
  const d = new Date(`${TODAY}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
const C = (n) => `00000000-0000-4000-8000-00000000c0${n}`;
const SUPER = '00000000-0000-4000-8000-0000000000a1';
const PLAIN = '00000000-0000-4000-8000-0000000000a2';

const charities = [
  { id: C('a0'), name: 'Alder Example Fund', default_tz: 'America/Chicago', is_sandbox: false },
  { id: C('b0'), name: 'Birch Example Fund', default_tz: 'America/Chicago', is_sandbox: false },
  { id: C('c0'), name: 'Cedar Example Fund', default_tz: 'America/Chicago', is_sandbox: false },
  { id: C('d0'), name: 'Dogwood <b>Example</b> Fund', default_tz: 'America/Chicago', is_sandbox: false },
  { id: C('f0'), name: 'Fir Example Fund', default_tz: 'America/Chicago', is_sandbox: false },
  { id: C('50'), name: 'Sandbox Example', default_tz: 'America/Chicago', is_sandbox: true },
];
const check = (charity, o) => ({
  charity_id: charity,
  checked_on: o.checked_on ?? day(-100),
  created_at: `${o.checked_on ?? day(-100)}T15:00:00Z`,
  next_due_on: o.next_due_on,
  meets_standard: o.meets ?? true,
});
const checks = [
  check(C('a0'), { next_due_on: day(200) }), // verified: no line
  check(C('b0'), { next_due_on: day(200), meets: false }), // below 95%
  check(C('c0'), { next_due_on: day(1) }), // due tomorrow
  check(C('d0'), { next_due_on: day(-21) }), // overdue
  check(C('50'), { next_due_on: day(-5) }), // a sandbox is never due
  // Fir has none: never checked.
];

// --- The stand-in database ----------------------------------------------------

function fakeClient(db) {
  return {
    from(table) {
      if (db.throws?.includes(table)) throw new Error(`stand-in: ${table} threw`);
      let rows = [...(db.tables[table] ?? [])];
      let inserted = null;
      const result = () => {
        if (db.errors?.[table]) return { data: null, error: db.errors[table] };
        return { data: inserted ?? rows, error: null };
      };
      const q = {
        select: () => q,
        eq: (col, val) => ((rows = rows.filter((r) => r[col] === val)), q),
        in: (col, vals) => ((rows = rows.filter((r) => vals.includes(r[col]))), q),
        insert: (row) => {
          inserted = [{ id: `log-${(db.tables[table] ??= []).length + 1}`, ...row }];
          db.tables[table].push(inserted[0]);
          return q;
        },
        update: () => q,
        maybeSingle: async () => {
          const r = result();
          return { data: r.data ? r.data[0] ?? null : null, error: r.error };
        },
        then: (resolve, reject) => Promise.resolve(result()).then(resolve, reject),
      };
      // Every other filter the function uses narrows activity, which this
      // replay has none of.
      for (const name of ['gte', 'gt', 'lt', 'lte', 'not', 'is', 'or', 'order', 'range', 'limit', 'neq']) q[name] = () => q;
      return q;
    },
  };
}

function freshDb(overrides = {}) {
  return {
    tables: {
      profiles: [
        { id: SUPER, email: 'super@standin.invalid', full_name: 'Sam Standin', is_super_admin: true },
        { id: PLAIN, email: 'plain@standin.invalid', full_name: 'Pat Standin', is_super_admin: false },
      ],
      charities,
      charity_verifications: checks,
      activity_digest_recipients: [
        { id: 'rec-super', user_id: SUPER, send_daily: true, send_weekly: false, scope: 'all', charity_ids: [], enabled: true },
        { id: 'rec-plain', user_id: PLAIN, send_daily: true, send_weekly: false, scope: 'all', charity_ids: [], enabled: true },
        { id: 'rec-one', user_id: SUPER, send_daily: true, send_weekly: false, scope: 'specific', charity_ids: [C('d0')], enabled: true },
      ],
      activity_digest_log: [],
      ...overrides.tables,
    },
    errors: overrides.errors,
    throws: overrides.throws,
  };
}

// --- Bundle the function as it is ---------------------------------------------

const work = mkdtempSync(join(tmpdir(), 'verification-digest-'));
const out = join(work, 'digest.mjs');
await build({
  entryPoints: [join(root, 'supabase/functions/activity-digest/index.ts')],
  outfile: out,
  bundle: true,
  format: 'esm',
  platform: 'node',
  logLevel: 'silent',
  plugins: [
    {
      name: 'stand-in-client',
      setup(b) {
        b.onResolve({ filter: /_shared\/supabase\.ts$/ }, () => ({ path: 'stand-in', namespace: 'stand-in' }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, () => ({
          contents: `
            export const serviceClient = () => globalThis.__standIn.client;
            export const userClient = () => globalThis.__standIn.client;
            export const requireSuperAdmin = async () => ({ id: 'caller' });
          `,
        }));
      },
    },
  ],
});

let handler;
globalThis.Deno = {
  serve: (h) => (handler = h),
  env: { get: (k) => ({ RESEND_API_KEY: 'made-up', RESEND_DEFAULT_FROM: 'no-reply@standin.invalid' })[k] },
};
const sentMail = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (String(url) === 'https://api.resend.com/emails') {
    sentMail.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ id: `mail-${sentMail.length}` }), { status: 200 });
  }
  throw new Error(`the replay reaches no network: ${url}`);
};
// The function reads "today" from the clock; hold it still.
const RealDate = Date;
const NOW = new RealDate(`${TODAY}T18:00:00Z`).getTime();
globalThis.Date = class extends RealDate {
  constructor(...args) {
    super(...(args.length ? args : [NOW]));
  }
  static now() {
    return NOW;
  }
};

await import(pathToFileURL(out).href);
const lib = await (async () => {
  const libOut = join(work, 'lib.mjs');
  await build({
    entryPoints: [join(root, 'supabase/functions/_shared/verification_due.ts')],
    outfile: libOut, bundle: true, format: 'esm', platform: 'node', logLevel: 'silent',
  });
  return import(pathToFileURL(libOut).href);
})();

async function digestFor(recipientId, db) {
  globalThis.__standIn = { client: fakeClient(db) };
  sentMail.length = 0;
  const res = await handler(
    new Request('https://project.example.test/functions/v1/activity-digest', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ test: true, recipient_id: recipientId }),
    }),
  );
  return { status: res.status, body: await res.json(), mail: sentMail[0] ?? null };
}

let passed = 0;
async function check_(name, fn) {
  await fn();
  passed += 1;
  console.log(`ok   ${name}`);
}

try {
  // --- The rule on its own ----------------------------------------------------

  await check_('the lines are worst first, and a sandbox and a verified charity have none', () => {
    const lines = lib.verificationDueLines(charities, checks, TODAY);
    assert.deepEqual(
      lines.map((l) => `${l.name}: ${l.kind}`),
      [
        'Birch Example Fund: below',
        'Dogwood <b>Example</b> Fund: overdue',
        'Cedar Example Fund: due',
        'Fir Example Fund: never',
      ],
    );
    assert.equal(lines[2].text, 'check due tomorrow');
    assert.match(lines[1].text, /^check overdue since Nov 19, 2026$/);
  });

  await check_('due today, due on the thirtieth day, and not yet on the thirty-first', () => {
    const one = [{ id: 'x', name: 'X' }];
    const at = (offset) => lib.verificationDueLines(one, [check('x', { next_due_on: day(offset) })], TODAY);
    assert.equal(at(0)[0].text, 'check due today');
    assert.equal(at(30)[0].kind, 'due');
    assert.equal(at(31).length, 0);
    assert.equal(at(-1)[0].kind, 'overdue');
  });

  await check_('the latest check decides: a later pass clears an earlier fail, and of two on one day the one written last', () => {
    const one = [{ id: 'x', name: 'X' }];
    const earlierFail = check('x', { checked_on: day(-400), next_due_on: day(-35), meets: false });
    const laterPass = check('x', { checked_on: day(-20), next_due_on: day(300) });
    assert.equal(lib.verificationDueLines(one, [earlierFail, laterPass], TODAY).length, 0);
    const sameDayFirst = { ...check('x', { checked_on: day(-3), next_due_on: day(300), meets: false }), created_at: `${day(-3)}T09:00:00Z` };
    const sameDayLast = { ...check('x', { checked_on: day(-3), next_due_on: day(300) }), created_at: `${day(-3)}T10:00:00Z` };
    assert.equal(lib.verificationDueLines(one, [sameDayLast, sameDayFirst], TODAY).length, 0);
    assert.equal(lib.verificationDueLines(one, [sameDayLast, { ...sameDayFirst, created_at: `${day(-3)}T11:00:00Z` }], TODAY)[0].kind, 'below');
  });

  await check_('no lines, no block', () => {
    assert.equal(lib.renderVerificationDueHtml([]), '');
  });

  // --- The function, asked the way "Send test now" asks ------------------------

  await check_('a super admin\'s digest carries the block, in order, with names made safe', async () => {
    const r = await digestFor('rec-super', freshDb());
    assert.equal(r.status, 200);
    assert.equal(r.mail.to, 'super@standin.invalid');
    const html = r.mail.html;
    assert.match(html, />Verification<\/h3>/);
    // Read within the Verification block: the digest also names each charity
    // it covers on its "Open Activity" line, higher up and by name.
    const blockAt = html.indexOf('>Verification</h3>');
    const order = ['Birch Example Fund', 'Dogwood &lt;b&gt;Example&lt;/b&gt; Fund', 'Cedar Example Fund', 'Fir Example Fund'].map((n) => html.indexOf(n, blockAt));
    assert.ok(html.indexOf('Open Activity: ') > 0 && html.indexOf('Open Activity: ') < blockAt, 'the links into Activity come before the block');
    assert.match(html, /<a href="https:\/\/charitytooling\.com\/#\/activity\?charity=[^"&]+"[^>]*>Birch Example Fund<\/a>/, 'one link for each charity the digest covers');
    assert.ok(order.every((i) => i > 0), 'every due charity is named');
    assert.deepEqual([...order].sort((a, b) => a - b), order, 'worst first');
    assert.ok(!html.includes('<b>Example</b>'), 'a name cannot carry markup');
    const block = html.slice(html.indexOf('>Verification</h3>'));
    assert.ok(!block.includes('Alder Example Fund'), 'a verified charity has no line');
    assert.ok(!block.includes('Sandbox Example'), 'a sandbox has no line');
    assert.match(block, /check due tomorrow/);
    assert.match(block, /never checked/);
    assert.match(block, /below 95%/);
    assert.ok(html.indexOf('>Verification</h3>') > html.indexOf('activity digest</h2>'), 'under the tables');
  });

  await check_('a recipient who is not a super admin gets the digest as it was', async () => {
    const r = await digestFor('rec-plain', freshDb());
    assert.equal(r.status, 200);
    assert.equal(r.mail.to, 'plain@standin.invalid');
    assert.ok(!r.mail.html.includes('>Verification</h3>'));
    assert.ok(!r.mail.html.includes('never checked'));
  });

  await check_('a digest for chosen charities names only those', async () => {
    const r = await digestFor('rec-one', freshDb());
    const block = r.mail.html.slice(r.mail.html.indexOf('>Verification</h3>'));
    assert.match(block, /Dogwood/);
    assert.ok(!block.includes('Birch') && !block.includes('Fir Example'));
  });

  await check_('the table of checks is missing: the digest still goes out, with no block', async () => {
    const r = await digestFor('rec-super', freshDb({ errors: { charity_verifications: { code: '42P01', message: 'relation "public.charity_verifications" does not exist' } } }));
    assert.equal(r.status, 200);
    assert.ok(r.mail, 'the email was sent');
    assert.ok(!r.mail.html.includes('>Verification</h3>'));
    assert.match(r.mail.html, /activity digest<\/h2>/);
  });

  await check_('reading the checks throws: the digest still goes out, with no block', async () => {
    const r = await digestFor('rec-super', freshDb({ throws: ['charity_verifications'] }));
    assert.equal(r.status, 200);
    assert.ok(r.mail && !r.mail.html.includes('>Verification</h3>'));
  });

  await check_('every charity verified: no block', async () => {
    const all = charities.filter((c) => !c.is_sandbox).map((c) => check(c.id, { next_due_on: day(200) }));
    const r = await digestFor('rec-super', freshDb({ tables: { charity_verifications: all } }));
    assert.ok(r.mail && !r.mail.html.includes('>Verification</h3>'));
  });

  console.log(`\n${passed} checks passed. Nothing was sent and nothing live was read.`);
} finally {
  globalThis.fetch = realFetch;
  globalThis.Date = RealDate;
  rmSync(work, { recursive: true, force: true });
}
