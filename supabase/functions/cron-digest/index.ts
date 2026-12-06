// cron-digest
//
// Invoked hourly by pg_cron. For each charity, computes the local hour/day in
// the charity's `default_tz` and dispatches push digests when appropriate.
//
//   8am local, every day  -> each rep's own follow-ups, due today and overdue
//                            (per-user opt-in)
//   8am local, Monday     -> update queue weekly digest (per-user opt-in)
//
// The follow-up reminder is per rep once follow_ups has assigned_to (card #4).
// On a database without that column it sends what it always did: one count
// for the whole charity, to every member who opted in.
//
// Auth: must be called with a service-role bearer token. We additionally check
// the calling JWT role to keep this endpoint locked to internal use.

import webpush from 'npm:web-push@3.6.7';
import { serviceClient } from '../_shared/supabase.ts';
import {
  charityWideDigest,
  followUpDigestFor,
  type DueFollowUp,
} from '../_shared/followup_digest.ts';

interface PushBody {
  title: string;
  body: string;
  url?: string;
}

const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY');
const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY');
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:noreply@charitytooling.com';

if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method-not-allowed', { status: 405 });
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return new Response('vapid-not-configured', { status: 500 });

  // The Supabase platform verifies the JWT signature (verify_jwt = true in
  // config.toml). We additionally require role = service_role so that no
  // user-scoped JWT can hit the digest fan-out. Reading the role claim from
  // an already-verified JWT only requires decoding the payload segment.
  const auth = req.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
  const parts = auth.split('.');
  if (parts.length !== 3) return new Response('forbidden', { status: 403 });
  try {
    const padded = parts[1] + '==='.slice((parts[1].length + 3) % 4);
    const payload = JSON.parse(atob(padded.replace(/-/g, '+').replace(/_/g, '/')));
    if (payload?.role !== 'service_role') return new Response('forbidden', { status: 403 });
  } catch {
    return new Response('forbidden', { status: 403 });
  }

  const service = serviceClient();
  const { data: charities } = await service.from('charities').select('id, name, default_tz');
  if (!charities) return new Response('ok-no-charities', { status: 200 });

  const todayUtc = new Date();
  let totalSent = 0;

  for (const c of charities) {
    const { hour, isMonday, ymd } = localClock(todayUtc, c.default_tz);
    if (hour !== 8) continue;

    // follow-ups due today and overdue, each rep their own
    totalSent += await sendFollowUpDigests(service, c.id, c.name, ymd);

    // weekly update queue (Monday only)
    if (isMonday) {
      const incomplete = await countIncomplete(service, c.id);
      if (incomplete >= 10) {
        totalSent += await fanOutToCharity(service, c.id, 'update_queue_weekly', {
          title: `${incomplete} contacts need updates`,
          body: `${c.name}: a weekly nudge to refresh your ledger.`,
          url: '/#/update',
        });
      }
    }
  }

  return Response.json({ ok: true, sent: totalSent });
});

function localClock(d: Date, tz: string): { hour: number; isMonday: boolean; ymd: string } {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour: 'numeric',
    hour12: false,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = Object.fromEntries(dtf.formatToParts(d).map((p) => [p.type, p.value]));
  const hour = Number(parts.hour) % 24;
  const isMonday = parts.weekday === 'Mon';
  const ymd = `${parts.year}-${parts.month}-${parts.day}`;
  return { hour, isMonday, ymd };
}

// The morning follow-up reminder for one charity. Returns how many pushes
// went out.
async function sendFollowUpDigests(
  service: ReturnType<typeof serviceClient>,
  charityId: string,
  charityName: string,
  ymd: string,
): Promise<number> {
  const rows = await dueFollowUps(service, charityId, ymd);

  // No owners in this database yet (or the read failed): the old reminder.
  if (rows === null) {
    const count = await countFollowUpsDueOnDate(service, charityId, ymd);
    if (count === 0) return 0;
    return fanOutToCharity(service, charityId, 'followups_due', {
      ...charityWideDigest(count, charityName),
      url: '/#/calendar',
    });
  }
  if (rows.length === 0) return 0;

  // Only people still working here: the push names a person at a sponsor.
  const subs = await subscriptionsFor(service, charityId, 'followups_due', true);
  const byUser = new Map<string, PushSub[]>();
  for (const s of subs) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);

  let sent = 0;
  for (const [userId, userSubs] of byUser) {
    const digest = followUpDigestFor(userId, rows, ymd, charityName);
    if (!digest) continue;
    sent += await pushTo(service, userSubs, { ...digest, url: '/#/calendar' });
  }
  return sent;
}

