// A stand-in for the Supabase project, for the end-to-end test. There is no
// test database, so this answers just enough of the Auth, REST and Functions
// APIs for the Worker's verbs, and plays row-level security by hand: the
// admin may change the charity, the rep may not. Every person and charity
// here is made up.

import http from 'node:http';

export const CHARITY = '11111111-1111-4111-8111-111111111111';
export const ADMIN = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const REP = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const INVITATION = '22222222-2222-4222-8222-222222222222';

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
    ],
    charities: [
      { id: CHARITY, name: 'Example Food Bank', ein: null, city: 'Austin', state: 'TX', default_tz: 'America/Chicago', resend_from_email: null, fact_what_we_do: null, fact_people_helped: null },
    ],
    members: [
      { charity_id: CHARITY, user_id: ADMIN, role: 'admin', invited_at: null, accepted_at: '2026-01-01T00:00:00Z', deactivated_at: null },
      { charity_id: CHARITY, user_id: REP, role: 'rep', invited_at: null, accepted_at: '2026-01-02T00:00:00Z', deactivated_at: null },
    ],
    invitations: [{ id: INVITATION, charity_id: CHARITY, email: 'new@example.test', role: 'rep', code: 'EXAM-1234', created_at: '2026-12-01T00:00:00Z', expires_at: '2026-12-08T00:00:00Z', accepted_at: null }],
    functionCalls: [],
  };
}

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
  const isAdmin = (user, charityId) => state.members.some((m) => m.user_id === user.id && m.charity_id === charityId && m.role === 'admin' && !m.deactivated_at);

  // PostgREST filters as supabase-js writes them: col=eq.value, col=is.null, col=ilike.pattern.
  const filterRows = (rows, params) =>
    rows.filter((row) =>
      [...params].every(([k, v]) => {
        if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) return true;
        if (v.startsWith('eq.')) return String(row[k]) === v.slice(3);
        if (v === 'is.null') return row[k] === null || row[k] === undefined;
        if (v.startsWith('ilike.')) return new RegExp('^' + v.slice(6).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*') + '$', 'i').test(String(row[k] ?? ''));
        return true;
      }),
    );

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
    const sendRows = (all) => {
      // Like PostgREST, hand back only the columns that were asked for.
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
        // An address that already signs in is put in at once, with no email.
        if (state.profiles.some((p) => p.email === body.email)) {
          return send(200, { ok: true, code: null, user: null, added: true, emailed: false });
        }
        return send(200, { ok: true, code: 'EXAM-9999', user: { id: 'new-user' }, added: false, emailed: true });
      }
      if (name === 'admin-reset') return send(403, 'Forbidden'); // nobody here is a super admin
      return send(404, { error: 'no such function' });
    }

    if (url.pathname === '/rest/v1/rpc/list_charity_members') {
      if (!isAdmin(user, body.c_id)) return send(200, []);
      return send(200, state.members.filter((m) => m.charity_id === body.c_id).map((m) => {
        const p = state.profiles.find((x) => x.id === m.user_id);
        return { ...m, email: p.email, full_name: p.full_name, must_change_password: false, suspended_at: p.suspended_at };
      }));
    }
    if (url.pathname === '/rest/v1/rpc/super_admin_user_overview') return send(200, []);

    const table = url.pathname.replace('/rest/v1/', '');
    const mine = (charityId) => state.members.some((m) => m.user_id === user.id && m.charity_id === charityId);
    if (table === 'profiles' && req.method === 'GET') return sendRows(filterRows(state.profiles, url.searchParams));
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

  return new Promise((resolve) => server.listen(port, () => resolve({ base, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }) })));
}
