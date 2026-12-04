// Admin > Sign-in requests (super admin only).
//
// People who signed in at charitytooling.com and are not in any charity.
// Approving adds them to one charity in one role. Rejecting is only a status:
// the account is not blocked, and the Rejected tab approves it later.

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { Modal } from '@/components/Modal';
import { useActiveCharity } from '@/state/activeCharity';
import { useMyCharities, type CharitySummary } from '@/state/charities';
import {
  useAccessHistory,
  useAccessRequests,
  useDecideAccess,
  type AccessEvent,
  type AccessRequest,
} from '@/state/accessRequests';

type Tab = 'pending' | 'approved' | 'rejected';
const TABS: Array<{ key: Tab; label: string }> = [
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
];

const ROLES = {
  rep: { label: 'Rep', a: 'a rep', can: 'A rep works with donors, notes and donations.' },
  admin: { label: 'Admin', a: 'an admin', can: 'An admin can also manage members, templates and settings for this charity.' },
} as const;
type Role = keyof typeof ROLES;

const PRIVATE_NOTE_MAX = 200;

function when(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const mins = Math.round((Date.now() - d.getTime()) / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  if (mins < 24 * 60) {
    const h = Math.round(mins / 60);
    return `${h} hour${h === 1 ? '' : 's'} ago`;
  }
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return `on ${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })}`;
}

function howSignedIn(provider: string | null): string {
  if (provider === 'google') return 'signed in with Google';
  if (provider === 'email') return 'signed in with email';
  return 'signed in';
}

export function AccessRequests() {
  const { user } = useAuth();
  const { data: requests, isLoading, error } = useAccessRequests();
  const { data: charities } = useMyCharities();
  const [tab, setTab] = useState<Tab>('pending');
  const [sheet, setSheet] = useState<{ kind: 'approve' | 'reject'; request: AccessRequest } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const byTab = useMemo(() => {
    const out: Record<Tab, AccessRequest[]> = { pending: [], approved: [], rejected: [] };
    for (const r of requests ?? []) out[r.status].push(r);
    // Decided lists read newest decision first.
    const decided = (a: AccessRequest, b: AccessRequest) => (b.decided_at ?? '').localeCompare(a.decided_at ?? '');
    out.approved.sort(decided);
    out.rejected.sort(decided);
    return out;
  }, [requests]);

  const charityName = (id: string | null) => charities?.find((c) => c.id === id)?.name ?? null;
  const who = (id: string | null) => (id && id === user?.id ? 'you' : 'an admin');
  const rows = byTab[tab];

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 space-y-5">
      <header>
        <Link to="/admin" className="text-sm text-accent font-medium">‹ Admin</Link>
        <h1 className="mt-1 text-2xl font-semibold">Sign-in requests</h1>
        <p className="text-ink-500 dark:text-ink-400 text-sm">
          People who signed in and are not in a charity yet. Rejecting does not block anyone, and you can approve them later.
        </p>
      </header>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter requests">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            aria-pressed={tab === t.key}
            onClick={() => setTab(t.key)}
            className={[
              'rounded-full px-3 py-1.5 text-xs font-medium border',
              tab === t.key
                ? 'bg-accent text-white border-accent'
                : 'bg-white text-ink-700 border-ink-200 dark:bg-ink-900 dark:text-ink-200 dark:border-ink-700',
            ].join(' ')}
          >
            {t.label} ({byTab[t.key].length})
          </button>
        ))}
      </div>

      {notice && (
        <p className="text-sm text-emerald-700 dark:text-emerald-400" role="status">{notice}</p>
      )}

      {isLoading ? (
        <div className="text-ink-400 dark:text-ink-500 text-sm">Loading...</div>
      ) : error ? (
        <div className="card">
          <p className="text-sm text-red-600">Could not load sign-in requests.</p>
          <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">{error instanceof Error ? error.message : ''}</p>
        </div>
      ) : rows.length === 0 ? (
        <div className="card">
          <p className="text-ink-500 dark:text-ink-400 text-sm">
            {tab === 'pending'
              ? 'Nobody is waiting. New requests show up here, and you get an email for each one.'
              : tab === 'approved'
                ? 'Nobody has been approved yet.'
                : 'Nobody has been rejected.'}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.id}>
              <RequestCard
                request={r}
                charityName={charityName(r.charity_id)}
                decidedBy={who(r.decided_by)}
                charityNameOf={charityName}
                onApprove={() => setSheet({ kind: 'approve', request: r })}
                onReject={() => setSheet({ kind: 'reject', request: r })}
              />
            </li>
          ))}
        </ul>
      )}

      {sheet?.kind === 'approve' && (
        <ApproveSheet
          request={sheet.request}
          charities={charities ?? []}
          onClose={() => setSheet(null)}
          onDone={(charity, role, emailed) => {
            setSheet(null);
            setNotice(
              `${displayName(sheet.request)} joined ${charity} as ${ROLES[role].a}. ` +
                (emailed ? 'They have been emailed.' : 'The email to them did not go out, so let them know yourself.'),
            );
          }}
        />
      )}
      {sheet?.kind === 'reject' && (
        <RejectSheet
          request={sheet.request}
          onClose={() => setSheet(null)}
          onDone={() => {
            setSheet(null);
            setNotice(`${displayName(sheet.request)} was not approved. You can approve them later on the Rejected tab.`);
          }}
        />
      )}
    </div>
  );
}