// Every follow-up in the charity that is not done and is due today or
// earlier, oldest first, with who it belongs to, the person and the sponsor.
// Null when the database cannot answer, which is how a database from before
// card #4's migration (no assigned_to, no contact_id) is told apart.
async function dueFollowUps(
  service: ReturnType<typeof serviceClient>,
  charityId: string,
  ymd: string,
): Promise<DueFollowUp[] | null> {
  const { data, error } = await service
    .from('follow_ups')
    .select(
      'due_date, assigned_to, customer:customers(display_name), contact:customer_contacts(first_name, last_name, email)',
    )
    .eq('charity_id', charityId)
    .neq('status', 'done')
    .lte('due_date', ymd)
    .order('due_date', { ascending: true });
  if (error || !data) {
    // Expected before the migration. After it, this line in the function's
    // log is the sign that reps are getting the old charity-wide count.
    console.error('cron-digest: per-rep follow-ups unavailable, sending the charity-wide count', error?.message);
    return null;
  }

  type Raw = {
    due_date: string;
    assigned_to: string | null;
    customer: { display_name: string | null } | null;
    contact: { first_name: string | null; last_name: string | null; email: string | null } | null;
  };
  return (data as unknown as Raw[]).map((r) => {
    const name = `${r.contact?.first_name ?? ''} ${r.contact?.last_name ?? ''}`.trim();
    return {
      due_date: r.due_date,
      assigned_to: r.assigned_to ?? null,
      person: name || r.contact?.email?.trim() || null,
      sponsor: r.customer?.display_name?.trim() || null,
    };
  });
}

async function countFollowUpsDueOnDate(service: ReturnType<typeof serviceClient>, charityId: string, ymd: string) {
  const { count } = await service
    .from('follow_ups')
    .select('id', { head: true, count: 'exact' })
    .eq('charity_id', charityId)
    .eq('status', 'open')
    .lte('due_date', ymd);
  return count ?? 0;
}

async function countIncomplete(service: ReturnType<typeof serviceClient>, charityId: string) {
  const { count } = await service
    .from('customers')
    .select('id', { head: true, count: 'exact' })
    .eq('charity_id', charityId)
    .lt('completeness_score', 100);
  return count ?? 0;
}

type PrefKey = 'followups_due' | 'update_queue_weekly' | 'new_donation' | 'invited_to_charity';

interface PushSub {
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

async function fanOutToCharity(
  service: ReturnType<typeof serviceClient>,
  charityId: string,
  prefKey: PrefKey,
  payload: PushBody,
): Promise<number> {
  return pushTo(service, await subscriptionsFor(service, charityId, prefKey, false), payload);
}

// The devices of every member of the charity who asked for this kind of
// push. `activeOnly` leaves out a member who has not accepted yet or has been
// deactivated.
async function subscriptionsFor(
  service: ReturnType<typeof serviceClient>,
  charityId: string,
  prefKey: PrefKey,
  activeOnly: boolean,
): Promise<PushSub[]> {
  const { data: members } = await service
    .from('charity_members')
    .select('user_id, accepted_at, deactivated_at')
    .eq('charity_id', charityId);
  const userIds = (members ?? [])
    .filter((m) => !activeOnly || (m.accepted_at !== null && m.deactivated_at === null))
    .map((m) => m.user_id);
  if (!userIds.length) return [];

  const { data: prefs } = await service
    .from('notification_preferences')
    .select(`user_id, ${prefKey}`)
    .in('user_id', userIds);
  const eligible = (prefs ?? [])
    .filter((p) => (p as Record<string, unknown>)[prefKey])
    .map((p) => (p as unknown as { user_id: string }).user_id);
  if (!eligible.length) return [];

  const { data: subs } = await service
    .from('push_subscriptions')
    .select('*')
    .in('user_id', eligible);
  return (subs ?? []) as PushSub[];
}

// Sends one payload to each device. An endpoint the push service says is
// gone is deleted. Returns how many went out.
async function pushTo(
  service: ReturnType<typeof serviceClient>,
  subs: PushSub[],
  payload: PushBody,
): Promise<number> {
  if (!subs.length) return 0;
  const serialized = JSON.stringify(payload);
  let sent = 0;
  const expired: string[] = [];

  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          serialized,
        );
        sent += 1;
      } catch (err) {
        const e = err as { statusCode?: number };
        if (e.statusCode === 404 || e.statusCode === 410) expired.push(s.endpoint);
      }
    }),
  );

  if (expired.length) {
    await service.from('push_subscriptions').delete().in('endpoint', expired);
  }
  return sent;
}
