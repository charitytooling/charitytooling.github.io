import type { Database } from './database.types';
import { daysBetweenYmd, parseYmd, toYmd } from './relationships';

// The verification record (to-do card #16): the arithmetic and the wording
// shared by the Verification card on a charity's admin page and the mark on
// the lists of charities. Nothing here reads or writes; see
// src/state/verifications.ts for that.

export type VerificationRow = Database['public']['Tables']['charity_verifications']['Row'];
export type VerificationBasis = VerificationRow['basis'];

// The published standard: program services expenses divided by total
// functional expenses, at or above this percent.
export const STANDARD_PERCENT = 95;

// A check shows as "due" for this many days before its day arrives.
export const DUE_SOON_DAYS = 30;

// The table refuses a total above this, so the form does too.
export const MAX_DOLLARS = 1_000_000_000_000_000;

// Whole-number arithmetic, the same as the table's own `meets_standard`, so
// exactly 95% passes and a dollar under does not, at any size of figure.
export function meetsStandard(program: number, total: number): boolean {
  if (!Number.isSafeInteger(program) || !Number.isSafeInteger(total) || total <= 0) return false;
  return BigInt(program) * BigInt(100) >= BigInt(total) * BigInt(STANDARD_PERCENT);
}

// The ratio as it is read out, to two places, cut and never rounded: a ratio
// of 94.999% reads "94.99%", not "95.00%", so the figure never looks like a
// pass the arithmetic refused.
export function percentText(program: number, total: number): string {
  if (!Number.isSafeInteger(program) || !Number.isSafeInteger(total) || total <= 0 || program < 0) return '';
  const hundredths = BigInt(program) * BigInt(10_000) / BigInt(total);
  const whole = hundredths / BigInt(100);
  const part = String(hundredths % BigInt(100)).padStart(2, '0');
  return `${whole}.${part}%`;
}

// Whole dollars as the filing prints them: "1,234,567", with or without the
// dollar sign. Cents, words and negatives are not a figure.
export function parseDollars(text: string): number | null {
  const t = text.trim().replace(/^\$\s*/, '').replace(/[,\s]/g, '');
  if (!/^\d{1,16}$/.test(t)) return null;
  const n = Number(t);
  return Number.isSafeInteger(n) && n <= MAX_DOLLARS ? n : null;
}

// One year on, the same day. 29 February lands on 28 February.
export function addOneYear(ymd: string): string {
  const d = parseYmd(ymd);
  const next = new Date(d.getFullYear() + 1, d.getMonth(), d.getDate());
  if (next.getMonth() !== d.getMonth()) next.setDate(0);
  return toYmd(next);
}

// A day, always with its year: a check's dates are a year apart.
export function dayText(ymd: string): string {
  return parseYmd(ymd).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function basisText(row: Pick<VerificationRow, 'basis' | 'filing_year'>): string {
  return row.basis === 'form_990'
    ? `Form 990, tax year ${row.filing_year}`
    : `Books and attestation, ${row.filing_year}`;
}

// The latest check: the latest day, and of two made the same day, the one
// written last. The same order as the table's index.
export function latestCheck(rows: VerificationRow[]): VerificationRow | null {
  let best: VerificationRow | null = null;
  for (const r of rows) {
    if (
      !best ||
      r.checked_on > best.checked_on ||
      (r.checked_on === best.checked_on && r.created_at > best.created_at)
    ) {
      best = r;
    }
  }
  return best;
}

export function newestFirst(rows: VerificationRow[]): VerificationRow[] {
  return [...rows].sort(
    (a, b) => b.checked_on.localeCompare(a.checked_on) || b.created_at.localeCompare(a.created_at),
  );
}

// Where a charity stands, as one mark. It flags and does not lock: nothing
// reads this to turn anyone's access off.
//
//   sandbox   a charity for testing; never due, whatever checks it holds
//   never     no check on record
//   below     the latest check came out under 95%
//   overdue   the next check's day has passed
//   due       the next check's day is today or within DUE_SOON_DAYS
//   verified  the latest check passed and the next is further off
export type VerificationStatus = {
  kind: 'sandbox' | 'never' | 'below' | 'overdue' | 'due' | 'verified';
  label: string;
  tone: 'good' | 'warn' | 'bad' | 'quiet';
};

export function verificationStatus(
  latest: VerificationRow | null,
  isSandbox: boolean,
  todayYmd: string,
): VerificationStatus {
  if (isSandbox) return { kind: 'sandbox', label: 'Sandbox', tone: 'quiet' };
  if (!latest) return { kind: 'never', label: 'Never checked', tone: 'warn' };
  if (!latest.meets_standard) return { kind: 'below', label: `Below ${STANDARD_PERCENT}%`, tone: 'bad' };
  const days = daysBetweenYmd(todayYmd, latest.next_due_on);
  if (days < 0) return { kind: 'overdue', label: `Overdue since ${dayText(latest.next_due_on)}`, tone: 'bad' };
  if (days <= DUE_SOON_DAYS) {
    const when = days === 0 ? 'today' : days === 1 ? 'tomorrow' : dayText(latest.next_due_on);
    return { kind: 'due', label: `Check due ${when}`, tone: 'warn' };
  }
  return { kind: 'verified', label: `Verified until ${dayText(latest.next_due_on)}`, tone: 'good' };
}

// What the table refuses, in the words of the screen. The table's rules are
// named in 20261210160000_charity_verifications.sql; the form checks the same
// things first, so these are seen only when the two disagree.
const REFUSALS: [string, string][] = [
  ['charity_verifications_total_above_zero', 'Total functional expenses must be above zero.'],
  ['charity_verifications_program_within_total', 'Program services expenses cannot be above the total.'],
  ['charity_verifications_basis_complete', 'A Form 990 check needs its link. A books check needs the day the attestation was signed, on or before the check.'],
  ['charity_verifications_link_shape', 'The link must start with https:// and hold no space.'],
  ['charity_verifications_year_sane', 'The year cannot be after the year of the check.'],
  ['charity_verifications_next_due_after', 'The next check must be after this one, and within two years of it.'],
  ['charity_verifications_note_length', 'The note is too long.'],
  ['cannot be dated in the future', 'A check cannot be dated in the future.'],
  ['row-level security', 'Only a super admin records a check.'],
];

export function refusalText(message: string): string {
  for (const [needle, words] of REFUSALS) if (message.includes(needle)) return words;
  return message;
}
