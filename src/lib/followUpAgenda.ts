// How the Calendar lays follow-ups out: everything open and overdue first,
// in one section, oldest first, then one section per day. Kept free of React
// and of the database so the rules can be read and checked on their own.
//
// Dates are 'YYYY-MM-DD' strings in the device's own day, which compare
// correctly as text. Late is counted in whole days: a follow-up for 9:00 this
// morning is due today all day, and is overdue from tomorrow.

import { byDayThenTime } from '@/lib/followUpTime';

export type AgendaRow = {
  due_date: string;
  // 'HH:MM' or 'HH:MM:SS'. Missing or null: the day as a whole.
  due_time?: string | null;
  status: 'open' | 'done' | 'snoozed';
};

export type DayBucket<T> = { ymd: string; items: T[] };

export type Agenda<T> = {
  // Open or snoozed and due before today. Never cut off by age: a follow-up
  // nobody has done stays here until someone marks it done or moves it.
  overdue: T[];
  // Everything else, grouped by due date, earliest day first. A day before
  // today can still appear here when it holds follow-ups that are done.
  days: DayBucket<T>[];
};

export function splitAgenda<T extends AgendaRow>(rows: T[], todayYmd: string): Agenda<T> {
  const overdue: T[] = [];
  const byDay = new Map<string, T[]>();
  for (const r of rows) {
    if (r.status !== 'done' && r.due_date < todayYmd) {
      overdue.push(r);
      continue;
    }
    const list = byDay.get(r.due_date) ?? [];
    list.push(r);
    byDay.set(r.due_date, list);
  }
  // A stable sort, so rows due the same day keep the order they came in,
  // except that the ones with a time of day lead, in the order of the clock.
  overdue.sort(byDayThenTime);
  const days = [...byDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([ymd, items]) => ({ ymd, items: items.sort(byDayThenTime) }));
  return { overdue, days };
}

// Whole days from the due date to today. 0 when due today, negative when the
// date is still ahead.
export function daysLate(dueYmd: string, todayYmd: string): number {
  return Math.round((ymdToLocalMs(todayYmd) - ymdToLocalMs(dueYmd)) / 86_400_000);
}

export function lateLabel(days: number): string {
  return `${days} day${days === 1 ? '' : 's'} late`;
}

function ymdToLocalMs(ymd: string): number {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1).getTime();
}

// The small month on the Calendar: whole weeks, Sunday first, covering the
// month `cursorYmd` falls in. Days of the months either side fill the first
// and last week and are marked so they can be drawn faint.
export type MonthCell = { ymd: string; day: number; inMonth: boolean };

export function monthCells(cursorYmd: string): MonthCell[] {
  const [y, m] = cursorYmd.split('-').map(Number);
  const first = new Date(y, (m ?? 1) - 1, 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  const last = new Date(y, m ?? 1, 0);
  const end = new Date(last);
  end.setDate(last.getDate() + (6 - last.getDay()));
  const cells: MonthCell[] = [];
  for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    cells.push({
      ymd: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      day: d.getDate(),
      inMonth: d.getMonth() === first.getMonth(),
    });
  }
  return cells;
}

// The first day of the month `months` on from the one `cursorYmd` is in.
export function shiftMonth(cursorYmd: string, months: number): string {
  const [y, m] = cursorYmd.split('-').map(Number);
  const d = new Date(y, (m ?? 1) - 1 + months, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}
