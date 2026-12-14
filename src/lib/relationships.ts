// Relationships (card #4): a follow-up with a named person, owned by a rep.
// Labels and small pure helpers, free of React and Supabase, so the rules can
// be read and checked on their own.
//
// Dates are 'YYYY-MM-DD' strings in the device's own day.

import { byDayThenTime } from '@/lib/followUpTime';

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

export function toYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Local midnight, so a date never shifts a day through UTC.
export function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function daysBetweenYmd(fromYmd: string, toYmdValue: string): number {
  return Math.round((parseYmd(toYmdValue).getTime() - parseYmd(fromYmd).getTime()) / 86_400_000);
}

// The choices offered wherever a follow-up gets a date. All count from today,
// never from the follow-up's old date: "1 week" on something two months late
// must not land in the past.
export type WhenChoice = 'tomorrow' | 'threeDays' | 'week' | 'month' | 'quarter';

export const WHEN_LABEL: Record<WhenChoice, string> = {
  tomorrow: 'Tomorrow',
  threeDays: '3 days',
  week: '1 week',
  month: '1 month',
  quarter: '3 months',
};

// A new follow-up offers all four. Moving one later leaves out 3 months.
export const WHEN_NEW: WhenChoice[] = ['tomorrow', 'week', 'month', 'quarter'];
export const WHEN_LATER: WhenChoice[] = ['tomorrow', 'week', 'month'];

export function whenYmd(choice: WhenChoice, todayYmd: string): string {
  const d = parseYmd(todayYmd);
  if (choice === 'tomorrow') d.setDate(d.getDate() + 1);
  else if (choice === 'threeDays') d.setDate(d.getDate() + 3);
  else if (choice === 'week') d.setDate(d.getDate() + 7);
  else addMonthsClamped(d, choice === 'month' ? 1 : 3);
  return toYmd(d);
}

// A month on from the 31st is the last day of the next month, not the 1st or
// 3rd of the one after.
function addMonthsClamped(d: Date, months: number) {
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
}

// Which chip, if any, a date matches. A date picked by hand matches none.
export function whenChoiceFor(ymd: string, todayYmd: string, choices: WhenChoice[]): WhenChoice | null {
  return choices.find((c) => whenYmd(c, todayYmd) === ymd) ?? null;
}

// "6 Jan". The year is added only when the date is far enough from today
// that the month alone could be read as the wrong year: a month on from
// December is plainly next January.
export function shortDate(ymd: string, todayYmd: string): string {
  const d = parseYmd(ymd);
  const near = Math.abs(daysBetweenYmd(todayYmd, ymd)) < 300;
  return d.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: near ? undefined : 'numeric',
  });
}

// How a due date reads beside a person or in a list: "4 days late", "today",
// "tomorrow", or the date.
export function dueLabel(dueYmd: string, todayYmd: string): { text: string; late: boolean } {
  const days = daysBetweenYmd(todayYmd, dueYmd);
  if (days < 0) return { text: `${-days} day${days === -1 ? '' : 's'} late`, late: true };
  if (days === 0) return { text: 'today', late: false };
  if (days === 1) return { text: 'tomorrow', late: false };
  return { text: shortDate(dueYmd, todayYmd), late: false };
}

// ---------------------------------------------------------------------------
// People
// ---------------------------------------------------------------------------

type Named = { first_name: string | null; last_name: string | null; email?: string | null };

