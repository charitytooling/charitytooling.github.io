import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { SAVED_LINE_COLUMNS, SAVED_THREAD_COLUMNS, type SavedLine, type SavedThread } from '@/lib/sponsorMail';
import { TEXT_COLUMNS, type TextMessage } from '@/lib/texts';
import type { TimelineEmail } from '@/lib/timeline';
import { ACTIVITY_LIMIT } from './timeline';

type Matched = {
  charity_id: string;
  customer_id: string | null;
  customer: { id: string; charity_id: string; display_name: string | null; archived_at: string | null } | null;
};
export type InboxText = TextMessage & Matched;
export type InboxEmail = Omit<TimelineEmail, 'customer'> & Matched;
export type InboxMail = SavedLine & Matched & { thread: SavedThread | null; rfc_message_id: string | null };

const sponsor = 'customer:customers!inner(id,charity_id,display_name,archived_at)';
const since = () => new Date(Date.now() - 30 * 86400000).toISOString();

// Read both directions before picking a rep. Keep each channel in its usual
// query family so filing a text or saving mail refreshes the shared list.
function read<T extends Matched>(charity: string, result: { data: T[] | null; error: unknown }) {
  if (result.error) throw result.error;
  const data = result.data ?? [];
  const rows = data.filter((r) => r.charity_id === charity && r.customer_id && r.customer?.id === r.customer_id &&
    r.customer.charity_id === charity && r.customer.archived_at === null);
  return { rows, cut: data.length >= ACTIVITY_LIMIT };
}

const refresh = { staleTime: 0, gcTime: 0, retry: false, refetchOnWindowFocus: true, refetchInterval: 120000 };

export function useInbox(charity: string, user: string) {
  const texts = useQuery({
    ...refresh,
    queryKey: ['texts', 'inbox', charity, user],
    queryFn: async () => read(charity, await supabase.from('text_messages')
      .select(`${TEXT_COLUMNS},${sponsor}`)
      .eq('charity_id', charity).is('set_aside_at', null).not('customer_id', 'is', null)
      .gte('created_at', since()).order('created_at', { ascending: false }).limit(ACTIVITY_LIMIT)
      .returns<InboxText[]>()),
  });
  const emails = useQuery({
    ...refresh,
    queryKey: ['email_log', 'inbox', charity, user],
    queryFn: async () => read(charity, await supabase.from('email_log')
      .select(`id,charity_id,customer_id,sent_at,sent_by,to_email,subject,status,resend_id,${sponsor}`)
      .eq('charity_id', charity).not('customer_id', 'is', null)
      .gte('sent_at', since()).order('sent_at', { ascending: false }).limit(ACTIVITY_LIMIT)
      .returns<InboxEmail[]>()),
  });
  const mail = useQuery({
    ...refresh,
    queryKey: ['sponsor_mail_saved', 'inbox', charity, user],
    queryFn: async () => read(charity, await supabase.from('sponsor_mail_messages')
      .select(`${SAVED_LINE_COLUMNS},charity_id,rfc_message_id,thread:sponsor_mail_threads!inner(${SAVED_THREAD_COLUMNS}),${sponsor}`)
      .eq('charity_id', charity)
      .gte('sent_at', since()).order('sent_at', { ascending: false }).limit(ACTIVITY_LIMIT)
      .returns<InboxMail[]>()),
  });
  return { texts, emails, mail };
}

// Today gives unassigned incoming texts context on an open account or a
// due follow-up for this person (or for the sponsor as a whole).
export function useInboxOwnership(charity: string, rep: string | null, day: string | null) {
  return useQuery({
    ...refresh,
    queryKey: ['inbox_ownership', charity, rep, day],
    enabled: !!rep,
    queryFn: async () => {
      if (!day || !rep) throw new Error('Missing charity day or rep');
      const [accounts, tasks] = await Promise.all([
        supabase.from('approaches').select('customer_id')
          .eq('charity_id', charity).eq('rep_id', rep).is('closed_at', null).limit(ACTIVITY_LIMIT),
        supabase.from('follow_ups').select('customer_id,contact_id')
          .eq('charity_id', charity).eq('assigned_to', rep).in('status', ['open', 'snoozed'])
          .is('google_meeting_id', null).lte('due_date', day).limit(ACTIVITY_LIMIT),
      ]);
      if (accounts.error || tasks.error) throw accounts.error ?? tasks.error;
      return {
        accounts: new Set(accounts.data.map((a) => a.customer_id)),
        due: new Set(tasks.data.map((t) => t.customer_id + ':' + (t.contact_id ?? ''))),
        cut: accounts.data.length >= ACTIVITY_LIMIT || tasks.data.length >= ACTIVITY_LIMIT,
      };
    },
  });
}
