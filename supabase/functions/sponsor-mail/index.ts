// sponsor-mail: a rep's own Google Mail with one sponsor.
//
// Body: { action, ... }
//
//   status  {}
//     Whether the signed-in person's mailbox can be read at all: the
//     function's two secrets are set, the person's sign-in address is on an
//     allowed Workspace domain, and Google hands out a token for that mailbox
//     and names it back. Always answers 200, { ok: true, available }. The page
//     shows nothing at all while `available` is false, but for the one case
//     below.
//   list    { charity_id, customer_id, page_token? }
//     The conversations in the caller's own mailbox to or from the sponsor's
//     known addresses (the sponsor's people in the database, never an address
//     from the request), newest first, a page at a time, by their headers
//     alone. Nothing is kept.
//   open    { charity_id, customer_id, thread_id }
//     One of those conversations, with each mail's words. Only mail the
//     sponsor is on; a reply among colleagues is left out and counted.
//     Nothing is kept.
//
// Whose mailbox: the caller's own sign-in address, as the Auth server gives
// it, and no other. No request can name a mailbox: one that tries (`mailbox`,
// `as`, `email`, `user_id`) is refused before anything is read. An agent
// connected for a person (an OAuth client's token) is refused too: only the
// person, in the app, reads their mail.
//
// And only a person who signed in with Google, as that same address. An admin
// can hand a member a sign-in link or a temporary password (admin-reset), and
// a test account is signed in by a link (test-sign-in): a session made any of
// those ways is in the member's account without being the member, and reads
// no mail. `status` then answers { available: false, sign_in_with_google:
// true } so the page can say how to get in.
//
// What Google is asked for: a token for the one scope gmail.readonly. The
// function cannot send, label, move or delete mail.
//
// Secrets (set by the owner; never in the repo):
//   SPONSOR_MAIL_GOOGLE_KEY  the service account's JSON key
//   SPONSOR_MAIL_DOMAINS     the Workspace domains allowed, split by commas
//
// The log holds counts and Google's status codes. Never an address, a
// subject or a word of a mail.

import { handleOptions, json, refusal } from '../_shared/cors.ts';
import { isOAuthClientToken, requireUser, userClient } from '../_shared/supabase.ts';
import {
  GoogleRefusal,
  allowedDomains,
  cleanAddress,
  domainOf,
  gmailProfile,
  gmailThreadFull,
  gmailThreadHeaders,
  gmailThreads,
  googleToken,
  isLive,
  readMail,
  sponsorAddresses,
  sponsorMail,
  sponsorQuery,
  type Mail,
} from '../_shared/sponsor_mail.ts';

type AsCaller = ReturnType<typeof userClient>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Gmail's ids for a conversation are short hex words.
const THREAD_ID = /^[0-9a-zA-Z_-]{6,64}$/;
// A request may not say whose mailbox to read.
const NAMES_A_MAILBOX = ['mailbox', 'as', 'email', 'user_id', 'user', 'sub', 'impersonate'];

// How a session was made, as the Auth server writes it into the token (`amr`).
// Only these may be on a session that reads mail: a Google sign-in, and what
// keeps such a session going. A password, a sign-in link, a recovery or an
// invite is not on the list.
const SESSION_OK = ['oauth', 'token_refresh', 'totp'];

// The platform has already checked the token's signature (verify_jwt), and
// requireUser asks the Auth server about it again, so the claim is read as it
// stands.
function sessionMethods(req: Request): string[] {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const part = token.split('.')[1];
  if (!part) return [];
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)));
    if (!Array.isArray(claims?.amr)) return [];
    return claims.amr.map((m: unknown) => (typeof m === 'string' ? m : typeof (m as { method?: unknown })?.method === 'string' ? (m as { method: string }).method : '?'));
  } catch {
    return [];
  }
}

type Caller = {
  email?: string | null;
  email_confirmed_at?: string | null;
  identities?: { provider?: string; identity_data?: Record<string, unknown> | null }[] | null;
};

// This session was made by signing in with Google, as this very address.
function signedInWithGoogle(req: Request, user: Caller, mailbox: string): boolean {
  const methods = sessionMethods(req);
  if (!methods.includes('oauth') || !methods.every((m) => SESSION_OK.includes(m))) return false;
  return (user.identities ?? []).some((i) => i.provider === 'google' && cleanAddress(i.identity_data?.email) === mailbox);
}

