// /access: where a signed-in person waits when they are not in any charity.
//
// RequireAuth sends them here; this page sits outside the app shell (no top
// bar, no tabs). It shows one of three screens:
//   pending   "Request received"  - add a note, enter an invite code, sign out
//   rejected  "Not approved"      - enter an invite code, sign out
//   off       "Access turned off" - sign out
// A first visit with no request creates one. The page checks again when the
// person comes back to it and once a minute, and lets them in without a
// reload as soon as an admin approves them or a code works.

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { BrandMark } from '@/components/BrandMark';
import { edgeFunctions } from '@/lib/edgeFunctions';
import { requestCharityAccess, storeAccessInfo, useAccessState, useSaveAccessNote } from '@/state/accessRequests';
import { JOIN_REASONS, normaliseCode } from './Join';

const NOTE_MAX = 500;

export function AccessPage() {
  const { session, user, loading, signOut } = useAuth();
  const qc = useQueryClient();
  const access = useAccessState({ poll: true });
  const saveNote = useSaveAccessNote();
  const state = access.data?.state;
  const userId = user?.id;

  // First visit: no membership and no request yet, so ask.
  const asked = useRef(false);
  const [askFailed, setAskFailed] = useState(false);
  const ask = useCallback(() => {
    if (!userId) return;
    setAskFailed(false);
    requestCharityAccess()
      .then((info) => storeAccessInfo(qc, userId, info))
      .catch(() => setAskFailed(true));
  }, [userId, qc]);
  useEffect(() => {
    if (state === 'none' && !asked.current) {
      asked.current = true;
      ask();
    }
  }, [state, ask]);

  // Tell the admin by email. The function sends at most one email per request,
  // so calling it on each visit only matters when an earlier send did not go out.
  const notified = useRef(false);
  useEffect(() => {
    if (state === 'pending' && !notified.current) {
      notified.current = true;
      edgeFunctions.accessNotifyNew().catch(() => undefined);
    }
  }, [state]);

  // Approved, or a code worked: refresh what the app knows about this person
  // before letting them in.
  useEffect(() => {
    if (state === 'member') {
      qc.invalidateQueries({ queryKey: ['memberships'] });
      qc.invalidateQueries({ queryKey: ['charities'] });
    }
  }, [state, qc]);

  if (loading) return null;
  if (!session || !user) return <Navigate to="/sign-in" replace />;
  // The check failed (offline, or not set up): behave as the app did before.
  if (state === 'member' || (access.isError && !access.data)) return <Navigate to="/ledger" replace />;

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  const name = str(meta.full_name) ?? str(meta.name);
  const avatar = str(meta.avatar_url) ?? str(meta.picture);
  const email = user.email ?? '';
  const first = name?.split(' ')[0] ?? null;

  const recheck = async () => {
    await access.refetch();
  };

  let title = 'One moment';
  let lead = 'Checking your account...';
  if (state === 'pending') {
    title = 'Request received';
    lead = `Thanks${first ? `, ${first}` : ''}. An admin needs to approve your account before you can use CharityTooling. We'll email you when that happens.`;
  } else if (state === 'rejected') {
    title = 'Not approved';
    lead =
      "Your request to use CharityTooling wasn't approved. If you think that's a mistake, talk to the person at your charity who asked you to join. They can send you an invite code.";
  } else if (state === 'off') {
    title = 'Your access was turned off';
    lead = 'A charity admin turned off your access to CharityTooling. Ask them to turn it back on.';
  } else if (askFailed) {
    title = 'Something went wrong';
    lead = 'We could not send your request to the admin.';
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-ink-50 dark:bg-ink-950 px-6 py-8 safe-top safe-bottom">
      <div className="w-full max-w-sm space-y-4">
        <div className="mb-4 text-center">
          <BrandMark className="mx-auto h-16 w-16 text-accent" />
          <h1 className="mt-4 text-2xl font-semibold">{title}</h1>
          <p className="mt-1 text-ink-500 dark:text-ink-400 text-sm" aria-live="polite">{lead}</p>
        </div>

        {(state === 'pending' || state === 'rejected' || state === 'off') && (
          <div className="card space-y-4">
            <Who name={name} email={email} avatar={avatar} />
            {state === 'pending' && <Pill tone="wait">Waiting for approval</Pill>}
            {state === 'rejected' && <Pill tone="no">Not approved</Pill>}
            {state === 'off' && <Pill tone="no">Access turned off</Pill>}
            {state === 'pending' && (
              <NoteForm
                saved={access.data?.note ?? null}
                saving={saveNote.isPending}
                error={saveNote.isError}
                onSave={(note) => saveNote.mutate(note)}
              />
            )}
          </div>
        )}

        {(state === 'pending' || state === 'rejected') && (
          <CodeEntry email={email} onJoined={recheck} />
        )}

        {askFailed && state === 'none' && (
          <button type="button" className="btn-primary w-full" onClick={ask}>
            Try again
          </button>
        )}

        <div className="space-y-2 text-center">
          <button type="button" className="btn-ghost w-full" onClick={() => signOut()}>
            Sign out
          </button>
          {state === 'pending' && (
            <p className="text-xs text-ink-500 dark:text-ink-400">You can close this page. It checks again on its own.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function Who({ name, email, avatar }: { name: string | null; email: string; avatar: string | null }) {
  const [broken, setBroken] = useState(false);
  const initials = (name ?? email)
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <div className="flex items-center gap-3 min-w-0">
      {avatar && !broken ? (
        <img
          src={avatar}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className="h-11 w-11 shrink-0 rounded-full object-cover"
        />
      ) : (
        <div className="h-11 w-11 shrink-0 rounded-full bg-accent/10 text-accent flex items-center justify-center text-sm font-semibold">
          {initials || '?'}
        </div>
      )}
      <div className="min-w-0">
        <div className="font-semibold truncate">{name ?? email}</div>
        {name && <div className="text-sm text-ink-500 dark:text-ink-400 truncate">{email}</div>}
      </div>
    </div>
  );
}

function Pill({ tone, children }: { tone: 'wait' | 'no'; children: React.ReactNode }) {
  const cls =
    tone === 'wait'
      ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
      : 'bg-ink-100 text-ink-700 dark:bg-ink-800 dark:text-ink-200';
  return (
    <div>
      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${cls}`}>{children}</span>
    </div>
  );
}

function NoteForm({
  saved,
  saving,
  error,
  onSave,
}: {
  saved: string | null;
  saving: boolean;
  error: boolean;
  onSave: (note: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(saved ?? '');
  const sentOnce = useRef(false);

  // The saved note arrived (or changed): leave edit mode.
  useEffect(() => {
    setEditing(false);
    setText(saved ?? '');
  }, [saved]);

  if (saved && !editing) {
    return (
      <div className="space-y-2">
        <div className="text-sm font-medium text-ink-700 dark:text-ink-300">Your note to the admin</div>
        <p className="border-l-2 border-ink-200 dark:border-ink-700 pl-3 text-sm whitespace-pre-wrap break-words">{saved}</p>
        <div className="flex items-center justify-between">
          <span className="text-sm text-emerald-700 dark:text-emerald-400">{sentOnce.current ? 'Note sent.' : ''}</span>
          <button type="button" className="text-sm text-accent font-medium" onClick={() => setEditing(true)}>
            Change note
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        sentOnce.current = true;
        onSave(text.trim());
      }}
    >
      <div>
        <label className="label" htmlFor="access-note">Add a note for the admin (optional)</label>
        <textarea
          id="access-note"
          className="field"
          rows={3}
          maxLength={NOTE_MAX}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Which charity are you with? Who asked you to join?"
        />
      </div>
      {error && <p className="text-sm text-red-600">Could not save your note. Try again.</p>}
      <button type="submit" className="btn-ghost w-full" disabled={saving || (!text.trim() && !saved)}>
        {saving ? 'Sending...' : 'Send note'}
      </button>
    </form>
  );
}

// An invite code or team join code from a charity admin lets the person in
// without waiting, whether their request is pending or was rejected.
function CodeEntry({ email, onJoined }: { email: string; onJoined: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [check, setCheck] = useState<{ charity_name: string; role: string } | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setCheck(null);
    setCheckError(null);
    if (code.length < 9) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const r = await edgeFunctions.checkCode({ code });
        if (cancelled) return;
        if (r.ok) setCheck({ charity_name: r.charity_name, role: r.role });
        else setCheckError(JOIN_REASONS[r.reason] ?? 'That code is not valid.');
      } catch {
        if (!cancelled) setCheckError('Could not check that code. Try again.');
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [code]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const r = await edgeFunctions.joinWithCode({ code, email: email.trim().toLowerCase() });
      if (!r.ok) throw new Error(JOIN_REASONS[r.reason] ?? 'Could not join with that code.');
      // The page lets the person in as soon as it sees the new membership.
      await onJoined();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return (
      <button type="button" className="card w-full text-left flex items-center justify-between" onClick={() => setOpen(true)}>
        <span>
          <span className="block font-medium">Have an invite code?</span>
          <span className="block text-sm text-ink-500 dark:text-ink-400">A code from your charity admin lets you in right away.</span>
        </span>
        <span className="text-ink-400 dark:text-ink-500" aria-hidden="true">›</span>
      </button>
    );
  }

  return (
    <form className="card space-y-3" onSubmit={onSubmit}>
      <div>
        <label className="label" htmlFor="access-code">Invite code</label>
        <input
          id="access-code"
          className="field font-mono tracking-widest uppercase"
          value={code}
          onChange={(e) => setCode(normaliseCode(e.target.value))}
          placeholder="ABCD-1234"
          autoCapitalize="characters"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          autoFocus
          required
        />
        {check && (
          <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-400">
            You'll join <span className="font-medium">{check.charity_name}</span> as {check.role === 'admin' ? 'an admin' : 'a rep'}.
          </p>
        )}
        {checkError && <p className="mt-2 text-sm text-red-600">{checkError}</p>}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button type="submit" className="btn-primary w-full" disabled={submitting || !check}>
        {submitting ? 'Joining...' : 'Join with code'}
      </button>
    </form>
  );
}
