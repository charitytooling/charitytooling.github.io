import { useMutation, useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { supabase } from '@/lib/supabase';

// The charities the signed-in person is a member of, and whether they may
// leave each one. `only-admin`: they are the charity's only admin, and it
// would be left with nobody to run it.
export type LeaveOption = {
  charityId: string;
  name: string;
  role: 'admin' | 'rep';
  blocked: 'only-admin' | null;
};

// `available` is false until the database has `can_leave_charity` (migration
// 20261208200000_leave_charity.sql). Settings shows nothing until then.
export function useLeaveOptions() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['leave_options', user?.id],
    enabled: !!user,
    queryFn: async (): Promise<{ available: boolean; options: LeaveOption[] }> => {
      const none = { available: false, options: [] };
      const { data: mine, error } = await supabase
        .from('charity_members')
        .select('charity_id, role')
        .eq('user_id', user!.id)
        .is('deactivated_at', null);
      if (error) return none;
      if (!mine || mine.length === 0) return { available: true, options: [] };

      const { data: charities } = await supabase
        .from('charities')
        .select('id, name')
        .in('id', mine.map((m) => m.charity_id));
      const nameOf = new Map((charities ?? []).map((c) => [c.id, c.name]));

      const options: LeaveOption[] = [];
      for (const m of mine) {
        const { data: why, error: askError } = await supabase.rpc('can_leave_charity', { c_id: m.charity_id });
        // The function is not there yet, or the API has not picked it up.
        if (askError) return none;
        if (why === 'not-a-member') continue;
        options.push({
          charityId: m.charity_id,
          name: nameOf.get(m.charity_id) ?? 'This charity',
          role: m.role,
          blocked: why === 'only-admin' ? 'only-admin' : null,
        });
      }
      options.sort((a, b) => a.name.localeCompare(b.name));
      return { available: true, options };
    },
    // While the function is missing, look again now and then so an open tab
    // picks the migration up without a reload.
    staleTime: (query) => (query.state.data?.available ? 30_000 : 5 * 60_000),
    retry: false,
  });
}

// Turns the signed-in person's own membership off. The database refuses the
// charity's only admin, and anyone who is not an active member.
export function useLeaveCharity() {
  return useMutation({
    mutationFn: async (charityId: string) => {
      const { error } = await supabase.rpc('leave_charity', { c_id: charityId });
      if (error) {
        if (error.message === 'only-admin') {
          throw new Error('You are its only admin. Make someone else an admin first.');
        }
        if (error.message === 'not-a-member') {
          throw new Error('You are not a member of it any more. Reload the page.');
        }
        // Nothing came back at all: the phone is offline, or the server is.
        if (/failed to fetch|load failed|network/i.test(error.message)) {
          throw new Error('Could not reach the server. Nothing was changed. Try again.');
        }
        throw new Error(error.message);
      }
    },
  });
}
