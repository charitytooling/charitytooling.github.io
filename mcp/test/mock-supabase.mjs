// A stand-in for the Supabase project, for the end-to-end test. There is no
// test database, so this answers just enough of the Auth, REST and Functions
// APIs for the Worker's verbs, and plays row-level security by hand: the
// admin may change the charity, the rep may not, and a member of one charity
// sees nothing of another. Every person, charity, sponsor and gift here is
// made up.

import http from 'node:http';

export const CHARITY = '11111111-1111-4111-8111-111111111111';
export const ADMIN = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const REP = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const INVITATION = '22222222-2222-4222-8222-222222222222';
// A second charity and its one member, who is in no charity of the others'.
export const OTHER_CHARITY = '33333333-3333-4333-8333-333333333333';
export const OUTSIDER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
// A super admin, in no charity and able to open every one; and an account
// that signs in and is in no charity, as a spare account is.
export const SUPER = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
export const LONER = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
// Sponsors: two on the first charity's list, one archived there, one on the
// other charity's list.
export const SPONSOR = '44444444-4444-4444-8444-444444444441';
export const SPONSOR_WEST = '44444444-4444-4444-8444-444444444442';
export const SPONSOR_ARCHIVED = '44444444-4444-4444-8444-444444444443';
export const OTHER_SPONSOR = '44444444-4444-4444-8444-444444444444';
export const PERSON = '55555555-5555-4555-8555-555555555551';
// What must never reach an agent. The test looks for each of these.
export const SECRETS = {
  joinCode: 'EXAM-1234',
  // The code on a waiting line that add_user leaves on a second charity.
  inviteCode: 'EXAM-7777',
  routing: '110000000',
  account: '000123456789',
  stripeAccount: 'acct_test_charity',
  paymentIntent: 'pi_test_gift_1',
  receiptPath: 'receipts/example/r-0002.pdf',
};

/** An unsigned token in a JWT's shape. The mock reads who it names. */
export function tokenFor(sub, extra = {}) {
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const claims = { sub, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600, client_id: 'test-client', ...extra };
  return `${enc({ alg: 'none' })}.${enc(claims)}.x`;
}

