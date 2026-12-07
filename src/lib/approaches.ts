// Locked in (card #6): one rep approaching one sponsor for one charity. The
// app calls that rep the sponsor's account man (the owner's word, 2026-12-07,
// in answer to card #4's "should a sponsor have an owner?"). It is a name for
// the holder of the open approach, not a field of its own: it starts with the
// first call, email or meeting note, moves with Hand over, and ends when the
// approach is closed. "Locked in" is kept for what a rep is told under their
// other charities.
// Labels and small pure helpers, free of React and Supabase, so the rules can
// be read and checked on their own. The database holds the rules themselves;
// this only decides what a screen says.

import { shortDate, teammateLabel, toYmd, type Teammate } from '@/lib/relationships';

export type ApproachOutcome = 'declined' | 'withdrawn' | 'handed_over';

export type Approach = {
  id: string;
  charity_id: string;
  customer_id: string;
  ein: string | null;
  rep_id: string | null;
  opened_at: string;
  opened_by: string | null;
  closed_at: string | null;
  closed_by: string | null;
  outcome: ApproachOutcome | null;
  outcome_note: string | null;
};

// Someone else's open approach at a sponsor for another charity: the charity
// by name and the rep by name. `rep` is null when the account has no name.
export type OtherApproach = { charity: string; rep: string | null };

// What the window between charities says about one sponsor: the caller's own
// open approach there under ANOTHER charity, and who else has one open for
// another charity. `others` is missing until the database names them (the
// approaches_warn_and_names migration); `others_open` says yes or no either way.
export type ApproachSignal = {
  ein: string;
  mine_charity_id: string | null;
  mine_charity_name: string | null;
  others_open: boolean;
  others?: unknown;
};

// The named approaches in a signal, whatever shape the database sent.
export function otherApproaches(signal: ApproachSignal | null | undefined): OtherApproach[] {
  if (!Array.isArray(signal?.others)) return [];
  const out: OtherApproach[] = [];
  for (const o of signal.others as unknown[]) {
    if (!o || typeof o !== 'object') continue;
    const { charity, rep } = o as { charity?: unknown; rep?: unknown };
    if (typeof charity !== 'string' || !charity.trim()) continue;
    out.push({ charity: charity.trim(), rep: typeof rep === 'string' && rep.trim() ? rep.trim() : null });
  }
  return out;
}

// "Being approached for First by Pat Doe". With nobody named it says what it
// said before the database named them.
export function othersLine(others: OtherApproach[]): string {
  if (others.length === 0) return 'Being approached for another charity';
  const parts = others.map((o) => (o.rep ? `for ${o.charity} by ${o.rep}` : `for ${o.charity}`));
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
  return `Being approached ${list}`;
}

// An EIN as digits only, the way the database compares them.
export function normEin(ein: string | null | undefined): string | null {
  const digits = (ein ?? '').replace(/\D/g, '');
  return digits || null;
}

export function openApproach(rows: Approach[]): Approach | null {
  return rows.find((a) => a.closed_at === null) ?? null;
}

// The newest approach that has ended.
export function lastClosed(rows: Approach[]): Approach | null {
  return (
    rows
      .filter((a) => a.closed_at !== null)
      .sort((a, b) => (a.closed_at! < b.closed_at! ? 1 : a.closed_at! > b.closed_at! ? -1 : 0))[0] ?? null
  );
}

// How one person sees one sponsor.
//   lockedElsewhere  they hold it for another of their charities: warned
//                    here, not stopped, and nothing they log here moves the lock
//   mine             they hold it for this charity
//   teammate         someone else in this charity holds it
//   otherCharity     only another charity is approaching: free to start
//   none             nobody is approaching
export type ApproachView =
  | { kind: 'lockedElsewhere'; charityId: string; charityName: string }
  | { kind: 'mine'; approach: Approach }
  | { kind: 'teammate'; approach: Approach }
  | { kind: 'otherCharity'; others: OtherApproach[] }
  | { kind: 'none' };

export function approachView(
  rows: Approach[],
  signal: ApproachSignal | null | undefined,
  myId: string | null,
): ApproachView {
  if (signal?.mine_charity_id) {
    return {
      kind: 'lockedElsewhere',
      charityId: signal.mine_charity_id,
      charityName: signal.mine_charity_name ?? 'another charity',
    };
  }
  const open = openApproach(rows);
  if (open) return open.rep_id && open.rep_id === myId ? { kind: 'mine', approach: open } : { kind: 'teammate', approach: open };
  if (signal?.others_open) return { kind: 'otherCharity', others: otherApproaches(signal) };
  return { kind: 'none' };
}

// The label that goes before the rep who holds a sponsor for the charity.
export const ACCOUNT_MAN = 'Account man';

// Who holds an approach, as a name. A rep who has left the charity's list is
// "a former teammate": the approach is still theirs until an admin hands it on.
export function holderLabel(repId: string | null, myId: string | null, teammates: Teammate[]): string {
  if (repId && repId === myId) return 'you';
  const t = teammates.find((x) => x.user_id === repId);
  return t ? teammateLabel(t) : 'a former teammate';
}

