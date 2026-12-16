import { useQuery } from '@tanstack/react-query';
import type { Database } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';
import type { Scope } from '@/lib/todayResume';

export type Opportunity = Database['public']['Tables']['prepared_opportunities']['Row'];
export type Preferences = Database['public']['Tables']['prepared_preferences']['Row'];

export function usePrepared({ charity, rep, day }: Scope) {
  return useQuery({
    queryKey: ['prepared', charity, rep, day], gcTime: 0, retry: false, refetchInterval: 120000,
    queryFn: async () => {
      const { data, error } = await supabase.from('prepared_opportunities')
        .select('*').eq('charity_id', charity).eq('rep_id', rep).eq('for_day', day).order('slot').limit(5);
      // Older databases still serve the rest of Today.
      if (error?.code === 'PGRST205' || error?.code === '42P01') return null;
      if (error) throw error;
      return data.filter(row => row.charity_id === charity && row.rep_id === rep && row.for_day === day);
    },
  });
}

export function usePreferences({ charity, rep }: Scope) {
  return useQuery({
    queryKey: ['prepared-preferences', charity, rep], gcTime: 0,
    queryFn: async (): Promise<Preferences> => {
      const { data, error } = await supabase.from('prepared_preferences').select('*')
        .eq('charity_id', charity).eq('rep_id', rep).maybeSingle();
      if (error) throw error;
      return data ?? { charity_id: charity, rep_id: rep, category: null, region: null, ask: 'intro' };
    },
  });
}

// Resolve the current record, including an organization saved after breakfast.
// Keep archived records in this lookup to avoid bringing them back accidentally.
export function usePreparedSponsor(row: Opportunity) {
  return useQuery({
    queryKey: ['prepared-sponsor', row.charity_id, row.rep_id, row.ein], gcTime: 0, retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.from('customers').select('id')
        .eq('charity_id', row.charity_id).in('ein', [row.ein, row.ein.slice(0,2) + '-' + row.ein.slice(2)]).maybeSingle();
      if (error) throw error;
      return data?.id ?? null;
    },
  });
}

export async function pass(row: Opportunity) {
  const { error } = await supabase.from('prepared_opportunities').update({ passed: !row.passed })
    .eq('charity_id', row.charity_id).eq('rep_id', row.rep_id).eq('for_day', row.for_day)
    .eq('slot', row.slot).eq('ein', row.ein).select('passed').single();
  if (error) throw error;
}

export type Match = Database['public']['Views']['prepared_contacts']['Row'];

export function usePreparedContacts({ charity, rep, day }: Scope) {
  return useQuery({
    queryKey: ['prepared-contacts', charity, rep, day], gcTime: 0, retry: false, refetchInterval: 120000,
    queryFn: async () => {
      const { data, error } = await supabase.from('prepared_contacts').select('*')
        .eq('charity_id', charity).eq('rep_id', rep).eq('for_day', day);
      if (error) throw error;
      return data.filter(c => c.charity_id === charity && c.rep_id === rep && c.for_day === day);
    },
  });
}

export async function acceptMatch(match: Match) {
  if (!match.email || !match.finding_id || !match.title) throw new Error('No current email suggestion');
  const { data, error } = await supabase.rpc('accept_prepared_contact', {
    p_charity: match.charity_id, p_day: match.for_day, p_customer: match.customer_id,
    p_finding: match.finding_id, p_email: match.email, p_name: match.full_name, p_title: match.title,
  });
  if (error || !data) throw error ?? new Error('Contact not saved');
  return data;
}
