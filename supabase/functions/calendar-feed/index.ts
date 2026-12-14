// calendar-feed
//
// Public (verify_jwt = false): a phone's calendar app calls it, with no
// sign-in. It answers one address per rep per charity with that rep's open
// follow-ups there, as an iCalendar file: what the Calendar shows under Mine
// (card #4, question 7).
//
//   GET .../functions/v1/calendar-feed/<secret>.ics
//
// The secret is the only key. It is made under Settings, kept in
// `calendar_feeds`, and looked up here with the service role. Anyone holding
// the address can read the feed until the rep replaces it or turns it off, so
// the file carries no more than a rep needs: the day, the person's name, the
// sponsor's name, the reason, and a link back into the app. No phone number
// and no email address.
//
// What it answers
//   an address in use            the rep's follow-ups that are not done
//   an address of the right      a calendar with nothing in it, so a phone
//   shape that is nobody's, or   still subscribed drops what it was holding.
//   whose owner is deactivated   It looks the same whichever of those it is.
//   or gone from the charity
//   anything else                404
//   the database cannot answer   503, so the phone keeps what it has
//
// A follow-up with a time (`follow_ups.due_time`, read in the charity's
// `default_tz`) is an event at that time. One without, and every follow-up on
// a database from before that column, is an all-day event.

import { serviceClient } from '../_shared/supabase.ts';
import { buildCalendar, emptyCalendar, tokenFromUrl, type FeedFollowUp } from '../_shared/calendar_feed.ts';

const APP_BASE = 'https://charitytooling.com';

// The most follow-ups one feed carries, soonest first. The API's own limit.
const MAX_ROWS = 1000;

Deno.serve(async (req) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return plain('method-not-allowed', 405);
  const token = tokenFromUrl(new URL(req.url));
  if (!token) return plain('not-found', 404);

  const service = serviceClient();

  const feed = await service
    .from('calendar_feeds')
    .select('user_id, charity_id')
    .eq('token', token)
    .maybeSingle();
  if (feed.error) return unavailable('feed lookup', feed.error.message);
  if (!feed.data) return calendar(req, emptyCalendar());
  const { user_id: userId, charity_id: charityId } = feed.data as { user_id: string; charity_id: string };

  // Only someone who still works at the charity.
  const member = await service
    .from('charity_members')
    .select('deactivated_at')
    .eq('charity_id', charityId)
    .eq('user_id', userId)
    .maybeSingle();
  if (member.error) return unavailable('membership', member.error.message);
  if (!member.data || member.data.deactivated_at !== null) return calendar(req, emptyCalendar());

  const charity = await service.from('charities').select('name, default_tz').eq('id', charityId).maybeSingle();
  if (charity.error || !charity.data) return unavailable('charity', charity.error?.message ?? 'missing');

  const rows = await openFollowUps(service, charityId, userId);
  if (rows === null) return unavailable('follow-ups', 'read failed');

  return calendar(
    req,
    buildCalendar({
      charityName: (charity.data.name as string | null)?.trim() || 'CharityTooling',
      tz: (charity.data.default_tz as string | null) || 'UTC',
      now: new Date(),
      appBase: APP_BASE,
      rows,
    }),
  );
});

// The rep's follow-ups in the charity that are not done, soonest first: the
// same rows the Calendar shows under Mine. Null when the database cannot
// answer.
async function openFollowUps(
  service: ReturnType<typeof serviceClient>,
  charityId: string,
  userId: string,
): Promise<FeedFollowUp[] | null> {
  const columns =
    'id, due_date, reason, customer_id, customer:customers(display_name), contact:customer_contacts(first_name, last_name)';
  const read = (select: string, omitMeetings = false) => {
    const query = service
      .from('follow_ups')
      .select(select)
      .eq('charity_id', charityId)
      .eq('assigned_to', userId)
      .in('status', ['open', 'snoozed'])
      .order('due_date', { ascending: true })
      .limit(MAX_ROWS);
    return omitMeetings ? query.is('google_meeting_id', null) : query;
  };

  // With the time of day when the database has that column, without it when
  // it does not: asking for a column that is not there is refused.
  // A Google meeting is already an event. Filter before the row limit.
  let res = await read(`${columns}, due_time`, true);
  if (res.error?.code === '42703') res = await read(`${columns}, due_time`);
  if (res.error?.code === '42703') res = await read(columns);
  if (res.error || !res.data) {
    console.error('calendar-feed: follow-ups unavailable', res.error?.message);
    return null;
  }

  type Raw = {
    id: string;
    due_date: string;
    due_time?: string | null;
    reason: string | null;
    customer_id: string;
    customer: { display_name: string | null } | null;
    contact: { first_name: string | null; last_name: string | null } | null;
  };
  return (res.data as unknown as Raw[]).map((r) => ({
    id: r.id,
    due_date: r.due_date,
    due_time: r.due_time ?? null,
    reason: r.reason,
    customer_id: r.customer_id,
    // The name only. A person saved with an email and no name is left out
    // of the title: the feed carries no email address.
    person: `${r.contact?.first_name ?? ''} ${r.contact?.last_name ?? ''}`.trim() || null,
    sponsor: r.customer?.display_name?.trim() || null,
  }));
}

function calendar(req: Request, body: string): Response {
  return new Response(req.method === 'HEAD' ? null : body, {
    status: 200,
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': 'inline; filename="follow-ups.ics"',
      // Nobody in between keeps a copy, and no search engine lists it.
      'cache-control': 'private, no-store',
      'x-robots-tag': 'noindex, nofollow',
    },
  });
}

function plain(body: string, status: number): Response {
  return new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}

// The secret is never written to the log.
function unavailable(what: string, message: string): Response {
  console.error(`calendar-feed: ${what} unavailable`, message);
  return plain('try-again-later', 503);
}
