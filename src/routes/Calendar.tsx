import { MeetingActions } from '@/components/MeetingActions';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { CallButton } from '@/components/CallButton';
import { CallsInBanner } from './Calls';
import { TalkButton } from '@/components/TalkButton';
import { Chip, LaterBox } from '@/components/FollowUpParts';
import { useFollowUpDay } from '@/state/followUpDay';
import { useActiveCharity } from '@/state/activeCharity';
import { displayName, primaryContact } from '@/state/customers';
import { daysLate, lateLabel, monthCells, shiftMonth, splitAgenda } from '@/lib/followUpAgenda';
import { timeLabel } from '@/lib/followUpTime';
import {
  canOwn,
  ownerLabel,
  parseYmd,
  personName,
  splitByOwner,
  toYmd,
  type CalendarScope,
  type Teammate,
} from '@/lib/relationships';
import {
  useCalendarFollowUps,
  useCreateNote,
  useUpdateFollowUp,
  type CalendarFollowUp,
  type FollowUpRow,
} from '@/state/notes';
import { useRelationshipColumns, useTeammates } from '@/state/relationships';
import { useApproachSignals, useApproachesTable } from '@/state/approaches';
import { normEin } from '@/lib/approaches';

type FilterMode = 'open' | 'done' | 'all';

const FILTER_LABELS: { id: FilterMode; label: string }[] = [
  { id: 'open', label: 'Open' },
  { id: 'done', label: 'Done' },
  { id: 'all', label: 'All' },
];

// Mine or Everyone is remembered per device, like the theme.
const SCOPE_KEY = 'ct.calendar.scope';

function readScope(): CalendarScope {
  try {
    return localStorage.getItem(SCOPE_KEY) === 'everyone' ? 'everyone' : 'mine';
  } catch {
    return 'mine';
  }
}

