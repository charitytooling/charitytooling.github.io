import { useEffect, useRef, useState } from 'react';
import { formatStopwatch } from '@/state/visitTimer';
import type { ActivityRange } from '@/state/myActivity';
import { useAuth } from '@/auth/AuthProvider';
import { useMyCharities } from '@/state/charities';
import {
  useAccountFlags,
  useAllMemberships,
  useUsersOverview,
  type AccountFlags,
  type AccountMembership,
  type UserOverviewRow,
} from '@/state/usersOverview';
import { AddUserSheet } from './AddUserSheet';
import { UserCharitiesSheet } from './UserCharitiesSheet';

const RANGES: { id: ActivityRange; label: string }[] = [
  { id: '7d', label: '7d' },
  { id: '30d', label: '30d' },
  { id: '90d', label: '90d' },
  { id: 'all', label: 'All time' },
];

// Which accounts the list shows (to-do card #11). Everyone stays listed by
// default; the filter is how a spare account that is in no charity is found.
type CharityFilter = 'all' | 'some' | 'none';

function pill(on: boolean): string {
  return [
    'rounded-full px-3 py-1.5 text-xs font-medium border',
    on
      ? 'bg-accent text-white border-accent'
      : 'bg-white dark:bg-ink-900 text-ink-700 dark:text-ink-200 border-ink-200 dark:border-ink-700 hover:bg-ink-50 dark:hover:bg-ink-900',
  ].join(' ');
}

function userName(r: UserOverviewRow): string {
  return r.fullName?.trim() || r.email || 'Unknown user';
}

