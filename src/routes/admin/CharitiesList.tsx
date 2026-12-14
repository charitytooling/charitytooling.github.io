import { prettyNumber } from '@/lib/phone';
import { useCharityRouting } from '@/state/charityRouting';
import { AdminBack } from './AdminBack';
import { Link } from 'react-router-dom';
import { useMyCharities } from '@/state/charities';
import { useFactsEmptyCounts } from '@/state/fields';
import { useIsSuperAdmin, useMyMemberships } from '@/state/profile';
import { FactsCountBadge } from './FactsCountBadge';
import { useVerificationMarks } from '@/state/verifications';
import { VerificationMark } from './VerificationMark';

export function CharitiesList() {
  const { data, isLoading, isError } = useMyCharities();
  const memberships = useMyMemberships();
  const isSuper = useIsSuperAdmin();
  const managed = new Set(memberships.data?.filter(m => m.role === 'admin').map(m => m.charity_id));
  const charities = (data ?? []).filter(c => isSuper || managed.has(c.id));

  // How many of each charity's facts are still empty (to-do card #8), so an
  // admin of several sees which one is unfinished. Shown once the fact
  // columns exist.
  const factsEmpty = useFactsEmptyCounts();

  // Where each charity's verification stands (to-do card #16), for a super
  // admin: verified until a day, due, overdue, below 95%, never checked, or a
  // sandbox. Nothing until the table of checks exists.
  const marks = useVerificationMarks();
  const routing = useCharityRouting(isSuper);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 space-y-4">
      <AdminBack platform={isSuper} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">{isSuper ? 'All charities' : 'Charity settings'}</h1>
        {isSuper && (
          <Link to="/admin/charities/new" className="btn-primary">
            + New charity
          </Link>
        )}
      </div>
      {isLoading ? (
        <div className="text-ink-400 dark:text-ink-500 text-sm">Loading...</div>
      ) : isError ? (
        <p role="alert">Couldn’t load charities. Reopen Settings to try again.</p>
      ) : charities.length === 0 ? (
        <p>No charities to manage.</p>
      ) : (
        <ul className="space-y-2">
          {charities.map((c) => (
            <li key={c.id}>
              <Link to={`/admin/charities/${c.id}`} className="card block [overflow-wrap:anywhere]">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 font-semibold">{c.name}</div>
                  <FactsCountBadge empty={factsEmpty?.get(c.id)} />
                </div>
                <div className="text-xs text-ink-500 dark:text-ink-400 capitalize">
                  {c.role.replace('_', ' ')} - {c.default_tz}
                </div>
                {isSuper && <Routing number={routing.numbers?.get(c.id)} hasNumbers={!!routing.numbers}
                  domains={routing.domains?.get(c.id)} hasDomains={!!routing.domains} sandbox={c.is_sandbox === true} />}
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

// One charity's routing, on its row: the number its calls and texts go
// through, and the mail domains its reps' own mail is read on. What is
// missing is said in amber, so an unfinished charity shows on the list. A
// sandbox charity stands for no legal body and is not asked for either: it
// shows only what it has. A half whose table cannot be read says nothing.
function Routing({
  number,
  hasNumbers,
  domains,
  hasDomains,
  sandbox,
}: {
  number: string | undefined;
  hasNumbers: boolean;
  domains: string[] | undefined;
  hasDomains: boolean;
  sandbox: boolean;
}) {
  const missing = 'text-amber-700 dark:text-amber-400';
  const parts: { key: string; text: string; missing: boolean }[] = [];
  if (hasNumbers) {
    if (number) parts.push({ key: 'n', text: `Calls and texts: ${prettyNumber(number)}`, missing: false });
    else if (!sandbox) parts.push({ key: 'n', text: 'No number', missing: true });
  }
  if (hasDomains) {
    if (domains && domains.length > 0) parts.push({ key: 'd', text: `Mail: ${domains.join(', ')}`, missing: false });
    else if (!sandbox) parts.push({ key: 'd', text: 'No mail domain', missing: true });
  }
  if (parts.length === 0) return null;
  return (
    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink-500 dark:text-ink-400">
      {parts.map((p) => (
        <span key={p.key} className={['break-all', p.missing ? missing : ''].join(' ')}>
          {p.text}
        </span>
      ))}
    </div>
  );
}
