import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

// How each charity is reached: the number its calls and texts go through, and
// the mail domains its reps' own Google Mail is read on. Both are what routes
// a call, a text or a mail to a charity, so the Admin list shows them on each
// charity's row.
//
// Each half is null while its table cannot be read (not there yet, or not
// this person's to read): the row then says nothing about that half, instead
// of saying a charity has none.
export type CharityRouting = {
  numbers: Map<string, string> | null;
  domains: Map<string, string[]> | null;
};

export function useCharityRouting(enabled: boolean): CharityRouting {
  const q = useQuery({
    queryKey: ['charity_routing'],
    enabled,
    staleTime: 60_000,
    retry: false,
    queryFn: async (): Promise<CharityRouting> => {
      const [lines, lists] = await Promise.all([
        supabase.from('phone_lines').select('charity_id, phone_number').eq('active', true),
        supabase.from('sponsor_mail_domains').select('charity_id, domain').order('domain'),
      ]);
      let numbers: Map<string, string> | null = null;
      if (!lines.error) {
        numbers = new Map();
        for (const l of lines.data ?? []) numbers.set(l.charity_id, l.phone_number);
      }
      let domains: Map<string, string[]> | null = null;
      if (!lists.error) {
        domains = new Map();
        for (const d of lists.data ?? []) domains.set(d.charity_id, [...(domains.get(d.charity_id) ?? []), d.domain]);
      }
      return { numbers, domains };
    },
  });
  return q.data ?? { numbers: null, domains: null };
}
