import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { factsMissing } from '@/lib/fields';
import { supabase } from '@/lib/supabase';
import { useMyCharities } from '@/state/charities';
import { useCharityFactsColumns } from '@/state/fields';
import { useIsSuperAdmin } from '@/state/profile';

export function CharitiesList() {
  const { data: charities, isLoading } = useMyCharities();
  const isSuper = useIsSuperAdmin();

  // How many of each charity's facts are still empty (to-do card #8), so an
  // admin of several sees which one is unfinished. Shown once the fact
  // columns exist.
  const hasFacts = useCharityFactsColumns();
  const facts = useQuery({
    queryKey: ['charities_facts'],
    enabled: hasFacts,
    queryFn: async (): Promise<Map<string, number>> => {
      const { data, error } = await supabase.from('charities').select('*');
      if (error) throw error;
      return new Map((data ?? []).map((c) => [c.id, factsMissing(c).length]));
    },
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Charities</h1>
        {isSuper && (
          <Link to="/admin/charities/new" className="btn-primary">
            + New
          </Link>
        )}
      </div>
      {isLoading ? (
        <div className="text-ink-400 dark:text-ink-500 text-sm">Loading...</div>
      ) : (
        <ul className="space-y-2">
          {(charities ?? []).map((c) => (
            <li key={c.id}>
              <Link to={`/admin/charities/${c.id}`} className="card block">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold">{c.name}</div>
                  {facts.data?.has(c.id) &&
                    (facts.data.get(c.id) === 0 ? (
                      <span className="shrink-0 text-xs text-green-700 dark:text-green-400">Facts complete</span>
                    ) : (
                      <span className="shrink-0 whitespace-nowrap rounded-full border border-amber-600/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                        {facts.data.get(c.id)} {facts.data.get(c.id) === 1 ? 'fact' : 'facts'} empty
                      </span>
                    ))}
                </div>
                <div className="text-xs text-ink-500 dark:text-ink-400 capitalize">
                  {c.role.replace('_', ' ')} - {c.default_tz}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
