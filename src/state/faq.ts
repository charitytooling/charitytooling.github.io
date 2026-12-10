import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/auth/AuthProvider';
import type { Database } from '@/lib/database.types';

export type FaqRow = Database['public']['Tables']['faq_entries']['Row'];

// Whether the database has faq_entries.sort_order (to-do card #14, step 3:
// the faq_sort_order migration). Asked the way useRelationshipColumns asks:
// naming a column that does not exist is refused by the API, which is the
// answer. `known` is false until the first answer is in.
//
// Until the answer is yes the list reads newest first, as it always has, and
// no screen offers to reorder it.
export function useFaqOrderColumn(): { has: boolean; known: boolean } {
  const q = useQuery({
    queryKey: ['faq_order_column'],
    queryFn: async (): Promise<boolean> => {
      const { error } = await supabase.from('faq_entries').select('sort_order').limit(1);
      return !error;
    },
    // Once the column exists it stays. While it does not, look again now and
    // then so an open tab picks the migration up without a reload.
    staleTime: (query) => (query.state.data ? Infinity : 5 * 60_000),
    retry: false,
  });
  return { has: q.data === true, known: q.data !== undefined };
}

// The charity's FAQ, in the order it is read out.
//
// With the column: lowest sort_order first, and entries with the same number
// newest first. Every entry starts at 0, so a list no admin has ordered reads
// newest first, exactly as it did before the column, and an entry added later
// comes first until an admin moves it.
export function useFaqEntries(charityId: string | null | undefined) {
  const order = useFaqOrderColumn();
  return useQuery({
    // The second part of the key is the charity, so ['faq', charityId] still
    // names this list for every invalidation below.
    queryKey: ['faq', charityId, order.has ? 'ordered' : 'newest'],
    // Wait for the probe, so the list is read once and in the right order.
    enabled: !!charityId && order.known,
    queryFn: async (): Promise<FaqRow[]> => {
      let q = supabase.from('faq_entries').select('*').eq('charity_id', charityId!);
      if (order.has) q = q.order('sort_order', { ascending: true });
      const { data, error } = await q.order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

// An admin moves an entry (to-do card #14, step 3). `ids` is the whole list in
// its new order. Each entry is numbered 10, 20, 30 and so on by its place,
// and only the ones whose number changes are written: every entry the first
// time a list is ordered, two for a move after that.
export function useReorderFaqEntries() {
  const qc = useQueryClient();
  const key = (charityId: string) => ['faq', charityId, 'ordered'];
  return useMutation({
    mutationFn: async (args: { charity_id: string; ids: string[]; rows: FaqRow[] }) => {
      const byId = new Map(args.rows.map((r) => [r.id, r] as const));
      const changed = args.ids
        .map((id, n) => ({ id, sort_order: (n + 1) * 10 }))
        .filter((w) => byId.get(w.id)?.sort_order !== w.sort_order);
      const results = await Promise.all(
        changed.map((w) =>
          // `select` so that a write the database's rules turned away, which
          // the API reports as no rows and no error, is seen as a failure.
          supabase.from('faq_entries').update({ sort_order: w.sort_order }).eq('id', w.id).select('id'),
        ),
      );
      const failed = results.find((r) => r.error);
      if (failed?.error) throw failed.error;
      if (results.some((r) => (r.data ?? []).length === 0)) {
        throw new Error('The order was not saved. Only an admin of the charity can reorder the FAQ.');
      }
    },
    // Show the new order at once; the list is read again when the writes end,
    // whether they worked or not.
    onMutate: async (args) => {
      await qc.cancelQueries({ queryKey: key(args.charity_id) });
      qc.setQueryData<FaqRow[]>(key(args.charity_id), (old) => {
        if (!old) return old;
        const byId = new Map(old.map((r) => [r.id, r] as const));
        return args.ids.flatMap((id, n) => {
          const row = byId.get(id);
          return row ? [{ ...row, sort_order: (n + 1) * 10 }] : [];
        });
      });
    },
    onSettled: (_data, _error, args) => {
      qc.invalidateQueries({ queryKey: ['faq', args.charity_id] });
    },
  });
}

export function useCreateFaqEntry() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (input: { charity_id: string; question: string; answer: string }) => {
      const { data, error } = await supabase
        .from('faq_entries')
        .insert({
          charity_id: input.charity_id,
          question: input.question,
          answer: input.answer,
          created_by: user?.id ?? null,
        })
        .select()
        .single();
      if (error) throw error;
      return data as FaqRow;
    },
    onSuccess: (row) => {
      qc.invalidateQueries({ queryKey: ['faq', row.charity_id] });
    },
  });
}

export function useUpdateFaqEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      id: string;
      charity_id: string;
      patch: Partial<Pick<FaqRow, 'question' | 'answer'>>;
    }) => {
      const { error } = await supabase.from('faq_entries').update(args.patch).eq('id', args.id);
      if (error) throw error;
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['faq', vars.charity_id] });
    },
  });
}

export function useDeleteFaqEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { id: string; charity_id: string }) => {
      const { error } = await supabase.from('faq_entries').delete().eq('id', args.id);
      if (error) throw error;
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['faq', vars.charity_id] });
    },
  });
}
