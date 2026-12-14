import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { teammatePickerName } from '@/lib/relationships';
import {
  ACTIVITY_RANGES,
  OUTCOME_LABEL,
  ANSWERED_EXPLANATION,
  activityFilters,
  activityQuery,
  byDay,
  chipsFor,
  coreTimeline,
  followOns,
  forRep,
  hasOutcome,
  inChip,
  mergeTimeline,
  pickedRep,
  standingChoice,
  type ActivityFilters,
  type ActivityOutcome,
  type NoteDetail,
  type TimelineChip,
  type TimelineItem,
  type TimelineScope,
  type TimelineTone,
} from '@/lib/timeline';
import { rememberCharity, useActiveCharity } from '@/state/activeCharity';
import { useMyCharities } from '@/state/charities';
import type { NoteRow } from '@/state/notes';
import { useActiveCall, usePhoneTables } from '@/state/phone';
import { useIsCharityAdmin, useMyMemberships, useProfile } from '@/state/profile';
import { useTeammates } from '@/state/relationships';
import { ACTIVITY_LIMIT, useCharityActivity, useSponsorsById } from '@/state/timeline';
import { MORE_SOURCES } from './contact/timeline/sources';

const PAGE = 100;

// The charity's Activity: every call, email and note with every sponsor,
// newest first, for the last week, month or three months. Any member of the
// charity may open it, since any member may already read every sponsor's
// History. Picking out one teammate's lines is for the charity's admins.
export function ActivityPage() {
  const { activeCharityId } = useActiveCharity();
  const { data: charities } = useMyCharities();
  const name = charities?.find((c) => c.id === activeCharityId)?.name ?? null;

  // A link from a page about one charity names it (`charity=`), because this
  // page shows the charity in the top bar and that may be another one. Where
  // the reader has the named charity, the top bar is moved to it the way
  // picking it there does: remember it and start the app again. Not while a
  // call is going, which a fresh start would cut. Either way the name comes
  // out of the address, so a charity picked in the top bar afterwards stays.
  const [params, setParams] = useSearchParams();
  const asked = params.get('charity');
  const theirs = asked && asked !== activeCharityId ? charities?.find((c) => c.id === asked) ?? null : null;
  const theirId = theirs?.id ?? null;
  const activeCall = useActiveCall();
  const callGoing = !!activeCall && !activeCall.over;
  const [stays, setStays] = useState(false);
  useEffect(() => {
    if (!asked || !charities) return;
    const drop = () => {
      const next = new URLSearchParams(params);
      next.delete('charity');
      setParams(next, { replace: true });
    };
    // Already there, or not a charity this reader has: nothing to move to.
    if (!theirId) return drop();
    if (callGoing) return;
    if (rememberCharity(theirId)) {
      drop();
      window.location.reload();
    } else {
      setStays(true);
    }
  }, [asked, charities, theirId, callGoing, params, setParams]);

  if (theirs) {
    return (
      <div className="space-y-4">
        <header className="card space-y-1">
          <h1 className="text-xl font-semibold">Activity</h1>
        </header>
        {callGoing || stays ? (
          <p className="card text-sm text-ink-700 dark:text-ink-200" role="status">
            This link is for {theirs.name}, not the charity in the top bar.{' '}
            {callGoing ? 'It opens when the call is over.' : 'Pick it in the top bar to see it.'}
          </p>
        ) : (
          <p className="card text-sm text-ink-400 dark:text-ink-500">Loading...</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <header className="card space-y-1">
        <h1 className="text-xl font-semibold">Activity</h1>
        <p className="text-sm text-ink-500 dark:text-ink-400">
          Calls, emails, texts and notes{name ? ` at ${name}` : ''}, newest first. Open a sponsor to see the full History.
        </p>
      </header>
      {activeCharityId ? (
        // A different charity starts again at the top of its own list. The
        // filters are the address's, so they stay; a teammate who is not in
        // the new charity shows as everyone.
        <ActivityList key={activeCharityId} charityId={activeCharityId} />
      ) : (
        <p className="card text-sm text-ink-500 dark:text-ink-400">Pick a charity first.</p>
      )}
    </div>
  );
}

const TONE: Record<TimelineTone, string> = {
  good: 'text-green-700 dark:text-green-400',
  bad: 'text-red-600 dark:text-red-400',
  plain: 'text-ink-600 dark:text-ink-300',
};

const CHIP_LOOK = 'rounded-full px-3 py-1 text-xs font-medium border';
const CHIP_ON = 'bg-accent text-white border-accent';
const CHIP_OFF =
  'bg-white dark:bg-ink-900 text-ink-700 dark:text-ink-200 border-ink-200 dark:border-ink-700 hover:bg-ink-50 dark:hover:bg-ink-800';

// Exported for scripts/timeline-check.mjs, which draws it to text.
export function ActivityList({ charityId }: { charityId: string }) {
  const { user } = useAuth();
  const isAdmin = useIsCharityAdmin(charityId);
  const hasPhone = usePhoneTables();
  const teammates = useTeammates(charityId);
  // Whose lines, how far back and which outcome are the address's
  // (#/activity?rep=me&days=30&outcome=unanswered), so another page can link
  // to a filtered view and Back from a sponsor returns to the same one.
  // `rep` is 'all', 'me', or a teammate's id (admins only).
  const [params, setParams] = useSearchParams();
  const asked = activityFilters(params);
  const { days, outcome } = asked;
  // The reader's own id is "me": a link made where nobody knows who will
  // read it (the digest email) names a rep by id, and the picker has no
  // entry for the reader by id.
  const rep = user?.id && asked.rep === user.id ? 'me' : asked.rep;
  const [chip, setChip] = useState<TimelineChip>('all');
  const [shown, setShown] = useState(PAGE);
  // A change of filter takes the place of the address as it was, so Back
  // leaves the page and does not walk through every filter tried.
  const filter = (change: Partial<ActivityFilters>) => {
    setParams(new URLSearchParams(activityQuery({ rep, days, outcome, ...change }, params)), { replace: true });
    setShown(PAGE);
  };

  // From the start of the day, so the question stays the same all day long.
  const since = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (days - 1));
    return d.toISOString();
  }, [days]);

  const activity = useCharityActivity(charityId, since, hasPhone);
  const scope = useMemo<TimelineScope>(() => ({ kind: 'charity', charityId, since, repId: null }), [charityId, since]);
  // A fixed list, so the hooks run in the same order on every draw.
  const more = MORE_SOURCES.map((s) => s.useItems(scope));
  const moreItems = more.map((m) => m.items);

  const all = useMemo(
    () =>
      activity.data
        ? mergeTimeline(
            coreTimeline({ notes: activity.data.notes, calls: activity.data.calls, emails: activity.data.emails, followUps: [] }),
            ...moreItems,
          )
        : [],
    // MORE_SOURCES never changes length, so neither does this list.
    [activity.data, ...moreItems],
  );

  // A text or a saved mail names its sponsor by id alone. Where no note, email
  // or call of the range named that sponsor, its name is asked for.
  const named = activity.data?.sponsors;
  const unnamed = useMemo(
    () => [...new Set(all.map((i) => i.customerId).filter((id): id is string => !!id && !named?.has(id)))],
    [all, named],
  );
  const moreSponsors = useSponsorsById(unnamed);
  const moreNames = moreSponsors.data?.names;

  // Each sponsor's next move, worked out over everyone's lines: a teammate's
  // later call quiets "call again" on mine. An archived sponsor is offered
  // none, as on its own page: followOns is told which sponsors are archived.
  // A sponsor whose record is not in hand (still being read, or not this
  // reader's to read) is offered none either, so a move never shows and then
  // goes once the page learns the sponsor is archived.
  const archivedHere = activity.data?.archived;
  const archivedMore = moreSponsors.data?.archived;
  const next = useMemo(
    () =>
      followOns(all, (id) => {
        if (named?.has(id)) return !!archivedHere?.has(id);
        if (moreNames?.has(id)) return !!archivedMore?.has(id);
        return true;
      }),
    [all, named, archivedHere, moreNames, archivedMore],
  );

  const team = teammates.data ?? [];
  // A teammate picked before the list of them changed falls back to everyone.
  const whose = { userId: user?.id ?? null, isAdmin, mates: team.map((t) => t.user_id) };
  const repId = pickedRep(rep, whose);
  // What the picker shows: the address's choice where it stands, else Everyone.
  const standing = standingChoice(rep, whose);
  // An id in the address that picks out nobody (a rep who has left, a link an
  // admin made and a rep followed) comes out of it, so the address does not
  // name one person over a list of everyone's lines. Not before the page
  // knows who is in the charity and whether the reader is an admin of it.
  const profile = useProfile();
  const memberships = useMyMemberships();
  const known = teammates.isSuccess && profile.isSuccess && memberships.isSuccess;
  useEffect(() => {
    if (!known || standing === asked.rep) return;
    setParams(new URLSearchParams(activityQuery({ rep: standing, days, outcome }, params)), { replace: true });
  }, [known, standing, asked.rep, days, outcome, params, setParams]);
  // The lines listed before a chip is pressed: the picked rep's, of the
  // picked outcome. The chips count these, so they add up to All for what is
  // listed. They used to count the rep's lines before the outcome was
  // applied, and said "All 26" over a list of 10.
  const listed = forRep(all, repId).filter((i) => hasOutcome(i, outcome));
  const chips = chipsFor(listed);
  const active = chips.some((c) => c.chip === chip) ? chip : 'all';
  const filtered = listed.filter((i) => inChip(i, active));
  const visible = filtered.slice(0, shown);
  const restart = () => setShown(PAGE);

  // The lines under a heading for each day, in the order they already have.
  const grouped = byDay(visible);

  const whoOf = (item: TimelineItem): string | null => {
    const mate = team.find((t) => t.user_id === item.repId);
    if (mate?.email) return mate.email.split('@')[0];
    const note = item.source === 'notes' ? (item.detail as NoteDetail<NoteRow>).note : null;
    return note?.author?.email ? note.author.email.split('@')[0] : null;
  };

  return (
    <section className="card space-y-3">
      {/* On a phone the two pickers are full width and a thumb high; from a
          tablet up they are as small as the chips, so all three share a row. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex flex-wrap gap-2" role="group" aria-label="How far back">
          {ACTIVITY_RANGES.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={days === r}
              onClick={() => filter({ days: r })}
              className={[CHIP_LOOK, days === r ? CHIP_ON : CHIP_OFF].join(' ')}
            >
              {r} days
            </button>
          ))}
        </div>
        <div className="grow sm:grow-0">
          <label className="sr-only" htmlFor="activity-rep">
            Whose activity
          </label>
          <select
            id="activity-rep"
            className="field sm:w-auto sm:rounded-lg sm:px-3 sm:py-1.5 sm:text-sm"
            value={standing}
            onChange={(e) => filter({ rep: e.target.value })}
          >
            <option value="all">Everyone</option>
            <option value="me">Me</option>
            {isAdmin &&
              team
                .filter((t) => t.user_id !== user?.id)
                .map((t) => (
                  <option key={t.user_id} value={t.user_id}>
                    {teammatePickerName(t)}
                  </option>
                ))}
          </select>
        </div>
        <div className="grow sm:grow-0">
          <label className="sr-only" htmlFor="activity-outcome">
            Outcome
          </label>
          <select
            id="activity-outcome"
            className="field sm:w-auto sm:rounded-lg sm:px-3 sm:py-1.5 sm:text-sm"
            value={outcome}
            onChange={(e) => filter({ outcome: e.target.value as ActivityOutcome })}
          >
            {(Object.keys(OUTCOME_LABEL) as ActivityOutcome[]).map((o) => (
              <option key={o} value={o}>
                {OUTCOME_LABEL[o]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {outcome === 'answered' && (
        <p className="text-sm text-ink-500 dark:text-ink-400">{ANSWERED_EXPLANATION}</p>
      )}

      {activity.isLoading ? (
        <p className="text-sm text-ink-400 dark:text-ink-500">Loading...</p>
      ) : activity.isError ? (
        <p className="text-sm text-red-600">
          Could not load the activity.{' '}
          <button type="button" className="text-accent underline" onClick={() => activity.refetch()}>
            Retry
          </button>
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Show in Activity">
            {chips.map((c) => (
              <button
                key={c.chip}
                type="button"
                aria-pressed={active === c.chip}
                onClick={() => {
                  setChip(c.chip);
                  restart();
                }}
                className={[CHIP_LOOK, active === c.chip ? CHIP_ON : CHIP_OFF].join(' ')}
              >
                {c.label}{' '}
                <span className={active === c.chip ? 'opacity-80' : 'text-ink-400 dark:text-ink-500'}>{c.count}</span>
              </button>
            ))}
          </div>

          {(activity.data?.cut || more.some((m) => m.cut)) && (
            <p className="text-xs text-amber-700 dark:text-amber-400">
              There is more in these {days} days than is shown: only the newest {ACTIVITY_LIMIT.toLocaleString()} notes,
              emails and calls are read. Pick fewer days to see all of them.
            </p>
          )}

          {filtered.length === 0 ? (
            <p className="text-sm text-ink-500 dark:text-ink-400">
              {all.length === 0 ? `Nothing in the last ${days} days.` : 'Nothing matches these filters.'}
            </p>
          ) : (
            grouped.map((group) => (
              <div key={group.day}>
                <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400 pt-1">
                  {group.day}
                </h2>
                <ul className="divide-y divide-ink-100 dark:divide-ink-800">
                  {group.items.map((item) => {
                    const who = whoOf(item);
                    const sponsor = item.customerId
                      ? named?.get(item.customerId) ?? moreNames?.get(item.customerId) ?? 'A sponsor'
                      : null;
                    const move = item.customerId ? next.get(item.key) ?? null : null;
                    return (
                      <li key={item.key} className="py-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-ink-500 dark:text-ink-400">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="font-medium uppercase tracking-wide">{item.label}</span>
                            {who && (
                              <span className="rounded-full bg-ink-100 dark:bg-ink-800 px-2 py-0.5 text-[11px] normal-case">
                                {who}
                              </span>
                            )}
                            {item.outcome && <span className={`font-medium ${TONE[item.tone]}`}>{item.outcome}</span>}
                          </div>
                          <span>{new Date(item.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</span>
                        </div>
                        {item.customerId && (
                          <Link to={`/contact/${item.customerId}`} className="text-sm font-medium text-accent hover:underline break-words">
                            {sponsor}
                          </Link>
                        )}
                        {item.text && (
                          <p className="text-sm whitespace-pre-wrap break-words line-clamp-2 text-ink-700 dark:text-ink-200">
                            {item.text}
                          </p>
                        )}
                        {move && (
                          // Nothing is called or sent from this list: a slip of
                          // the thumb on a long page should not ring anyone.
                          // "Write again" opens the sponsor's page with the
                          // email window ready; a call or a text opens the page,
                          // where History offers it with its own checks.
                          // A row of its own: where a line has no words under the
                          // sponsor's name, the link would otherwise run on from it.
                          <div className="mt-1">
                            <Link
                              to={
                                move.kind === 'email'
                                  ? `/contact/${item.customerId}?compose=${move.contactId ?? 'primary'}`
                                  : `/contact/${item.customerId}`
                              }
                              className="text-sm text-accent hover:underline"
                            >
                              {move.kind === 'email' ? move.label : `Open to ${move.label.toLowerCase()}`}
                            </Link>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
          {filtered.length > visible.length && (
            <button type="button" className="text-accent text-sm hover:underline" onClick={() => setShown(shown + PAGE)}>
              Show {Math.min(PAGE, filtered.length - visible.length)} more
            </button>
          )}
        </>
      )}
    </section>
  );
}
