// google-meeting: a new Google Meet for each meeting, made as an event on the
// rep's own Google Calendar (card #25).
//
// Body: { action, ... }
//
//   status  { charity_id? }
//     Whether a meeting can be made for the signed-in person: the key is set,
//     their proved Google address is on an allowed Workspace domain (the
//     secret's, or one on that charity's own list), the session was made by
//     signing in with Google, Google hands out a Calendar token for that
//     address, and the primary calendar it opens is theirs. Always answers
//     200, { ok: true, available }, and when it is not available, at most one
//     of these, so the page can say why:
//       sign_in_with_google: true  the address would do; sign in with Google
//       connect: true, domains     the charity has a list and no proved
//                                  address of theirs is on it
//       not_granted: true          Google refused the token because the
//                                  Workspace has not given the app the
//                                  Calendar events permission yet
//     When it is available it names the address in use (`address`), to the
//     caller alone: it is their own.
//
// make, move and cancel require an active membership and a matching calendar.
//
// Whose calendar: the caller's own, by the rules in _shared/google_account.ts,
// which are `sponsor-mail`'s. No request can name an address or a calendar:
// one that tries is refused before anything is read. An agent connected for a
// person (an OAuth client's token) is refused too. The mail-reading switch of
// card #21 is not read: a rep who turned mail reading off still makes
// meetings (the card's call 6).
//
// What Google is asked for: a token for the Calendar events scope alone
// (_shared/google_calendar.ts). `status` reads the calendar access role and
// nothing else: no event is read or written.
//
// Secrets (set by the owner; never in the repo), the same as sponsor-mail's,
// because the Workspace's delegation entry is the same (the card's call 8):
//   SPONSOR_MAIL_GOOGLE_KEY  the service account's JSON key
//   SPONSOR_MAIL_DOMAINS     Workspace domains allowed for every charity
//
// The log holds which answer was given and Google's status codes. Never an
// address.

import { schedule } from './schedule.ts';
import { handleOptions, json, refusal } from '../_shared/cors.ts';
import { isOAuthClientToken, requireUser, userClient } from '../_shared/supabase.ts';
import { GoogleRefusal, NAMES_AN_ACCOUNT, allowedDomains, delegatedToken, notGranted, ownAccount } from '../_shared/google_account.ts';
import { CALENDAR_EVENTS, ownsCalendar } from '../_shared/google_calendar.ts';

type AsCaller = ReturnType<typeof userClient>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// How many domains one charity's list may hold (sponsor-mail's figure).
const MAX_DOMAINS = 20;

const log = (line: Record<string, unknown>) => console.log(JSON.stringify({ fn: 'google-meeting', ...line }));

// The charity's own list of mail domains, read as the caller: the database
// shows a charity's list only to its members. No charity named, no table yet,
// or a read that failed: none.
async function charityDomains(supabase: AsCaller, charityId: string | null): Promise<string[]> {
  if (!charityId) return [];
  const { data, error } = await supabase.from('sponsor_mail_domains').select('domain').eq('charity_id', charityId).limit(MAX_DOMAINS);
  if (error) return [];
  return allowedDomains(((data ?? []) as { domain: string }[]).map((r) => r.domain).join(','));
}

Deno.serve(async (req) => {
  const pre = handleOptions(req);
  if (pre) return pre;
  const origin = req.headers.get('origin');
  if (req.method !== 'POST') return json({ error: 'method-not-allowed' }, { status: 405 }, origin);

  let action = '';
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    action = typeof body.action === 'string' ? body.action : '';
    const named = typeof body.charity_id === 'string' ? body.charity_id : '';

    if (NAMES_AN_ACCOUNT.some((k) => k in body)) return json({ error: 'own-calendar-only' }, { status: 400 }, origin);
    if (isOAuthClientToken(req)) return json({ error: 'forbidden' }, { status: 403 }, origin);

    const supabase = userClient(req);
    const user = await requireUser(supabase);

    if (!['status', 'make', 'move', 'cancel'].includes(action)) return json({ error: 'unknown-action' }, { status: 400 }, origin);

    const key = Deno.env.get('SPONSOR_MAIL_GOOGLE_KEY') ?? '';
    const own = key
      ? ownAccount(req, user, allowedDomains(Deno.env.get('SPONSOR_MAIL_DOMAINS')), await charityDomains(supabase, UUID.test(named) ? named : null))
      : ({ off: 'not-set-up' } as const);

    if ('off' in own) {
      if (action !== 'status') return json({ error: 'calendar-unavailable' }, { status: 403 }, origin);
      log({ action, available: false, why: own.off });
      return json(
        {
          ok: true,
          available: false,
          ...(own.off === 'sign-in' ? { sign_in_with_google: true } : {}),
          ...(own.off === 'connect' ? { connect: true, domains: own.domains } : {}),
        },
        {},
        origin,
      );
    }

    try {
      const token = await delegatedToken(key, own.address, CALENDAR_EVENTS);
      // Google confirms the caller owns this calendar. Anything but the caller's own
      // address means the setup is wrong, and nothing is offered.
      const same = await ownsCalendar(token, own.address);
      if (action !== 'status') {
        if (!same) return json({ error: 'calendar-unavailable' }, { status: 403 }, origin);
        return json(await schedule(supabase, user.id, own.address, token, body), {}, origin);
      }
      log({ action, available: same, why: same ? null : 'other-calendar' });
      return json({ ok: true, available: same, ...(same ? { address: own.address, scheduling: true } : {}) }, {}, origin);
    } catch (err) {
      if (!(err instanceof GoogleRefusal)) throw err;
      if (action !== 'status') return json({ error: 'check-calendar' }, { status: 502 }, origin);
      const ungranted = notGranted(err);
      log({ action, available: false, why: ungranted ? 'not-granted' : err.kind, google: err.status });
      return json({ ok: true, available: false, ...(ungranted ? { not_granted: true } : {}) }, {}, origin);
    }
  } catch (err) {
    if (err instanceof Response) return refusal(err, origin);
    log({ action, error: 'failed' });
    return json({ error: 'failed' }, { status: 500 }, origin);
  }
});
