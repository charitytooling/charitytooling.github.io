import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Teammate } from '@/lib/relationships';

// Whether the database has the columns of the follow_up_person_and_owner
// migration (follow_ups.contact_id and assigned_to, customer_contacts.title,
// notes.contact_id). One migration adds all four, so one probe answers for
// all of them.
//
// A list can be empty, so the columns cannot be read off a row the way
// hasFitColumns does. Asking for the columns by name is refused by the API
// when they do not exist, which is the answer.
//
// Until the answer is yes, every screen shows and writes what it did before.
export function useRelationshipColumns(): boolean {
  const q = useQuery({
    queryKey: ['relationship_columns'],
    queryFn: async (): Promise<boolean> => {
      const { error } = await supabase
        .from('follow_ups')
        .select('contact_id, assigned_to')
        .limit(1);
      return !error;
    },
    // Once the columns exist they stay. While they do not, look again now and
    // then so an open tab picks the migration up without a reload.
    staleTime: (query) => (query.state.data ? Infinity : 5 * 60_000),
    retry: false,
  });
  return q.data === true;
}

// Whether the database has follow_ups.due_time (card #4, question 6), asked
// the same way. Until the answer is yes no form offers a time, no row shows
// one and nothing writes one.
export function useFollowUpTime(): boolean {
  const q = useQuery({
    queryKey: ['follow_up_time_column'],
    queryFn: async (): Promise<boolean> => {
      const { error } = await supabase.from('follow_ups').select('due_time').limit(1);
      return !error;
    },
    staleTime: (query) => (query.state.data ? Infinity : 5 * 60_000),
    retry: false,
  });
  return q.data === true;
}

// The people a follow-up can belong to: accepted members of the charity who
// have not been deactivated. Any member can read these (the "members read
// charity_members" and "members read profiles of co-members" policies), so a
// rep sees the same list an admin does.
export function useTeammates(charityId: string | null | undefined) {
  return useQuery({
    queryKey: ['teammates', charityId],
    enabled: !!charityId,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Teammate[]> => {
      const members = await supabase
        .from('charity_members')
        .select('user_id, accepted_at, deactivated_at')
        .eq('charity_id', charityId!);
      if (members.error) throw members.error;
      const ids = (members.data ?? [])
        .filter((m) => m.accepted_at !== null && m.deactivated_at === null)
        .map((m) => m.user_id);
      if (ids.length === 0) return [];
      const profiles = await supabase.from('profiles').select('id, full_name, email').in('id', ids);
      if (profiles.error) throw profiles.error;
      const byId = new Map((profiles.data ?? []).map((p) => [p.id, p] as const));
      return ids
        .map((id) => ({
          user_id: id,
          full_name: byId.get(id)?.full_name ?? null,
          email: byId.get(id)?.email ?? null,
        }))
        .sort((a, b) => (a.email ?? '').localeCompare(b.email ?? ''));
    },
  });
}
