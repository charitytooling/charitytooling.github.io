// How the Calendar lays follow-ups out: everything open and overdue first,
// in one section, oldest first, then one section per day. Kept free of React
// and of the database so the rules can be read and checked on their own.
//
// Dates are 'YYYY-MM-DD' strings in the device's own day, which compare
// correctly as text.

export type AgendaRow = {
  due_date: string;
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
  // A stable sort, so rows due the same day keep the order they came in.
  overdue.sort((a, b) => (a.due_date < b.due_date ? -1 : a.due_date > b.due_date ? 1 : 0));
  const days = [...byDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([ymd, items]) => ({ ymd, items }));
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
