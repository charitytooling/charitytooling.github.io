import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { Chip } from '@/components/FollowUpParts';
import { agoLabel, byOldestContact, holderGone, holderLabel } from '@/lib/approaches';
import { shortDate, teammateLabel, toYmd, type Teammate } from '@/lib/relationships';
import {
  useApproachesTable,
  useHandOverApproach,
  useOpenApproaches,
  type OpenApproachRow,
} from '@/state/approaches';
import { useTeammates } from '@/state/relationships';

// The admin's list (card #6, step 3): every open approach in the charity, the
// longest-quiet first. It is where a lock held by someone who has left is
// seen and handed over. It reminds nobody and releases nothing.
export function OpenApproachesCard({ charityId }: { charityId: string }) {
  const hasApproaches = useApproachesTable();
  const { user } = useAuth();
  const open = useOpenApproaches(charityId, hasApproaches);
  const teammates = useTeammates(hasApproaches ? charityId : null).data ?? [];

  // Nothing to show until the database has the table.
  if (!hasApproaches) return null;

  const rows = byOldestContact(
    (open.data ?? []).map((a) => ({ ...a, lastContactedAt: a.customer?.last_contacted_at ?? null })),
  );

  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-semibold">Open approaches ({rows.length})</h2>
        <p className="text-xs text-ink-500 dark:text-ink-400">
          Who is locked in with which sponsor, the longest-quiet first. A lock never ends by itself. Hand one over
          here when its rep has left.
        </p>
      </div>
      {open.isLoading ? (
        <p className="text-sm text-ink-400 dark:text-ink-500">Loading...</p>
      ) : open.error ? (
        <p className="text-sm text-red-600">{(open.error as Error).message}</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-ink-500 dark:text-ink-400">
          Nobody is locked in with a sponsor yet. An approach starts with a rep's first call, email or meeting note.
        </p>
      ) : (
        <ul className="divide-y divide-ink-100 dark:divide-ink-800">
          {rows.map((a) => (
            <OpenApproachItem key={a.id} approach={a} myId={user?.id ?? null} teammates={teammates} />
          ))}
        </ul>
      )}
    </section>
  );
}

function OpenApproachItem({
  approach: a,
  myId,
  teammates,
}: {
  approach: OpenApproachRow;
  myId: string | null;
  teammates: Teammate[];
}) {
  const [picking, setPicking] = useState(false);
  const [to, setTo] = useState<string | null>(null);
  const handOver = useHandOverApproach();
  const todayYmd = toYmd(new Date());
  const who = holderLabel(a.rep_id, myId, teammates);
  const gone = holderGone(a.rep_id, teammates);
  const ago = agoLabel(a.customer?.last_contacted_at ?? null);
  const others = teammates.filter((t) => t.user_id !== a.rep_id);
  const toName = to ? (to === myId ? 'me' : teammateLabel(others.find((t) => t.user_id === to)!)) : null;

  async function confirm() {
    if (!to) return;
    try {
      await handOver.mutateAsync({ id: a.id, to });
      setPicking(false);
      setTo(null);
    } catch {
      // Shown below from the mutation's own error.
    }
  }

  return (
    <li className="py-3 space-y-2">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link to={`/contact/${a.customer_id}`} className="font-medium hover:text-accent break-words">
            {a.customer?.display_name?.trim() || '(no name)'}
          </Link>
          <div className="text-xs text-ink-500 dark:text-ink-400">
            {who.charAt(0).toUpperCase() + who.slice(1)} · since {shortDate(toYmd(new Date(a.opened_at)), todayYmd)} ·{' '}
            {ago ? `last contact ${ago}` : 'no contact on record'}
          </div>
          {gone && (
            <div className="mt-1 inline-block rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:bg-red-950 dark:text-red-300">
              No longer on the team
            </div>
          )}
        </div>
        <button
          type="button"
          aria-expanded={picking}
          className="shrink-0 text-xs bg-white dark:bg-ink-900 border border-ink-200 dark:border-ink-700 rounded-md px-2 py-1"
          onClick={() => {
            handOver.reset();
            setTo(null);
            setPicking((v) => !v);
          }}
        >
          {picking ? 'Cancel' : 'Hand over'}
        </button>
      </div>
      {picking &&
        (others.length === 0 ? (
          <p className="text-sm text-ink-500 dark:text-ink-400">There is no other member of this charity to hand it to.</p>
        ) : (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {others.map((t) => (
                <Chip key={t.user_id} active={to === t.user_id} onClick={() => setTo(t.user_id)} disabled={handOver.isPending}>
                  {t.user_id === myId ? 'Me' : teammateLabel(t)}
                </Chip>
              ))}
            </div>
            <button
              type="button"
              className="btn-primary w-full py-2 text-sm"
              onClick={confirm}
              disabled={handOver.isPending || !to}
            >
              {handOver.isPending ? 'Handing over...' : to ? `Hand over to ${toName}` : 'Pick a teammate'}
            </button>
          </div>
        ))}
      {handOver.error && <p className="text-sm text-red-600">{(handOver.error as Error).message}</p>}
    </li>
  );
}
