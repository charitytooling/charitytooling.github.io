import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Link, useLocation, useNavigationType } from 'react-router-dom';
import { setStartToday, startPage } from '@/lib/startPage';
import { useAuth } from '@/auth/AuthProvider';
import { timeLabel } from '@/lib/followUpTime';
import { dueLabel, parseYmd, shortDate } from '@/lib/relationships';
import { useCharityDate } from '@/state/followUpDay';
import { type DayItem } from '@/lib/today';
import {
  groups, openToday, restoreLink, resumeToday, returnRow, sponsorPath, todaySections,
  type Group, type Limits, type Scope,
} from '@/lib/todayResume';
import { useActiveCharity } from '@/state/activeCharity';
import { useMyCharities } from '@/state/charities';
import { formatCents } from '@/state/donations';
import { useTeammates } from '@/state/relationships';
import { Prepared } from '@/routes/Prepared';
import { useToday } from '@/state/today';

const muted = 'text-sm text-ink-600 dark:text-ink-300';
const action = 'font-medium text-accent dark:text-blue-300';
type Item = DayItem & { name: string; person: string };
type SponsorLink = (item: Item, conversation?: boolean) => ComponentProps<typeof Link>;

export default function TodayPage() {
  const { user } = useAuth();
  const { key } = useLocation();
  const { activeCharityId } = useActiveCharity();
  const charities = useMyCharities();
  const charity = charities.data?.find((c) => c.id === activeCharityId);
  const team = useTeammates(charity?.id);
  const zone = charity?.default_tz;
  const day = useCharityDate(zone);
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
        : <>
          {!charity.is_sandbox && <Prepared key={[charity.id, user.id, day].join(':')} charity={charity.id} rep={user.id} day={day} zone={zone} />}
          <Agenda key={[key, charity.id, user.id, day, zone].join(':')} charity={charity.id} rep={user.id} day={day} zone={zone} />
        </>}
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
        Start on Today instead of Saved on this device
      </label>
      {failed && <p role="alert" className={muted}>This browser couldn’t save your preference. You can still open Today from Calendar.</p>}
    </div>
  );
}

function Agenda(scope: Scope) {
  const { charity, rep, day, zone } = scope;
  const { key: entry } = useLocation();
  const pop = useNavigationType() === 'POP';
  // As in Ledger, a typed address can share the initial "default" key.
  const [visit] = useState(() => pop && typeof window !== 'undefined' && window.history.state?.idx != null
    ? resumeToday(scope, entry) : null);
  const [limits, setLimits] = useState<Limits>(() => visit?.limits ?? {});
  const target = useRef<HTMLAnchorElement>(null);
  const restored = useRef(false);
  const query = useToday(charity, rep, day, zone);
  // Today's query can start empty. Focus once after the refreshed rows
  // mount. A later background refresh must never pull the reader back.
  useEffect(() => {
    if (!visit || restored.current || !query.data || query.isFetching || query.isError) return;
    restored.current = true;
    if (target.current) restoreLink(target.current, visit.top);
  }, [visit, query.data, query.isFetching, query.isError]);
  if (query.isPending) return <p role="status">Loading your day…</p>;
  if (query.isError) return (
    <div className="card" role="alert">
      Couldn’t load your day. <button className="btn-ghost" onClick={() => query.refetch()}>Try again</button>
    </div>
  );
  const { rows, unavailable, cut } = query.data;
  const partial = unavailable.length > 0 || cut;
  const sections = todaySections(rows);
  const anchor = visit && returnRow(visit, rows);
  // Next can reach a page the rep hasn't expanded yet. Keep that page
  // open on subsequent visits too, even if they open a different section.
  const shown = { ...limits };
  if (anchor) {
    const section = sections.find(s => s.group === anchor.group);
    const index = section?.rows.indexOf(anchor) ?? -1;
    let limit = limits[anchor.group] ?? 5;
    while (index >= limit) limit += 10;
    shown[anchor.group] = limit;
  }
  const secondary = !!(anchor?.task && anchor.events.length && visit?.conversation &&
    anchor.key === visit.order[visit.index].key);
  const link: SponsorLink = (item, conversation = false) => ({
    to: sponsorPath(item, conversation),
    state: { today: entry },
    ref: item === anchor && conversation === secondary ? target : undefined,
    onClick: (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      openToday(scope, entry, sections.flatMap(s => s.rows), item, shown,
        event.currentTarget.getBoundingClientRect().top, conversation);
    },
  });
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
          <p className={muted}>Your upcoming follow-ups are in Calendar. You can also find a sponsor in Saved.</p>
          <Link to="/ledger" className="btn-ghost">Open Saved</Link>
        </div>
      )}
      {sections.length > 1 && rows.length > 5 && (
        <nav aria-label="Jump to a section of Today" className="flex flex-wrap gap-2">
          {sections.map(({ group, rows }) => (
            <button key={group} type="button" aria-controls={'today-' + group}
              className={action + ' min-h-11 rounded-xl border border-ink-200 px-3 text-sm dark:border-ink-700'}
              onClick={() => {
                const heading = document.getElementById('today-' + group);
                heading?.focus({ preventScroll: true });
                heading?.scrollIntoView({ block: 'start' });
              }}>
              {groups[group]} <span className={muted}>({rows.length})</span>
            </button>
          ))}
        </nav>
      )}
      {sections.map(({ group, rows: list }) => {
        const limit = shown[group] ?? 5;
        return <Section key={group} group={group} rows={list} day={day} zone={zone} link={link}
          limit={limit} showMore={() => setLimits({ ...shown, [group]: limit + 10 })} />;
      })}
      <p className={muted}>
        Calls and messages cover the last 30 days. Email replies come from conversations you saved.
        Shared calls and texts appear for accounts you hold or alongside your assigned follow-ups.
      </p>
    </>
  );
}

