// access-requests
//
// The two emails behind CharityTooling's sign-in requests (see
// 20261204000000_charity_access_requests.sql). The database is the source of
// truth; this function only sends mail, and never sends the same one twice.
//
// Body: { action: 'notify-new' }
//   Called by the person right after their request is created. Emails every
//   super admin once per request, and at most MAX_PER_HOUR requests an hour:
//   anyone with a Google account can ask, so a burst waits on the Sign-in
//   requests page instead of filling an inbox.
//   -> { ok: true, sent: boolean, reason?: string }
//
// Body: { action: 'notify-approved', request_id: string }
//   Called by the super admin right after approving. Emails the person once.
//   Nothing is ever sent on a rejection.
//   -> { ok: true, sent: boolean, reason?: string }
//
// Auth: verify_jwt = true. notify-new acts only on the caller's own request;
// notify-approved needs a super admin.
//
// The auth-email hook cannot send these: it only fires for Supabase Auth's own
// emails, and a Google sign-in sends none.

import { handleOptions, json, refusal } from '../_shared/cors.ts';
import { requireSuperAdmin, requireUser, serviceClient, userClient } from '../_shared/supabase.ts';

const SITE = 'https://charitytooling.com';
const FROM = 'CharityTooling <hello@charitytooling.com>';
const MAX_PER_HOUR = 5;

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
// Names and notes come from the person asking. Keep them on one line and short
// wherever they end up in a subject.
const oneLine = (s: string, max: number) => s.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, max);

interface Mail { subject: string; lead: string; rows?: Array<[string, string]>; quote?: string | null; button: string; link: string; after: string }

function compose(m: Mail) {
  const rows = (m.rows ?? []).map(([k, v]) =>
    `<tr><td style="padding:2px 12px 2px 0;font-size:16px;color:#5f5b52;vertical-align:top">${esc(k)}</td><td style="padding:2px 0;font-size:16px;font-weight:600;word-break:break-word">${esc(v)}</td></tr>`).join('');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(m.subject)}</title></head>
<body style="margin:0;padding:0;background:#f4f2ec;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1b1a17">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ec"><tr><td align="center" style="padding:28px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:18px;border:1px solid #e6e2d8">
<tr><td style="padding:28px 28px 8px">
  <table role="presentation" cellpadding="0" cellspacing="0"><tr>
    <td style="width:40px;height:40px;border-radius:11px;background:#2563eb;color:#ffffff;font-weight:700;font-size:16px;text-align:center;vertical-align:middle">CT</td>
    <td style="padding-left:12px;font-size:18px;font-weight:700">CharityTooling</td>
  </tr></table>
</td></tr>
<tr><td style="padding:12px 28px 0;font-size:19px;line-height:1.5">${esc(m.lead)}</td></tr>
${rows ? `<tr><td style="padding:16px 28px 0"><table role="presentation" cellpadding="0" cellspacing="0">${rows}</table></td></tr>` : ''}
${m.quote ? `<tr><td style="padding:16px 28px 0"><div style="border-left:3px solid #e6e2d8;padding:4px 0 4px 14px;font-size:16px;line-height:1.5;color:#3d3a34;white-space:pre-wrap;word-break:break-word">${esc(m.quote)}</div></td></tr>` : ''}
<tr><td style="padding:24px 28px 0"><a href="${esc(m.link)}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:700;font-size:19px;padding:16px 26px;border-radius:14px">${esc(m.button)}</a></td></tr>
<tr><td style="padding:22px 28px 28px;font-size:16px;line-height:1.5;color:#5f5b52">${esc(m.after)}</td></tr>
</table>
<p style="max-width:520px;margin:16px 0 0;font-size:13px;line-height:1.5;color:#8a857a">If the button doesn't work, copy this address into your browser:<br><span style="word-break:break-all">${esc(m.link)}</span></p>
</td></tr></table></body></html>`;
  const text = [
    m.lead, '',
    ...(m.rows ?? []).map(([k, v]) => `${k}: ${v}`),
    ...(m.quote ? ['', `"${m.quote}"`] : []),
    '', `${m.button}: ${m.link}`, '', m.after,
  ].join('\n');
  return { html, text };
}

async function send(to: string[], m: Mail): Promise<{ ok: boolean; detail: string }> {
  const { html, text } = compose(m);
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: FROM, to, subject: m.subject, html, text }),
  });
  const detail = await r.text();
  return { ok: r.ok, detail: `${r.status} ${detail.slice(0, 200)}` };
}

type Svc = ReturnType<typeof serviceClient>;

async function notifyNew(svc: Svc, callerId: string) {
  const { data: req } = await svc
    .from('charity_access_requests')
    .select('id, email, full_name, note, provider, status, notified_at')
    .eq('user_id', callerId)
    .maybeSingle();
  if (!req || req.status !== 'pending') return { ok: true, sent: false, reason: 'no-pending-request' };
  if (req.notified_at) return { ok: true, sent: false, reason: 'already-sent' };

  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const { count } = await svc
    .from('charity_access_requests')
    .select('id', { count: 'exact', head: true })
    .gt('notified_at', hourAgo);
  if ((count ?? 0) >= MAX_PER_HOUR) return { ok: true, sent: false, reason: 'hourly-cap' };

  const { data: admins } = await svc.from('profiles').select('email').eq('is_super_admin', true).is('suspended_at', null);
  const to = (admins ?? []).map((a) => a.email as string | null).filter((e): e is string => !!e);
  if (to.length === 0) return { ok: true, sent: false, reason: 'no-admin-address' };

  // Claim the send first. Two calls at once: only one gets the row back.
  const { data: claimed } = await svc
    .from('charity_access_requests')
    .update({ notified_at: new Date().toISOString() })
    .eq('id', req.id)
    .is('notified_at', null)
    .select('id');
  if (!claimed || claimed.length === 0) return { ok: true, sent: false, reason: 'already-sent' };

  const name = oneLine((req.full_name as string | null) || (req.email as string), 80);
  const res = await send(to, {
    subject: `New sign-in request: ${name}`,
    lead: `${name} signed in to CharityTooling${req.provider === 'google' ? ' with Google' : ''} and is waiting for your approval.`,
    rows: [['Name', oneLine((req.full_name as string | null) || 'Not given', 120)], ['Email', req.email as string]],
    quote: (req.note as string | null) || null,
    button: 'Review',
    link: `${SITE}/#/admin/requests`,
    after: 'They cannot see any charity data until you approve them. Rejecting does not block the account, and you can approve it later.',
  });
  if (!res.ok) {
    await svc.from('charity_access_requests').update({ notified_at: null }).eq('id', req.id);
    console.error('access-requests notify-new: resend failed', res.detail);
    return { ok: false, sent: false, reason: 'resend-failed' };
  }
  return { ok: true, sent: true };
}

