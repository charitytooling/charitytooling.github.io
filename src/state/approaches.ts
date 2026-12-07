import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { normEin, type Approach, type ApproachSignal } from '@/lib/approaches';

// Whether the database has the approaches table (the approaches migration).
// Asking for the table is refused by the API while it does not exist, which is
// the answer. Until it is yes, every screen shows what it did before.
export function useApproachesTable(): boolean {
  const q = useQuery({
    queryKey: ['approaches_table'],
    queryFn: async (): Promise<boolean> => {
      const { error } = await supabase.from('approaches').select('id').limit(1);
      return !error;
    },
    // Once the table exists it stays. While it does not, look again now and
    // then so an open tab picks the migration up without a reload.
    staleTime: (query) => (query.state.data ? Infinity : 5 * 60_000),
    retry: false,
  });
  return q.data === true;
}

// Every approach a charity has, open ones first. A member reads their own
// charity's and nobody else's.
export function useCharityApproaches(charityId: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['approaches', 'charity', charityId],
    enabled: enabled && !!charityId,
    staleTime: 30_000,
    queryFn: async (): Promise<Approach[]> => {
      const out: Approach[] = [];
      const PAGE = 1000;
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from('approaches')
          .select('*')
          .eq('charity_id', charityId!)
          .order('closed_at', { ascending: false, nullsFirst: true })
          .order('opened_at', { ascending: false })
          .range(from, from + PAGE - 1);
        if (error) throw error;
        const batch = (data ?? []) as Approach[];
        out.push(...batch);
        if (batch.length < PAGE) break;
      }
      return out;
    },
  });
}

// One sponsor's approaches, newest first: the open one and the history.
export function useCustomerApproaches(customerId: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['approaches', 'customer', customerId],
    enabled: enabled && !!customerId,
    queryFn: async (): Promise<Approach[]> => {
      const { data, error } = await supabase
        .from('approaches')
        .select('*')
        .eq('customer_id', customerId!)
        .order('opened_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Approach[];
    },
  });
}

async function fetchSignals(charityId: string, eins: string[] | null): Promise<Map<string, ApproachSignal>> {
  const map = new Map<string, ApproachSignal>();
  // The function reads at most 500 EINs a call.
  const chunks: (string[] | null)[] = [];
  if (eins === null) chunks.push(null);
  else for (let i = 0; i < eins.length; i += 500) chunks.push(eins.slice(i, i + 500));
  for (const chunk of chunks) {
    const { data, error } = await supabase.rpc('approach_signals', {
      p_charity: charityId,
      ...(chunk ? { p_eins: chunk } : {}),
    });
    if (error) throw error;
    for (const row of data ?? []) map.set(row.ein, row);
  }
  return map;
}

// The window between charities, for every sponsor this charity keeps. Keyed
// by EIN as digits.
export function useApproachSignals(charityId: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['approach_signals', charityId, 'ledger'],
    enabled: enabled && !!charityId,
    staleTime: 30_000,
    queryFn: () => fetchSignals(charityId!, null),
  });
}

// The same, for EINs the charity may not keep yet: Search's result rows.
export function useApproachSignalsFor(
  charityId: string | null | undefined,
  eins: string[],
  enabled: boolean,
) {
  const asked = [...new Set(eins.map(normEin).filter((e): e is string => !!e))].sort();
  return useQuery({
    queryKey: ['approach_signals', charityId, 'eins', asked.join(',')],
    enabled: enabled && !!charityId && asked.length > 0,
    staleTime: 30_000,
    // More rows scroll in and the list is asked again: keep what is known.
    placeholderData: keepPreviousData,
    queryFn: () => fetchSignals(charityId!, asked),
  });
}

// The caller's own open approach at a sponsor under another charity: which
// sponsor row it is there, so the strip can take them to it.
export async function findMyApproachIn(charityId: string, myId: string, ein: string | null) {
  const digits = normEin(ein);
  if (!digits) return null;
  const { data, error } = await supabase
    .from('approaches')
    .select('customer_id')
    .eq('charity_id', charityId)
    .eq('rep_id', myId)
    .eq('ein', digits)
    .is('closed_at', null)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.customer_id ?? null;
}

function useRefreshApproaches() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['approaches'] });
    qc.invalidateQueries({ queryKey: ['approach_signals'] });
  };
}

// They declined, or the rep withdraws. The database lets the holder or an
// admin do it and nobody else.
export function useCloseApproach() {
  const refresh = useRefreshApproaches();
  return useMutation({
    mutationFn: async (vars: { id: string; outcome: 'declined' | 'withdrawn'; note?: string | null }) => {
      const { data, error } = await supabase.rpc('close_approach', {
        p_id: vars.id,
        p_outcome: vars.outcome,
        p_note: vars.note ?? null,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: refresh,
  });
}

// Give it to a teammate: the old approach closes and a new one opens.
export function useHandOverApproach() {
  const refresh = useRefreshApproaches();
  return useMutation({
    mutationFn: async (vars: { id: string; to: string }) => {
      const { data, error } = await supabase.rpc('hand_over_approach', { p_id: vars.id, p_to: vars.to });
      if (error) throw error;
      return data;
    },
    onSuccess: refresh,
  });
}

// The admin's list: a charity's open approaches with each sponsor's name and
// last contact.
export type OpenApproachRow = Approach & {
  customer: { id: string; display_name: string | null; last_contacted_at: string | null; archived_at: string | null } | null;
};

export function useOpenApproaches(charityId: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['approaches', 'open', charityId],
    enabled: enabled && !!charityId,
    queryFn: async (): Promise<OpenApproachRow[]> => {
      const { data, error } = await supabase
        .from('approaches')
        .select('*, customer:customers(id, display_name, last_contacted_at, archived_at)')
        .eq('charity_id', charityId!)
        .is('closed_at', null);
      if (error) throw error;
      return (data ?? []) as unknown as OpenApproachRow[];
    },
  });
}
