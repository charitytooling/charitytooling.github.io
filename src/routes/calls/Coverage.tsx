import { dueLabel, teammateLabel } from '@/lib/relationships';
import { useCharityDate } from '@/state/followUpDay';
import { useInboxOwnership } from '@/state/inbox';
import { useTeammates } from '@/state/relationships';
import { matchingTasks } from './review';

export function useCoverage(charity: string, user: string, zone: string) {
  const team = useTeammates(charity);
  const day = useCharityDate(zone);
  const ownership = useInboxOwnership(charity, user, day);
  const data = ownership.isSuccess && !ownership.isPaused ? ownership.data : undefined;
  const mates = team.isSuccess && !team.isPaused ? team.data : [];
  const names = new Map(mates.map((m) => [m.user_id, m.full_name?.trim() || teammateLabel(m)]));
  names.set(user, 'You');
  const name = (id: string | null) => (id && names.get(id)) || 'Name unavailable';
  return { team, ownership, data, mates, names, name, user };
}

export type Coverage = ReturnType<typeof useCoverage>;

// Describe recorded responsibilities separately. Neither one assigns a reply.
export function CoverageLine({ coverage, customer, contact }: {
  coverage: Coverage; customer: string; contact: string | null;
}) {
  const { name, data, ownership } = coverage;
  if (!data) return <p className="text-sm">{ownership.isLoading ? 'Checking ownership…' : 'Ownership unavailable'}</p>;
  const holders = data.accounts.get(customer) ?? [];
  const tasks = matchingTasks(data, customer, contact);
  // Reads are ordered by due date. Keep the first date per assignee so
  // several tasks for one person cannot hide a second rep's responsibility.
  const firstDue = new Map<string | null, string>();
  for (const t of tasks) {
    if (!firstDue.has(t.assigned_to)) firstDue.set(t.assigned_to, t.due_date);
  }
  const extra = tasks.length - firstDue.size;
  const owners = new Set([...holders, ...firstDue.keys()]);
  const incomplete = data.cut || data.missing.length > 0;
  const uncertain = [...owners].some((id) => !id || !coverage.names.has(id));
  const hint = incomplete ? 'Ownership may be incomplete.' :
    owners.size === 0 ? 'Shared · Confirm who will take this.' :
    uncertain ? 'Confirm ownership with the team.' :
    owners.size > 1 ? 'Different owners · Coordinate before acting.' : null;
  return (
    <div className="text-sm [overflow-wrap:anywhere]">
      {holders.length > 0 && <p>Open approach · {holders.map(name).join(', ')}</p>}
      {[...firstDue].map(([id, date]) => {
        const due = data.day ? dueLabel(date, data.day) : null;
        const when = due?.late ? due.text : 'due ' + (due?.text ?? date);
        return <p key={id ?? 'unassigned'}>Follow-up · {id ? name(id) : 'Unassigned'} · {when}</p>;
      })}
      {extra > 0 && <p>+{extra} more {extra === 1 ? 'follow-up' : 'follow-ups'} in Details</p>}
      {hint && <p className="text-ink-600 dark:text-ink-300">{hint}</p>}
    </div>
  );
}
