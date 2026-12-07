import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { charityFieldValues, repFieldValues, type FieldValues } from '@/lib/fields';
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
  const values = useMemo(
    () => ({ ...charityFieldValues(charity.data), ...repFieldValues(profile.data) }),
    [charity.data, profile.data],
  );
  return { values, ready: !charity.isLoading && !profile.isLoading };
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
