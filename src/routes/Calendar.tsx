import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useActiveCharity } from '@/state/activeCharity';
import { displayName } from '@/state/customers';
import { daysLate, lateLabel, splitAgenda } from '@/lib/followUpAgenda';
import {
  useCalendarFollowUps,
  useUpdateFollowUp,
  type CalendarFollowUp,
  type FollowUpRow,
} from '@/state/notes';

type FilterMode = 'open' | 'done' | 'all';

const FILTER_LABELS: { id: FilterMode; label: string }[] = [
  { id: 'open', label: 'Open' },
  { id: 'done', label: 'Done' },
  { id: 'all', label: 'All' },
];

export function CalendarPage() {
  const { activeCharityId } = useActiveCharity();
  const [showOverdue, setShowOverdue] = useState(true);
  const [filter, setFilter] = useState<FilterMode>('open');

  const today = useMemo(() => startOfDay(new Date()), []);
  const todayYmd = toYmd(today);

  const statuses: FollowUpRow['status'][] =
    filter === 'open'
      ? ['open', 'snoozed']
      : filter === 'done'
        ? ['done']
        : ['open', 'snoozed', 'done'];

  // Open follow-ups have no date limit: an overdue one stays until someone
  // does it, however old, and one set far ahead still shows. Unticking "Show
  // overdue" is the only thing that hides the past. Done follow-ups are
  // history, so they keep a window of 30 days back and 90 ahead.
  const q = useCalendarFollowUps({
    charityId: activeCharityId,
    statuses,
    openFromYmd: showOverdue ? null : todayYmd,
    doneFromYmd: toYmd(showOverdue ? addDays(today, -30) : today),
    doneToYmd: toYmd(addDays(today, 90)),
  });

  const agenda = useMemo(() => splitAgenda(q.data ?? [], todayYmd), [q.data, todayYmd]);
  const isEmpty = agenda.overdue.length === 0 && agenda.days.length === 0;

  if (!activeCharityId) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6">
        <h1 className="text-xl font-semibold">Calendar</h1>
        <p className="mt-2 text-ink-500 dark:text-ink-400 text-sm">Pick or create a charity to see follow-ups.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-4 space-y-4">
      <header className="card space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Calendar</h1>
          <span className="text-xs text-ink-500 dark:text-ink-400">
            {q.data?.length ?? 0} follow-up{(q.data?.length ?? 0) === 1 ? '' : 's'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {FILTER_LABELS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              aria-pressed={filter === f.id}
              className={[
                'rounded-full px-3 py-1.5 text-xs font-medium border',
                filter === f.id
                  ? 'bg-accent text-white border-accent'
                  : 'bg-white dark:bg-ink-900 text-ink-700 dark:text-ink-200 border-ink-200 dark:border-ink-700 hover:bg-ink-50 dark:hover:bg-ink-900',
              ].join(' ')}
            >
              {f.label}
            </button>
          ))}
          <label className="ml-auto flex items-center gap-2 text-xs text-ink-600 dark:text-ink-300">
            <input
              type="checkbox"
              checked={showOverdue}
              onChange={(e) => setShowOverdue(e.target.checked)}
              className="h-4 w-4"
            />
            Show overdue
          </label>
        </div>
      </header>

      {q.isLoading && <div className="text-ink-400 dark:text-ink-500 text-sm">Loading...</div>}

      {q.error && (
        <div className="card text-red-600 text-sm">
          {(q.error as Error).message ?? 'Failed to load follow-ups.'}
        </div>
      )}

      {!q.isLoading && !q.error && isEmpty && (
        <div className="card text-sm text-ink-500 dark:text-ink-400">
          {filter === 'open'
            ? showOverdue
              ? 'No open follow-ups.'
              : 'No open follow-ups from today on.'
            : 'No follow-ups in this window.'}{' '}
          Open a customer from the{' '}
          <Link to="/ledger" className="text-accent">Ledger</Link> to add one.
        </div>
      )}

      <div className="space-y-4">
        {agenda.overdue.length > 0 && <OverdueSection items={agenda.overdue} todayYmd={todayYmd} />}
        {agenda.days.map((bucket) => (
          <DaySection key={bucket.ymd} ymd={bucket.ymd} items={bucket.items} today={today} />
        ))}
      </div>
    </div>
  );
}

