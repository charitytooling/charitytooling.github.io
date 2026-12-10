import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/lib/database.types';
import { toYmd } from '@/lib/relationships';
import { latestCheck, newestFirst, verificationStatus, type VerificationRow, type VerificationStatus } from '@/lib/verification';
import { useIsSuperAdmin } from './profile';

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

// Where each charity's verification stands, by charity id, for the lists of
// charities: verified until a day, due, overdue, below 95%, never checked, or
// a sandbox. For a super admin only: the checks that are due are theirs to
// make. Undefined for anyone else, and until the table exists and the rows
// have loaded, so the lists draw nothing they did not draw before.
export function useVerificationMarks(): Map<string, VerificationStatus> | undefined {
  const isSuper = useIsSuperAdmin();
  const hasTable = useVerificationsTable();
  const on = isSuper && hasTable;

  // Every check the person may read. A super admin reads them all; there is
  // one row per charity per year, so the whole table is a short list.
  const checks = useQuery({
    queryKey: ['charity_verifications_latest'],
    enabled: on,
    queryFn: async (): Promise<VerificationRow[]> => {
      const { data, error } = await supabase.from('charity_verifications').select('*');
      if (error) throw error;
      return data ?? [];
    },
  });

  // Every charity, and which are sandboxes (card #12). If the column cannot
  // be read, no charity is taken for a sandbox.
  const charities = useQuery({
    queryKey: ['charities_sandbox'],
    enabled: on,
    queryFn: async (): Promise<{ id: string; is_sandbox: boolean }[]> => {
      const marked = await supabase.from('charities').select('id, is_sandbox');
      if (!marked.error) return (marked.data ?? []).map((c) => ({ id: c.id, is_sandbox: c.is_sandbox === true }));
      const plain = await supabase.from('charities').select('id');
      if (plain.error) throw plain.error;
      return (plain.data ?? []).map((c) => ({ id: c.id, is_sandbox: false }));
    },
    staleTime: 5 * 60_000,
  });

  if (!on || !checks.data || !charities.data) return undefined;

  const byCharity = new Map<string, VerificationRow[]>();
  for (const r of checks.data) {
    const list = byCharity.get(r.charity_id);
    if (list) list.push(r);
    else byCharity.set(r.charity_id, [r]);
  }
  const today = toYmd(new Date());
  return new Map(
    charities.data.map((c) => [c.id, verificationStatus(latestCheck(byCharity.get(c.id) ?? []), c.is_sandbox, today)]),
  );
}