function displayName(r: AccessRequest): string {
  return r.full_name?.trim() || r.email;
}

function Avatar({ request }: { request: AccessRequest }) {
  const [broken, setBroken] = useState(false);
  const initials = displayName(request)
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
  if (request.avatar_url && !broken) {
    return (
      <img
        src={request.avatar_url}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="h-10 w-10 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <div className="h-10 w-10 shrink-0 rounded-full bg-accent/10 text-accent flex items-center justify-center text-sm font-semibold">
      {initials || '?'}
    </div>
  );
}

function RequestCard({
  request: r,
  charityName,
  decidedBy,
  charityNameOf,
  onApprove,
  onReject,
}: {
  request: AccessRequest;
  charityName: string | null;
  decidedBy: string;
  charityNameOf: (id: string | null) => string | null;
  onApprove: () => void;
  onReject: () => void;
}) {
  const [showHistory, setShowHistory] = useState(false);

  let meta: string;
  if (r.status === 'pending') {
    meta = `Asked ${when(r.requested_at)} · ${howSignedIn(r.provider)}`;
  } else if (r.status === 'approved') {
    const what = [charityName, r.role ? ROLES[r.role].label : null].filter(Boolean).join(' · ');
    meta =
      r.decided_via === 'membership'
        ? `Let in by an invitation or code ${when(r.decided_at)}`
        : `Approved by ${decidedBy} ${when(r.decided_at)}`;
    if (what) meta += ` · ${what}`;
  } else {
    meta = `Rejected by ${decidedBy} ${when(r.decided_at)}`;
  }

  return (
    <div className="card space-y-3">
      <div className="flex items-start gap-3">
        <Avatar request={r} />
        <div className="min-w-0 flex-1">
          <div className="font-semibold truncate">{displayName(r)}</div>
          {r.full_name?.trim() && <div className="text-sm text-ink-500 dark:text-ink-400 truncate">{r.email}</div>}
          <div className="mt-1 text-xs text-ink-500 dark:text-ink-400">{meta}</div>
          {r.decision_note && (
            <div className="mt-1 text-xs text-ink-500 dark:text-ink-400">Your note: {r.decision_note}</div>
          )}
        </div>
      </div>

      {r.note && (
        <p className="border-l-2 border-ink-200 dark:border-ink-700 pl-3 text-sm whitespace-pre-wrap break-words">{r.note}</p>
      )}

      {r.status === 'pending' && (
        <div className="flex gap-2">
          <button type="button" className="btn-primary flex-1" onClick={onApprove}>Approve</button>
          <button type="button" className="btn-ghost flex-1" onClick={onReject}>Reject</button>
        </div>
      )}
      {r.status === 'rejected' && (
        <button type="button" className="btn-primary w-full" onClick={onApprove}>Approve</button>
      )}

      <div className="flex items-center justify-between text-sm">
        <button
          type="button"
          className="text-ink-500 dark:text-ink-400 hover:underline"
          aria-expanded={showHistory}
          onClick={() => setShowHistory((v) => !v)}
        >
          {showHistory ? 'Hide history' : 'History'}
        </button>
        {r.status === 'approved' && r.charity_id && (
          <Link to={`/admin/charities/${r.charity_id}`} className="text-accent font-medium">
            Manage in Members ›
          </Link>
        )}
      </div>
      {showHistory && <History requestId={r.id} personId={r.user_id} charityNameOf={charityNameOf} />}
    </div>
  );
}

function describe(e: AccessEvent, personId: string, charityNameOf: (id: string | null) => string | null): string {
  const what = [charityNameOf(e.charity_id), e.role === 'admin' || e.role === 'rep' ? ROLES[e.role].label : null]
    .filter(Boolean)
    .join(', ');
  switch (e.event) {
    case 'requested':
      return 'Asked to join';
    case 'note':
      return e.note ? 'Added a note' : 'Removed their note';
    case 'approved':
      return `Approved${e.previous_status === 'rejected' ? ' after a rejection' : ''}${what ? `: ${what}` : ''}`;
    case 'rejected':
      return 'Rejected';
    case 'approved-by-membership':
      return `Let in by an invitation or code${what ? `: ${what}` : ''}`;
    default:
      return e.actor_id === personId ? 'Changed by the person' : 'Changed';
  }
}

function History({
  requestId,
  personId,
  charityNameOf,
}: {
  requestId: string;
  personId: string;
  charityNameOf: (id: string | null) => string | null;
}) {
  const { data, isLoading, error } = useAccessHistory(requestId);
  if (isLoading) return <div className="text-xs text-ink-400 dark:text-ink-500">Loading...</div>;
  if (error) return <div className="text-xs text-red-600">Could not load the history.</div>;
  if (!data || data.length === 0) return <div className="text-xs text-ink-500 dark:text-ink-400">No history yet.</div>;
  return (
    <ol className="space-y-1 border-t border-ink-100 dark:border-ink-800 pt-3">
      {data.map((e) => (
        <li key={e.id} className="flex justify-between gap-3 text-xs">
          <span>{describe(e, personId, charityNameOf)}</span>
          <span className="shrink-0 text-ink-500 dark:text-ink-400">
            {new Date(e.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
          </span>
        </li>
      ))}
    </ol>
  );
}

function ApproveSheet({
  request,
  charities,
  onClose,
  onDone,
}: {
  request: AccessRequest;
  charities: CharitySummary[];
  onClose: () => void;
  onDone: (charityName: string, role: Role, emailed: boolean) => void;
}) {
  const decide = useDecideAccess();
  // Pre-filled: the charity showing in the top bar (the only one, today) and Rep.
  const { activeCharityId } = useActiveCharity();
  const preset = charities.find((c) => c.id === activeCharityId)?.id ?? charities[0]?.id ?? '';
  const [charityId, setCharityId] = useState(preset);
  const [role, setRole] = useState<Role>('rep');
  const [note, setNote] = useState('');

  // The charity list can arrive after the sheet opens.
  useEffect(() => {
    if (!charityId && preset) setCharityId(preset);
  }, [preset, charityId]);

  const charity = charities.find((c) => c.id === charityId);
  const name = displayName(request);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!charity) return;
    try {
      const { emailed } = await decide.mutateAsync({
        request_id: request.id,
        decision: 'approve',
        charity_id: charity.id,
        role,
        note: note.trim(),
      });
      onDone(charity.name, role, emailed);
    } catch {
      /* shown below */
    }
  }

  return (
    <Modal title={`Approve ${name}`} onClose={onClose}>
      <form className="space-y-4" onSubmit={onSubmit}>
        <p className="text-sm text-ink-500 dark:text-ink-400 break-words">
          {request.email}
          {request.status === 'rejected' ? ' · rejected earlier' : ''}
        </p>

        {charities.length === 0 ? (
          <p className="text-sm text-red-600">
            There is no charity yet. <Link to="/admin/charities/new" className="underline">Create one</Link> first.
          </p>
        ) : (
          <div>
            <label className="label" htmlFor="approve-charity">Charity</label>
            <select id="approve-charity" className="field" value={charityId} onChange={(e) => setCharityId(e.target.value)}>
              {charities.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        )}

        <div>
          <div className="label" id="approve-role-label">Role</div>
          <div className="flex gap-2" role="group" aria-labelledby="approve-role-label">
            {(Object.keys(ROLES) as Role[]).map((k) => (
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
                {ROLES[k].label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-ink-500 dark:text-ink-400">{ROLES[role].can}</p>
        </div>

        <div>
          <label className="label" htmlFor="approve-note">Private note (optional)</label>
          <input
            id="approve-note"
            className="field"
            maxLength={PRIVATE_NOTE_MAX}
            autoComplete="off"
            placeholder="Only you see this"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        {decide.isError && (
          <p className="text-sm text-red-600">
            {decide.error instanceof Error ? decide.error.message : 'Could not approve. Try again.'}
          </p>
        )}

        <button type="submit" className="btn-primary w-full" disabled={decide.isPending || !charity}>
          {decide.isPending ? 'Approving...' : `Approve as ${ROLES[role].label}`}
        </button>
        <p className="text-xs text-center text-ink-500 dark:text-ink-400">
          They get an email saying they are in, and their waiting screen opens the app.
        </p>
      </form>
    </Modal>
  );
}

function RejectSheet({
  request,
  onClose,
  onDone,
}: {
  request: AccessRequest;
  onClose: () => void;
  onDone: () => void;
}) {
  const decide = useDecideAccess();
  const [note, setNote] = useState('');
  const name = displayName(request);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await decide.mutateAsync({ request_id: request.id, decision: 'reject', note: note.trim() });
      onDone();
    } catch {
      /* shown below */
    }
  }

  return (
    <Modal title={`Reject ${name}?`} onClose={onClose}>
      <form className="space-y-4" onSubmit={onSubmit}>
        <p className="text-sm text-ink-500 dark:text-ink-400">
          They will see a "Not approved" screen when they sign in. Their account is not blocked, nothing is emailed, and you
          can approve them later on the Rejected tab.
        </p>
        <div>
          <label className="label" htmlFor="reject-note">Private note (optional)</label>
          <input
            id="reject-note"
            className="field"
            maxLength={PRIVATE_NOTE_MAX}
            autoComplete="off"
            placeholder="Only you see this"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        {decide.isError && (
          <p className="text-sm text-red-600">
            {decide.error instanceof Error ? decide.error.message : 'Could not reject. Try again.'}
          </p>
        )}
        <div className="flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={onClose}>Cancel</button>
          <button
            type="submit"
            className="btn flex-1 bg-red-600 text-white hover:bg-red-700 disabled:opacity-60 disabled:cursor-not-allowed"
            disabled={decide.isPending}
          >
            {decide.isPending ? 'Rejecting...' : 'Reject'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