// True when the holder is no longer someone who can work the sponsor.
export function holderGone(repId: string | null, teammates: Teammate[]): boolean {
  // An empty list means the members have not loaded, and says nothing.
  if (teammates.length === 0) return false;
  return !repId || !teammates.some((t) => t.user_id === repId);
}

// The same for a Ledger row, where there is one short line beside the "Open
// to you" chip: the rep first, so the name survives when the line is cut.
export function othersShort(others: OtherApproach[]): string {
  if (others.length === 0) return 'Being approached for another charity';
  return others.map((o) => (o.rep ? `${o.rep} for ${o.charity}` : o.charity)).join('; ');
}

// The Ledger's filter.
export type LockFilter = 'all' | 'mine' | 'teammate' | 'nobody';

export function matchesLockFilter(view: ApproachView, filter: LockFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'mine') return view.kind === 'mine';
  if (filter === 'teammate') return view.kind === 'teammate';
  // Nobody in this charity holds it. Someone locked in elsewhere does not
  // take the lock here, so it is not theirs to pick up.
  return view.kind === 'none' || view.kind === 'otherCharity';
}

// The chip and the line beside it on a Ledger row. Null when there is nothing
// to say: a sponsor nobody has ever approached.
export function ledgerLockLine(
  view: ApproachView,
  rows: Approach[],
  myId: string | null,
  teammates: Teammate[],
  todayYmd: string,
): { chip: string; tone: 'mine' | 'held' | 'open' | 'blocked' | 'quiet'; text: string } | null {
  const since = (a: Approach) => `${ACCOUNT_MAN} since ${shortDate(toYmd(new Date(a.opened_at)), todayYmd)}`;
  if (view.kind === 'lockedElsewhere') {
    return { chip: 'Locked', tone: 'blocked', text: `You are locked in here for ${view.charityName}` };
  }
  if (view.kind === 'mine') return { chip: 'Yours', tone: 'mine', text: since(view.approach) };
  if (view.kind === 'teammate') {
    const who = holderLabel(view.approach.rep_id, myId, teammates);
    return { chip: who === 'a former teammate' ? 'Former teammate' : who, tone: 'held', text: since(view.approach) };
  }
  if (view.kind === 'otherCharity') {
    return { chip: 'Open to you', tone: 'open', text: othersShort(view.others) };
  }
  const last = lastClosed(rows);
  if (!last) return null;
  return {
    chip: 'Nobody',
    tone: 'quiet',
    text: `${OUTCOME_PAST[last.outcome ?? 'withdrawn']} ${shortDate(toYmd(new Date(last.closed_at!)), todayYmd)}`,
  };
}

// The line under a Search result, where a rep first meets a sponsor. Null
// when nobody is approaching it.
export function searchLockLine(
  view: ApproachView,
  myId: string | null,
  teammates: Teammate[],
): { text: string; tone: 'mine' | 'held' | 'open' | 'blocked' } | null {
  if (view.kind === 'lockedElsewhere') {
    return { text: `You are locked in here for ${view.charityName}`, tone: 'blocked' };
  }
  if (view.kind === 'mine') return { text: `${ACCOUNT_MAN}: you`, tone: 'mine' };
  if (view.kind === 'teammate') {
    return { text: `${ACCOUNT_MAN}: ${holderLabel(view.approach.rep_id, myId, teammates)}`, tone: 'held' };
  }
  if (view.kind === 'otherCharity') {
    return { text: othersLine(view.others), tone: 'open' };
  }
  return null;
}

const OUTCOME_PAST: Record<ApproachOutcome, string> = {
  declined: 'Declined',
  withdrawn: 'Withdrawn',
  handed_over: 'Handed over',
};

// One line of a sponsor's approach history, after the holder's name.
export function historyLine(a: Approach, todayYmd: string): string {
  const from = shortDate(toYmd(new Date(a.opened_at)), todayYmd);
  if (!a.closed_at) return `open since ${from}`;
  const to = shortDate(toYmd(new Date(a.closed_at)), todayYmd);
  const how = a.outcome === 'handed_over' ? 'handed over' : a.outcome ?? 'closed';
  const span = from === to ? from : `${from} to ${to}`;
  return a.outcome_note ? `${span} · ${how}: "${a.outcome_note}"` : `${span} · ${how}`;
}

// "3 weeks ago", for the strip's last contact.
export function agoLabel(iso: string | null, now: Date = new Date()): string | null {
  if (!iso) return null;
  const then = new Date(iso);
  const a = new Date(now);
  then.setHours(0, 0, 0, 0);
  a.setHours(0, 0, 0, 0);
  const days = Math.round((a.getTime() - then.getTime()) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  if (days < 730) return `${Math.floor(days / 30)} months ago`;
  return `${Math.floor(days / 365)} years ago`;
}

// The admin's list: open approaches, the longest-quiet first. One with no
// contact date at all leads.
export function byOldestContact<T extends { lastContactedAt: string | null }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    if (a.lastContactedAt === b.lastContactedAt) return 0;
    if (a.lastContactedAt === null) return -1;
    if (b.lastContactedAt === null) return 1;
    return a.lastContactedAt < b.lastContactedAt ? -1 : 1;
  });
}