export function CalendarPage() {
  const { activeCharityId } = useActiveCharity();
  const { user } = useAuth();
  const myId = user?.id ?? null;
  // Card #4: once follow-ups have owners the Calendar opens on the rep's own.
  const withPeople = useRelationshipColumns();
  const teammates = useTeammates(activeCharityId).data ?? [];
  // Card #6: sponsors where this rep is locked in for another charity.
  const hasApproaches = useApproachesTable();
  const signals = useApproachSignals(activeCharityId, hasApproaches);
  const lockedFor = (item: CalendarFollowUp): string | null =>
    signals.data?.get(normEin(item.customer.ein) ?? '')?.mine_charity_name ?? null;
  const [showOverdue, setShowOverdue] = useState(true);
  const [filter, setFilter] = useState<FilterMode>('open');
  const [scope, setScopeState] = useState<CalendarScope>(readScope);

  function setScope(next: CalendarScope) {
    setScopeState(next);
    try {
      localStorage.setItem(SCOPE_KEY, next);
    } catch {
      // Private browsing: the choice lasts for this visit only.
    }
  }

  const { todayYmd, zone } = useFollowUpDay(activeCharityId);
  const today = parseYmd(todayYmd);
  // Follow midnight until someone browses to another month.
  const [monthCursor, setMonthCursor] = useState<string | null>(null);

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

  // Mine is a filter over what was fetched, never a different question to the
  // database: Everyone always shows everything.
  const all = q.data ?? [];
  const owned = useMemo(() => splitByOwner(all, myId), [all, myId]);
  // Someone who is not a member of this charity has no Mine: they see
  // Everyone, with no choice to make.
  const hasMine = withPeople && canOwn(myId, teammates);
  const showingMine = hasMine && scope === 'mine';
  const rows = showingMine ? owned.mine : all;

  const agenda = useMemo(() => splitAgenda(rows, todayYmd), [rows, todayYmd]);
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
      {/* Card #7, step 2: calls to the charity's line that nobody took. Nothing shows when there are none. */}
      <CallsInBanner charityId={activeCharityId} />
      <header className="card space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h1 className="text-xl font-semibold">Calendar</h1>
            <p className="text-xs text-ink-500 dark:text-ink-400">
              {rows.length} follow-up{rows.length === 1 ? '' : 's'} · {zone ?? 'Device time'}
            </p>
          </div>
        </div>
        {hasMine && (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Whose follow-ups">
            <Chip active={scope === 'mine'} onClick={() => setScope('mine')}>
              Mine
            </Chip>
            <Chip active={scope === 'everyone'} onClick={() => setScope('everyone')}>
              Everyone
            </Chip>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {FILTER_LABELS.map((f) => (
            <Chip key={f.id} active={filter === f.id} onClick={() => setFilter(f.id)}>
              {f.label}
            </Chip>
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
        <MonthDots
          cursorYmd={monthCursor ?? todayYmd}
          todayYmd={todayYmd}
          rows={rows}
          onShift={(n) => setMonthCursor((c) => shiftMonth(c ?? todayYmd, n))}
        />
      </header>

      {q.isLoading && <div className="text-ink-400 dark:text-ink-500 text-sm">Loading...</div>}

      {q.error && (
        <div className="card text-red-600 text-sm">
          {(q.error as Error).message ?? 'Failed to load follow-ups.'}
        </div>
      )}

      {showingMine && owned.orphans > 0 && (
        <div className="card text-sm flex items-center justify-between gap-3">
          <span>
            {owned.orphans} open follow-up{owned.orphans === 1 ? ' belongs' : 's belong'} to nobody yet.
          </span>
          <button type="button" className="text-accent text-sm font-medium shrink-0" onClick={() => setScope('everyone')}>
            See Everyone
          </button>
        </div>
      )}

      {!q.isLoading && !q.error && isEmpty && (
        <div className="card text-sm text-ink-500 dark:text-ink-400">
          {filter === 'open'
            ? showOverdue
              ? showingMine
                ? 'No open follow-ups of yours.'
                : 'No open follow-ups.'
              : 'No open follow-ups from today on.'
            : 'No follow-ups in this window.'}{' '}
          Open a sponsor from the{' '}
          <Link to="/ledger" className="text-accent">Ledger</Link> to add one.
        </div>
      )}

      <div className="space-y-4">
        {agenda.overdue.length > 0 && (
          <section id="day-overdue" className="card !p-0 overflow-hidden scroll-under-tall-top-bar">
            <header className="flex items-baseline justify-between px-4 py-2 border-b border-ink-100 dark:border-ink-800 bg-ink-50 dark:bg-ink-950 text-red-600">
              <h2 className="font-semibold text-sm">Overdue</h2>
              <span className="text-xs text-ink-500 dark:text-ink-400">
                {agenda.overdue.length} item{agenda.overdue.length === 1 ? '' : 's'}, oldest first
              </span>
            </header>
            <ul className="divide-y divide-ink-100 dark:divide-ink-800">
              {agenda.overdue.map((item) => (
                <FollowUpRowItem
                  key={item.id}
                  item={item}
                  todayYmd={todayYmd}
                  late={daysLate(item.due_date, todayYmd)}
                  myId={myId}
                  teammates={teammates}
                  withPeople={withPeople}
                  showOwner={withPeople && !showingMine}
                  lockedFor={lockedFor(item)}
                />
              ))}
            </ul>
          </section>
        )}
        {agenda.days.map((bucket) => (
          <section key={bucket.ymd} id={`day-${bucket.ymd}`} className="card !p-0 overflow-hidden scroll-under-tall-top-bar">
            <header
              className={[
                'flex items-baseline justify-between px-4 py-2 border-b border-ink-100 dark:border-ink-800 bg-ink-50 dark:bg-ink-950',
                bucket.ymd === todayYmd ? 'text-accent' : 'text-ink-800 dark:text-ink-100',
              ].join(' ')}
            >
              <h2 className="font-semibold text-sm">{formatDayLabel(parseYmd(bucket.ymd), today)}</h2>
              <span className="text-xs text-ink-500 dark:text-ink-400">
                {bucket.items.length} item{bucket.items.length === 1 ? '' : 's'}
              </span>
            </header>
            <ul className="divide-y divide-ink-100 dark:divide-ink-800">
              {bucket.items.map((item) => (
                <FollowUpRowItem
                  key={item.id}
                  item={item}
                  todayYmd={todayYmd}
                  myId={myId}
                  teammates={teammates}
                  withPeople={withPeople}
                  showOwner={withPeople && !showingMine}
                  lockedFor={lockedFor(item)}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

// One month, with a dot on each day that has an open follow-up: red when that
// day is past, blue otherwise. Tapping a day with a dot scrolls to it.
function MonthDots({
  cursorYmd,
  todayYmd,
  rows,
  onShift,
}: {
  cursorYmd: string;
  todayYmd: string;
  rows: CalendarFollowUp[];
  onShift: (months: number) => void;
}) {
  const cells = useMemo(() => monthCells(cursorYmd), [cursorYmd]);
  const dotted = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) if (r.status !== 'done') set.add(r.due_date);
    return set;
  }, [rows]);
  const title = parseYmd(cursorYmd).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  function go(ymd: string) {
    const id = ymd < todayYmd ? 'day-overdue' : `day-${ymd}`;
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <button
          type="button"
          aria-label="Previous month"
          className="rounded-md px-2 py-1 text-ink-500 dark:text-ink-400 hover:bg-ink-100 dark:hover:bg-ink-800"
          onClick={() => onShift(-1)}
        >
          ‹
        </button>
        <span className="text-xs font-medium text-ink-600 dark:text-ink-300">{title}</span>
        <button
          type="button"
          aria-label="Next month"
          className="rounded-md px-2 py-1 text-ink-500 dark:text-ink-400 hover:bg-ink-100 dark:hover:bg-ink-800"
          onClick={() => onShift(1)}
        >
          ›
        </button>
      </div>
      <div className="grid grid-cols-7 gap-y-0.5 text-center text-xs" aria-label="Month, with a dot on each day that has a follow-up">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <span key={i} className="text-[10px] text-ink-400 dark:text-ink-500">{d}</span>
        ))}
        {cells.map((c) => {
          const has = dotted.has(c.ymd);
          const isToday = c.ymd === todayYmd;
          const cls = [
            'relative mx-auto flex h-7 w-7 items-center justify-center rounded-full',
            c.inMonth ? '' : 'text-ink-300 dark:text-ink-600',
            isToday ? 'bg-accent/10 text-accent font-semibold' : '',
          ].join(' ');
          const dot = has ? (
            <i
              aria-hidden="true"
              className={[
                'absolute bottom-0.5 h-1 w-1 rounded-full',
                c.ymd < todayYmd ? 'bg-red-600' : 'bg-accent',
              ].join(' ')}
            />
          ) : null;
          return has ? (
            <button
              key={c.ymd}
              type="button"
              className={cls}
              aria-label={`${parseYmd(c.ymd).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}, has follow-ups`}
              onClick={() => go(c.ymd)}
            >
              {c.day}
              {dot}
            </button>
          ) : (
            <span key={c.ymd} className={cls}>
              {c.day}
            </span>
          );
        })}
      </div>
    </div>
  );
}

const ROW_BTN =
  'text-xs rounded-md px-2 py-1 border bg-white dark:bg-ink-900 border-ink-200 dark:border-ink-700 aria-disabled:opacity-40';

// `late` is set for a row in the Overdue section: the days since it was due.
function FollowUpRowItem({
  todayYmd,
  item,
  late,
  myId,
  teammates,
  withPeople,
  showOwner,
  lockedFor,
}: {
  todayYmd: string;
  item: CalendarFollowUp;
  late?: number;
  myId: string | null;
  teammates: Teammate[];
  withPeople: boolean;
  // Under Everyone each row says whose it is.
  showOwner: boolean;
  // Card #6. The other charity the rep is locked in for at this sponsor:
  // Call asks first. Null when they are free.
  lockedFor: string | null;
}) {
  const update = useUpdateFollowUp();
  const createNote = useCreateNote();
  const [laterOpen, setLaterOpen] = useState(false);
  const sponsor = displayName(item.customer);
  const isDone = item.status === 'done';
  const at = timeLabel(item.due_time);

  const people = item.customer.customer_contacts ?? [];
  const person = item.contact_id ? people.find((p) => p.id === item.contact_id) ?? null : null;
  const primary = primaryContact(item.customer);
  // Call rings the person's own line when there is one, else the sponsor's
  // front door. With no person on the follow-up, the primary person stands in.
  const phone =
    (person ?? primary)?.phone?.trim() ||
    item.customer.website_phone?.trim() ||
    item.customer.filing_phone?.trim() ||
    null;
  const emailTo = person ? (person.email?.trim() ? person : null) : primary?.email?.trim() ? primary : null;

  // Close the Later box when the row changes under it (moved, handed over).
  useEffect(() => {
    setLaterOpen(false);
  }, [item.due_date, item.due_time, item.assigned_to]);

  return (
    <li className="px-4 py-3">
      <div className="min-w-0">
        <div className="flex items-baseline gap-2 min-w-0">
          <Link to={`/contact/${item.customer.id}`} className="min-w-0 truncate text-sm font-medium hover:text-accent">
            {person ? personName(person) : sponsor}
            {person?.title && (
              <span className="font-normal text-xs text-ink-500 dark:text-ink-400"> · {person.title}</span>
            )}
            {!person && withPeople && (
              <span className="font-normal text-xs text-ink-500 dark:text-ink-400"> · no person yet</span>
            )}
          </Link>
          {showOwner && item.assigned_to !== myId && (
            <span className="ml-auto shrink-0 rounded-full bg-ink-100 dark:bg-ink-800 px-2 py-0.5 text-[11px] text-ink-600 dark:text-ink-300">
              {ownerLabel(item.assigned_to ?? null, myId, teammates)}
            </span>
          )}
        </div>
        {(person || late !== undefined) && (
          <div className="text-xs truncate text-ink-500 dark:text-ink-400">
            {person && sponsor}
            {person && late !== undefined && ' · '}
            {late !== undefined && (
              <>
                Due {formatDueDate(parseYmd(item.due_date))}
                {at && `, ${at}`} ·{' '}
                <span className="text-red-600 font-medium">{lateLabel(late)}</span>
              </>
            )}
          </div>
        )}
        <div className="text-sm text-ink-700 dark:text-ink-200">
          {at && late === undefined && <span className="font-medium">{at} · </span>}
          {item.reason ?? 'Follow up'}
          {isDone && <span className="text-xs text-ink-500 dark:text-ink-400"> - done</span>}
        </div>
      </div>

      {item.google_meeting_id && <MeetingActions id={item.google_meeting_id} charity={item.charity_id} done={isDone} />}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {!isDone && (
          <>
            <CallButton
              className={ROW_BTN}
              charityId={item.charity_id}
              customerId={item.customer_id}
              contactId={(person ?? primary)?.id ?? null}
              phone={phone}
              who={person ? personName(person) : sponsor}
              lockedFor={lockedFor}
              noPhoneTitle="No phone number on record"
              onDialerNote={() => {
                // Same as Call on the Contact page: note the call without
                // holding up the dialer.
                createNote.mutate({
                  charity_id: item.charity_id,
                  customer_id: item.customer_id,
                  kind: 'call',
                  body: 'Initiated call',
                  ...(withPeople && (person ?? primary) ? { contact_id: (person ?? primary)!.id } : {}),
                });
              }}
            />
            <TalkButton
              className={ROW_BTN}
              charityId={item.charity_id}
              customerId={item.customer_id}
              contactId={(person ?? primary)?.id ?? null}
              phone={phone}
              who={person ? personName(person) : sponsor}
              lockedFor={lockedFor}
            />
            {emailTo ? (
              <Link className={ROW_BTN} to={`/contact/${item.customer.id}?compose=${emailTo.id}`}>
                Email
              </Link>
            ) : (
              <span
                className={ROW_BTN}
                aria-disabled="true"
                title="No email address on record"
              >
                Email
              </span>
            )}
            {!item.google_meeting_id && <button
              type="button"
              className={ROW_BTN}
              aria-expanded={laterOpen}
              onClick={() => setLaterOpen((v) => !v)}
            >
              Later {laterOpen ? '▴' : '▾'}
            </button>}
            <button
              type="button"
              className="ml-auto text-xs bg-accent text-white rounded-md px-3 py-1"
              onClick={() => update.mutate({ id: item.id, status: 'done' })}
              disabled={update.isPending}
            >
              Done
            </button>
          </>
        )}
        {isDone && (
          <button
            type="button"
            className={ROW_BTN}
            onClick={() => update.mutate({ id: item.id, status: 'open' })}
            disabled={update.isPending}
          >
            Reopen
          </button>
        )}
      </div>

      {!item.google_meeting_id && laterOpen && !isDone && (
        <LaterBox
          todayYmd={todayYmd}
          dueDate={item.due_date}
          dueTime={item.due_time}
          assignedTo={item.assigned_to ?? null}
          myId={myId}
          teammates={teammates}
          withPeople={withPeople}
          busy={update.isPending}
          // A moved follow-up is an open one with a new date.
          onMove={(ymd) => update.mutate({ id: item.id, due_date: ymd, status: 'open' })}
          onTime={(time) => update.mutate({ id: item.id, due_time: time })}
          onHandOver={(userId) => update.mutate({ id: item.id, assigned_to: userId })}
        />
      )}
      {update.error && <p className="mt-1 text-xs text-red-600">{(update.error as Error).message}</p>}
    </li>
  );
}

function addDays(d: Date, n: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + n);
  return out;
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
