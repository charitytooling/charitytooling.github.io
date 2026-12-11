import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { LineRow } from '@/lib/phoneLines';

// A super admin's hold on phone lines (to-do card #7): every line there is,
// and adding, moving and retiring one. Each goes through a function in the
// database that refuses anyone who is not a super admin.

// Every line, live and retired, with the charity that holds it. Null where
// the question is refused: the phone_line_admin migration has not run, or
// the person is not a super admin. Then nothing here is offered, and the
// Phone line card shows what it did before.
export function useAllLines(enabled: boolean) {
  return useQuery({
    queryKey: ['phone_lines_all'],
    enabled,
    retry: false,
    // Refused, it is asked again now and then, so an open tab picks the
    // migration up without a reload.
    staleTime: (query) => (query.state.data ? 60_000 : 5 * 60_000),
    queryFn: async (): Promise<LineRow[] | null> => {
      const { data, error } = await supabase.rpc('list_phone_lines');
      if (error) return null;
      return (data ?? []) as LineRow[];
    },
  });
}

// After any change: the list, the charity's own line as every screen reads
// it, and the switches read on their own.
function useAfterChange() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['phone_lines_all'] }),
      qc.invalidateQueries({ queryKey: ['phone_line'] }),
      qc.invalidateQueries({ queryKey: ['phone_line_talks'] }),
      qc.invalidateQueries({ queryKey: ['phone_line_texts'] }),
    ]);
}

export function useAddLine() {
  const after = useAfterChange();
  return useMutation({
    mutationFn: async (vars: { charityId: string; number: string; accountId: string; numberId: string | null }): Promise<string> => {
      const { data, error } = await supabase.rpc('add_phone_line', {
        p_charity_id: vars.charityId,
        p_phone_number: vars.number,
        p_account_sid: vars.accountId,
        p_number_sid: vars.numberId,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: after,
  });
}

export function useMoveLine() {
  const after = useAfterChange();
  return useMutation({
    mutationFn: async (vars: { lineId: string; toCharityId: string }): Promise<string> => {
      const { data, error } = await supabase.rpc('move_phone_line', {
        p_line_id: vars.lineId,
        p_to_charity_id: vars.toCharityId,
      });
      if (error) throw error;
      return data as string;
    },
    // Refused too: someone else may have moved or retired it meanwhile.
    onSettled: after,
  });
}

export function useRetireLine() {
  const after = useAfterChange();
  return useMutation({
    mutationFn: async (vars: { lineId: string }): Promise<boolean> => {
      const { data, error } = await supabase.rpc('retire_phone_line', { p_line_id: vars.lineId });
      if (error) throw error;
      return data === true;
    },
    onSettled: after,
  });
}

// Call here, or calls coming in, on or off for a line.
export function useSetLineSwitch(which: 'talk' | 'inbound') {
  const after = useAfterChange();
  return useMutation({
    mutationFn: async (vars: { lineId: string; on: boolean }): Promise<boolean> => {
      const { data, error } = await supabase.rpc(which === 'talk' ? 'set_line_talk' : 'set_line_inbound', {
        p_line_id: vars.lineId,
        p_on: vars.on,
      });
      if (error) throw error;
      return data === true;
    },
    onSuccess: after,
  });
}
