import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/auth/AuthProvider';
import type { Database } from '@/lib/database.types';

export type CallScriptItemRow = Database['public']['Tables']['call_script_items']['Row'];
export type CallScriptTickRow = Database['public']['Tables']['call_script_ticks']['Row'];

export function useCallScriptItems(charityId: string | null | undefined) {
  return useQuery({
    queryKey: ['call_script', charityId],
    enabled: !!charityId,
    queryFn: async (): Promise<CallScriptItemRow[]> => {
      const { data, error } = await supabase
        .from('call_script_items')
        .select('*')
        .eq('charity_id', charityId!)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useCreateCallScriptItem() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (input: { charity_id: string; body: string; sort_order?: number }) => {
      const { data, error } = await supabase
        .from('call_script_items')
        .insert({
          charity_id: input.charity_id,
          body: input.body,
          sort_order: input.sort_order ?? 0,
          created_by: user?.id ?? null,
        })
        .select()
        .single();
      if (error) throw error;
      return data as CallScriptItemRow;
    },
    onSuccess: (row) => {
      qc.invalidateQueries({ queryKey: ['call_script', row.charity_id] });
    },
  });
}

// The editor's two writes (the call script editor, 2026-12-11). Each shows
// its change on the screen at once and reads the list again when the write
// ends, whether it worked or not. Each asks for the row back, so that a
// write the database's rules turned away, which the API reports as no rows
// and no error, is seen as a failure and the editor never says "Saved" for
// it.

const MOVE_KEY = ['call_script', 'move'];
// Moves are written one after another, in the order they were pressed. Two
// presses close together would otherwise race, and the later numbers could
// land first.
let moves: Promise<unknown> = Promise.resolve();

function listKey(charityId: string) {
  return ['call_script', charityId];
}

// Read the list again, unless a move is still being written: its numbers
// are half in, and the move reads the list itself when it ends.
function readAgain(qc: ReturnType<typeof useQueryClient>, charityId: string, ownMoves: number) {
  if (qc.isMutating({ mutationKey: MOVE_KEY }) > ownMoves) return;
  qc.invalidateQueries({ queryKey: listKey(charityId) });
}

export function useSaveCallScriptBody() {
  const qc = useQueryClient();
  return useMutation({
    // Try at once, connection or none. Left to wait for one, a save would
    // sit at "Saving..." with nothing said, and be lost if the app is shut.
    networkMode: 'always',
    mutationFn: async (args: { id: string; charity_id: string; body: string }) => {
      const { data, error } = await supabase
        .from('call_script_items')
        .update({ body: args.body })
        .eq('id', args.id)
        .select('id');
      if (error) throw error;
      if ((data ?? []).length === 0) {
        throw new Error('Only an admin of the charity can change the call script, and the item may have been deleted.');
      }
    },
    onMutate: async (args) => {
      const key = listKey(args.charity_id);
      const stopped = qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<CallScriptItemRow[]>(key)?.find((r) => r.id === args.id)?.body;
      qc.setQueryData<CallScriptItemRow[]>(key, (old) =>
        old?.map((r) => (r.id === args.id ? { ...r, body: args.body } : r)),
      );
      await stopped;
      return { before };
    },
    // Put the old wording back in the list; the editor keeps what was typed.
    onError: (_error, args, context) => {
      if (context?.before === undefined) return;
      qc.setQueryData<CallScriptItemRow[]>(listKey(args.charity_id), (old) =>
        old?.map((r) => (r.id === args.id && r.body === args.body ? { ...r, body: context.before! } : r)),
      );
    },
    onSettled: (_data, _error, args) => readAgain(qc, args.charity_id, 0),
  });
}

// `next` is the whole list in its new order and `changes` the rows to write:
// both from `moveItem` in `@/lib/callScriptOrder`.
export function useMoveCallScriptItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: MOVE_KEY,
    // As for a save: with no connection a move fails and says so.
    networkMode: 'always',
    mutationFn: (args: {
      charity_id: string;
      next: CallScriptItemRow[];
      changes: { id: string; sort_order: number }[];
    }) => {
      const run = moves.then(async () => {
        const results = await Promise.all(
          args.changes.map((c) =>
            supabase.from('call_script_items').update({ sort_order: c.sort_order }).eq('id', c.id).select('id'),
          ),
        );
        const failed = results.find((r) => r.error);
        if (failed?.error) throw failed.error;
        if (results.some((r) => (r.data ?? []).length === 0)) {
          throw new Error('Only an admin of the charity can reorder the call script.');
        }
      });
      moves = run.catch(() => undefined);
      return run;
    },
    onMutate: async (args) => {
      const key = listKey(args.charity_id);
      const stopped = qc.cancelQueries({ queryKey: key });
      // Keep any wording saved since the press: only the order is the move's.
      qc.setQueryData<CallScriptItemRow[]>(key, (old) => {
        if (!old) return old;
        const byId = new Map(old.map((r) => [r.id, r] as const));
        return args.next.flatMap((n) => {
          const row = byId.get(n.id);
          return row ? [{ ...row, sort_order: n.sort_order }] : [];
        });
      });
      await stopped;
    },
    // This move still counts as being written while this runs.
    onSettled: (_data, _error, args) => readAgain(qc, args.charity_id, 1),
  });
}

export function useDeleteCallScriptItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { id: string; charity_id: string }) => {
      const { error } = await supabase.from('call_script_items').delete().eq('id', args.id);
      if (error) throw error;
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['call_script', vars.charity_id] });
    },
  });
}

export function useCallScriptTicks(customerId: string | null | undefined) {
  return useQuery({
    queryKey: ['call_script_ticks', customerId],
    enabled: !!customerId,
    queryFn: async (): Promise<CallScriptTickRow[]> => {
      const { data, error } = await supabase
        .from('call_script_ticks')
        .select('*')
        .eq('customer_id', customerId!);
      if (error) throw error;
      return data ?? [];
    },
  });
}

/**
 * Toggle a tick. If `currentlyTicked` is true we delete, otherwise we insert.
 * The DB trigger fills in charity_id and ticked_by, so callers only need
 * { customer_id, item_id, currentlyTicked }.
 */
export function useToggleCallScriptTick() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      customer_id: string;
      item_id: string;
      currentlyTicked: boolean;
    }) => {
      if (args.currentlyTicked) {
        const { error } = await supabase
          .from('call_script_ticks')
          .delete()
          .eq('customer_id', args.customer_id)
          .eq('item_id', args.item_id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('call_script_ticks')
          .insert({ customer_id: args.customer_id, item_id: args.item_id });
        if (error) throw error;
      }
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['call_script_ticks', vars.customer_id] });
    },
  });
}