async function notifyApproved(svc: Svc, requestId: string) {
  const { data: req } = await svc
    .from('charity_access_requests')
    .select('id, email, full_name, status, charity_id, approval_emailed_at')
    .eq('id', requestId)
    .maybeSingle();
  if (!req || req.status !== 'approved') return { ok: true, sent: false, reason: 'not-approved' };
  if (req.approval_emailed_at) return { ok: true, sent: false, reason: 'already-sent' };
  if (!req.email) return { ok: true, sent: false, reason: 'no-address' };

  const { data: claimed } = await svc
    .from('charity_access_requests')
    .update({ approval_emailed_at: new Date().toISOString() })
    .eq('id', req.id)
    .eq('status', 'approved')
    .is('approval_emailed_at', null)
    .select('id');
  if (!claimed || claimed.length === 0) return { ok: true, sent: false, reason: 'already-sent' };

  let charity = '';
  if (req.charity_id) {
    const { data: c } = await svc.from('charities').select('name').eq('id', req.charity_id).maybeSingle();
    charity = oneLine((c?.name as string | null) ?? '', 120);
  }
  const first = oneLine(((req.full_name as string | null) || '').split(' ')[0] || '', 40);
  const res = await send([req.email as string], {
    subject: charity ? `You're in: ${charity} on CharityTooling` : `You're in: CharityTooling`,
    lead: `${first ? `Hi ${first}, you` : 'You'} have been approved${charity ? ` to work with ${charity}` : ''} on CharityTooling.`,
    button: 'Open CharityTooling',
    link: `${SITE}/#/sign-in`,
    after: 'Sign in the same way you did before.',
  });
  if (!res.ok) {
    await svc.from('charity_access_requests').update({ approval_emailed_at: null }).eq('id', req.id);
    console.error('access-requests notify-approved: resend failed', res.detail);
    return { ok: false, sent: false, reason: 'resend-failed' };
  }
  return { ok: true, sent: true };
}

Deno.serve(async (req) => {
  const pre = handleOptions(req);
  if (pre) return pre;
  const origin = req.headers.get('origin');
  if (req.method !== 'POST') return json({ error: 'method-not-allowed' }, { status: 405 }, origin);
  if (!Deno.env.get('RESEND_API_KEY')) return json({ error: 'resend-not-configured' }, { status: 500 }, origin);

  try {
    const body = (await req.json().catch(() => ({}))) as { action?: string; request_id?: string };
    const user = userClient(req);
    const svc = serviceClient();

    if (body.action === 'notify-new') {
      const caller = await requireUser(user);
      const out = await notifyNew(svc, caller.id);
      return json(out, { status: out.ok ? 200 : 502 }, origin);
    }
    if (body.action === 'notify-approved') {
      await requireSuperAdmin(user);
      if (!body.request_id || !/^[0-9a-f-]{36}$/i.test(body.request_id)) return json({ error: 'missing-fields' }, { status: 400 }, origin);
      const out = await notifyApproved(svc, body.request_id);
      return json(out, { status: out.ok ? 200 : 502 }, origin);
    }
    return json({ error: 'unknown-action' }, { status: 400 }, origin);
  } catch (err) {
    if (err instanceof Response) return refusal(err, origin);
    return json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 }, origin);
  }
});
