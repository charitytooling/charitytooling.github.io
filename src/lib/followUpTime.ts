import { timeWords } from '@/lib/meetingLink';

// A follow-up's time of day (card #4, question 6). Kept free of React and of
// the database so the rules can be read and checked on their own.
//
// The database hands a time back as '14:30:00' and a time box gives '14:30'.
// Everything here works in 'HH:MM', which compares correctly as text. A
// follow-up with no time is for the day as a whole.

type Timed = { due_date: string; due_time?: string | null };

// 'HH:MM', or null when there is no time or it cannot be read. Before the
// due_time migration a row has no such field at all, which is also null.
export function hhmm(raw: string | null | undefined): string | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)/.exec((raw ?? '').trim());
  return m ? `${m[1]}:${m[2]}` : null;
}

// The time as a rep would say it, "2:30 pm", or null when there is none.
export function timeLabel(raw: string | null | undefined): string | null {
  const t = hhmm(raw);
  return t ? timeWords(t) : null;
}

// Earliest day first. Within a day, follow-ups with a time come first, in the
// order of the clock, and the ones for the day as a whole follow in the order
// they came in (sorts are stable).
export function byDayThenTime(a: Timed, b: Timed): number {
  if (a.due_date !== b.due_date) return a.due_date < b.due_date ? -1 : 1;
  const ta = hhmm(a.due_time);
  const tb = hhmm(b.due_time);
  if (ta === tb) return 0;
  if (ta === null) return 1;
  if (tb === null) return -1;
  return ta < tb ? -1 : 1;
}
