import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { setStartToday, startPage } from '@/lib/startPage';
import { useAuth } from '@/auth/AuthProvider';
import { byDayThenTime, timeLabel } from '@/lib/followUpTime';
import { dueLabel, parseYmd, shortDate } from '@/lib/relationships';
import { charityDay, type DayItem } from '@/lib/today';
import { useActiveCharity } from '@/state/activeCharity';
import { useMyCharities } from '@/state/charities';
import { formatCents } from '@/state/donations';
import { useTeammates } from '@/state/relationships';
import { useToday } from '@/state/today';

const muted = 'text-sm text-ink-600 dark:text-ink-300';
const action = 'font-medium text-accent dark:text-blue-300';
const groups = {
  schedule: 'Due today',
  overdue: 'Overdue',
  review: 'Conversations to review',
  receipts: 'Receipts not sent',
  suggestions: 'Possible first contacts',
};
type Group = keyof typeof groups;
type Item = DayItem & { name: string; person: string };

export default function TodayPage() {
  const { user } = useAuth();
  const { activeCharityId } = useActiveCharity();
  const charities = useMyCharities();
  const charity = charities.data?.find((c) => c.id === activeCharityId);
  const team = useTeammates(charity?.id);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = window.setInterval(tick, 30000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  const zone = charity?.default_tz;
  const day = zone && charityDay(now, zone);
  const member = user && team.data?.some((m) => m.user_id === user.id);

  return (
    <div className="mx-auto max-w-3xl px-4 py-4 space-y-4 [overflow-wrap:anywhere]">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Today</h1>
          {day && <p className={muted}>
            {parseYmd(day).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
            {' · '}{zone}
          </p>}
        </div>
        {member && <Link to="/settings?setup=1" className={action + ' inline-flex min-h-11 items-center text-sm'}>Getting started</Link>}
      </header>
      {charities.isLoading || team.isLoading ? <p role="status">Checking access…</p>
        : charities.isError || team.isError ? <p role="alert" className="card">Couldn’t check your charity access. Try opening Today again.</p>
        : !charity ? <p className="card">Choose a charity to see your day.</p>
        : !user || !member ? <p className="card">Today is for active members of this charity.</p>
        : !zone || !day ? <p className="card">Ask an admin to check this charity’s time zone.</p>
        : <Agenda key={[charity.id, user.id, day].join(':')} charity={charity.id} rep={user.id} day={day} zone={zone} />}
      {user && member && <StartChoice key={user.id} user={user.id} />}
    </div>
  );
}

function StartChoice({ user }: { user: string }) {
  const [enabled, setEnabled] = useState(() => startPage(user) === '/today');
  const [failed, setFailed] = useState(false);
  return (
    <div className="border-t border-ink-200 pt-2 dark:border-ink-800">
      <label className="flex min-h-11 items-center gap-3 text-sm cursor-pointer">
        <input type="checkbox" checked={enabled} className="h-5 w-5 shrink-0" onChange={(e) => {
          const next = e.currentTarget.checked;
          const saved = setStartToday(user, next);
          setFailed(!saved);
          if (saved) setEnabled(next);
        }} />
        Start on Today instead of Ledger on this device
      </label>
      {failed && <p role="alert" className={muted}>This browser couldn’t save your preference. You can still open Today from Calendar.</p>}
    </div>
  );
}

function Agenda({ charity, rep, day, zone }: { charity: string; rep: string; day: string; zone: string }) {
  const query = useToday(charity, rep, day, zone);
  if (query.isPending) return <p role="status">Loading your day…</p>;
  if (query.isError) return (
    <div className="card" role="alert">
      Couldn’t load your day. <button className="btn-ghost" onClick={() => query.refetch()}>Try again</button>
    </div>
  );
  const { rows, unavailable, cut } = query.data;
  const partial = unavailable.length > 0 || cut;
  return (
    <>
      {partial && (
        <div className="card space-y-2 text-sm" role="status">
          {unavailable.length > 0 && <p>Couldn’t load {unavailable.join(', ')}. Your list may be incomplete.</p>}
          {cut && <p>One or more lists reached 1,000 records. Some work may be missing.</p>}
          <button className="btn-ghost" disabled={query.isFetching} onClick={() => query.refetch()}>Refresh</button>
        </div>
      )}
      {!rows.length && !partial && (
        <div className="card space-y-2">
          <h2 className="font-semibold">Nothing on your list today.</h2>
          <p className={muted}>Your upcoming follow-ups are in Calendar. You can also find a sponsor in the Ledger.</p>
          <Link to="/ledger" className="btn-ghost">Open Ledger</Link>
        </div>
      )}
      {(Object.keys(groups) as Group[]).map((group) => {
        const list = rows.filter((item) => item.group === group);
        if (!list.length) return null;
        if (group === 'schedule' || group === 'overdue') list.sort((a, b) => byDayThenTime(a.task!, b.task!));
        if (group === 'review') list.sort((a, b) => b.events[0].at - a.events[0].at);
        return <Section key={group} group={group} rows={list} day={day} zone={zone} />;
      })}
      <p className={muted}>
        Calls and messages cover the last 30 days. Email replies come from conversations you saved.
        Shared calls and texts appear for accounts you hold or alongside your assigned follow-ups.
      </p>
    </>
  );
}

function Section({ group, rows, day, zone }: { group: Group; rows: Item[]; day: string; zone: string }) {
  const [limit, setLimit] = useState(5);
  return (
    <section className="card !p-0" aria-label={groups[group]}>
      <header className="px-4 py-3 border-b border-ink-100 dark:border-ink-800">
        <h2 className="font-semibold flex items-baseline justify-between gap-2">
          <span className={group === 'overdue' ? 'text-red-700 dark:text-red-400' : ''}>{groups[group]}</span>
          <span className={muted}>{rows.length}</span>
        </h2>
        {group === 'review' && <p className={muted}>Check History for a later response before reaching out.</p>}
        {group === 'suggestions' && <p className={muted}>You marked these sponsors Fit. There’s no recorded outreach or scheduled follow-up.</p>}
      </header>
      <ul className="divide-y divide-ink-100 dark:divide-ink-800">
        {rows.slice(0, limit).map((item) => <Row key={item.key} item={item} day={day} zone={zone} />)}
      </ul>
      {rows.length > limit && (
        <button className={action + ' px-4 min-h-11 text-sm'} onClick={() => setLimit(limit + 10)}>
          Show more ({rows.length - limit} left)
        </button>
      )}
    </section>
  );
}

function Row({ item, day, zone }: { item: Item; day: string; zone: string }) {
  const { task, gift, meeting } = item;
  const to = '/contact/' + item.customerId + (task || gift ? '?details=1' : '');
  const label = gift ? 'Review donations' : task ? 'Open follow-ups' : item.group === 'review' ? 'Read conversation' : 'Review sponsor';
  const time = timeLabel(task?.due_time);
  return (
    <li className="px-4 py-3 text-sm">
      <Link className="block space-y-1" to={to}>
        <p className="font-semibold">{item.name}{item.person && <span className="font-normal"> · {item.person}</span>}</p>
        {task && <p>
          {task.due_date < day && <span>{shortDate(task.due_date, day)} · {dueLabel(task.due_date, day).text} · </span>}
          {time && <strong>{time} · </strong>}{task.reason?.trim() || 'Follow up'}
          {meeting && ' · ' + meeting.minutes + ' min'}
        </p>}
        {gift && <p>{formatCents(gift.amount_cents, gift.currency)} · {shortDate(gift.received_date, day)}</p>}
        {item.events.slice(0, 3).map((event, index) => (
          <p className={muted} key={index}>
            {event.label} · {new Date(event.at).toLocaleString(undefined, {
              month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: zone,
            })}
          </p>
        ))}
        {item.events.length > 3 && <p className={muted}>And {item.events.length - 3} more in History</p>}
        <span className={'inline-block ' + action}>{label} <span aria-hidden="true">→</span></span>
      </Link>
      {task && item.events.length > 0 && (
        <Link className={'inline-flex items-center min-h-11 ' + action} to={'/contact/' + item.customerId}>
          Read conversation →
        </Link>
      )}
      {meeting && <a href={meeting.meet_url} target="_blank" rel="noopener noreferrer"
        className="btn-primary mt-2 min-h-11">Join Meet ↗</a>}
    </li>
  );
}
