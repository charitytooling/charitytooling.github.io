import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useIsSuperAdmin } from '@/state/profile';
import { useMyCharities } from '@/state/charities';
import { usePendingAccessCount } from '@/state/accessRequests';
import { useFactsEmptyCounts } from '@/state/fields';
import { FactsCountBadge } from './FactsCountBadge';
import { useVerificationMarks } from '@/state/verifications';
import { VerificationMark } from './VerificationMark';
import { UsersOverview } from './UsersOverview';
import { useAllMemberships } from '@/state/usersOverview';
import { JumpAction, JumpRow } from './JumpRow';
import { TestSignInsCard } from './TestSignInsCard';
import { usePhoneTables } from '@/state/phone';
import { useAllLines } from '@/state/phoneLines';
import { useCharityRouting } from '@/state/charityRouting';
import { prettyNumber } from '@/lib/phone';

export function AdminIndex() {
  const isSuper = useIsSuperAdmin();
  const { data: charities, isLoading } = useMyCharities();
  const waiting = usePendingAccessCount();
  // Each charity's count of facts still empty (to-do card #8). This is the
  // list an admin lands on, so it is where an unfinished charity has to show.
  const factsEmpty = useFactsEmptyCounts();
  // Where each charity's verification stands (to-do card #16), for a super
  // admin. Nothing until the table of checks exists.
  const marks = useVerificationMarks();
  // "Add a user" lives in the Users section, the last thing on this page. The
  // row under the heading opens the same dialog from the first screen. It is
  // offered when the Users section offers it: once the memberships and the
  // charities have loaded (both are asked for a super admin alone).
  const [addingUser, setAddingUser] = useState(false);
  const { data: memberships } = useAllMemberships();
  const canAddUser = isSuper && !!memberships && !!charities;
  // Every phone line and its charity (to-do card #7). The row shows only
  // where the list answers: a super admin, on a database that has it.
  const hasPhone = usePhoneTables();
  const lines = useAllLines(isSuper && hasPhone).data ?? null;
  const linesInUse = (lines ?? []).filter((l) => l.active).length;
  // How each charity is reached: its number and its mail domains. These are
  // what send a call, a text or a rep's mail to the right charity, so a
  // super admin sees them, and what is missing, on each row.
  const routing = useCharityRouting(isSuper);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Admin</h1>
        <p className="text-ink-500 dark:text-ink-400 text-sm">
          {isSuper ? 'Super-admin: manage all charities and members.' : 'Manage charities you administer.'}
        </p>
      </header>

      {isSuper && (
        <JumpRow
          action={
            <JumpAction disabled={!canAddUser} onClick={() => setAddingUser(true)}>
              + Add a user
            </JumpAction>
          }
          jumps={[
            { id: 'admin-reports', label: 'Reports' },
            { id: 'admin-users', label: 'Users' },
          ]}
        />
      )}

      {isSuper && (
        <Link
          to="/admin/requests"
          className="card flex items-center justify-between hover:border-accent/40 transition"
        >
          <div>
            <div className="font-semibold">Sign-in requests</div>
            <div className="text-xs text-ink-500 dark:text-ink-400">
              {waiting > 0
                ? `${waiting} ${waiting === 1 ? 'person is' : 'people are'} waiting for your approval`
                : 'Approve or reject people who signed in with Google'}
            </div>
          </div>
          <span className="flex items-center gap-2">
            {waiting > 0 && (
              <span className="inline-flex min-w-[1.5rem] justify-center rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-white">
                {waiting}
              </span>
            )}
            <span className="text-ink-400 dark:text-ink-500">›</span>
          </span>
        </Link>
      )}

      {isSuper && lines && (
        <Link to="/admin/lines" className="card flex items-center justify-between hover:border-accent/40 transition">
          <div>
            <div className="font-semibold">Phone lines</div>
            <div className="text-xs text-ink-500 dark:text-ink-400">
              {linesInUse === 0
                ? 'No charity has a line yet'
                : `${linesInUse} ${linesInUse === 1 ? 'number' : 'numbers'} in use: see which charity each belongs to`}
            </div>
          </div>
          <span className="text-ink-400 dark:text-ink-500">›</span>
        </Link>
      )}

      {/* Hidden until the function is deployed and an account is marked. */}
      {isSuper && <TestSignInsCard />}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">Charities</h2>
          {isSuper && (
            <Link to="/admin/charities/new" className="text-accent text-sm font-medium">
              + New
            </Link>
          )}
        </div>
        {isLoading ? (
          <div className="text-ink-400 dark:text-ink-500 text-sm">Loading...</div>
        ) : !charities || charities.length === 0 ? (
          <div className="card">
            <p className="text-ink-500 dark:text-ink-400 text-sm">
              {isSuper
                ? 'No charities yet. Create one to get started.'
                : 'You have not been added to any charity yet.'}
            </p>
            {isSuper && (
              <Link to="/admin/charities/new" className="btn-primary mt-4 w-full">
                Create charity
              </Link>
            )}
          </div>
        ) : (
          <ul className="space-y-2">
            {charities.map((c) => (
              <li key={c.id}>
                <Link
                  to={`/admin/charities/${c.id}`}
                  className="card flex items-center justify-between gap-2 hover:border-accent/40 transition"
                >
                  <div className="min-w-0">
                    <div className="font-semibold">{c.name}</div>
                    <div className="text-xs text-ink-500 dark:text-ink-400 capitalize">{c.role.replace('_', ' ')}</div>
                    {isSuper && <Routing number={routing.numbers?.get(c.id)} hasNumbers={!!routing.numbers} domains={routing.domains?.get(c.id)} hasDomains={!!routing.domains} sandbox={c.is_sandbox === true} />}
                    {marks?.get(c.id) && (
                      <div className="mt-2">
                        <VerificationMark status={marks.get(c.id)} />
                      </div>
                    )}
                  </div>
                  <span className="flex items-center gap-2">
                    <FactsCountBadge empty={factsEmpty?.get(c.id)} />
                    <span className="text-ink-400 dark:text-ink-500">›</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {isSuper && (
        <section id="admin-reports" className="space-y-3 scroll-under-tall-top-bar">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
            Reports
          </h2>
          <Link
            to="/admin/digests"
            className="card flex items-center justify-between hover:border-accent/40 transition"
          >
            <div>
              <div className="font-semibold">Activity digests</div>
              <div className="text-xs text-ink-500 dark:text-ink-400">
                Email summaries of team activity to chosen recipients
              </div>
            </div>
            <span className="text-ink-400 dark:text-ink-500">›</span>
          </Link>
        </section>
      )}

      {isSuper && <UsersOverview adding={addingUser} setAdding={setAddingUser} />}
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
