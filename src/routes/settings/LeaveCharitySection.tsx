import { useState } from 'react';
import { askConfirm } from '@/components/ConfirmDialog';
import { useActiveCharity } from '@/state/activeCharity';
import { useLeaveCharity, useLeaveOptions } from '@/state/leaveCharity';
import { useIsSuperAdmin } from '@/state/profile';

// Settings, "Your charities". Each charity the signed-in person is a member
// of, with a Leave button. Until this, only an admin could take someone out.
//
// Leaving is what Deactivate on the Members screen does, done by the person
// themself: access ends at once, their notes, donations and follow-ups stay,
// and an admin of the charity can let them back in. The charity's only admin
// cannot leave.
//
// Shown only once the database has the functions for it, and only to someone
// who is a member of at least one charity. A super admin who opens a charity
// without being a member of it has nothing to leave.
//
// A super admin who is a member can leave too, but loses nothing by it: they
// can still open and manage the charity. So the words say that the membership
// ends, not the access, and the charity in view stays the one in view.
export function LeaveCharitySection() {
  const leaveOptions = useLeaveOptions();
  const leave = useLeaveCharity();
  const { activeCharityId, setActiveCharityId } = useActiveCharity();
  const isSuper = useIsSuperAdmin();
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<string | null>(null);

  const options = leaveOptions.data?.options ?? [];
  if (!leaveOptions.data?.available || options.length === 0) return null;

  async function onLeave(charityId: string, name: string) {
    const ok = await askConfirm(
      isSuper
        ? `Leave ${name}? Your membership of it ends at once. As a super admin you can still open and manage it. Your notes, donations and follow-ups stay.`
        : `Leave ${name}? You lose access to it at once. Your notes, donations and follow-ups stay. Only an admin of ${name} can let you back in.`,
      { confirmLabel: 'Leave', danger: true },
    );
    if (!ok) return;
    setError(null);
    setLeaving(charityId);
    try {
      await leave.mutateAsync(charityId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not leave.');
      setLeaving(null);
      return;
    }
    // Every screen keeps its own copy of the charity it started on, as the
    // charity picker says. So choose another charity if this was the one in
    // view, and start the app again. A super admin can still open it, so
    // theirs stays.
    if (!isSuper && charityId === activeCharityId) {
      const next = options.find((o) => o.charityId !== charityId);
      setActiveCharityId(next ? next.charityId : null);
    }
    window.location.reload();
  }

  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-semibold">Your charities</h2>
        <p className="text-xs text-ink-500 dark:text-ink-400">
          {isSuper
            ? 'Leaving ends your membership of a charity. What you wrote there stays, and as a super admin you can still open and manage it.'
            : 'Leaving ends your access to a charity. What you wrote there stays, and one of its admins can let you back in.'}
        </p>
      </div>
      <ul className="divide-y divide-ink-100 dark:divide-ink-800">
        {options.map((o) => (
          <li key={o.charityId} className="py-2 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-medium truncate">{o.name}</div>
              <div className="text-xs text-ink-500 dark:text-ink-400">
                {o.role === 'admin' ? 'Admin' : 'Rep'}
                {o.blocked === 'only-admin' ? ' · You are its only admin. Make someone else an admin before you leave.' : ''}
              </div>
            </div>
            {o.blocked === null && (
              <button
                type="button"
                className="text-sm text-red-600 font-medium shrink-0"
                disabled={leaving !== null}
                onClick={() => onLeave(o.charityId, o.name)}
              >
                {leaving === o.charityId ? 'Leaving...' : 'Leave'}
              </button>
            )}
          </li>
        ))}
      </ul>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  );
}