// Every open follow-up due before today, oldest first. They are gathered here
// instead of under their own days so that an old one cannot scroll out of
// sight or fall outside a date window.
function OverdueSection({ items, todayYmd }: { items: CalendarFollowUp[]; todayYmd: string }) {
  return (
    <section className="card !p-0 overflow-hidden">
      <header className="flex items-baseline justify-between px-4 py-2 border-b border-ink-100 dark:border-ink-800 bg-ink-50 dark:bg-ink-950 text-red-600">
        <h2 className="font-semibold text-sm">Overdue</h2>
        <span className="text-xs text-ink-500 dark:text-ink-400">
          {items.length} item{items.length === 1 ? '' : 's'}, oldest first
        </span>
      </header>
      <ul className="divide-y divide-ink-100 dark:divide-ink-800">
        {items.map((item) => (
          <FollowUpRowItem key={item.id} item={item} late={daysLate(item.due_date, todayYmd)} />
        ))}
      </ul>
    </section>
  );
}

function DaySection({
  ymd,
  items,
  today,
}: {
  ymd: string;
  items: CalendarFollowUp[];
  today: Date;
}) {
  const date = parseYmd(ymd);
  const dayLabel = formatDayLabel(date, today);
  const isToday = ymd === toYmd(today);

  return (
    <section className="card !p-0 overflow-hidden">
      <header
        className={[
          'flex items-baseline justify-between px-4 py-2 border-b border-ink-100 dark:border-ink-800 bg-ink-50 dark:bg-ink-950',
          isToday ? 'text-accent' : 'text-ink-800 dark:text-ink-100',
        ].join(' ')}
      >
        <h2 className="font-semibold text-sm">{dayLabel}</h2>
        <span className="text-xs text-ink-500 dark:text-ink-400">
          {items.length} item{items.length === 1 ? '' : 's'}
        </span>
      </header>
      <ul className="divide-y divide-ink-100 dark:divide-ink-800">
        {items.map((item) => (
          <FollowUpRowItem key={item.id} item={item} />
        ))}
      </ul>
    </section>
  );
}

// `late` is set for a row in the Overdue section: the days since it was due.
function FollowUpRowItem({ item, late }: { item: CalendarFollowUp; late?: number }) {
  const update = useUpdateFollowUp();
  const name = displayName(item.customer);
  const isDone = item.status === 'done';

  return (
    <li className="flex items-center justify-between gap-2 px-4 py-3">
      <div className="min-w-0">
        <Link
          to={`/contact/${item.customer.id}`}
          className="block text-sm font-medium truncate hover:text-accent"
        >
          {name}
        </Link>
        <div className="text-xs text-ink-500 dark:text-ink-400 truncate">
          {item.reason ?? 'Follow up'}
          {item.status === 'snoozed' && ' - snoozed'}
          {isDone && ' - done'}
        </div>
        {late !== undefined && (
          <div className="text-xs truncate">
            <span className="text-ink-500 dark:text-ink-400">
              Due {formatDueDate(parseYmd(item.due_date))} ·{' '}
            </span>
            <span className="text-red-600 font-medium">{lateLabel(late)}</span>
          </div>
        )}
      </div>
      {!isDone && (
        <div className="flex gap-1 shrink-0">
          <button
            type="button"
            className="text-xs bg-white dark:bg-ink-900 border border-ink-200 dark:border-ink-700 rounded-md px-2 py-1"
            onClick={() =>
              update.mutate({
                id: item.id,
                status: 'snoozed',
                // An overdue follow-up moves to a week from today. A week
                // from its old date could still be in the past.
                due_date: toYmd(
                  addDays(late !== undefined ? startOfDay(new Date()) : parseYmd(item.due_date), 7),
                ),
              })
            }
            disabled={update.isPending}
          >
            +7d
          </button>
          <button
            type="button"
            className="text-xs bg-accent text-white rounded-md px-2 py-1"
            onClick={() => update.mutate({ id: item.id, status: 'done' })}
            disabled={update.isPending}
          >
            Done
          </button>
        </div>
      )}
      {isDone && (
        <button
          type="button"
          className="text-xs bg-white dark:bg-ink-900 border border-ink-200 dark:border-ink-700 rounded-md px-2 py-1 shrink-0"
          onClick={() => update.mutate({ id: item.id, status: 'open' })}
          disabled={update.isPending}
        >
          Reopen
        </button>
      )}
    </li>
  );
}

function startOfDay(d: Date): Date {
  const out = new Date(d);
  out.setHours(0, 0, 0, 0);
  return out;
}

function addDays(d: Date, n: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + n);
  return out;
}

function toYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseYmd(ymd: string): Date {
  // Parse as local-date midnight to avoid UTC-shift surprises on the agenda.
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

function formatDayLabel(date: Date, today: Date): string {
  const ymd = toYmd(date);
  if (ymd === toYmd(today)) return 'Today';
  if (ymd === toYmd(addDays(today, 1))) return 'Tomorrow';
  if (ymd === toYmd(addDays(today, -1))) return 'Yesterday';
  const sameYear = date.getFullYear() === today.getFullYear();
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
  });
}

// A due date for the Overdue section, where rows from many days sit together.
function formatDueDate(date: Date): string {
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
  });
}
