// test-sign-in
//
// Signs a device in as a test account without anyone typing a password, a
// code or a link (to-do card #12). The device asks; a super admin, already
// signed in on the Admin page, approves it for one test account; the device
// collects its own sign-in.
//
// Public (verify_jwt = false): a device that asks is not signed in. The two
// admin actions ask the Auth server who is calling and answer a super admin
// only.
//
// Body: { action: 'ask', secret_hash, installed? }
//   From the device. `secret_hash` is the SHA-256, in hex, of a secret the
//   device made and keeps. Nothing is kept unless at least one account is
//   marked as a test account.
//   -> { ok: true, id, label, expires_at } or { ok: false, reason }
//
// Body: { action: 'collect', id, secret }
//   From the device, every few seconds. Once approved, hands over the one-time
//   sign-in, once, to whoever shows the secret, and wipes it.
//   -> { ok: true, status: 'waiting' | 'gone' } or { ok: true, status: 'approved', token_hash }
//
// Body: { action: 'list' }                       super admin
//   -> { ok: true, waiting: [...], accounts: [...] }
//
// Body: { action: 'approve', id, user_id }       super admin
//   The account must be marked is_test, must not be a super admin or
//   suspended, and every charity it belongs to must be marked is_sandbox.
//   Writes an audit_log row. Refused to an agent's token (isOAuthClientToken):
//   a sign-in is handed over by a person, on the Admin page.
//   -> { ok: true } or { ok: false, reason }
//
// Body: { action: 'dismiss', id }                super admin
//   -> { ok: true }
//
// What it cannot do: sign anyone in as an account that is not marked is_test.
// The marks are set in the SQL editor only (see 20261208010000_test_sign_ins.sql).

import { handleOptions, json } from '../_shared/cors.ts';
import { isOAuthClientToken, requireSuperAdmin, serviceClient, userClient } from '../_shared/supabase.ts';

const ASK_MINUTES = 5;
// After approval the device has this long to collect.
const COLLECT_MINUTES = 2;
// Devices that can wait at once. A burst of asks cannot bury the real one.
const MAX_WAITING = 5;

const WORDS = [
  'amber', 'birch', 'cedar', 'delta', 'ember', 'falcon', 'garnet', 'harbor', 'indigo', 'juniper',
  'kestrel', 'lantern', 'maple', 'nectar', 'opal', 'pebble', 'quartz', 'river', 'saffron', 'thistle',
  'umber', 'violet', 'willow', 'yarrow', 'zephyr', 'anchor', 'basalt', 'copper', 'dune', 'fern',
];

function makeLabel(): string {
  const r = new Uint32Array(3);
  crypto.getRandomValues(r);
  return `${WORDS[r[0] % WORDS.length]}-${WORDS[r[1] % WORDS.length]}-${10 + (r[2] % 90)}`;
}