function Section({ group, rows, day, zone, link, limit, showMore }: {
  group: Group; rows: Item[]; day: string; zone: string; link: SponsorLink; limit: number; showMore: () => void;
}) {
  const list = useRef<HTMLUListElement>(null);
  const firstNew = useRef<number | null>(null);
  useEffect(() => {
    if (firstNew.current === null) return;
    const added = list.current?.children[firstNew.current]?.querySelector('a');
    firstNew.current = null;
    if (added) restoreLink(added, 0);
  }, [limit]);
  return (
    <section className="card !p-0" aria-label={groups[group]}>
      <header className="px-4 py-3 border-b border-ink-100 dark:border-ink-800">
        <h2 id={'today-' + group} tabIndex={-1} className="scroll-under-tall-top-bar font-semibold flex items-baseline justify-between gap-2">
          <span className={group === 'overdue' ? 'text-red-700 dark:text-red-400' : ''}>{groups[group]}</span>
          <span className={muted}>{rows.length}</span>
        </h2>
        {group === 'review' && <p className={muted}>Check History for a later response before reaching out.</p>}
        {group === 'suggestions' && <p className={muted}>You marked these sponsors Fit. There’s no recorded outreach or scheduled follow-up.</p>}
      </header>
      <ul ref={list} className="divide-y divide-ink-100 dark:divide-ink-800">
        {rows.slice(0, limit).map((item) => <Row key={item.key} item={item} day={day} zone={zone} link={link} />)}
      </ul>
      {rows.length > limit && (
        <button className={action + ' px-4 min-h-11 text-sm'} onClick={() => {
          firstNew.current = limit;
          showMore();
        }}>
          Show more ({rows.length - limit} left)
        </button>
      )}
    </section>
  );
}

function Row({ item, day, zone, link }: { item: Item; day: string; zone: string; link: SponsorLink }) {
  const { task, gift, meeting } = item;
  const label = gift ? 'Review donations' : task ? 'Open follow-ups' : item.group === 'review' ? 'Read conversation' : 'Review sponsor';
  const time = timeLabel(task?.due_time);
  return (
    <li className="px-4 py-3 text-sm">
      <Link className="block space-y-1" {...link(item)}>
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
        <Link className={'inline-flex items-center min-h-11 ' + action} {...link(item, true)}>
          Read conversation →
        </Link>
      )}
      {meeting && <a href={meeting.meet_url} target="_blank" rel="noopener noreferrer"
        className="btn-primary mt-2 min-h-11">Join Meet ↗</a>}
    </li>
  );
}
