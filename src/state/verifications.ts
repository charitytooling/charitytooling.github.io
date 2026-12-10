import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/lib/database.types';
import { newestFirst, type VerificationRow } from '@/lib/verification';

// The verification record (to-do card #16): each check of a charity against
// the 95% standard. The rules are the database's: a super admin adds a row,
// the charity's members read their own charity's rows, nobody edits one.

type NewCheck = Database['public']['Tables']['charity_verifications']['Insert'];

// Whether the database has the table yet (the charity_verifications
// migration). Asking for it is refused by the API while it does not exist,
// which is the answer. Until it is yes, the charity's admin page and the
// lists of charities show what they did before.
export function useVerificationsTable(): boolean {
  const q = useQuery({
    queryKey: ['charity_verifications_table'],
    queryFn: async (): Promise<boolean> => {
      const { error } = await supabase.from('charity_verifications').select('id').limit(1);
      return !error;
    },
    // Once the table exists it stays. While it does not, look again now and
    // then so an open tab picks the migration up without a reload.
    staleTime: (query) => (query.state.data ? Infinity : 5 * 60_000),
    retry: false,
  });
  return q.data === true;
}

// One charity's checks, newest first. Empty for anyone the rules do not let
// read them.
export function useCharityVerifications(charityId: string) {
  const hasTable = useVerificationsTable();
  return useQuery({
    queryKey: ['charity_verifications', charityId],
    enabled: hasTable,
    queryFn: async (): Promise<VerificationRow[]> => {
      const { data, error } = await supabase
        .from('charity_verifications')
        .select('*')
        .eq('charity_id', charityId);
      if (error) throw error;
      return newestFirst(data ?? []);
    },
  });
}

// Record a check. The database stamps who and when, works the ratio out, and
// refuses what the form should have caught.
export function useAddVerification() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (check: NewCheck) => {
      const { error } = await supabase.from('charity_verifications').insert(check);
      if (error) throw error;
    },
    onSuccess: (_data, check) => {
      qc.invalidateQueries({ queryKey: ['charity_verifications', check.charity_id] });
      qc.invalidateQueries({ queryKey: ['charity_verifications_latest'] });
    },
  });
}

// The names of the people who made checks, for a super admin's reading of the
// history. A super admin reads every profile; anyone else is not asked, and a
// charity's member is told only that CharityTooling made the check.
export function useCheckerNames(ids: string[], enabled: boolean) {
  const key = [...new Set(ids)].sort();
  return useQuery({
    queryKey: ['charity_verifications_checkers', key],
    enabled: enabled && key.length > 0,
    queryFn: async (): Promise<Map<string, string>> => {
      const { data, error } = await supabase.from('profiles').select('id, full_name, email').in('id', key);
      if (error) throw error;
      return new Map(
        (data ?? []).map((p) => [p.id, p.full_name?.trim() || (p.email ?? '').split('@')[0] || 'a super admin']),
      );
    },
    staleTime: 5 * 60_000,
  });
}
