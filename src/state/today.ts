import { useQuery } from '@tanstack/react-query';
import { personName } from '@/lib/relationships';
import { supabase } from '@/lib/supabase';
import { buildDay, type TodaySources } from '@/lib/today';

// Read metadata in parallel. A failed source is different from an empty day.
// As in Activity, cap recent history and flag a full page. Open assignments
// have no age limit, and are paged separately so old tasks never fall off.
const LIMIT = 1000;

async function assignments(charity: string, rep: string) {
  const rows: TodaySources['tasks'] = [];
  for (;;) {
    const result = await supabase.from('follow_ups').select('*')
      .eq('charity_id', charity).eq('assigned_to', rep).in('status', ['open', 'snoozed'])
      .order('due_date').order('id').range(rows.length, rows.length + LIMIT - 1);
    if (result.error) return result;
    rows.push(...result.data);
    if (result.data.length < LIMIT) return { data: rows, error: null };
  }
}

export async function loadToday(charity: string, rep: string, day: string, zone: string) {
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const midnight = Date.parse(day + 'T00:00Z');
  const [tasks, meetings, approaches, calls, texts, emails, mail, gifts, prospects] = await Promise.all([
    assignments(charity, rep),
    supabase.from('meetings').select('id,charity_id,customer_id,rep_id,starts_at,minutes,meet_url')
      .eq('charity_id', charity).eq('rep_id', rep)
      .gte('starts_at', new Date(midnight - 86400000).toISOString())
      .lt('starts_at', new Date(midnight + 172800000).toISOString()).limit(LIMIT),
    supabase.from('approaches').select('charity_id,customer_id,rep_id,closed_at')
      .eq('charity_id', charity).eq('rep_id', rep).is('closed_at', null).limit(LIMIT),
    supabase.from('calls').select('id,charity_id,customer_id,contact_id,rep_id,started_at,direction,status')
      .eq('charity_id', charity).eq('direction', 'inbound').in('status', ['missed', 'voicemail'])
      .is('set_aside_at', null).not('customer_id', 'is', null)
      .gte('started_at', since).order('started_at', { ascending: false }).limit(LIMIT),
    // Keep team sends in the comparison so a newer answer clears a prompt.
    supabase.from('text_messages').select('id,charity_id,customer_id,contact_id,rep_id,other_number,created_at,direction,status,keyword')
      .eq('charity_id', charity).is('set_aside_at', null).not('customer_id', 'is', null)
      .gte('created_at', since).order('created_at', { ascending: false }).limit(LIMIT),
    supabase.from('email_log').select('id,charity_id,customer_id,to_email,status,sent_by,sent_at')
      .eq('charity_id', charity).not('customer_id', 'is', null)
      .gte('sent_at', since).order('sent_at', { ascending: false }).limit(LIMIT),
    supabase.from('sponsor_mail_messages')
      .select('id,charity_id,customer_id,thread_id,sent_at,from_sponsor,thread:sponsor_mail_threads!inner(user_id,last_mail_at,customer_id,charity_id)')
      .eq('charity_id', charity).eq('thread.user_id', rep)
      .gte('sent_at', since).order('sent_at', { ascending: false }).limit(LIMIT)
      .returns<TodaySources['mail']>(),
    supabase.from('donations').select('id,charity_id,customer_id,created_by,receipt_sent_at,received_date,amount_cents,currency')
      .eq('charity_id', charity).eq('created_by', rep).is('receipt_sent_at', null)
      .order('received_date').limit(LIMIT),
    // A Fit verdict is a suggestion, never an assignment. Exclude sponsors
    // with prior approaches, activity outside Last contacted, or scheduled work.
    supabase.from('customers')
      .select('id,charity_id,archived_at,last_contacted_at,fit,fit_set_by,website_phone,filing_phone,customer_contacts(phone,email),approaches(),follow_ups(),calls(),text_messages(),email_log(),sponsor_mail_threads(),donations()')
      .eq('charity_id', charity).eq('fit', 'fit').eq('fit_set_by', rep)
      .is('archived_at', null).is('last_contacted_at', null).eq('giving_total_cents', 0)
      .is('approaches', null).is('follow_ups', null).is('calls', null).is('text_messages', null)
      .is('email_log', null).is('sponsor_mail_threads', null).is('donations', null)
      .order('display_name').limit(LIMIT).returns<TodaySources['prospects']>(),
  ]);

  const unavailable: string[] = [];
  let cut = false;
  function read<T>(label: string, result: { data: T[] | null; error: unknown }, capped = true) {
    if (result.error) unavailable.push(label);
    if (capped && (result.data?.length ?? 0) >= LIMIT) cut = true;
    return result.error ? [] : result.data ?? [];
  }

  const sources: TodaySources = {
    tasks: read('Follow-ups', tasks, false),
    meetings: read('Meetings', meetings),
    approaches: read('Accounts', approaches),
    calls: read('Calls', calls),
    texts: read('Texts', texts),
    emails: read('Email', emails),
    mail: read('Saved mail', mail),
    gifts: read('Receipts', gifts),
    prospects: read('First contacts', prospects),
  };

  // Fetch just the sponsors with work, in batches. Never assume that a
  // missing sponsor is active, or use a name cached under another charity.
  const work = buildDay(sources, charity, rep, day, zone);
  const ids = [...new Set(work.map((item) => item.customerId))];
  type Sponsor = {
    id: string; charity_id: string; display_name: string | null;
    last_contacted_at: string | null; archived_at: string | null;
    customer_contacts: { id: string; first_name: string | null; last_name: string | null }[];
  };
  const sponsors = new Map<string, Sponsor>();
  for (let i = 0; i < ids.length; i += 150) {
    const { data, error } = await supabase.from('customers')
      .select('id,charity_id,display_name,last_contacted_at,archived_at,customer_contacts(id,first_name,last_name)')
      .eq('charity_id', charity).is('archived_at', null).in('id', ids.slice(i, i + 150))
      .returns<Sponsor[]>();
    if (error) throw error;
    for (const s of data) if (s.charity_id === charity && s.archived_at === null) sponsors.set(s.id, s);
  }
  const rows = work.flatMap((item) => {
    const sponsor = sponsors.get(item.customerId);
    if (!sponsor) return [];
    const last = Date.parse(sponsor.last_contacted_at ?? '') || 0;
    if (item.group === 'suggestions' && last) return [];
    const events = item.events.filter((event) => event.kind !== 'call' || event.at > last);
    if (item.group === 'review' && !events.length) return [];
    const contact = sponsor.customer_contacts.find((c) => c.id === item.task?.contact_id);
    return [{ ...item, events, person: personName(contact), name: sponsor.display_name?.trim() || 'Unnamed sponsor' }];
  });
  return { rows, unavailable, cut };
}

export function useToday(charity: string, rep: string, day: string, zone: string) {
  return useQuery({
    // Moving or cancelling a Meet also invalidates the Calendar query family.
    queryKey: ['follow_ups_calendar', 'today', charity, rep, day, zone],
    queryFn: () => loadToday(charity, rep, day, zone),
    staleTime: 0, gcTime: 0, retry: false, refetchOnWindowFocus: true, refetchInterval: 120000,
  });
}
