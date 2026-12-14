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
export type InboxEmail = TimelineEmail & Matched;
export type InboxMail = SavedLine & Matched & { thread: SavedThread | null; rfc_message_id: string | null };

const sponsorFields = 'id,charity_id,display_name,archived_at';
const sponsor = `customer:customers!inner(${sponsorFields})`;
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
      .select(`id,charity_id,customer_id,sent_at,sent_by,to_email,subject,status,resend_id,customer:customers!inner(${sponsorFields},customer_contacts(id,email))`)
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

type Task = { contact_id: string | null; assigned_to: string | null; due_date: string };
export type Ownership = {
  day: string | null;
  accounts: Map<string, (string | null)[]>;
  tasks: Map<string, Task[]>;
  missing: string[];
  cut: boolean;
};

// Everyone and the rep filters need the same evidence, including handoffs.
// Scope the cache to the signed-in viewer, never the teammate in the picker.
export function useInboxOwnership(charity: string, user: string, day: string | null) {
  return useQuery({
    ...refresh,
    queryKey: ['inbox_ownership', charity, user, day],
    enabled: !!charity && !!user,
    queryFn: async (): Promise<Ownership> => {
      const [approaches, followUps] = await Promise.all([
        supabase.from('approaches').select('charity_id,customer_id,rep_id,closed_at')
          .eq('charity_id', charity).is('closed_at', null).order('customer_id').limit(ACTIVITY_LIMIT),
        supabase.from('follow_ups').select('charity_id,customer_id,contact_id,assigned_to,status,due_date,google_meeting_id')
          .eq('charity_id', charity).in('status', ['open', 'snoozed']).is('google_meeting_id', null)
          .order('due_date').order('id').limit(ACTIVITY_LIMIT),
      ]);
      // A refused source must not erase the other one or imply unassigned work.
      const missing: string[] = [];
      const accounts: Ownership['accounts'] = new Map();
      const tasks: Ownership['tasks'] = new Map();
      if (approaches.error || !approaches.data) missing.push('approaches');
      for (const a of approaches.data ?? []) {
        if (a.charity_id !== charity || a.closed_at !== null) continue;
        const ids = accounts.get(a.customer_id) ?? [];
        ids.push(a.rep_id);
        accounts.set(a.customer_id, ids);
      }
      if (followUps.error || !followUps.data) missing.push('follow-ups');
      for (const t of followUps.data ?? []) {
        if (t.charity_id !== charity || t.google_meeting_id || !['open', 'snoozed'].includes(t.status)) continue;
        const rows = tasks.get(t.customer_id) ?? [];
        rows.push(t);
        tasks.set(t.customer_id, rows);
      }
      return {
        accounts, tasks, day, missing,
        cut: (approaches.data?.length ?? 0) >= ACTIVITY_LIMIT || (followUps.data?.length ?? 0) >= ACTIVITY_LIMIT,
      };
    },
  });
}
