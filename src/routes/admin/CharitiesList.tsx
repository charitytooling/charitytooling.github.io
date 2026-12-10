import { Link } from 'react-router-dom';
import { useMyCharities } from '@/state/charities';
import { useFactsEmptyCounts } from '@/state/fields';
import { useIsSuperAdmin } from '@/state/profile';
import { FactsCountBadge } from './FactsCountBadge';
import { useVerificationMarks } from '@/state/verifications';
import { VerificationMark } from './VerificationMark';

export function CharitiesList() {
  const { data: charities, isLoading } = useMyCharities();
  const isSuper = useIsSuperAdmin();

  // How many of each charity's facts are still empty (to-do card #8), so an
  // admin of several sees which one is unfinished. Shown once the fact
  // columns exist.
  const factsEmpty = useFactsEmptyCounts();

  // Where each charity's verification stands (to-do card #16), for a super
  // admin: verified until a day, due, overdue, below 95%, never checked, or a
  // sandbox. Nothing until the table of checks exists.
  const marks = useVerificationMarks();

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
                  <FactsCountBadge empty={factsEmpty?.get(c.id)} />
                </div>
                <div className="text-xs text-ink-500 dark:text-ink-400 capitalize">
                  {c.role.replace('_', ' ')} - {c.default_tz}
                </div>
                {marks?.get(c.id) && (
                  <div className="mt-2">
                    <VerificationMark status={marks.get(c.id)} />
                  </div>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