const log = (line: Record<string, unknown>) => console.log(JSON.stringify({ fn: 'sponsor-mail', ...line }));

class Refused extends Error {
  status: number;
  constructor(status: number, word: string) {
    super(word);
    this.status = status;
  }
}

// The caller's own mailbox, or why it cannot be read. Never throws: `status`
// turns every "why" into "not available" and says nothing more.
function ownMailbox(req: Request, user: Caller): { mailbox: string; key: string } | { off: 'not-set-up' | 'no-address' | 'domain' | 'sign-in' } {
  const key = Deno.env.get('SPONSOR_MAIL_GOOGLE_KEY') ?? '';
  const domains = allowedDomains(Deno.env.get('SPONSOR_MAIL_DOMAINS'));
  if (!key || domains.length === 0) return { off: 'not-set-up' };
  // An address the person has proved is theirs, by a sign-in link or by Google.
  const mailbox = user.email_confirmed_at ? cleanAddress(user.email) : null;
  if (!mailbox) return { off: 'no-address' };
  if (!domains.includes(domainOf(mailbox))) return { off: 'domain' };
  if (!signedInWithGoogle(req, user, mailbox)) return { off: 'sign-in' };
  return { mailbox, key };
}

// The sponsor's addresses, read as the caller: the database's own rules decide
// whether this person may see this sponsor at all.
async function addressesOf(supabase: AsCaller, charityId: string, customerId: string, mailbox: string): Promise<string[]> {
  const { data: sponsor, error } = await supabase
    .from('customers')
    .select('id, charity_id')
    .eq('id', customerId)
    .eq('charity_id', charityId)
    .maybeSingle();
  if (error) throw new Refused(500, 'failed');
  if (!sponsor) throw new Refused(404, 'not-found');
  const { data: people, error: peopleError } = await supabase
    .from('customer_contacts')
    .select('email')
    .eq('customer_id', customerId)
    .eq('charity_id', charityId)
    .not('email', 'is', null)
    .limit(200);
  if (peopleError) throw new Refused(500, 'failed');
  return sponsorAddresses((people ?? []).map((p) => (p as { email: string | null }).email), mailbox);
}

// A member of the charity, and not switched off in it. The read of the sponsor
// above is fenced by the database as well; this is the function's own fence.
async function requireMember(supabase: AsCaller, userId: string, charityId: string) {
  const { data: profile } = await supabase.from('profiles').select('is_super_admin').eq('id', userId).maybeSingle();
  if ((profile as { is_super_admin?: boolean } | null)?.is_super_admin) return;
  const { data: m } = await supabase
    .from('charity_members')
    .select('role, deactivated_at')
    .eq('charity_id', charityId)
    .eq('user_id', userId)
    .maybeSingle();
  const member = m as { role?: string; deactivated_at?: string | null } | null;
  if (!member || member.deactivated_at) throw new Refused(403, 'forbidden');
}

const shown = (m: Mail) => ({
  id: m.gmail_message_id,
  sent_at: m.sent_at,
  direction: m.direction,
  from_name: m.from_name,
  from_email: m.from_email,
  to_emails: m.to_emails,
  cc_emails: m.cc_emails,
  subject: m.subject,
  body_text: m.body_text,
  attachments: m.attachments,
});

