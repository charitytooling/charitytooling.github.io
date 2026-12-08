import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { supabase } from '@/lib/supabase';

// The signed-in person's phone-calendar address for one charity (card #4,
// question 7), and whether the database has the table for it (the
// calendar_feeds migration). Asking for the table is refused by the API while
// it does not exist, which is the answer. Until it is yes, Settings shows what
// it did before.
export function useCalendarFeed(charityId: string | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['calendar_feed', user?.id, charityId],
    enabled: !!user && !!charityId,
    queryFn: async (): Promise<{ available: boolean; token: string }> => {
      const { data, error } = await supabase
        .from('calendar_feeds')
        .select('token')
        .eq('user_id', user!.id)
        .eq('charity_id', charityId!)
        .maybeSingle();
      if (error) return { available: false, token: '' };
      return { available: true, token: data?.token ?? '' };
    },
    // While the table is missing, look again now and then so an open tab
    // picks the migration up without a reload.
    staleTime: (query) => (query.state.data?.available ? 30_000 : 5 * 60_000),
    retry: false,
  });
}

// Makes the address, or replaces its secret so the old address stops working.
export function useNewCalendarFeed(charityId: string | null) {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('new_calendar_feed', { c_id: charityId! });
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['calendar_feed', user?.id, charityId] }),
  });
}

// Turns the address off. A calendar still subscribed to it goes empty.
export function useRemoveCalendarFeed(charityId: string | null) {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('calendar_feeds').delete().eq('user_id', user!.id).eq('charity_id', charityId!);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['calendar_feed', user?.id, charityId] }),
  });
}