// Renders as a section so it can be embedded at the bottom of the Admin page.
// Callers gate visibility on super-admin; the RPC also returns no rows for
// non-super callers.
//
// Each row also says which charities the account is in, and opens a sheet to
// change them (to-do card #11). The activity table does not wait on that: if
// the memberships cannot be read, the rows show as they did before.
//
// Whether the Add a user dialog is open is held by the page, so the row at
// the top of Admin can open the same dialog as the button here.
export function UsersOverview({ adding, setAdding }: { adding: boolean; setAdding: (open: boolean) => void }) {
  const { user: me } = useAuth();
  const [range, setRange] = useState<ActivityRange>('30d');
  const { data, isLoading, error } = useUsersOverview(range);
  const { data: memberships } = useAllMemberships();
  const { data: flags } = useAccountFlags();
  const { data: charities } = useMyCharities();
  const [openId, setOpenId] = useState<string | null>(null);
  const [filter, setFilter] = useState<CharityFilter>('all');

  // The sheet locks the page behind it, which throws the page back to its
  // top, and Users is the last thing on a long page. Remember where the row
  // was and go back there when the sheet closes.
  const scrollBack = useRef<number | null>(null);
  function openSheet(userId: string) {
    scrollBack.current = window.scrollY;
    setOpenId(userId);
  }
  useEffect(() => {
    if (openId === null && scrollBack.current !== null) {
      window.scrollTo(0, scrollBack.current);
      scrollBack.current = null;
    }
  }, [openId]);

  const rows = data ?? [];
  const canEdit = !!memberships && !!charities;
  const open = canEdit ? rows.find((r) => r.userId === openId) : undefined;
  const charityName = (id: string) => charities?.find((c) => c.id === id)?.name ?? 'A charity';

  // In no charity: no membership that is still on. An account taken out of
  // every charity counts, and a super admin does not, since a super admin
  // opens every charity without being a member of it.
  const inNoCharity = (r: UserOverviewRow) =>
    !!memberships &&
    !flags?.get(r.userId)?.isSuperAdmin &&
    !(memberships.get(r.userId) ?? []).some((m) => !m.deactivatedAt);
  const noneCount = canEdit ? rows.filter(inNoCharity).length : 0;
  const shown = !canEdit || filter === 'all' ? rows : rows.filter((r) => inNoCharity(r) === (filter === 'none'));
  const filters: { id: CharityFilter; label: string }[] = [
    { id: 'all', label: `Everyone (${rows.length})` },
    { id: 'some', label: `In a charity (${rows.length - noneCount})` },
    { id: 'none', label: `In no charity (${noneCount})` },
  ];
  const chips = (r: UserOverviewRow) =>
    canEdit && (
      <CharityChips
        memberships={memberships.get(r.userId) ?? []}
        flags={flags?.get(r.userId)}
        charityName={charityName}
        onOpen={() => openSheet(r.userId)}
      />
    );

  return (
    <section id="admin-users" className="space-y-3 scroll-under-tall-top-bar">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
            Users &amp; access
          </h2>
          {canEdit && (
            <button type="button" className="text-accent text-sm font-medium" onClick={() => setAdding(true)}>
              + Add a user
            </button>
          )}
        </div>
        <p className="text-ink-500 dark:text-ink-400 text-xs">
          Activity across all charities. Active days are counted in UTC.
          {canEdit && ' Press Change on a row to put that account in a charity or take it out.'}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              aria-pressed={range === r.id}
              className={pill(range === r.id)}
            >
              {r.label}
            </button>
          ))}
        </div>
        {canEdit && rows.length > 0 && (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Which accounts to show">
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                aria-pressed={filter === f.id}
                className={pill(filter === f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="card text-sm text-red-600 dark:text-red-400">
          Couldn't load users: {error.message}
        </div>
      )}

      {isLoading ? (
        <ul className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="card h-20 animate-pulse bg-ink-50 dark:bg-ink-900" />
          ))}
        </ul>
      ) : rows.length === 0 ? (
        <div className="card text-sm text-ink-500 dark:text-ink-400">No users yet.</div>
      ) : shown.length === 0 ? (
        <div className="card text-sm text-ink-500 dark:text-ink-400" role="status">
          {filter === 'none' ? 'Every account is in a charity.' : 'No account is in a charity yet.'}
        </div>
      ) : (
        <>
          {/* Mobile: stacked cards */}
          <ul className="space-y-2 sm:hidden">
            {shown.map((r) => (
              <li key={r.userId} className="card space-y-2">
                <div>
                  <div className="font-semibold">{userName(r)}</div>
                  {r.email && (
                    <div className="text-xs text-ink-500 dark:text-ink-400">{r.email}</div>
                  )}
                  {chips(r)}
                </div>
                <dl className="grid grid-cols-3 gap-2 text-center">
                  <Stat label="App time" value={formatStopwatch(r.appSeconds)} />
                  <Stat label="Contact time" value={formatStopwatch(r.visitSeconds)} />
                  <Stat label="Active days" value={String(r.activeDays)} />
                  <Stat label="Notes" value={String(r.noteCount)} />
                  <Stat label="Calls" value={String(r.callCount)} />
                </dl>
              </li>
            ))}
          </ul>

          {/* sm and up: table */}
          <div className="card hidden overflow-x-auto p-0 sm:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ink-100 text-left text-xs uppercase tracking-wide text-ink-400 dark:border-ink-800 dark:text-ink-500">
                  <th className="px-3 py-2 font-medium">User</th>
                  <th className="px-3 py-2 text-right font-medium">App time</th>
                  <th className="px-3 py-2 text-right font-medium">Contact time</th>
                  <th className="px-3 py-2 text-right font-medium">Active days</th>
                  <th className="px-3 py-2 text-right font-medium">Notes</th>
                  <th className="px-3 py-2 text-right font-medium">Calls</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr
                    key={r.userId}
                    className="border-b border-ink-50 last:border-0 dark:border-ink-900"
                  >
                    <td className="px-3 py-2">
                      <div className="font-medium">{userName(r)}</div>
                      {r.email && r.fullName?.trim() && (
                        <div className="text-xs text-ink-500 dark:text-ink-400">{r.email}</div>
                      )}
                      {chips(r)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatStopwatch(r.appSeconds)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatStopwatch(r.visitSeconds)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{r.activeDays}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{r.noteCount}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{r.callCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {adding && (
        <AddUserSheet
          accounts={rows}
          charities={charities ?? []}
          onClose={() => setAdding(false)}
          onOpenAccount={(userId) => {
            setAdding(false);
            openSheet(userId);
          }}
        />
      )}

      {open && (
        <UserCharitiesSheet
          name={userName(open)}
          email={open.email}
          userId={open.userId}
          isMe={open.userId === me?.id}
          flags={flags?.get(open.userId)}
          memberships={memberships?.get(open.userId) ?? []}
          charities={charities ?? []}
          onClose={() => setOpenId(null)}
        />
      )}
    </section>
  );
}

const CHIP = 'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium';
const CHIP_PLAIN = `${CHIP} bg-ink-100 text-ink-700 dark:bg-ink-800 dark:text-ink-200`;
const CHIP_DIM = `${CHIP} border border-dashed border-ink-200 text-ink-500 dark:border-ink-700 dark:text-ink-400`;

// The charities one account is in, with its role in each, and the way in to
// the sheet that changes them.
function CharityChips({
  memberships,
  flags,
  charityName,
  onOpen,
}: {
  memberships: AccountMembership[];
  flags: AccountFlags | undefined;
  charityName: (id: string) => string;
  onOpen: () => void;
}) {
  const sorted = [...memberships].sort((a, b) => charityName(a.charityId).localeCompare(charityName(b.charityId)));
  const active = sorted.filter((m) => !m.deactivatedAt);
  const off = sorted.filter((m) => m.deactivatedAt);
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1">
      {flags?.isSuperAdmin && <span className={`${CHIP} bg-accent/10 text-accent`}>Super admin</span>}
      {flags?.suspended && (
        <span className={`${CHIP} bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300`}>Suspended</span>
      )}
      {active.map((m) => (
        <span key={m.charityId} className={CHIP_PLAIN}>
          {charityName(m.charityId)} · {m.role === 'admin' ? 'Admin' : 'Rep'}
          {!m.acceptedAt && ' · not signed in yet'}
        </span>
      ))}
      {off.map((m) => (
        <span key={m.charityId} className={CHIP_DIM}>
          {charityName(m.charityId)} · taken out
        </span>
      ))}
      {sorted.length === 0 && !flags?.isSuperAdmin && <span className={CHIP_DIM}>In no charity</span>}
      <button type="button" className="px-1 text-xs font-medium text-accent hover:underline" onClick={onOpen}>
        Change
      </button>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-ink-400 dark:text-ink-500">
        {label}
      </div>
      <div className="text-sm font-semibold tabular-nums">{value}</div>
    </div>
  );
}