function freshState() {
  return {
    profiles: [
      { id: ADMIN, email: 'admin@example.test', full_name: 'Ada Admin', is_super_admin: false, suspended_at: null },
      { id: REP, email: 'rep@example.test', full_name: 'Rex Rep', is_super_admin: false, suspended_at: null },
      { id: OUTSIDER, email: 'outsider@example.test', full_name: 'Olive Outsider', is_super_admin: false, suspended_at: null },
      { id: SUPER, email: 'super@example.test', full_name: 'Sam Super', is_super_admin: true, suspended_at: null },
      { id: LONER, email: 'loner@example.test', full_name: 'Lou Loner', is_super_admin: false, suspended_at: null },
    ],
    charities: [
      {
        id: CHARITY, name: 'Example Food Bank', ein: null, city: 'Austin', state: 'TX', default_tz: 'America/Chicago', resend_from_email: null, fact_what_we_do: null, fact_people_helped: null,
        // Bank details and Stripe, as the real table holds them. No verb asks for these.
        ach_routing_number: SECRETS.routing, ach_account_number: SECRETS.account, stripe_account_id: SECRETS.stripeAccount,
      },
      { id: OTHER_CHARITY, name: 'Other Shelter', ein: null, city: 'Reno', state: 'NV', default_tz: 'America/Los_Angeles', resend_from_email: null, fact_what_we_do: null, fact_people_helped: null },
    ],
    members: [
      { charity_id: CHARITY, user_id: ADMIN, role: 'admin', invited_at: null, accepted_at: '2026-01-01T00:00:00Z', deactivated_at: null },
      { charity_id: CHARITY, user_id: REP, role: 'rep', invited_at: null, accepted_at: '2026-01-02T00:00:00Z', deactivated_at: null },
      { charity_id: OTHER_CHARITY, user_id: OUTSIDER, role: 'admin', invited_at: null, accepted_at: '2026-01-03T00:00:00Z', deactivated_at: null },
    ],
    customers: [
      {
        id: SPONSOR, charity_id: CHARITY, display_name: 'Lone Star Giving Fund', website: 'https://lonestar.example.test', address_line1: '1 Main St', address_line2: null,
        city: 'Dallas', state: 'TX', postal_code: '75001', country: 'US', preferred_contact_method: 'phone', last_contacted_at: '2026-12-01T15:00:00Z',
        // Nothing fills giving_total_cents on the live database: it reads 0
        // for a sponsor with gifts, so it reads 0 here. gift-1 and gift-2
        // below are this sponsor's.
        giving_total_cents: 0, tags: ['National', 'Faith, family'], notes_summary: null, ein: '00-0000001', filing_revenue: 1000000, filing_income: 900000,
        filing_assets: 5000000, filing_tax_period: '2025-12', filing_phone: '555-0100', website_phone: null, fit: 'fit', fit_scope: 'national', fit_note: 'Funds food banks.',
        fit_set_at: '2026-12-01T00:00:00Z', archived_at: null, created_at: '2026-06-01T00:00:00Z', updated_at: '2026-12-01T15:00:00Z',
      },
      {
        id: SPONSOR_WEST, charity_id: CHARITY, display_name: 'Pacific Donor Trust, Inc. (West)', website: null, address_line1: null, address_line2: null, city: 'Oakland', state: 'CA',
        postal_code: null, country: 'US', preferred_contact_method: null, last_contacted_at: null, giving_total_cents: 0, tags: [], notes_summary: null, ein: null,
        filing_revenue: null, filing_income: null, filing_assets: null, filing_tax_period: null, filing_phone: null, website_phone: null, fit: null, fit_scope: null,
        fit_note: null, fit_set_at: null, archived_at: null, created_at: '2026-06-02T00:00:00Z', updated_at: '2026-06-02T00:00:00Z',
      },
      {
        id: SPONSOR_ARCHIVED, charity_id: CHARITY, display_name: 'Closed Community Fund', website: null, address_line1: null, address_line2: null, city: 'Austin', state: 'TX',
        postal_code: null, country: 'US', preferred_contact_method: null, last_contacted_at: null, giving_total_cents: 0, tags: [], notes_summary: null, ein: null,
        filing_revenue: null, filing_income: null, filing_assets: null, filing_tax_period: null, filing_phone: null, website_phone: null, fit: 'not_fit', fit_scope: null,
        fit_note: null, fit_set_at: null, archived_at: '2026-11-01T00:00:00Z', created_at: '2026-06-03T00:00:00Z', updated_at: '2026-11-01T00:00:00Z',
      },
      {
        id: OTHER_SPONSOR, charity_id: OTHER_CHARITY, display_name: 'Lone Pine Foundation', website: null, address_line1: null, address_line2: null, city: 'Reno', state: 'NV',
        postal_code: null, country: 'US', preferred_contact_method: null, last_contacted_at: null, giving_total_cents: 0, tags: ['National'], notes_summary: null, ein: null,
        filing_revenue: null, filing_income: null, filing_assets: null, filing_tax_period: null, filing_phone: null, website_phone: null, fit: 'fit', fit_scope: null,
        fit_note: null, fit_set_at: null, archived_at: null, created_at: '2026-06-04T00:00:00Z', updated_at: '2026-06-04T00:00:00Z',
      },
    ],
    customer_contacts: [
      { id: PERSON, customer_id: SPONSOR, charity_id: CHARITY, first_name: 'Grace', last_name: 'Grant', title: 'Program officer', email: 'grace@lonestar.example.test', phone: '555-0101', note: null, is_primary: true, sort_order: 0 },
    ],
    customer_field_defs: [
      { id: 'def-1', charity_id: CHARITY, label: 'Grant cycle', kind: 'text', sort_order: 0, archived_at: null },
      { id: 'def-2', charity_id: CHARITY, label: 'Old field', kind: 'text', sort_order: 1, archived_at: '2026-10-01T00:00:00Z' },
    ],
    customer_field_values: [
      { id: 'val-1', customer_id: SPONSOR, charity_id: CHARITY, field_def_id: 'def-1', value: 'Spring' },
    ],
    notes: [
      { id: 'note-1', customer_id: SPONSOR, charity_id: CHARITY, kind: 'call', body: 'Spoke with Grace. Send the one-pager.', contact_id: PERSON, created_by: REP, created_at: '2026-12-01T15:00:00Z' },
      { id: 'note-2', customer_id: SPONSOR, charity_id: CHARITY, kind: 'research', body: 'Their 990 lists food programs.', contact_id: null, created_by: ADMIN, created_at: '2026-11-20T10:00:00Z' },
      { id: 'note-9', customer_id: OTHER_SPONSOR, charity_id: OTHER_CHARITY, kind: 'call', body: 'A note of the other charity.', contact_id: null, created_by: OUTSIDER, created_at: '2026-12-02T10:00:00Z' },
    ],
    follow_ups: [
      { id: '66666666-6666-4666-8666-666666666661', customer_id: SPONSOR, charity_id: CHARITY, due_date: '2026-01-15', due_time: '14:30:00', status: 'open', reason: 'Send the one-pager', contact_id: PERSON, assigned_to: REP, created_by: REP, created_at: '2026-12-01T15:01:00Z' },
      { id: '66666666-6666-4666-8666-666666666662', customer_id: SPONSOR_WEST, charity_id: CHARITY, due_date: '2099-03-01', due_time: null, status: 'snoozed', reason: 'First call', contact_id: null, assigned_to: null, created_by: ADMIN, created_at: '2026-12-02T09:00:00Z' },
      { id: '66666666-6666-4666-8666-666666666663', customer_id: SPONSOR_WEST, charity_id: CHARITY, due_date: '2099-04-01', due_time: null, status: 'open', reason: 'Board intro', contact_id: null, assigned_to: ADMIN, created_by: ADMIN, created_at: '2026-12-02T09:05:00Z' },
      { id: 'fu-4', customer_id: SPONSOR, charity_id: CHARITY, due_date: '2026-11-01', due_time: null, status: 'done', reason: 'Intro email', contact_id: null, assigned_to: REP, created_by: REP, created_at: '2026-10-20T09:00:00Z' },
      { id: 'fu-9', customer_id: OTHER_SPONSOR, charity_id: OTHER_CHARITY, due_date: '2099-01-01', due_time: null, status: 'open', reason: 'Of the other charity', contact_id: null, assigned_to: null, created_by: OUTSIDER, created_at: '2026-12-02T10:00:00Z' },
    ],
    donations: [
      {
        id: 'gift-1', charity_id: CHARITY, customer_id: SPONSOR, amount_cents: 100000, currency: 'usd', method: 'check', received_date: '2026-11-15', reference: 'CHK-1001',
        notes: 'Year-end gift', receipt_number: 'R-0001', receipt_storage_path: 'receipts/example/r-0001.pdf', receipt_sent_at: '2026-11-15T18:00:00Z',
        stripe_payment_intent_id: null, created_by: ADMIN, created_at: '2026-11-15T17:00:00Z',
      },
      {
        id: 'gift-2', charity_id: CHARITY, customer_id: SPONSOR, amount_cents: 50000, currency: 'usd', method: 'card', received_date: '2026-12-01', reference: SECRETS.paymentIntent,
        notes: null, receipt_number: 'R-0002', receipt_storage_path: SECRETS.receiptPath, receipt_sent_at: '2026-12-01T18:00:00Z',
        stripe_payment_intent_id: SECRETS.paymentIntent, created_by: null, created_at: '2026-12-01T17:00:00Z',
      },
      {
        id: 'gift-9', charity_id: OTHER_CHARITY, customer_id: OTHER_SPONSOR, amount_cents: 7700, currency: 'usd', method: 'cash', received_date: '2026-12-02', reference: null,
        notes: null, receipt_number: 'R-9001', receipt_storage_path: null, receipt_sent_at: null, stripe_payment_intent_id: null, created_by: OUTSIDER, created_at: '2026-12-02T17:00:00Z',
      },
    ],
    approaches: [
      { id: 'approach-1', charity_id: CHARITY, customer_id: SPONSOR, ein: '000000001', rep_id: REP, opened_at: '2026-12-01T15:00:00Z', opened_by: REP, closed_at: null, closed_by: null, outcome: null, outcome_note: null },
    ],
    invitations: [{ id: INVITATION, charity_id: CHARITY, email: 'new@example.test', role: 'rep', code: 'EXAM-1234', created_at: '2026-12-01T00:00:00Z', expires_at: '2026-12-08T00:00:00Z', accepted_at: null }],
    functionCalls: [],
    // Every read's table and the columns it named, so the test can say what
    // was never asked for.
    reads: [],
    // { table: [column] } the database "does not have yet": a migration not run.
    missing: {},
  };
}

