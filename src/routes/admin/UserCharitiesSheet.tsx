// Admin > Users > one account's charities (super admin only, to-do card #11).
//
// Adds the account to a charity, changes its role there, takes it out and
// puts it back. These are the same rows the Members screen of one charity
// writes; this sheet starts from the person and not from the charity.

import { useEffect, useState } from 'react';
import { Modal } from '@/components/Modal';
import type { CharitySummary } from '@/state/charities';
import {
  useAddToCharity,
  useSetMembershipActive,
  useSetMembershipRole,
  type AccountFlags,
  type AccountMembership,
  type MemberRole,
} from '@/state/usersOverview';

const ROLE_LABEL: Record<MemberRole, string> = { rep: 'Rep', admin: 'Admin' };
const ROLE_CAN: Record<MemberRole, string> = {
  rep: 'A rep works with donors, notes and donations.',
  admin: 'An admin can also manage members, templates and settings for this charity.',
};

export function UserCharitiesSheet({
  name,
  email,
  userId,
  isMe,
  flags,
  memberships,
  charities,
  onClose,
}: {
  name: string;
  email: string | null;
  userId: string;
  isMe: boolean;
  flags: AccountFlags | undefined;
  memberships: AccountMembership[];
  charities: CharitySummary[];
  onClose: () => void;
}) {
  const add = useAddToCharity();
  const setRole = useSetMembershipRole();
  const setActive = useSetMembershipActive();

  // Take out asks once more in the sheet itself, not with the browser's dialog.
  const [confirmOut, setConfirmOut] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const nameOf = (id: string) => charities.find((c) => c.id === id)?.name ?? 'A charity';
  const mine = [...memberships].sort(
    (a, b) => Number(!!a.deactivatedAt) - Number(!!b.deactivatedAt) || nameOf(a.charityId).localeCompare(nameOf(b.charityId)),
  );
  const notIn = charities.filter((c) => !memberships.some((m) => m.charityId === c.id));

  const [addTo, setAddTo] = useState('');
  const [addRole, setAddRole] = useState<MemberRole>('rep');
  // Keep the picker on a charity the account is not in, as the list changes.
  useEffect(() => {
    if (!notIn.some((c) => c.id === addTo)) setAddTo(notIn[0]?.id ?? '');
  }, [notIn, addTo]);

  const busy = add.isPending || setRole.isPending || setActive.isPending;

  function run(p: Promise<unknown>) {
    setFailed(null);
    p.catch((err) => setFailed(err instanceof Error ? err.message : 'That did not save. Try again.'));
  }

  return (
    <Modal title={`Charities for ${name}`} onClose={onClose}>
      <div className="space-y-4">
        <div className="text-sm text-ink-500 dark:text-ink-400 space-y-1">
          {email && email !== name && <p className="break-words">{email}</p>}
          {flags?.isSuperAdmin && <p>A super admin can open every charity without being a member of it.</p>}
          {flags?.suspended && <p>This account is suspended and cannot sign in anywhere.</p>}
        </div>

        {mine.length === 0 ? (
          <p className="text-sm text-ink-500 dark:text-ink-400">Not in any charity yet.</p>
        ) : (
          <ul className="divide-y divide-ink-100 dark:divide-ink-800">
            {mine.map((m) => {
              const off = !!m.deactivatedAt;
              const charity = nameOf(m.charityId);
              return (
                <li key={m.charityId} className="py-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className={`min-w-0 ${off ? 'opacity-60' : ''}`}>
                      <div className="font-medium truncate">{charity}</div>
                      {off ? (
                        <div className="text-xs text-ink-500 dark:text-ink-400">
                          Taken out {new Date(m.deactivatedAt!).toLocaleDateString()}
                        </div>
                      ) : (
                        !m.acceptedAt && (
                          <div className="text-xs text-ink-500 dark:text-ink-400">Invited, not signed in yet</div>
                        )
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {off ? (
                        <button
                          type="button"
                          className="min-h-[44px] px-1 text-sm font-medium text-emerald-700 dark:text-emerald-400 sm:min-h-0 sm:px-0"
                          disabled={busy}
                          onClick={() => run(setActive.mutateAsync({ userId, charityId: m.charityId, active: true }))}
                        >
                          Put back
                        </button>
                      ) : (
                        <>
                          <select
                            className="select-own min-h-[44px] bg-ink-100 dark:bg-ink-800 text-base sm:text-sm rounded-lg pl-3 py-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 sm:min-h-0"
                            aria-label={`Role in ${charity}`}
                            value={m.role}
                            disabled={busy}
                            onChange={(e) =>
                              run(setRole.mutateAsync({ userId, charityId: m.charityId, role: e.target.value as MemberRole }))
                            }
                          >
                            <option value="rep">Rep</option>
                            <option value="admin">Admin</option>
                          </select>
                          {!isMe && (
                            <button
                              type="button"
                              className="min-h-[44px] px-1 text-sm font-medium text-red-600 sm:min-h-0 sm:px-0"
                              disabled={busy}
                              onClick={() => setConfirmOut(m.charityId)}
                            >
                              Take out
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  {confirmOut === m.charityId && !off && (
                    <div className="rounded-xl bg-ink-50 dark:bg-ink-800/60 p-3 space-y-2 text-sm">
                      <p>
                        Take {name} out of {charity}? They lose this charity, and their notes and donations there stay. You
                        can put them back.
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="btn flex-1 bg-red-600 text-white hover:bg-red-700 disabled:opacity-60"
                          disabled={busy}
                          onClick={() => {
                            setConfirmOut(null);
                            run(setActive.mutateAsync({ userId, charityId: m.charityId, active: false }));
                          }}
                        >
                          Take out
                        </button>
                        <button type="button" className="btn-ghost flex-1" onClick={() => setConfirmOut(null)}>
                          Keep
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {failed && <p className="text-sm text-red-600" role="alert">{failed}</p>}

        <form
          className="border-t border-ink-100 dark:border-ink-800 pt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (addTo) run(add.mutateAsync({ userId, charityId: addTo, role: addRole }));
          }}
        >
          <div className="text-sm font-semibold">Add to a charity</div>
          {notIn.length === 0 ? (
            <p className="text-sm text-ink-500 dark:text-ink-400">
              {charities.length === 0 ? 'There is no charity yet.' : 'Already listed in every charity.'}
            </p>
          ) : (
            <>
              <div>
                <label className="label" htmlFor="user-add-charity">Charity</label>
                <select id="user-add-charity" className="field" value={addTo} onChange={(e) => setAddTo(e.target.value)}>
                  {notIn.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <div className="label" id="user-add-role-label">Role</div>
                <div className="flex gap-2" role="group" aria-labelledby="user-add-role-label">
                  {(Object.keys(ROLE_LABEL) as MemberRole[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={addRole === k}
                      onClick={() => setAddRole(k)}
                      className={[
                        'flex-1 rounded-xl px-4 py-2.5 text-sm font-medium border',
                        addRole === k
                          ? 'bg-accent text-white border-accent'
                          : 'bg-white text-ink-700 border-ink-200 dark:bg-ink-900 dark:text-ink-200 dark:border-ink-700',
                      ].join(' ')}
                    >
                      {ROLE_LABEL[k]}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-sm text-ink-500 dark:text-ink-400">{ROLE_CAN[addRole]}</p>
              </div>
              <button type="submit" className="btn-primary w-full" disabled={busy || !addTo}>
                {add.isPending ? 'Adding...' : `Add as ${ROLE_LABEL[addRole]}`}
              </button>
              <p className="text-xs text-center text-ink-500 dark:text-ink-400">
                They are in at once and nothing is emailed. The charity shows in their top bar the next time the app loads.
              </p>
            </>
          )}
        </form>
      </div>
    </Modal>
  );
}
