import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { LIVE_WORD_COLUMNS, lastLiveId, mergeLiveWords, tidyLiveWords, type LiveWord } from '@/lib/liveWords';

// Live words (card #7): the switch on a line, and the phrases of a call.

// Whether live words are switched on for a line (the phone_live_words
// migration, and then a super admin's switch). Asked on its own, as the
// line's other switches are, so that everything else works on a database
// where the column does not exist yet: there the question is refused, and
// nothing is known. The answer is null then, and while it is being asked.
function useLineLiveAnswer(lineId: string | null | undefined): boolean | null {
  const q = useQuery({
    queryKey: ['phone_line_live', lineId],
    enabled: !!lineId,
    staleTime: 30_000,
    retry: false,
    queryFn: async (): Promise<boolean | null> => {
      const { data, error } = await supabase.from('phone_lines').select('live_enabled').eq('id', lineId!).maybeSingle();
      if (error) return null;
      const on = (data as unknown as { live_enabled: boolean | null } | null)?.live_enabled;
      return typeof on === 'boolean' ? on : null;
    },
  });
  return q.data ?? null;
}

// For the call screen: not known is a no.
export function useLineLive(lineId: string | null | undefined): boolean {
  return useLineLiveAnswer(lineId) === true;
}

// For the super admin's Phone line card, which says "off" only when the
// line's row says so, and says nothing where the switch cannot be read.
export function useLineLiveSwitch(lineId: string | null | undefined): { known: boolean; on: boolean } {
  const on = useLineLiveAnswer(lineId);
  return { known: on !== null, on: on === true };
}

// Live words on or off for a line. For a super admin: the database refuses
// anyone else.
export function useSetLineLive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { lineId: string; on: boolean }): Promise<boolean> => {
      const { data, error } = await supabase.rpc('set_line_live', { p_line_id: vars.lineId, p_on: vars.on });
      if (error) throw error;
      return data === true;
    },
    onSuccess: (on, vars) => {
      qc.setQueryData(['phone_line_live', vars.lineId], on);
    },
  });
}

// How often the call screen asks for new phrases while the call is going on.
const LIVE_EVERY_MS = 1000;
// The last phrase can land a moment after the call ends.
const LIVE_LAST_LOOK_MS = 4000;

// A call's phrases, for the call screen. While `talking`, it asks once a
// second for the ones after the last it has; a page left in the background
// stops asking until it is looked at again. When the call ends it asks once
// more, a few seconds on, and then stops. What it has read stays on the
// screen even if the rows are deleted meanwhile.
export function useLiveWords(callId: string | null | undefined, on: boolean, talking: boolean) {
  const qc = useQueryClient();
  const key = ['call_live_words', callId];
  const q = useQuery({
    queryKey: key,
    enabled: on && !!callId,
    retry: false,
    staleTime: Infinity,
    refetchInterval: talking ? LIVE_EVERY_MS : false,
    queryFn: async (): Promise<LiveWord[]> => {
      const have = qc.getQueryData<LiveWord[]>(key) ?? [];
      const { data, error } = await supabase
        .from('call_live_words')
        .select(LIVE_WORD_COLUMNS)
        .eq('call_id', callId!)
        .gt('id', lastLiveId(have))
        .order('id', { ascending: true })
        .limit(200);
      if (error) throw error;
      return mergeLiveWords(have, tidyLiveWords(data));
    },
  });
  const read = on && !!callId && q.data !== undefined;
  useEffect(() => {
    if (!read || talking) return;
    const t = setTimeout(() => {
      qc.invalidateQueries({ queryKey: ['call_live_words', callId] });
    }, LIVE_LAST_LOOK_MS);
    return () => clearTimeout(t);
  }, [read, talking, callId, qc]);
  return q;
}

// Whether this database has the table at all, asked once. History asks for a
// call's kept phrases only where it has, so a database where the migration
// has not run is asked one question and no more.
function useHasLiveWords(enabled: boolean): boolean {
  const q = useQuery({
    queryKey: ['call_live_words_table'],
    enabled,
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
    queryFn: async (): Promise<boolean> => {
      const { error } = await supabase.from('call_live_words').select('id').limit(1);
      return !error;
    },
  });
  return q.data === true;
}

// The phrases still kept for a call that is over: there are some only where
// no transcript was filed. For History, which asks only for such a call.
export function useKeptLiveWords(callId: string, enabled: boolean) {
  const has = useHasLiveWords(enabled);
  return useQuery({
    queryKey: ['call_live_words_kept', callId],
    enabled: enabled && has,
    retry: false,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<LiveWord[]> => {
      const { data, error } = await supabase
        .from('call_live_words')
        .select(LIVE_WORD_COLUMNS)
        .eq('call_id', callId)
        .order('id', { ascending: true })
        .limit(1000);
      if (error) return [];
      return tidyLiveWords(data);
    },
  });
}