// Tables any member of the row's charity may read, and nobody else.
const MEMBER_READS = ['customers', 'customer_contacts', 'customer_field_defs', 'customer_field_values', 'notes', 'follow_ups', 'donations', 'approaches'];

export function startMock(port) {
  let state = freshState();
  const base = `http://localhost:${port}`;

  const whoIs = (req) => {
    const token = (req.headers.authorization ?? '').replace(/^Bearer /, '');
    try {
      const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
      return state.profiles.find((p) => p.id === claims.sub) ?? null;
    } catch {
      return null;
    }
  };
  // private.is_admin_of: a super admin, or an admin of the charity who is not turned off.
  const isAdmin = (user, charityId) => user.is_super_admin === true || state.members.some((m) => m.user_id === user.id && m.charity_id === charityId && m.role === 'admin' && !m.deactivated_at);

  // PostgREST filters as supabase-js writes them: col=eq.value, col=is.null,
  // col=ilike.pattern, col=in.(a,b), col=cs.{a,b} and or=(col.op.value,...).
  const unquote = (v) => (v.startsWith('"') && v.endsWith('"') ? v.slice(1, -1).replace(/\\(.)/g, '$1') : v);
  const listOf = (inner) => (inner.match(/"(?:[^"\\]|\\.)*"|[^,]+/g) ?? []).map((v) => unquote(v.trim()));
  const matches = (value, op) => {
    if (op.startsWith('eq.')) return String(value) === op.slice(3);
    if (op === 'is.null') return value === null || value === undefined;
    // As Postgres and the API play it: % and the API's * match any run of
    // characters, _ matches any one, and everything else is itself.
    if (op.startsWith('ilike.')) {
      const pattern = [...op.slice(6)].map((c) => (c === '%' || c === '*' ? '.*' : c === '_' ? '.' : c.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))).join('');
      return new RegExp('^' + pattern + '$', 'is').test(String(value ?? ''));
    }
    if (op.startsWith('in.(') && op.endsWith(')')) return listOf(op.slice(4, -1)).includes(String(value));
    if (op.startsWith('cs.{') && op.endsWith('}')) return listOf(op.slice(4, -1)).every((v) => (value ?? []).includes(v));
    throw new Error(`mock has no filter ${op}`);
  };
  const filterRows = (rows, params) =>
    rows.filter((row) =>
      [...params].every(([k, v]) => {
        if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) return true;
        if (k === 'or') {
          return v.slice(1, -1).split(',').some((part) => {
            const dot = part.indexOf('.');
            return matches(row[part.slice(0, dot)], part.slice(dot + 1));
          });
        }
        return matches(row[k], v);
      }),
    );
  // order=col.asc,col2.desc, as supabase-js writes it.
  const sortRows = (rows, order) => {
    if (!order) return rows;
    const keys = order.split(',').map((o) => { const [col, dir] = o.split('.'); return { col, desc: dir === 'desc' }; });
    return [...rows].sort((a, b) => {
      for (const { col, desc } of keys) {
        const x = a[col] ?? '';
        const y = b[col] ?? '';
        if (x === y) continue;
        return (x < y ? -1 : 1) * (desc ? -1 : 1);
      }
      return 0;
    });
  };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, base);
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString() || 'null') : null;
    const send = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(data === undefined ? '' : JSON.stringify(data));
    };
    // .maybeSingle() and .single() ask for one object, not a list.
    const sendRows = (matched) => {
      // Like PostgREST: sort, cut to the page asked for, say how many there
      // were in all, and hand back only the columns that were asked for.
      const sorted = sortRows(matched, url.searchParams.get('order'));
      const offset = Number(url.searchParams.get('offset') ?? 0);
      const limit = url.searchParams.has('limit') ? Number(url.searchParams.get('limit')) : sorted.length;
      const all = sorted.slice(offset, offset + limit);
      if ((req.headers.prefer ?? '').includes('count=exact')) {
        res.setHeader('Content-Range', `${all.length ? `${offset}-${offset + all.length - 1}` : '*'}/${matched.length}`);
      }
      const select = url.searchParams.get('select');
      const cols = select && select !== '*' ? select.split(',').map((c) => c.trim()) : null;
      const rows = cols ? all.map((r) => Object.fromEntries(cols.map((c) => [c, r[c] ?? null]))) : all;
      if ((req.headers.accept ?? '').includes('vnd.pgrst.object')) {
        if (rows.length === 1) return send(200, rows[0]);
        return send(406, { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned', details: `The result contains ${rows.length} rows` });
      }
      send(200, rows);
    };

    if (url.pathname === '/__reset') { state = freshState(); return send(200, { ok: true }); }
    if (url.pathname === '/__state') return send(200, state);
    // /__without?table=follow_ups&column=due_time: as before that migration ran.
    if (url.pathname === '/__without') {
      const t = url.searchParams.get('table');
      (state.missing[t] ??= []).push(url.searchParams.get('column'));
      return send(200, { ok: true });
    }

    if (url.pathname === '/.well-known/oauth-authorization-server/auth/v1') {
      return send(200, {
        issuer: `${base}/auth/v1`,
        authorization_endpoint: `${base}/auth/v1/oauth/authorize`,
        token_endpoint: `${base}/auth/v1/oauth/token`,
        registration_endpoint: `${base}/auth/v1/oauth/clients/register`,
        response_types_supported: ['code'],
        code_challenge_methods_supported: ['S256'],
      });
    }

    const user = whoIs(req);
    if (url.pathname === '/auth/v1/user') return user ? send(200, { id: user.id, email: user.email }) : send(401, { msg: 'invalid JWT' });
    if (!user) return send(401, { message: 'JWT invalid' });

    if (url.pathname.startsWith('/functions/v1/')) {
      const name = url.pathname.split('/').pop();
      state.functionCalls.push({ name, body, by: user.id });
      if (name === 'invite-user') {
        if (!isAdmin(user, body.charity_id)) return send(403, 'Forbidden');
        const now = new Date().toISOString();
        // The function's own "attach": a membership that is there takes the
        // role asked for and is put back; one that is not is written.
        const attach = (userId, acceptNow) => {
          const there = state.members.find((m) => m.charity_id === body.charity_id && m.user_id === userId);
          if (there) Object.assign(there, { role: body.role, deactivated_at: null, ...(acceptNow && !there.accepted_at ? { accepted_at: now } : {}) });
          else state.members.push({ charity_id: body.charity_id, user_id: userId, role: body.role, invited_by: user.id, invited_at: now, accepted_at: acceptNow ? now : null, deactivated_at: null });
        };
        const known = state.profiles.find((p) => p.email === body.email);
        // An address that already signs in is put in at once, with no email.
        if (known && known.signed_in !== false) {
          attach(known.id, true);
          return send(200, { ok: true, code: null, user: null, added: true, emailed: false });
        }
        // A new address, or one invited before that never signed in: the email
        // goes, with a waiting line and its code, and the membership is
        // written to show at the first sign-in.
        const account = known ?? { id: `99999999-9999-4999-8999-${String(state.profiles.length).padStart(12, '0')}`, email: body.email, full_name: null, is_super_admin: false, suspended_at: null, signed_in: false };
        if (!known) state.profiles.push(account);
        state.invitations.push({ id: `invitation-new-${state.invitations.length + 1}`, charity_id: body.charity_id, email: body.email, role: body.role, code: 'EXAM-9999', created_at: now, expires_at: null, accepted_at: null });
        attach(account.id, false);
        return send(200, { ok: true, code: 'EXAM-9999', user: { id: account.id, email: account.email }, added: false, emailed: true });
      }
      if (name === 'admin-reset') return send(403, 'Forbidden'); // nobody here is a super admin
      return send(404, { error: 'no such function' });
    }

    if (url.pathname === '/rest/v1/rpc/research_status' && body.team === CHARITY) return send(200, { daily: 10 });
    if (url.pathname === '/rest/v1/rpc/claim_research') {
      if (user.id !== REP || body.team !== CHARITY) return send(403, { message: 'Membership required' });
      return send(200, { ticket: SPONSOR });
    }
    if (url.pathname === '/rest/v1/rpc/finish_research' && body.ticket === SPONSOR && user.id === REP)
      return send(200, body.result.outcome);
    if (url.pathname === '/rest/v1/rpc/list_charity_members') {
      if (!isAdmin(user, body.c_id)) return send(200, []);
      return send(200, state.members.filter((m) => m.charity_id === body.c_id).map((m) => {
        const p = state.profiles.find((x) => x.id === m.user_id);
        return { ...m, email: p.email, full_name: p.full_name, must_change_password: false, suspended_at: p.suspended_at };
      }));
    }
    // Answers a super admin with every account, and anyone else with nothing.
    if (url.pathname === '/rest/v1/rpc/super_admin_user_overview') {
      return send(200, user.is_super_admin ? state.profiles.map((p) => ({ user_id: p.id, email: p.email, full_name: p.full_name })) : []);
    }
    // An admin's waiting line for one address, with a code that is a way in.
    if (url.pathname === '/rest/v1/rpc/create_invite_code') {
      if (!isAdmin(user, body.c_id)) return send(403, { code: '42501', message: 'forbidden' });
      const line = { id: `invitation-new-${state.invitations.length + 1}`, charity_id: body.c_id, email: body.p_email, role: body.p_role, code: SECRETS.inviteCode, created_at: new Date().toISOString(), expires_at: null, accepted_at: null };
      state.invitations.push(line);
      return send(200, line);
    }

    const table = url.pathname.replace('/rest/v1/', '');
    // private.is_member_of, as far as these tests go: a super admin opens every charity.
    const mine = (charityId) => user.is_super_admin === true || state.members.some((m) => m.user_id === user.id && m.charity_id === charityId);
    if (req.method === 'GET') {
      const named = (url.searchParams.get('select') ?? '*').split(',').map((c) => c.trim());
      state.reads.push({ table, columns: named });
      const gone = (state.missing[table] ?? []).find((c) => named.includes(c));
      if (gone) return send(400, { code: '42703', message: `column ${table}.${gone} does not exist` });
    }
    if (table === 'profiles' && req.method === 'GET') {
      // A person reads their own row and the rows of people in a charity of
      // theirs. A super admin reads every row.
      const peers = new Set(state.members.filter((m) => state.members.some((me) => me.user_id === user.id && me.charity_id === m.charity_id)).map((m) => m.user_id));
      return sendRows(filterRows(state.profiles.filter((p) => user.is_super_admin === true || p.id === user.id || peers.has(p.id)), url.searchParams));
    }
    if (MEMBER_READS.includes(table) && req.method === 'GET') {
      return sendRows(filterRows(state[table].filter((r) => mine(r.charity_id)), url.searchParams));
    }
    // The writes a member may make, with the database's own rules played by
    // hand: row security, then what each table's triggers do.
    const refuse = (what) => send(403, { code: '42501', message: `new row violates row-level security policy for table "${what}"` });
    const raise = (message) => send(400, { code: 'P0001', message });
    const personOn = (contactId, customerId) => state.customer_contacts.some((p) => p.id === contactId && p.customer_id === customerId);
    if (table === 'notes' && req.method === 'POST') {
      // "members insert notes": a member of the charity, writing as themself.
      if (!mine(body.charity_id) || (body.created_by ?? user.id) !== user.id) return refuse('notes');
      if (body.contact_id && !personOn(body.contact_id, body.customer_id)) return raise('notes.contact_id must be a person on the same sponsor');
      const note = { contact_id: null, ...body, id: `note-new-${state.notes.length + 1}`, created_by: user.id, created_at: new Date().toISOString() };
      state.notes.push(note);
      // notes_open_approach: a call, email or meeting note opens an approach
      // for its author when the sponsor has none open.
      if (['call', 'email', 'meeting'].includes(note.kind) && !state.approaches.some((a) => a.customer_id === note.customer_id && a.closed_at === null)) {
        state.approaches.push({
          id: `approach-new-${state.approaches.length + 1}`, charity_id: note.charity_id, customer_id: note.customer_id, ein: null, rep_id: user.id,
          opened_at: note.created_at, opened_by: user.id, closed_at: null, closed_by: null, outcome: null, outcome_note: null,
        });
      }
      return sendRows([note]);
    }
    if (table === 'follow_ups' && req.method === 'POST') {
      if (!mine(body.charity_id)) return refuse('follow_ups');
      if (body.contact_id && !personOn(body.contact_id, body.customer_id)) return raise('follow_ups.contact_id must be a person on the same sponsor');
      // follow_ups_stamp: it belongs to whoever made it.
      const followUp = { status: 'open', reason: null, contact_id: null, due_time: null, ...body, id: `fu-new-${state.follow_ups.length + 1}`, created_by: user.id, assigned_to: body.assigned_to ?? user.id, created_at: new Date().toISOString() };
      state.follow_ups.push(followUp);
      return sendRows([followUp]);
    }
    if ((table === 'follow_ups' || table === 'customers') && req.method === 'PATCH') {
      const changed = filterRows(state[table].filter((r) => mine(r.charity_id)), url.searchParams);
      changed.forEach((r) => Object.assign(r, body));
      return sendRows(changed);
    }
    if (table === 'charities') {
      const visible = state.charities.filter((c) => mine(c.id));
      if (req.method === 'GET') return sendRows(filterRows(visible, url.searchParams));
      if (req.method === 'PATCH') {
        const rows = filterRows(visible, url.searchParams).filter((c) => isAdmin(user, c.id));
        rows.forEach((c) => Object.assign(c, body));
        return sendRows(rows);
      }
      if (req.method === 'POST') return send(403, { code: '42501', message: 'new row violates row-level security policy for table "charities"' });
    }
    if (table === 'charity_members') {
      const visible = state.members.filter((m) => m.user_id === user.id || isAdmin(user, m.charity_id));
      if (req.method === 'GET') return sendRows(filterRows(visible, url.searchParams));
      if (req.method === 'POST') {
        // "admins manage charity_members", then the table's own keys.
        if (!isAdmin(user, body.charity_id)) return send(403, { code: '42501', message: 'new row violates row-level security policy for table "charity_members"' });
        if (!state.profiles.some((p) => p.id === body.user_id)) return send(409, { code: '23503', message: 'insert or update on table "charity_members" violates foreign key constraint "charity_members_user_id_fkey"' });
        if (state.members.some((m) => m.charity_id === body.charity_id && m.user_id === body.user_id)) return send(409, { code: '23505', message: 'duplicate key value violates unique constraint "charity_members_pkey"' });
        const member = { invited_by: null, invited_at: new Date().toISOString(), accepted_at: null, deactivated_at: null, ...body };
        state.members.push(member);
        return (req.headers.prefer ?? '').includes('return=representation') ? sendRows([member]) : send(201);
      }
      const rows = filterRows(state.members, url.searchParams).filter((m) => isAdmin(user, m.charity_id));
      if (req.method === 'PATCH') { rows.forEach((m) => Object.assign(m, body)); return sendRows(rows); }
      if (req.method === 'DELETE') { state.members = state.members.filter((m) => !rows.includes(m)); return sendRows(rows); }
    }
    if (table === 'invitations') {
      const visible = state.invitations.filter((i) => isAdmin(user, i.charity_id));
      if (req.method === 'GET') return sendRows(filterRows(visible, url.searchParams));
      if (req.method === 'DELETE') {
        const rows = filterRows(visible, url.searchParams);
        state.invitations = state.invitations.filter((i) => !rows.includes(i));
        return sendRows(rows);
      }
    }
    send(404, { message: `mock has no ${req.method} ${url.pathname}` });
  });

  return new Promise((resolve) => server.listen(port, 'localhost', () => resolve({ base, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }) })));
}
