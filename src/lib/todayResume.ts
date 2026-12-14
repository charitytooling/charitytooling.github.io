import { byDayThenTime } from './followUpTime';
import type { DayItem } from './today';

export const groups = {
  schedule: 'Due today',
  overdue: 'Overdue',
  review: 'Conversations to review',
  receipts: 'Receipts not sent',
  suggestions: 'Possible first contacts',
};
export type Group = keyof typeof groups;
export type Limits = Partial<Record<Group, number>>;
export type Scope = { rep: string; charity: string; day: string; zone: string };

// Capture the same order the rep sees, including rows behind Show more.
export function todaySections<T extends DayItem>(items: T[]) {
  return (Object.keys(groups) as Group[]).map((group) => {
    const rows = items.filter((item) => item.group === group);
    if (group === 'schedule' || group === 'overdue') rows.sort((a, b) => byDayThenTime(a.task!, b.task!));
    if (group === 'review') rows.sort((a, b) => b.events[0].at - a.events[0].at);
    return { group, rows };
  }).filter(section => section.rows.length);
}

export function sponsorPath(item: DayItem, conversation = false) {
  return '/contact/' + item.customerId + (!conversation && (item.task || item.gift) ? '?details=1' : '');
}

export type Visit = Scope & {
  entry: string;
  order: Pick<DayItem, 'key' | 'customerId'>[];
  index: number;
  limits: Limits;
  top: number;
  conversation: boolean;
};

// Only the router's opaque entry key travels in location.state. Keep one
// working list in this tab's memory, without names, events or draft text.
let current: Visit | null = null;

export function openToday(scope: Scope, entry: string, rows: DayItem[], item: DayItem,
  limits: Limits, top: number, conversation: boolean) {
  current = {
    ...scope, entry, limits, top, conversation,
    order: rows.map(({ key, customerId }) => ({ key, customerId })),
    index: rows.indexOf(item),
  };
}

export function resumeToday(scope: Scope, entry: unknown, sponsor?: string) {
  const v = current;
  if (!v || v.entry !== entry || v.rep !== scope.rep || v.charity !== scope.charity ||
      v.day !== scope.day || v.zone !== scope.zone || !v.order[v.index] ||
      (sponsor !== undefined && v.order[v.index].customerId !== sponsor)) return null;
  return v;
}

// Match both IDs against the freshly authorized list. A task might have
// moved, or be gone entirely after a rep worked on it.
function lookup<T extends DayItem>(visit: Visit, rows: T[]) {
  const byKey = new Map(rows.map(row => [row.key, row]));
  return (index: number) => {
    const original = visit.order[index];
    const row = byKey.get(original.key);
    return row?.customerId === original.customerId ? row : undefined;
  };
}

export function nextToday(visit: Visit, rows: DayItem[]) {
  const at = lookup(visit, rows);
  const seen = new Set(visit.order.slice(0, visit.index + 1).map(r => r.customerId));
  for (let i = visit.index + 1; i < visit.order.length; i++) {
    const row = at(i);
    if (row && !seen.has(row.customerId)) return row;
  }
}

export function advanceToday(visit: Visit, next: DayItem) {
  current = { ...visit, index: visit.order.findIndex(r => r.key === next.key), conversation: false };
}

export function returnRow<T extends DayItem>(visit: Visit, rows: T[]) {
  const at = lookup(visit, rows);
  for (let i = visit.index; i < visit.order.length; i++) {
    const row = at(i);
    if (row) return row;
  }
  for (let i = visit.index - 1; i >= 0; i--) {
    const row = at(i);
    if (row) return row;
  }
}

export function restoreLink(link: HTMLAnchorElement, top: number) {
  link.focus({ preventScroll: true });
  // A turned phone or a different row can put the old offset off screen.
  const shell = link.ownerDocument;
  const header = shell.querySelector('[data-shell="top"]')?.getBoundingClientRect().bottom ?? 0;
  const tabs = shell.querySelector('[data-shell="nav"]')?.getBoundingClientRect().top ?? window.innerHeight;
  const call = shell.querySelector('[data-call-bar]')?.getBoundingClientRect().top ?? tabs;
  const rect = link.getBoundingClientRect();
  // Fit the whole action, including a wrapping sponsor name and reason.
  const offset = Math.max(header, Math.min(top, Math.min(call, tabs) - Math.max(60, rect.height)));
  window.scrollBy({ top: rect.top - offset });
}