// A person's name as written on rows and chips. Falls back to the email, then
// to a plain word, so a row never leads with nothing.
export function personName(p: Named | null | undefined): string {
  if (!p) return '';
  const joined = `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim();
  if (joined) return joined;
  if (p.email && p.email.trim()) return p.email.trim();
  return 'Unnamed person';
}

// The name to use inside a sentence: "When do you speak to Dana next?"
export function personFirstName(p: Named | null | undefined): string {
  if (!p) return '';
  return p.first_name?.trim() || personName(p);
}

// The people a follow-up or a note can be with: every person on the sponsor
// that has a name or an email. An empty placeholder row is nobody.
export function nameablePeople<T extends Named>(people: T[]): T[] {
  return people.filter((p) => !!(p.first_name?.trim() || p.last_name?.trim() || p.email?.trim()));
}

// ---------------------------------------------------------------------------
// Teammates and owners
// ---------------------------------------------------------------------------

export type Teammate = { user_id: string; full_name: string | null; email: string | null };

// How a teammate is named on a chip: their first name if the profile has a
// name, else the part of their email before the @.
export function teammateLabel(t: Teammate): string {
  if (t.full_name && t.full_name.trim()) return t.full_name.trim().split(/\s+/)[0];
  if (t.email && t.email.includes('@')) return t.email.split('@')[0];
  return 'Teammate';
}

// A teammate as a "whose" picker names them: "Rep Two (rep.two)", the saved
// name and then the part of their address before the @, which tells two
// people of one name apart. With no saved name the address part stands alone:
// it used to be given twice, as "rep.two (rep.two)".
export function teammatePickerName(t: Teammate): string {
  const name = t.full_name?.trim() || null;
  const local = t.email && t.email.includes('@') ? t.email.split('@')[0] : null;
  if (name) return local ? `${name} (${local})` : name;
  return local ?? 'Teammate';
}

// Who a follow-up belongs to, in words. "Nobody" for an unassigned one, and
// "A former teammate" when the owner is no longer in the charity's list.
export function ownerLabel(
  assignedTo: string | null,
  myId: string | null,
  teammates: Teammate[],
): string {
  if (!assignedTo) return 'Nobody';
  if (assignedTo === myId) return 'Me';
  const t = teammates.find((x) => x.user_id === assignedTo);
  return t ? teammateLabel(t) : 'A former teammate';
}

// Whether the signed-in person can own a follow-up in this charity. Someone
// who can open a charity without being a member of it (a super admin) cannot:
// the database refuses them as an owner. So they get no Mine and no "Me".
// An empty list means the members have not loaded, and says nothing.
export function canOwn(myId: string | null, teammates: Teammate[]): boolean {
  if (!myId) return false;
  return teammates.length === 0 || teammates.some((t) => t.user_id === myId);
}

// ---------------------------------------------------------------------------
// Mine and Everyone
// ---------------------------------------------------------------------------

export type CalendarScope = 'mine' | 'everyone';

// Mine is a filter, never a permission: Everyone always shows everything. A
// follow-up that belongs to nobody shows under Everyone only, and `orphans`
// counts those so Mine can say they exist.
export function splitByOwner<T extends { assigned_to: string | null; status: string }>(
  rows: T[],
  myId: string | null,
): { mine: T[]; orphans: number } {
  const mine = rows.filter((r) => !!myId && r.assigned_to === myId);
  const orphans = rows.filter((r) => !r.assigned_to && r.status !== 'done').length;
  return { mine, orphans };
}

// ---------------------------------------------------------------------------
// Last spoke
// ---------------------------------------------------------------------------

type SpokenNote = { kind: string; contact_id: string | null; created_at: string };

// Saving one of these notes updates the Ledger's Last contacted date.
// A log entry alone does not mean the person answered.
export function isContactNote(kind: string): boolean {
  return kind === 'call' || kind === 'email' || kind === 'meeting';
}

// The newest call, email or meeting with a person. Notes arrive newest first.
export function lastSpoke<T extends SpokenNote>(notes: T[], contactId: string): T | null {
  return notes.find((n) => n.contact_id === contactId && isContactNote(n.kind)) ?? null;
}

// The follow-up to show beside a person: their earliest one still open.
// On a day with several, the earliest one with a time of day.
export function nextFollowUpFor<
  T extends { contact_id: string | null; status: string; due_date: string; due_time?: string | null },
>(followUps: T[], contactId: string): T | null {
  const open = followUps.filter((f) => f.contact_id === contactId && f.status !== 'done').sort(byDayThenTime);
  return open[0] ?? null;
}

// Whether saving a note of this kind should ask "when next?".
export function asksWhenNext(kind: string): boolean {
  return isContactNote(kind);
}
