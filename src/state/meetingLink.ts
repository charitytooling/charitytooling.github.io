import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { supabase } from '@/lib/supabase';

// The signed-in person's meeting link (card #7, step 4), and whether the
// database has the table for it (the meeting_links migration). Asking for the
// table is refused by the API while it does not exist, which is the answer.
// Until it is yes, Settings and the composer show what they did before.
export function useMeetingLink() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['meeting_link', user?.id],
    enabled: !!user,
    queryFn: async (): Promise<{ available: boolean; url: string }> => {
      const { data, error } = await supabase.from('meeting_links').select('url').eq('user_id', user!.id).maybeSingle();
      if (error) return { available: false, url: '' };
      return { available: true, url: data?.url ?? '' };
    },
    // While the table is missing, look again now and then so an open tab
    // picks the migration up without a reload.
    staleTime: (query) => (query.state.data?.available ? 30_000 : 5 * 60_000),
    retry: false,
  });
}

export function useSaveMeetingLink() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (url: string) => {
      const { error } = await supabase.from('meeting_links').upsert({ user_id: user!.id, url }, { onConflict: 'user_id' });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['meeting_link', user?.id] }),
  });
}

export function useRemoveMeetingLink() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('meeting_links').delete().eq('user_id', user!.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['meeting_link', user?.id] }),
  });
}
