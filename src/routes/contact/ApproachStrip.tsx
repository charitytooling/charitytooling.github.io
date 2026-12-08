import { useState } from 'react';
import { Chip } from '@/components/FollowUpParts';
import {
  ACCOUNT_MAN,
  agoLabel,
  historyLine,
  holderGone,
  holderLabel,
  othersLine,
  type Approach,
  type ApproachView,
} from '@/lib/approaches';
import { shortDate, teammateLabel, toYmd, type Teammate } from '@/lib/relationships';
import { findMyApproachIn, useCloseApproach, useHandOverApproach } from '@/state/approaches';
import { useActiveCharity } from '@/state/activeCharity';

// Locked in (card #6). Who is approaching this sponsor, as the person looking
// sees it, and the three ways an approach ends: They declined, Withdraw and
// Hand over. The rep who holds it for this charity is named as the sponsor's
// account man. Nothing here looks at the clock: an approach is open until one
// of those is pressed. A rep locked in for another of their charities is
// warned, not stopped.
export function ApproachStrip({
  view,
  sponsor,
  ein,
  charityName,
  lastContactedAt,
  myId,
  teammates,
  isAdmin,
}: {
  view: ApproachView;
  sponsor: string;
  ein: string | null;
  // The charity this sponsor row belongs to.
  charityName: string;
  lastContactedAt: string | null;
  myId: string | null;
  teammates: Teammate[];
  isAdmin: boolean;
}) {
  if (view.kind === 'none') return null;

  if (view.kind === 'lockedElsewhere') {
    return (
      <section className="card border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40 space-y-2" aria-label="Locked in">
        <h2 className="font-semibold">You are locked in here for {view.charityName}</h2>
        <p className="text-sm text-ink-700 dark:text-ink-200">
          You are already approaching {sponsor} for {view.charityName}, so they would hear two asks from you. Better to
          close it there first, or let a {charityName} teammate make this approach. What you log here still saves, and
          the lock stays with {view.charityName}.
        </p>
        <OpenInOther charityId={view.charityId} charityName={view.charityName} myId={myId} ein={ein} />
      </section>
    );
  }

  if (view.kind === 'otherCharity') {
    return (
      <section className="card border-sky-200 bg-sky-50 dark:border-sky-900 dark:bg-sky-950/40 space-y-1" aria-label="Locked in">
        <h2 className="font-semibold">{othersLine(view.others)}</h2>
        <p className="text-sm text-ink-700 dark:text-ink-200">
          You can still approach {sponsor} for {charityName}. Your first call, email or meeting makes you its account
          man for {charityName}.
        </p>
      </section>
    );
  }

  const a = view.approach;
  const todayYmd = toYmd(new Date());
  const since = shortDate(toYmd(new Date(a.opened_at)), todayYmd);
  const ago = agoLabel(lastContactedAt);
  const who = holderLabel(a.rep_id, myId, teammates);
  const gone = holderGone(a.rep_id, teammates);

  if (view.kind === 'mine') {
    return (
      <section className="card border-accent/40 bg-accent/5 space-y-2" aria-label={ACCOUNT_MAN}>
        <h2 className="font-semibold">
          {ACCOUNT_MAN}: you, for {charityName}
        </h2>
        <p className="text-sm text-ink-700 dark:text-ink-200">
          Since {since}.{ago ? ` Last contact ${ago}.` : ''} Nobody else approaches {sponsor} for {charityName} while
          this is open.
        </p>
        <EndApproach approach={a} myId={myId} teammates={teammates} />
      </section>
    );
  }

  return (
    <section className="card border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40 space-y-2" aria-label={ACCOUNT_MAN}>
      <h2 className="font-semibold">
        {ACCOUNT_MAN}: {who}, for {charityName}
      </h2>
      <p className="text-sm text-ink-700 dark:text-ink-200">
        Since {since}.{' '}
        {gone
          ? `The account man is no longer on the team. An admin can hand it to someone else.`
          : `This relationship is ${capital(who)}'s. Talk to ${capital(who)} before you contact ${sponsor}.`}
      </p>
      {isAdmin && <EndApproach approach={a} myId={myId} teammates={teammates} />}
    </section>
  );
}

