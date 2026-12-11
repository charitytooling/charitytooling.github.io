// email-webhook
//
// Public endpoint (verify_jwt = false in config.toml). The mail service
// (Resend) posts here when an email the app sent is delivered, is delayed,
// bounces or is marked as spam, and this writes that onto the email's row in
// email_log, where the sponsor's History reads it.
//
// It does nothing until the secret RESEND_WEBHOOK_SECRET is set on this
// function: without it every request is answered "not-configured". With it,
// only a request the mail service signed with that secret is acted on.
//
// What it can change is one column, email_log.status, of a row whose
// resend_id is the email the message names, and only forward (see
// _shared/email_status.ts). Mail it has no row for is answered "ok" and
// ignored: sign-in mail, digests, and the mail of any other app that sends
// through the same account.
//
// Opens and clicks are not tracked.

import { mayReplace, signedByMailService, statusFromEvent } from '../_shared/email_status.ts';
import { serviceClient } from '../_shared/supabase.ts';

const say = (words: string, status = 200) =>
  new Response(words, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });

// The mail service's messages are a few hundred bytes. Nothing this long is one.
const MAX_BODY = 256_000;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return say('method-not-allowed', 405);

  const secret = (Deno.env.get('RESEND_WEBHOOK_SECRET') ?? '').trim();
  if (!secret) return say('not-configured', 503);

  const raw = await req.text();
  if (raw.length > MAX_BODY) return say('too-large', 413);

  const signed = await signedByMailService(
    raw,
    {
      id: req.headers.get('svix-id'),
      timestamp: req.headers.get('svix-timestamp'),
      signature: req.headers.get('svix-signature'),
    },
    secret,
  );
  if (!signed) return say('invalid-signature', 401);

  let event: { type?: unknown; data?: { email_id?: unknown } };
  try {
    event = JSON.parse(raw);
  } catch {
    return say('invalid-json', 400);
  }

  const next = statusFromEvent(event?.type);
  const emailId = typeof event?.data?.email_id === 'string' ? event.data.email_id : '';
  if (!next || !emailId) return say('ok-ignored');

  const svc = serviceClient();
  const { data: rows, error } = await svc.from('email_log').select('id, status').eq('resend_id', emailId).limit(5);
  // A failure here is answered as one, so the mail service tries again later.
  if (error) return say('read-failed', 500);
  if (!rows || rows.length === 0) return say('ok-unknown-email');

  let changed = 0;
  for (const row of rows as { id: string; status: string | null }[]) {
    if (!mayReplace(row.status, next)) continue;
    // Only if the row still says what was just read: two messages arriving
    // together cannot put an older word over a newer one.
    let q = svc.from('email_log').update({ status: next }).eq('id', row.id);
    q = row.status === null ? q.is('status', null) : q.eq('status', row.status);
    const { data: done, error: writeError } = await q.select('id');
    if (writeError) return say('write-failed', 500);
    changed += (done ?? []).length;
  }
  return say(changed > 0 ? 'ok' : 'ok-no-change');
});
