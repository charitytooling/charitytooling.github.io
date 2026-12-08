import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/auth/AuthProvider';
import { charityFieldValues, factsMissing, repFieldValues, signatureValue, type FieldValues } from '@/lib/fields';
import { useProfile } from '@/state/profile';
import type { Database } from '@/lib/database.types';

type CharityRow = Database['public']['Tables']['charities']['Row'];

// A charity's own row. Any member can read it. It shares its cache with the
// charity's admin page, so a fact saved there is fresh here.
export function useCharityRow(charityId: string | null | undefined) {
  return useQuery({
    queryKey: ['charity', charityId],
    enabled: !!charityId,
    queryFn: async (): Promise<CharityRow | null> => {
      const { data, error } = await supabase.from('charities').select('*').eq('id', charityId!).maybeSingle();
      if (error) throw error;
      return data as CharityRow | null;
    },
  });
}

// The values that fill `{{charity.*}}` and `{{rep.*}}` for one charity and
// the signed-in person (to-do card #8). `ready` is false until both have
// loaded: wording filled before then would show every fact as empty.
export function useFieldValues(charityId: string | null | undefined): { values: FieldValues; ready: boolean } {
  const charity = useCharityRow(charityId);
  const profile = useProfile();
  const signature = useEmailSignature();
  const values = useMemo(() => {
    const base = { ...charityFieldValues(charity.data), ...repFieldValues(profile.data) };
    return { ...base, 'rep.signature': signatureValue(signature.data?.signature, base) };
  }, [charity.data, profile.data, signature.data]);
  return { values, ready: !charity.isLoading && !profile.isLoading && !signature.isLoading };
}

// The signed-in person's email signature, and whether the database has the
// column for it (the profile_email_signature migration). Read apart from the
// profile so that nothing else breaks while the column is missing.
export function useEmailSignature() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['email_signature', user?.id],
    enabled: !!user,
    queryFn: async (): Promise<{ available: boolean; signature: string }> => {
      const { data, error } = await supabase.from('profiles').select('email_signature').eq('id', user!.id).maybeSingle();
      if (error) return { available: false, signature: '' };
      return { available: true, signature: data?.email_signature ?? '' };
    },
    // While the column is missing, look again now and then so an open tab
    // picks the migration up without a reload.
    staleTime: (query) => (query.state.data?.available ? 30_000 : 5 * 60_000),
    retry: false,
  });
}

// Whether the database has the fact columns (the charity_facts migration).
// Until it is yes, the facts form is hidden and its fields are not offered.
export function useCharityFactsColumns(): boolean {
  const q = useQuery({
    queryKey: ['charity_facts_columns'],
    queryFn: async (): Promise<boolean> => {
      const { error } = await supabase.from('charities').select('fact_what_we_do').limit(1);
      return !error;
    },
    // Once the columns exist they stay. While they do not, look again now
    // and then so an open tab picks the migration up without a reload.
    staleTime: (query) => (query.state.data ? Infinity : 5 * 60_000),
    retry: false,
  });
  return q.data === true;
}

// How many facts are still empty for each charity the person can read, by
// charity id (to-do card #8), so an admin of several sees which one is
// unfinished. Undefined until the fact columns exist and the rows have loaded.
export function useFactsEmptyCounts(): Map<string, number> | undefined {
  const hasFacts = useCharityFactsColumns();
  const q = useQuery({
    queryKey: ['charities_facts'],
    enabled: hasFacts,
    queryFn: async (): Promise<Map<string, number>> => {
      const { data, error } = await supabase.from('charities').select('*');
      if (error) throw error;
      return new Map((data ?? []).map((c) => [c.id, factsMissing(c as CharityRow).length]));
    },
  });
  return q.data;
}