function capital(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

type Ending = 'declined' | 'withdrawn' | 'hand_over';

// The three buttons, each opening its own small form in place. Nothing is
// written until the form's own button is pressed.
function EndApproach({
  approach,
  myId,
  teammates,
}: {
  approach: Approach;
  myId: string | null;
  teammates: Teammate[];
}) {
  const [ending, setEnding] = useState<Ending | null>(null);
  const [note, setNote] = useState('');
  const [to, setTo] = useState<string | null>(null);
  const close = useCloseApproach();
  const handOver = useHandOverApproach();
  const busy = close.isPending || handOver.isPending;
  const error = (close.error ?? handOver.error) as Error | null;
  const others = teammates.filter((t) => t.user_id !== approach.rep_id);
  const toName = to ? teammateLabel(others.find((t) => t.user_id === to) ?? { user_id: to, full_name: null, email: null }) : null;

  function pick(next: Ending) {
    close.reset();
    handOver.reset();
    setNote('');
    setTo(null);
    setEnding((cur) => (cur === next ? null : next));
  }

  async function confirm() {
    try {
      if (ending === 'hand_over') {
        if (!to) return;
        await handOver.mutateAsync({ id: approach.id, to });
      } else if (ending) {
        await close.mutateAsync({ id: approach.id, outcome: ending, note: note.trim() || null });
      }
      setEnding(null);
    } catch {
      // Shown below from the mutation's own error.
    }
  }

  const btn = (kind: Ending, label: string) => (
    <button
      type="button"
      aria-expanded={ending === kind}
      className={[
        'flex-1 whitespace-nowrap rounded-lg border px-1 py-2 text-[13px] font-medium',
        ending === kind
          ? 'border-accent bg-accent text-white'
          : 'border-ink-200 bg-white text-ink-700 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-200',
      ].join(' ')}
      onClick={() => pick(kind)}
      disabled={busy}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        {btn('declined', 'They declined')}
        {btn('withdrawn', 'Withdraw')}
        {btn('hand_over', 'Hand over')}
      </div>
      {ending === 'hand_over' ? (
        <div className="space-y-2 rounded-lg border border-ink-200 bg-white p-3 dark:border-ink-700 dark:bg-ink-900">
          {others.length === 0 ? (
            <p className="text-sm text-ink-500 dark:text-ink-400">There is no other teammate in this charity to hand it to.</p>
          ) : (
            <>
              <p className="text-sm">Who is the new account man? The history keeps both names.</p>
              <div className="flex flex-wrap gap-1.5">
                {others.map((t) => (
                  <Chip key={t.user_id} active={to === t.user_id} onClick={() => setTo(t.user_id)} disabled={busy}>
                    {t.user_id === myId ? 'Me' : teammateLabel(t)}
                  </Chip>
                ))}
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn-ghost flex-1 py-2 text-sm" onClick={() => setEnding(null)} disabled={busy}>
                  Cancel
                </button>
                <button type="button" className="btn-primary flex-1 py-2 text-sm" onClick={confirm} disabled={busy || !to}>
                  {busy ? 'Handing over...' : to ? `Hand over to ${to === myId ? 'me' : toName}` : 'Pick a teammate'}
                </button>
              </div>
            </>
          )}
        </div>
      ) : ending ? (
        <div className="space-y-2 rounded-lg border border-ink-200 bg-white p-3 dark:border-ink-700 dark:bg-ink-900">
          <p className="text-sm">
            {ending === 'declined'
              ? 'This ends the approach. Anyone can approach them again later.'
              : 'This gives the approach up without a decline. Anyone can pick it up.'}
          </p>
          <input
            type="text"
            className="field"
            aria-label="Why"
            placeholder={ending === 'declined' ? 'What did they say? (optional)' : 'Why? (optional)'}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="flex gap-2">
            <button type="button" className="btn-ghost flex-1 py-2 text-sm" onClick={() => setEnding(null)} disabled={busy}>
              Cancel
            </button>
            <button type="button" className="btn-primary flex-1 py-2 text-sm" onClick={confirm} disabled={busy}>
              {busy ? 'Saving...' : ending === 'declined' ? 'Record the decline' : 'Withdraw'}
            </button>
          </div>
        </div>
      ) : null}
      {error && <p className="text-sm text-red-600">{error.message}</p>}
    </div>
  );
}

// Takes a rep who is locked in elsewhere to the sponsor under that charity,
// where the approach is and can be closed.
function OpenInOther({
  charityId,
  charityName,
  myId,
  ein,
}: {
  charityId: string;
  charityName: string;
  myId: string | null;
  ein: string | null;
}) {
  const { setActiveCharityId } = useActiveCharity();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    if (!myId) return;
    setBusy(true);
    setError(null);
    try {
      const customerId = await findMyApproachIn(charityId, myId, ein);
      if (!customerId) {
        setError(`Could not find it in ${charityName}. Switch charity in the top bar and open the sponsor there.`);
        return;
      }
      // Every screen reads the active charity when it starts, so switch and
      // start again on the sponsor's page there.
      setActiveCharityId(charityId);
      window.location.hash = `#/contact/${customerId}`;
      window.location.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open it.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1">
      <button type="button" className="btn-ghost w-full py-2 text-sm" onClick={go} disabled={busy}>
        {busy ? 'Opening...' : `Open it in ${charityName}`}
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

// Every approach this sponsor has had, newest first.
export function ApproachHistory({
  approaches,
  myId,
  teammates,
}: {
  approaches: Approach[];
  myId: string | null;
  teammates: Teammate[];
}) {
  if (approaches.length === 0) return null;
  const todayYmd = toYmd(new Date());
  return (
    <section className="card space-y-2">
      <h2 className="font-semibold">Approaches ({approaches.length})</h2>
      <ul className="space-y-1 text-sm">
        {approaches.map((a) => (
          <li key={a.id}>
            <span className="font-medium">{capital(holderLabel(a.rep_id, myId, teammates))}</span>
            <span className="text-ink-500 dark:text-ink-400"> · {historyLine(a, todayYmd)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