async function sha256Hex(s: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

// Compares two hex strings without stopping at the first difference.
function sameHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// "iPhone, installed app" from the browser's own description. For the admin's
// eye only: the label is what proves which device is which.
function describeDevice(ua: string, installed: boolean): string {
  const kind = /iPhone/.test(ua) ? 'iPhone'
    : /iPad/.test(ua) ? 'iPad'
    : /Android/.test(ua) ? 'Android'
    : /Macintosh|Mac OS X/.test(ua) ? 'Mac'
    : /Windows/.test(ua) ? 'Windows'
    : /Linux/.test(ua) ? 'Linux'
    : 'Unknown device';
  return `${kind}, ${installed ? 'installed app' : 'browser'}`;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Row = {
  id: string;
  label: string;
  secret_hash: string;
  device: string | null;
  created_at: string;
  expires_at: string;
  approved_at: string | null;
  user_id: string | null;
  token_hash: string | null;
  collected_at: string | null;
};

Deno.serve(async (req) => {
  const pre = handleOptions(req);
  if (pre) return pre;
  const origin = req.headers.get('origin');
  if (req.method !== 'POST') return json({ error: 'method-not-allowed' }, { status: 405 }, origin);

  try {
    const body = (await req.json().catch(() => ({}))) as {
      action?: string; secret_hash?: string; installed?: boolean; id?: string; secret?: string; user_id?: string;
    };
    const action = String(body.action ?? '');
    const service = serviceClient();
    const now = () => new Date().toISOString();

    // --- From the device -----------------------------------------------------

    if (action === 'ask') {
      const secretHash = String(body.secret_hash ?? '').toLowerCase();
      if (!/^[0-9a-f]{64}$/.test(secretHash)) return json({ ok: false, reason: 'bad-request' }, { status: 400 }, origin);

      const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || req.headers.get('cf-connecting-ip') || 'unknown';
      const { data: allowed } = await service.rpc('code_attempt_allowed', { p_ip: ip, p_limit: 6 });
      if (allowed === false) return json({ ok: false, reason: 'too-many-attempts' }, {}, origin);

      // Off until an account is marked as a test account.
      const { count: testAccounts, error: countErr } = await service
        .from('profiles').select('id', { count: 'exact', head: true }).eq('is_test', true);
      if (countErr) return json({ ok: false, reason: 'off' }, {}, origin);
      if (!testAccounts) return json({ ok: false, reason: 'off' }, {}, origin);

      // Sweep what is long over, then see who is waiting.
      await service.from('test_sign_ins').delete().lt('expires_at', new Date(Date.now() - 60 * 60_000).toISOString());
      const { data: waiting, error: waitErr } = await service
        .from('test_sign_ins').select('label').gt('expires_at', now()).is('collected_at', null);
      if (waitErr) return json({ ok: false, reason: 'off' }, {}, origin);
      if ((waiting ?? []).length >= MAX_WAITING) return json({ ok: false, reason: 'busy' }, {}, origin);

      const taken = new Set((waiting ?? []).map((w: { label: string }) => w.label));
      let label = makeLabel();
      for (let i = 0; i < 10 && taken.has(label); i++) label = makeLabel();

      const { data: row, error: insErr } = await service
        .from('test_sign_ins')
        .insert({
          label,
          secret_hash: secretHash,
          device: describeDevice(req.headers.get('user-agent') ?? '', body.installed === true),
          expires_at: new Date(Date.now() + ASK_MINUTES * 60_000).toISOString(),
        })
        .select('id, label, expires_at')
        .single();
      if (insErr || !row) return json({ error: insErr?.message ?? 'could-not-save' }, { status: 500 }, origin);
      return json({ ok: true, id: row.id, label: row.label, expires_at: row.expires_at }, {}, origin);
    }

    if (action === 'collect') {
      const id = String(body.id ?? '');
      const secret = String(body.secret ?? '');
      if (!UUID_RE.test(id) || !secret || secret.length > 200) return json({ ok: false, reason: 'bad-request' }, { status: 400 }, origin);

      const { data } = await service.from('test_sign_ins').select('*').eq('id', id).maybeSingle();
      const row = data as Row | null;
      // A wrong secret reads the same as an ask that is gone.
      if (!row || !sameHex(await sha256Hex(secret), row.secret_hash)) return json({ ok: true, status: 'gone' }, {}, origin);
      if (row.collected_at || row.expires_at <= now()) return json({ ok: true, status: 'gone' }, {}, origin);
      if (!row.approved_at || !row.token_hash) return json({ ok: true, status: 'waiting' }, {}, origin);

      // Hand it over once: whoever gets the row back here is the only one.
      const { data: took, error: takeErr } = await service
        .from('test_sign_ins')
        .update({ collected_at: now(), token_hash: null })
        .eq('id', id)
        .is('collected_at', null)
        .select('id');
      if (takeErr) return json({ error: takeErr.message }, { status: 500 }, origin);
      if (!took || took.length === 0) return json({ ok: true, status: 'gone' }, {}, origin);
      return json({ ok: true, status: 'approved', token_hash: row.token_hash }, {}, origin);
    }

    // --- From the Admin page: a super admin only -------------------------------

    if (action !== 'list' && action !== 'approve' && action !== 'dismiss') {
      return json({ ok: false, reason: 'bad-request' }, { status: 400 }, origin);
    }
    // Approving hands a device a sign-in to someone else's account. A person
    // does that, on the Admin page; an agent acting for a person never does,
    // whoever that person is. Same rule as admin-reset.
    if (action === 'approve' && isOAuthClientToken(req)) {
      return json({ ok: false, reason: 'not-through-an-agent' }, { status: 403 }, origin);
    }
    const caller = await requireSuperAdmin(userClient(req));

    if (action === 'list') {
      const { data: waiting, error: wErr } = await service
        .from('test_sign_ins')
        .select('id, label, device, created_at, expires_at')
        .gt('expires_at', now())
        .is('approved_at', null)
        .order('created_at', { ascending: true });
      if (wErr) return json({ error: wErr.message }, { status: 500 }, origin);

      const { data: profiles, error: pErr } = await service
        .from('profiles')
        .select('id, email, full_name, suspended_at, is_super_admin')
        .eq('is_test', true)
        .order('email', { ascending: true });
      if (pErr) return json({ error: pErr.message }, { status: 500 }, origin);

      const ids = (profiles ?? []).map((p: { id: string }) => p.id);
      const { data: members } = ids.length
        ? await service.from('charity_members').select('user_id, deactivated_at, charities(name, is_sandbox)').in('user_id', ids)
        : { data: [] };

      const accounts = (profiles ?? []).map((p: { id: string; email: string | null; full_name: string | null; suspended_at: string | null; is_super_admin: boolean }) => {
        const mine = ((members ?? []) as unknown as Array<{ user_id: string; deactivated_at: string | null; charities: { name: string; is_sandbox: boolean } | null }>)
          .filter((m) => m.user_id === p.id && !m.deactivated_at && m.charities);
        return {
          id: p.id,
          email: p.email,
          name: p.full_name,
          charities: mine.map((m) => m.charities!.name).sort(),
          ready: !p.suspended_at && !p.is_super_admin && mine.every((m) => m.charities!.is_sandbox),
        };
      });
      return json({ ok: true, waiting: waiting ?? [], accounts }, {}, origin);
    }

    const id = String(body.id ?? '');
    if (!UUID_RE.test(id)) return json({ ok: false, reason: 'bad-request' }, { status: 400 }, origin);

    if (action === 'dismiss') {
      const { error } = await service.from('test_sign_ins').delete().eq('id', id);
      if (error) return json({ error: error.message }, { status: 500 }, origin);
      return json({ ok: true }, {}, origin);
    }

    // approve
    const userId = String(body.user_id ?? '');
    if (!UUID_RE.test(userId)) return json({ ok: false, reason: 'bad-request' }, { status: 400 }, origin);

    const { data: askData } = await service.from('test_sign_ins').select('*').eq('id', id).maybeSingle();
    const ask = askData as Row | null;
    if (!ask || ask.approved_at || ask.expires_at <= now()) return json({ ok: false, reason: 'gone' }, {}, origin);

    const { data: target } = await service
      .from('profiles').select('id, email, is_test, is_super_admin, suspended_at').eq('id', userId).maybeSingle();
    if (!target || !target.is_test || !target.email) return json({ ok: false, reason: 'not-a-test-account' }, {}, origin);
    if (target.is_super_admin || target.suspended_at) return json({ ok: false, reason: 'not-a-test-account' }, {}, origin);

    const { data: memberRows, error: mErr } = await service
      .from('charity_members').select('charity_id, charities(is_sandbox)').eq('user_id', userId);
    if (mErr) return json({ error: mErr.message }, { status: 500 }, origin);
    const outside = ((memberRows ?? []) as unknown as Array<{ charities: { is_sandbox: boolean } | null }>)
      .some((m) => !m.charities?.is_sandbox);
    if (outside) return json({ ok: false, reason: 'not-in-sandbox' }, {}, origin);

    // The one-time sign-in. Its plain form never leaves this function: only the
    // hashed form is kept, for the device to collect.
    const { data: link, error: linkErr } = await service.auth.admin.generateLink({ type: 'magiclink', email: target.email });
    const tokenHash = link?.properties?.hashed_token ?? null;
    if (linkErr || !tokenHash) return json({ error: linkErr?.message ?? 'could-not-make-sign-in' }, { status: 500 }, origin);

    const { data: done, error: upErr } = await service
      .from('test_sign_ins')
      .update({
        approved_at: now(),
        approved_by: caller.id,
        user_id: userId,
        token_hash: tokenHash,
        expires_at: new Date(Date.now() + COLLECT_MINUTES * 60_000).toISOString(),
      })
      .eq('id', id)
      .is('approved_at', null)
      .gt('expires_at', now())
      .select('id');
    if (upErr) return json({ error: upErr.message }, { status: 500 }, origin);
    if (!done || done.length === 0) return json({ ok: false, reason: 'gone' }, {}, origin);

    await service.from('audit_log').insert({
      actor_id: caller.id,
      charity_id: null,
      entity_type: 'account',
      entity_id: userId,
      action: 'update',
      diff: { event: 'test-sign-in-approved', label: ask.label, device: ask.device },
    });
    return json({ ok: true }, {}, origin);
  } catch (err) {
    // The shared helpers refuse with a bare Response. Answer in the same shape
    // as everything else here, so the page can read it.
    if (err instanceof Response) {
      return json({ error: err.status === 403 ? 'forbidden' : err.status === 401 ? 'unauthorized' : 'failed' }, { status: err.status }, origin);
    }
    return json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 }, origin);
  }
});
