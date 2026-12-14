import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { teammatePickerName } from '@/lib/relationships';
import { activityFilters, activityQuery, pickedRep, standingChoice } from '@/lib/timeline';
import { useInbox } from '@/state/inbox';
import { useIsCharityAdmin } from '@/state/profile';
import { CoverageLine, type Coverage } from './Coverage';
import { checkReview, historyLink, reviewList, type Review } from './review';

const PAGE = 10;
const muted = 'text-sm text-ink-600 dark:text-ink-300';

export function SharedReview({ charity, coverage }: { charity: string; coverage: Coverage }) {
  const isAdmin = useIsCharityAdmin(charity);
  const { user, team, mates, name, ownership, data } = coverage;
  const [params, setParams] = useSearchParams();
  const asked = activityFilters(params);
  const who = { userId: user, isAdmin, mates: mates.map((m) => m.user_id) };
  const rep = standingChoice(asked.rep === user ? 'me' : asked.rep, who);
  const repId = pickedRep(rep, who);
  const outcome = asked.outcome === 'unanswered' ? 'all' : asked.outcome;
  const [shown, setShown] = useState(PAGE);
  const inbox = useInbox(charity, user);
  const { texts, emails, mail } = inbox;
  const sources = [
    { name: 'texts', query: texts }, { name: 'email delivery', query: emails }, { name: 'saved mail', query: mail },
    { name: 'assignments', query: ownership },
  ];
  const unavailable = sources.filter(({ query }) => query.isError || query.isPaused).map((s) => s.name);
  if (data) unavailable.push(...data.missing);
  if (team.isError || team.isPaused) unavailable.push('teammate names');
  const loading = sources.some(({ query }) => query.isLoading);
  const cut = sources.some(({ query }) => query.data?.cut);
  const rows = useMemo(() => reviewList({
    texts: texts.isSuccess ? texts.data.rows : [],
    emails: emails.isSuccess ? emails.data.rows : [],
    mail: mail.isSuccess ? mail.data.rows : [],
  }, repId, data).filter((r) => outcome === 'all' || r.outcome === outcome),
  [texts.isSuccess, texts.data, emails.isSuccess, emails.data, mail.isSuccess, mail.data,
    repId, data, outcome]);
  const navigate = useNavigate();
  const cache = useQueryClient();
  const [checking, setChecking] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const repPicker = useRef<HTMLSelectElement>(null);
  const opened = useRef<HTMLAnchorElement | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    // The clicked link can disappear during the recheck. Keep keyboard users
    // at the explanation unless they have already moved to another control.
    if (notice && (document.activeElement === document.body || document.activeElement === opened.current)) {
      noticeRef.current?.focus();
    }
  }, [notice]);
  // A late response cannot open a sponsor after leaving or changing scope.
  const request = useRef(0);
  useEffect(() => {
    setChecking(null);
    setNotice('');
    setShown(PAGE);
    return () => { request.current++; };
  }, [repId, outcome]);

  function filter(change: { rep?: string; outcome?: Review['outcome'] | 'all' }) {
    setParams(new URLSearchParams(activityQuery({ rep, outcome, ...change }, params)), { replace: true });
  }

  async function review(row: Review) {
    const token = ++request.current;
    setChecking(row.key);
    setNotice('');
    const latest = await checkReview(row, inbox, repId, ownership);
    if (request.current !== token) return;
    setChecking(null);
    if (latest !== 'current') {
      setNotice({
        unavailable: 'Couldn’t confirm the conversation or its assignments. Check your connection and try again.',
        coverage: 'This text no longer matches the selected rep. Check Everyone for current coverage.',
        changed: 'This conversation changed. Check the updated list before responding.',
      }[latest]);
      return;
    }
    // A previous visit may have left older History in the cache.
    const key = row.source === 'mail' ? ['sponsor_mail_saved', 'lines'] :
      [row.source === 'texts' ? 'texts' : 'email_log', 'customer'];
    void cache.invalidateQueries({ queryKey: [...key, row.customerId] });
    if (row.source === 'mail') void cache.invalidateQueries({ queryKey: ['sponsor_mail_saved', 'sponsor', row.customerId] });
    navigate(historyLink(row.customerId, row.key));
  }

  return (
    <section className="card space-y-3 [overflow-wrap:anywhere]" aria-labelledby="review-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold" id="review-title">Conversations to review</h2>
        <button type="button" className="btn-ghost" disabled={sources.some(({ query }) => query.isFetching)}
          onClick={() => {
            setNotice('');
            for (const { query } of sources) void query.refetch();
            void team.refetch();
          }}>{unavailable.length ? 'Retry' : 'Refresh'}</button>
      </div>
      <p className={muted}>These are recent events. Check History and agree who will respond, if needed.</p>
      <div className="flex flex-wrap gap-2">
        <select ref={repPicker} aria-label="Whose conversations" className="field min-w-0 flex-1 basis-44" value={rep}
          onChange={(e) => filter({ rep: e.target.value })}>
          <option value="all">Everyone</option>
          <option value="me">Me</option>
          {isAdmin && mates.filter((m) => m.user_id !== user).map((m) =>
            <option key={m.user_id} value={m.user_id}>{teammatePickerName(m)}</option>)}
        </select>
        <select aria-label="Review outcome" className="field min-w-0 flex-1 basis-44" value={outcome}
          onChange={(e) => filter({ outcome: e.target.value as typeof outcome })}>
          <option value="all">All conversations</option>
          <option value="answered">Replies</option>
          <option value="undelivered">Delivery problems</option>
        </select>
      </div>
      {repId && <p className={muted}>Includes shared texts for this rep’s accounts and due follow-ups. The filters apply only to this list.</p>}
      {unavailable.length > 0 && <p role="alert">Couldn’t load {unavailable.join(', ')}. This list may be incomplete.</p>}
      {data?.day === null && <p role="status">Charity date unavailable. Due follow-ups can’t be used for the rep filter.</p>}
      {cut && <p role="status">A source reached its limit of 1,000 records. Some conversations may be missing.</p>}
      {notice && <p role="status" tabIndex={-1} ref={noticeRef}>{notice}</p>}
      {loading ? <p role="status">Loading conversations…</p> : !rows.length && !unavailable.length && !cut ?
        <p className={muted}>No conversations to review in this view.</p> : null}
      {!loading && !rows.length && (repId || outcome !== 'all') && (
        <button type="button" className="btn-ghost" onClick={() => {
          filter({ rep: 'all', outcome: 'all' });
          repPicker.current?.focus();
        }}>
          Show all conversations for everyone
        </button>
      )}
      <ul className="divide-y divide-ink-100 dark:divide-ink-800">
        {rows.slice(0, shown).map((row) => {
          const savedBy = row.repId === user ? 'you' : (row.repId && coverage.names.get(row.repId)) || 'a teammate';
          const credit = row.outcome === 'undelivered' ? 'Sender · ' + name(row.repId) :
            row.source === 'mail' ? 'From sponsor · Saved by ' + savedBy : 'From sponsor · Shared line';
          return (
            <li key={row.key}>
              <Link className="block space-y-1 py-3 hover:underline" to={historyLink(row.customerId, row.key)}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  if (!checking) {
                    opened.current = e.currentTarget;
                    void review(row);
                  }
                }}>
                <div className="flex flex-wrap justify-between gap-x-2">
                  <span className="font-medium text-accent">{row.sponsor}</span>
                  <time className="text-xs" dateTime={row.at}>{new Date(row.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</time>
                </div>
                <div className={muted}>
                  <span className={row.outcome === 'undelivered' ? 'font-medium text-red-700 dark:text-red-400' : 'font-medium'}>{row.label}</span>
                </div>
                <p className={muted}>{credit}</p>
                {row.text && <p className="line-clamp-2 text-sm">{row.text}</p>}
                <CoverageLine coverage={coverage} customer={row.customerId} contact={row.contactId} />
                <p className={muted}>{row.guidance}</p>
                <span className="text-sm text-accent">{checking === row.key ? 'Checking…' : 'Review in History'}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      {rows.length > shown && <button type="button" className="btn-ghost" onClick={() => setShown(shown + PAGE)}>
        Show {Math.min(PAGE, rows.length - shown)} more
      </button>}
    </section>
  );
}
