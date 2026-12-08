// Admin > Users > Add a user (super admin only, to-do card #11).
//
// An email address, one or more charities and a role. A new address gets the
// invite email; an address that is already on the list is sent to that
// account's own sheet, where it is added with no email.

import { useState } from 'react';
import { Modal } from '@/components/Modal';
import type { CharitySummary } from '@/state/charities';
import { useAddUser, type AddUserResult, type MemberRole, type UserOverviewRow } from '@/state/usersOverview';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLE_LABEL: Record<MemberRole, string> = { rep: 'Rep', admin: 'Admin' };
const ROLE_CAN: Record<MemberRole, string> = {
  rep: 'A rep works with donors, notes and donations.',
  admin: 'An admin can also manage members, templates and settings for that charity.',
};

function list(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export function AddUserSheet({
  accounts,
  charities,
  onClose,
  onOpenAccount,
}: {
  accounts: UserOverviewRow[];
  charities: CharitySummary[];
  onClose: () => void;
  onOpenAccount: (userId: string) => void;
}) {
  const addUser = useAddUser();
  const [email, setEmail] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [role, setRole] = useState<MemberRole>('rep');
  const [done, setDone] = useState<{ result: AddUserResult; charityIds: string[]; role: MemberRole } | null>(null);

  const typed = email.trim().toLowerCase();
  const existing = typed ? accounts.find((a) => a.email?.trim().toLowerCase() === typed) : undefined;
  // In the order the charities are listed, so "the first" is the one on top.
  const chosen = charities.filter((c) => picked.includes(c.id));
  const nameOf = (id: string) => charities.find((c) => c.id === id)?.name ?? 'a charity';
  const ready = EMAIL_RE.test(typed) && chosen.length > 0 && !existing;

  function toggle(id: string) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    const charityIds = chosen.map((c) => c.id);
    try {
      const result = await addUser.mutateAsync({ email: typed, charityIds, role });
      setDone({ result, charityIds, role });
    } catch {
      /* shown below */
    }
  }

  if (done) {
    const { result } = done;
    const added = done.charityIds.filter((id) => !result.failed.includes(id)).map(nameOf);
    return (
      <Modal title="Add a user" onClose={onClose}>
        <div className="space-y-4 text-sm">
          <p role="status">
            {result.existed
              ? `${result.email} already had an account. It is now in ${list(added)} as ${ROLE_LABEL[done.role]}, and was not emailed.`
              : `Invited ${result.email} to ${list(added)} as ${ROLE_LABEL[done.role]}. They get one email, with a button to set a password.`}
          </p>
          {!result.existed && result.code && (
            <p className="text-ink-500 dark:text-ink-400">
              If the email does not arrive, give them code{' '}
              <span className="font-mono font-semibold text-ink-900 dark:text-ink-100">{result.code}</span> to use at
              charitytooling.com/#/join.
            </p>
          )}
          {result.failed.length > 0 && (
            <p className="text-red-600" role="alert">
              {list(result.failed.map(nameOf))} could not be added. Press Change on their row to add {result.failed.length === 1 ? 'it' : 'them'}.
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-ghost flex-1"
              onClick={() => {
                setDone(null);
                setEmail('');
              }}
            >
              Add another
            </button>
            <button type="button" className="btn-primary flex-1" onClick={onClose}>Done</button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Add a user" onClose={onClose}>
      <form className="space-y-4" onSubmit={onSubmit}>
        <div>
          <label className="label" htmlFor="add-user-email">Email address</label>
          <input
            id="add-user-email"
            type="email"
            className="field"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="person@example.org"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              // A refusal was about the address that was there before.
              if (addUser.isError) addUser.reset();
            }}
          />
        </div>

        {existing ? (
          <div className="rounded-xl bg-ink-50 dark:bg-ink-800/60 p-3 space-y-2 text-sm">
            <p>This address already has an account. Add it to a charity from its own row; no invite is sent.</p>
            <button type="button" className="btn-primary w-full" onClick={() => onOpenAccount(existing.userId)}>
              Open their charities
            </button>
          </div>
        ) : charities.length === 0 ? (
          <p className="text-sm text-red-600">There is no charity yet. Create one first.</p>
        ) : (
          <>
            <fieldset>
              <legend className="label">Charities</legend>
              <div className="space-y-1">
                {charities.map((c) => (
                  <label key={c.id} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-ink-50 dark:hover:bg-ink-800/60">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-accent"
                      checked={picked.includes(c.id)}
                      onChange={() => toggle(c.id)}
                    />
                    <span className="text-sm">{c.name}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <div className="label" id="add-user-role-label">Role</div>
              <div className="flex gap-2" role="group" aria-labelledby="add-user-role-label">
                {(Object.keys(ROLE_LABEL) as MemberRole[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={role === k}
                    onClick={() => setRole(k)}
                    className={[
                      'flex-1 rounded-xl px-4 py-2.5 text-sm font-medium border',
                      role === k
                        ? 'bg-accent text-white border-accent'
                        : 'bg-white text-ink-700 border-ink-200 dark:bg-ink-900 dark:text-ink-200 dark:border-ink-700',
                    ].join(' ')}
                  >
                    {ROLE_LABEL[k]}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-sm text-ink-500 dark:text-ink-400">{ROLE_CAN[role]}</p>
            </div>

            {addUser.isError && (
              <p className="text-sm text-red-600" role="alert">
                {addUser.error instanceof Error ? addUser.error.message : 'The invite did not go out. Try again.'}
              </p>
            )}

            <button type="submit" className="btn-primary w-full" disabled={!ready || addUser.isPending}>
              {addUser.isPending ? 'Sending...' : 'Send invite'}
            </button>
            <p className="text-xs text-center text-ink-500 dark:text-ink-400">
              {chosen.length > 1
                ? `They get one invite email, which names ${chosen[0].name}. The other ${chosen.length === 2 ? 'charity is' : 'charities are'} in their top bar once they sign in.`
                : 'They get an invite email with a button to set a password.'}
            </p>
          </>
        )}
      </form>
    </Modal>
  );
}