Deno.serve(async (req) => {
  const pre = handleOptions(req);
  if (pre) return pre;
  const origin = req.headers.get('origin');
  if (req.method !== 'POST') return json({ error: 'method-not-allowed' }, { status: 405 }, origin);

  let action = '';
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    action = typeof body.action === 'string' ? body.action : '';
    const str = (k: string) => (typeof body[k] === 'string' ? (body[k] as string) : '');

    if (NAMES_A_MAILBOX.some((k) => k in body)) return json({ error: 'own-mailbox-only' }, { status: 400 }, origin);
    if (isOAuthClientToken(req)) return json({ error: 'forbidden' }, { status: 403 }, origin);

    const supabase = userClient(req);
    const user = await requireUser(supabase);
    const own = ownMailbox(req, user);

    if (action === 'status') {
      if ('off' in own) {
        log({ action, available: false, why: own.off });
        // The one thing said to a rep whose mailbox could be read: how to get in.
        return json({ ok: true, available: false, ...(own.off === 'sign-in' ? { sign_in_with_google: true } : {}) }, {}, origin);
      }
      try {
        const token = await googleToken(own.key, own.mailbox);
        const profile = await gmailProfile(token);
        // Google names the mailbox the token opens. Anything but the caller's
        // own address means the setup is wrong, and nothing is offered.
        const same = cleanAddress(profile.emailAddress) === own.mailbox;
        log({ action, available: same, why: same ? null : 'other-mailbox' });
        return json({ ok: true, available: same }, {}, origin);
      } catch (err) {
        if (!(err instanceof GoogleRefusal)) throw err;
        log({ action, available: false, why: err.kind, google: err.status, said: err.message });
        return json({ ok: true, available: false }, {}, origin);
      }
    }

    if (action !== 'list' && action !== 'open') return json({ error: 'unknown-action' }, { status: 400 }, origin);

    const charityId = str('charity_id');
    const customerId = str('customer_id');
    if (!UUID.test(charityId) || !UUID.test(customerId)) return json({ error: 'missing-fields' }, { status: 400 }, origin);
    if ('off' in own) return json({ error: 'not-available' }, { status: 403 }, origin);
    await requireMember(supabase, user.id, charityId);
    const addresses = await addressesOf(supabase, charityId, customerId, own.mailbox);

    if (action === 'list') {
      // No address on file: there is nothing to look for, and Google is not asked.
      if (addresses.length === 0) {
        log({ action, addresses: 0, threads: 0 });
        return json({ ok: true, addresses: 0, threads: [], next_page_token: null }, {}, origin);
      }
      const pageToken = str('page_token');
      if (pageToken && !/^[0-9a-zA-Z_-]{1,256}$/.test(pageToken)) return json({ error: 'missing-fields' }, { status: 400 }, origin);
      const token = await googleToken(own.key, own.mailbox);
      const page = await gmailThreads(token, sponsorQuery(addresses), pageToken || undefined);
      const ids = (page.threads ?? []).map((t) => t.id);
      const threads = [];
      // Five at a time, in Gmail's own order.
      for (let i = 0; i < ids.length; i += 5) {
        const batch = await Promise.all(ids.slice(i, i + 5).map((id) => gmailThreadHeaders(token, id)));
        for (const t of batch) {
          const mail = (t.messages ?? []).filter(isLive).map((m) => readMail(m, own.mailbox)).filter((m) => m.everyone.some((a) => addresses.includes(a)));
          if (mail.length === 0) continue;
          mail.sort((a, b) => (a.sent_at ?? '').localeCompare(b.sent_at ?? ''));
          const last = mail[mail.length - 1];
          threads.push({
            thread_id: t.id,
            subject: mail[0].subject,
            count: mail.length,
            last_at: last.sent_at,
            last_direction: last.direction,
            last_from_name: last.from_name,
            last_from_email: last.from_email,
            snippet: last.snippet,
          });
        }
      }
      log({ action, addresses: addresses.length, threads: threads.length, more: !!page.nextPageToken });
      return json({ ok: true, addresses: addresses.length, threads, next_page_token: page.nextPageToken ?? null }, {}, origin);
    }

    // open
    const threadId = str('thread_id');
    if (!THREAD_ID.test(threadId)) return json({ error: 'missing-fields' }, { status: 400 }, origin);
    if (addresses.length === 0) return json({ error: 'not-found' }, { status: 404 }, origin);
    const token = await googleToken(own.key, own.mailbox);
    const { mail, leftOut } = sponsorMail(await gmailThreadFull(token, threadId), own.mailbox, addresses);
    // A conversation the sponsor is not on is not this sponsor's, whatever its id.
    if (mail.length === 0) return json({ error: 'not-found' }, { status: 404 }, origin);
    log({ action, mail: mail.length, left_out: leftOut });
    return json({ ok: true, thread_id: threadId, subject: mail[0].subject, mail: mail.map(shown), left_out: leftOut }, {}, origin);
  } catch (err) {
    if (err instanceof Response) return refusal(err, origin);
    if (err instanceof Refused) return json({ error: err.message }, { status: err.status }, origin);
    if (err instanceof GoogleRefusal) {
      log({ action, error: err.kind, google: err.status, said: err.message });
      return json({ error: err.kind }, { status: err.kind === 'not-found' ? 404 : 502 }, origin);
    }
    log({ action, error: 'failed' });
    return json({ error: 'failed' }, { status: 500 }, origin);
  }
});
