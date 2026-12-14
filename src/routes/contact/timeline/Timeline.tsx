import { replyMessageId, replySubject } from '../../../../supabase/functions/_shared/emailReply';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MeetingActions } from '@/components/MeetingActions';
import { askConfirm } from '@/components/ConfirmDialog';
import { releaseTopHold } from '@/lib/scrollToTop';
import { timeLabel } from '@/lib/followUpTime';
import { ownerLabel, personName, shortDate, teammatePickerName, toYmd, type Teammate } from '@/lib/relationships';
import {
  ANSWERED_EXPLANATION,
  agoWords,
  byDay,
  chipsFor,
  coreTimeline,
  emailNoteWords,
  followOns,
  forRep,
  inChip,
  initialsOf,
  inWords,
  isMachineCallNote,
  lastAnswered,
  lastTried,
  markOf,
  mergeTimeline,
  pickedRep,
  sideOf,
  standingChoice,
  type CallDetail,
  type EmailDetail,
  type FollowOn,
  type FollowUpDetail,
  type NoteDetail,
  type TimelineChip,
  type TimelineItem,
  type TimelineMark,
  type TimelineScope,
  type TimelineTone,
} from '@/lib/timeline';
import type { Call } from '@/lib/phone';
import { useDeleteNote, useUpdateNote, type FollowUpRow, type NoteRow } from '@/state/notes';
import { useCustomer } from '@/state/customers';
import { useCustomerEmails, useEmailBody } from '@/state/timeline';
import { CallDetails } from '../CallDetails';
import { MailIcon, MessageIcon, PhoneIcon } from '../ReachOut';
import type { TimelineCtx } from './source';
import type { SavedMailDetail } from './gmailSource';
import { MORE_SOURCES } from './sources';
import { SponsorBriefing } from './SponsorBriefing';

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const PAGE = 100;
// Before the paint in a browser. Where there is no window (the check script
// draws to text) an effect never runs, and React warns of a layout effect.
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;


// A sponsor's History: every call, email, note and follow-up, and whatever
// the newer channels hand over, as one list with the newest first.
//
// What each rep may read is decided where it always was, by the database:
// this only merges what the signed-in rep's own reads brought back.
// A sponsor's lines from every source, newest first: what History lists and
// what "Last tried" and "Last answered" are read from.
type SponsorData = { customerId: string; charityId: string; notes: NoteRow[]; calls: Call[]; followUps: FollowUpRow[] };
function useSponsorItems({ customerId, charityId, notes, calls, followUps }: SponsorData, people?: TimelineCtx['people']) {
  const emails = useCustomerEmails(customerId, notes[0]?.id ?? '');
  const scope = useMemo<TimelineScope>(() => ({ kind: 'sponsor', charityId, customerId }), [charityId, customerId]);
  // A fixed list, so the hooks run in the same order on every draw.
  const more = MORE_SOURCES.map((s) => s.useItems(scope));
  const moreItems = more.map((m) => m.items);

  const items = useMemo(
    () => {
      // Activity embeds these contacts in the log read. Here People already
      // has them, including edits since the last send.
      const customer = people && { id: customerId, customer_contacts: people };
      const sends = (emails.data ?? []).map((email) => ({ ...email, customer }));
      return mergeTimeline(coreTimeline({ notes, calls, emails: sends, followUps }), ...moreItems);
    },
    // MORE_SOURCES never changes length, so neither does this list.
    [notes, calls, emails.data, customerId, people, followUps, ...moreItems],
  );
  return { items, waiting: emails.isLoading, loadingMore: more.some((s) => s.loading) };
}

// When anyone last tried the sponsor, and when the sponsor last answered.
function LastFacts({ items, stacked = false }: { items: TimelineItem[]; stacked?: boolean }) {
  const tried = lastTried(items);
  const answered = lastAnswered(items);
  return (
    // Each label keeps to one line. At a phone's width a long answer used to
    // squeeze "Last answered" onto two lines beside a one-line "Last tried";
    // now the answer is what wraps, under itself.
    <dl className={`flex flex-col gap-x-6 gap-y-0.5 text-xs ${stacked ? '' : 'sm:flex-row sm:flex-wrap'}`}>
      <div className="flex gap-1.5">
        <dt className="shrink-0 whitespace-nowrap text-ink-500 dark:text-ink-400">Last tried</dt>
        <dd className="font-medium">{tried ? `${agoWords(tried.at)} (${inWords(tried)})` : 'nothing on record'}</dd>
      </div>
      <div className="flex gap-1.5">
        <dt className="shrink-0 whitespace-nowrap text-ink-500 dark:text-ink-400">Last answered</dt>
        <dd className="font-medium">{answered ? `${agoWords(answered.at)} (${inWords(answered)})` : 'nothing on record'}</dd>
      </div>
    </dl>
  );
}

// The Ledger keeps its own date. Keep it visible while History loads.
export function LastReached({
  loading,
  lastContactedAt,
  ...data
}: SponsorData & { loading: boolean; lastContactedAt: string | null }) {
  // Share the sponsor page's cached People list so Last tried uses exactly
  // the same folded entries as History.
  const customer = useCustomer(data.customerId);
  const { items, waiting } = useSponsorItems(data, customer.data?.customer_contacts);
  return (
    <div className="space-y-0.5 text-xs">
      {!loading && !waiting && <LastFacts items={items} stacked />}
      <dl className="flex gap-1.5">
        <dt className="shrink-0 text-ink-500 dark:text-ink-400">Last contacted</dt>
        <dd className="font-medium">
          {lastContactedAt ? (
            <time dateTime={lastContactedAt} title={new Date(lastContactedAt).toLocaleString()}>
              {agoWords(lastContactedAt)}
            </time>
          ) : 'no date recorded'}
        </dd>
      </dl>
      <details>
        <summary className="cursor-pointer py-3 text-accent hover:underline">How these dates work</summary>
        <div className="space-y-2 pb-3 text-ink-600 dark:text-ink-300">
          <p>Last tried shows the team’s latest outreach in History, including outgoing texts, receipt emails and logged meetings.</p>
          <p>{ANSWERED_EXPLANATION}</p>
          <p>Last contacted shows the same date as Saved. Calls, emails and logged meetings can update it even without a reply. Texts, receipts and saving Gmail leave it unchanged.</p>
        </div>
      </details>
    </div>
  );
}

// Each saved incoming message can be answered even after newer activity.
// Only a named call or a message without threading data offers a fresh email.
function emailAfterConversation(item: TimelineItem, latest: boolean, ctx: TimelineCtx, customerId: string): FollowOn | undefined {
  if (item.customerId !== customerId || !item.contactId) return;
  const person = ctx.people.find(p => p.id === item.contactId);
  const address = person?.email?.trim().toLowerCase();
  if (!person || !address) return;
  const name = person.first_name?.trim() || personName(person);
  const target = { kind: 'email', contactId: person.id, number: null } as const;
  if (item.source === 'sponsor_mail_messages' && item.direction === 'in') {
    const { line, thread } = item.detail as SavedMailDetail;
    if (thread?.charity_id !== ctx.charityId || thread.customer_id !== customerId ||
        line.from_email?.trim().toLowerCase() !== address ||
        ctx.people.filter(p => p.email?.trim().toLowerCase() === address).length !== 1) return;
    const subject = replySubject(line.subject);
    if (line.direction === 'in' && subject && replyMessageId(line.rfc_message_id)) {
      return { ...target, label: 'Reply by email', reply: { messageId: line.id, subject, email: address } };
    }
  } else if (item.channel !== 'call' || !(item.typed || item.attempt === 'answered')) return;
  if (latest) return { ...target, label: 'Email ' + name };
}

export function SponsorTimeline({
  eventKey,
  customerId,
  charityId,
  notes,
  loading,
  calls,
  followUps,
  userId,
  isAdmin,
  people,
  teammates,
  renderFollowOn,
  renderSummary,
  archived = false,
  startBy = 'all',
  facts = true,
  newestLast = false,
}: {
  eventKey?: string | null;
  customerId: string;
  charityId: string;
  notes: NoteRow[];
  loading: boolean;
  // The sponsor's calls through the app; empty where the app has no phone line.
  calls: Call[];
  followUps: FollowUpRow[];
  userId: string | null;
  isAdmin: boolean;
  people: TimelineCtx['people'];
  teammates: Teammate[];
  // Draws a line's next move (Call again, Write again, Reply), or nothing
  // where the page cannot offer it. The page owns the call button and the
  // composers, so it draws them; which lines offer one is followOns' say.
  renderFollowOn?: (next: FollowOn) => ReactNode;
  // Use all shared History, independent of the channel and rep filters.
  renderSummary?: (answered: TimelineItem | null) => ReactNode;
  // Whether the sponsor is archived: followOns then offers no line a move.
  archived?: boolean;
  // Whose lines the list starts on: 'all', 'me', or a teammate's id.
  startBy?: string;
  // Whether "Last tried" and "Last answered" are drawn over the list. A
  // sponsor's page draws them in its details panel instead (LastReached).
  facts?: boolean;
  // The newest line at the foot, as in a conversation, with "Show earlier" at
  // the top (card #23, carriage 5). Off, the newest line is first.
  newestLast?: boolean;
}) {
  const linePrefix = useId();
  const [chip, setChip] = useState<TimelineChip>('all');
  // Whose lines are listed: 'all', 'me', or a teammate's id (admins only).
  const [by, setBy] = useState<string>(startBy);
  const [shown, setShown] = useState(PAGE);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  // "Show earlier" adds lines above the ones on screen. The page is moved
  // down by as much as it grew, so the line being read stays where it is.
  const heightBefore = useRef<number | null>(null);
  useBeforePaint(() => {
    if (heightBefore.current === null) return;
    const was = heightBefore.current;
    heightBefore.current = null;
    window.scrollBy(0, document.documentElement.scrollHeight - was);
  }, [shown]);

  const { items, waiting, loadingMore } = useSponsorItems({ customerId, charityId, notes, calls, followUps }, people);
  // A shared inbox link can name a line beyond the first page. Focus
  // only that line, once, after the other channels have settled.
  const target = useRef<HTMLLIElement>(null);
  const ready = !loading && !waiting && !loadingMore;
  const found = !!eventKey && items.some((i) => i.key === eventKey);
  useEffect(() => {
    if (!ready || !found || !target.current) return;
    releaseTopHold();
    target.current.focus({ preventScroll: true });
    target.current.scrollIntoView({ block: 'center' });
  }, [eventKey, ready, found]);
  const missing = eventKey && ready && !found ?
    <p role="status" className="text-sm">That event is unavailable in this History.</p> : null;

  const next = useMemo(() => followOns(items, archived ? () => true : undefined), [items, archived]);

  const ctx: TimelineCtx = { userId, isAdmin, charityId, people, teammates };

  // The emails are waited for the first time, so an email's note is not drawn
  // as a line of its own for a moment and then folded away.
  if (loading || waiting) return <div className="text-ink-400 dark:text-ink-500 text-sm">Loading...</div>;
  const latest = items.find(i => i.source !== 'follow_ups');
  // A text from a different contact should not hide the last call's
  // email shortcut. Keep only one such shortcut, until we reach out again.
  const lastCall = items.find(i => i.channel === 'call');
  const callForEmail = lastCall?.contactId
    ? items.find(i => i.source !== 'follow_ups' && i.contactId === lastCall.contactId)
    : null;
  function actionFor(item: TimelineItem) {
    if (archived || !renderFollowOn || editingKey === item.key) return null;
    const latestForAction = item.channel === 'call' ? item === lastCall && item === callForEmail : item === latest;
    const action = next.get(item.key) ?? emailAfterConversation(item, latestForAction, ctx, customerId);
    return action ? renderFollowOn(action) : null;
  }
  const summary = renderSummary?.(lastAnswered(items));
  if (items.length === 0) return <>{missing}<p className="text-sm text-ink-500 dark:text-ink-400">No notes yet.</p>{summary}</>;

  // The "By" picker: everyone's lines, the reader's own, or, for an admin,
  // one teammate's, by the Activity page's own rule (pickedRep). It is
  // offered only where somebody other than the reader has a line here, and it
  // names only the teammates who have one. A choice that no longer stands (a
  // teammate's last line was taken away) falls back to everyone.
  const offerBy = items.some((i) => !!i.repId && i.repId !== userId);
  const mates = isAdmin ? teammates.filter((t) => t.user_id !== userId && items.some((i) => i.repId === t.user_id)) : [];
  const whose = { userId, isAdmin, mates: mates.map((t) => t.user_id) };
  const repId = offerBy ? pickedRep(by, whose) : null;
  const picked = offerBy ? standingChoice(by, whose) : 'all';
  // The lines listed, and so the lines the chips count: they add up to All
  // for whoever is picked.
  const theirs = forRep(items, repId);

  const chips = chipsFor(theirs);
  // A chip that has gone (its last item was taken away) falls back to All.
  const active = chips.some((c) => c.chip === chip) ? chip : 'all';
  const filtered = theirs.filter((i) => inChip(i, active));
  const targetIndex = found ? filtered.findIndex((i) => i.key === eventKey) : -1;
  const visible = filtered.slice(0, Math.max(shown, targetIndex + 1));
  // The newest `shown` lines either way; newest last, they are turned round.
  const drawn = newestLast ? [...visible].reverse() : visible;
  const earlier = filtered.length - visible.length;
  const briefing = userId && visible.length > 0 && (
    <SponsorBriefing
      key={JSON.stringify([userId, charityId, customerId, active, picked])}
      visible={visible.filter((item) => item.key !== editingKey)}
      scope={{ charityId, customerId }}
      prefix={linePrefix}
      people={people}
    />
  );

  return (
    <div className="space-y-3">
      {missing}
      {!newestLast && summary}
      {!newestLast && briefing}
      {/* Said of the sponsor, whoever is picked. */}
      {facts && <LastFacts items={items} />}

      {/* On a phone the picker is a row of its own, full width and a thumb
          high; from a tablet up it is as small as the chips and shares their
          row, as on the Activity page. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {offerBy && (
          <div className="flex grow items-center gap-2 sm:grow-0">
            <label className="text-xs text-ink-500 dark:text-ink-400" htmlFor="history-by">
              By
            </label>
            <select
              id="history-by"
              className="field min-w-0 flex-1 sm:w-auto sm:flex-none sm:rounded-lg sm:px-3 sm:py-1.5 sm:text-sm"
              value={picked}
              onChange={(e) => {
                setBy(e.target.value);
                setShown(PAGE);
                setEditingKey(null);
              }}
            >
              <option value="all">Everyone</option>
              <option value="me">Me</option>
              {mates.map((t) => (
                <option key={t.user_id} value={t.user_id}>
                  {teammatePickerName(t)}
                </option>
              ))}
            </select>
          </div>
        )}
        {theirs.length > 0 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Show in History">
            {chips.map((c) => (
              <button
                key={c.chip}
                type="button"
                aria-pressed={active === c.chip}
                onClick={() => {
                  setChip(c.chip);
                  setShown(PAGE);
                }}
                className={[
                  'rounded-full px-3 py-1 text-xs font-medium border',
                  active === c.chip
                    ? 'bg-accent text-white border-accent'
                    : 'bg-white dark:bg-ink-900 text-ink-700 dark:text-ink-200 border-ink-200 dark:border-ink-700 hover:bg-ink-50 dark:hover:bg-ink-800',
                ].join(' ')}
              >
                {c.label} <span className={active === c.chip ? 'opacity-80' : 'text-ink-400 dark:text-ink-500'}>{c.count}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {newestLast && earlier > 0 && (
        <button
          type="button"
          data-part="earlier"
          className="text-accent text-sm hover:underline"
          onClick={() => {
            heightBefore.current = document.documentElement.scrollHeight;
            setShown(visible.length + PAGE);
          }}
        >
          Show {Math.min(PAGE, earlier)} earlier
        </button>
      )}
      {theirs.length === 0 ? (
        // Only "Me" can come to nothing: a teammate is offered for the lines they have.
        <p className="text-sm text-ink-500 dark:text-ink-400">Nothing here is by you yet.</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-ink-500 dark:text-ink-400">Nothing under this yet.</p>
      ) : (
        // Under a heading for each day, so a line gives only its time.
        byDay(drawn).map((group) => (
          <div key={group.day}>
            <h3 className="flex items-center gap-3 pt-2 text-[11px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400 before:h-px before:flex-1 before:bg-ink-200 after:h-px after:flex-1 after:bg-ink-200 dark:before:bg-ink-800 dark:after:bg-ink-800">
              {group.day}
            </h3>
            <ul className="mt-1 space-y-1">
              {group.items.map((item) => (
                <li key={item.key} data-side={sideOf(item)}
                  className={item.key === eventKey ? 'py-1 rounded-lg ring-2 ring-accent' : 'py-1'}
                  {...(item.key === eventKey ? { ref: target, tabIndex: -1, 'aria-current': true } : {})}>
                  <Line
                    id={linePrefix + item.key}
                    item={item}
                    ctx={ctx}
                    customerId={customerId}
                    editing={editingKey === item.key}
                    onEdit={(on) => setEditingKey(on ? item.key : null)}
                    followOn={actionFor(item)}
                  />
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
      {newestLast && briefing}
      {newestLast && summary}
      {!newestLast && earlier > 0 && (
        <button type="button" className="text-accent text-sm hover:underline" onClick={() => setShown(visible.length + PAGE)}>
          Show {Math.min(PAGE, earlier)} more
        </button>
      )}
    </div>
  );
}

// When a line happened: its time, to the minute. Its day is the heading it
// sits under. The whole date and time is the title, for a pointer held over it.
function timeWords(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}
function whenWords(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

// The mark a line starts with, so the channel is seen before a word is read.
// A picture only: the line's first word still names the channel.
const MARK_STROKE = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;
function MarkPicture({ mark }: { mark: TimelineMark }) {
  switch (mark) {
    case 'call':
      return <PhoneIcon />;
    case 'email':
    case 'gmail':
      return <MailIcon />;
    case 'text':
      return <MessageIcon />;
    case 'follow-up':
      return (
        <svg {...MARK_STROKE}>
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M4 10h16M9 3v4M15 3v4" />
        </svg>
      );
    default:
      return (
        <svg {...MARK_STROKE}>
          <path d="M4 20h4L19 9l-4-4L4 16v4z" />
          <path d="m13.5 6.5 4 4" />
        </svg>
      );
  }
}
function Mark({ item }: { item: TimelineItem }) {
  const mark = markOf(item);
  return (
    <span
      aria-hidden="true"
      data-mark={mark}
      className="flex h-4 w-4 shrink-0 items-center justify-center text-ink-500 dark:text-ink-400 [&>svg]:h-3.5 [&>svg]:w-3.5"
    >
      <MarkPicture mark={mark} />
    </span>
  );
}

const TONE: Record<TimelineTone, string> = {
  good: 'text-green-700 dark:text-green-400',
  bad: 'text-red-600 dark:text-red-400',
  plain: 'text-ink-600 dark:text-ink-300',
};

// The note an item carries, if it carries one: a note's own, or the one a
// call or an email wrote.
function noteOf(item: TimelineItem): NoteRow | null {
  if (item.source === 'notes') return (item.detail as NoteDetail<NoteRow>).note;
  if (item.source === 'calls') return (item.detail as CallDetail<NoteRow>).note;
  if (item.source === 'email_log') return (item.detail as EmailDetail<NoteRow>).note;
  return null;
}

// The round patch beside a line: whose it is.
const PATCH = 'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold';
// Words longer than this are cut to three lines until "More" is pressed.
const LONG = 220;

// One line of the conversation (card #23). What the sponsor said or did is
// on the left, what the charity did on the right, and what was said to nobody
// (a note, a meeting, a follow-up) runs down the middle as a quiet block.
//
// Each line is built to be read at a glance: its first row says what it is,
// who it was with, how it ended and when, and its words follow, cut to three
// lines. The rest is there to dig into and takes no room until asked for: an
// email's copy, a call's transcript and recording, a text's number and how it
// went, the whole of a long note. A text is a bubble; the rest are cards.
function Line({
  id,
  item,
  ctx,
  customerId,
  editing,
  onEdit,
  followOn,
}: {
  id: string;
  item: TimelineItem;
  ctx: TimelineCtx;
  customerId: string;
  editing: boolean;
  onEdit: (on: boolean) => void;
  followOn: ReactNode;
}) {
  // Whether the line has been opened: its words whole, and a text's details.
  const [open, setOpen] = useState(false);
  // Whether the copy the app kept of an email is showing.
  const [emailOpen, setEmailOpen] = useState(false);
  const note = noteOf(item);
  const ownNote = item.source === 'notes';

  // Who did it, as History has always named them: the part of their email
  // before the @. Someone who has left the charity is not named.
  const repEmail =
    note && note.created_by === item.repId && note.author?.email
      ? note.author.email
      : ctx.teammates.find((t) => t.user_id === item.repId)?.email ?? null;
  const who = repEmail ? repEmail.split('@')[0] : null;
  const mine = !!ctx.userId && item.repId === ctx.userId;

  // The same gates the database applies to a note: its author may change it
  // for a day; its author for a day, or an admin at any time, may delete it.
  // If the day runs out while the page is open the save is refused, and the
  // refusal is shown.
  const isAuthor = !!note && !!ctx.userId && note.created_by === ctx.userId;
  const withinWindow = !!note && Date.now() - new Date(note.created_at).getTime() < TWENTY_FOUR_HOURS_MS;
  const canEdit = isAuthor && withinWindow;
  // A call or an email stays on record whatever happens to its note, so its
  // note is offered for deleting only when it has words of a rep's to lose.
  const repsWords =
    !!note &&
    (ownNote ||
      (item.source === 'calls'
        ? !isMachineCallNote(note.body)
        : emailNoteWords(note.body, (item.detail as EmailDetail).email.subject) === note.body.trim()));
  const canDelete = (canEdit || ctx.isAdmin) && repsWords;

  const person = item.contactId ? ctx.people.find((p) => p.id === item.contactId) ?? null : null;
  const withWords = person
    ? item.source === 'email_log'
      ? `To ${personName(person)}`
      : item.direction === 'in'
        ? `From ${personName(person)}`
        : `With ${personName(person)}`
    : item.source === 'email_log'
      ? `To ${(item.detail as EmailDetail).email.to_email}`
      : null;

  const facts = item.source === 'calls' ? (item.detail as CallDetail).facts : null;
  const side = sideOf(item);
  const ours = side === 'us';
  const savedMail = item.source === 'sponsor_mail_messages';
  const isText = item.channel === 'text';

  // A short text can wrap to several lines on a phone. Always show it whole.
  const long = !savedMail && !isText && !!item.text && (item.text.length > LONG || item.text.split('\n').length > 3);
  const cut = long && !open ? 'line-clamp-3' : '';
  // A text's number and how it went are said when asked for, and unasked
  // where there is something to act on: it did not go, or it was a keyword.
  const textNeedsSaying = isText && (item.tone === 'bad' || !!(item.detail as { keyword?: string | null } | null)?.keyword);
  const hasMore = long || (item.source === 'text_messages' && !textNeedsSaying);

  // The first row: what, with whom, how it ended, and when.
  const head = (
    <div data-part="head" className="flex items-start gap-x-2 text-xs text-ink-500 dark:text-ink-400">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <Mark item={item} />
        <span data-part="label" className="text-[13px] font-semibold text-ink-900 dark:text-ink-100">
          {item.label}
        </span>
        {!editing && withWords && <span className="min-w-0 break-words font-medium text-ink-700 dark:text-ink-200">{withWords}</span>}
        {item.outcome && (
          <span className={savedMail && withWords ? 'sr-only' : `font-medium ${TONE[item.tone]}`}>
            {item.outcome}
            {facts && <span className="font-normal text-ink-500 dark:text-ink-400"> · {facts}</span>}
          </span>
        )}
        {/* Beside a line of the charity's the rep's initials say who; here it is
            said in words too, shown where there are no initials. */}
        {who && <span className={side === 'none' ? '' : 'sr-only'}>by {who}</span>}
      </div>
      {/* The time keeps the row's right end, whatever wraps beside it. */}
      <time dateTime={item.at} title={whenWords(item.at)} className="shrink-0 whitespace-nowrap pt-px tabular-nums">
        {timeWords(item.at)}
      </time>
    </div>
  );
  const hasControls = !editing && !!note && (canEdit || canDelete);
  // Keep email reading and replying together, and note controls beside each other.
  const isEmail = savedMail || item.source === 'email_log';
  const foot = (followOn || hasControls || hasMore || isEmail) && (
    <div data-part="line-foot" className="mt-2 flex self-stretch flex-wrap items-center justify-end gap-x-2 gap-y-1 text-[13px] font-medium text-ink-600 dark:text-ink-300 sm:gap-x-3">
      {isEmail && (
        <button type="button" className="inline-flex min-h-11 items-center gap-1 text-xs text-blue-700 hover:underline dark:text-blue-300 sm:text-[13px]"
          aria-expanded={emailOpen} onClick={() => setEmailOpen(!emailOpen)}>
          {emailOpen ? 'Hide email' : 'View email'}
          <svg aria-hidden="true" viewBox="0 0 16 16" className={`hidden h-3.5 w-3.5 sm:block ${emailOpen ? 'rotate-180' : ''}`}
            fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6l5 5 5-5" />
          </svg>
        </button>
      )}
      {hasMore && (
        <button type="button" data-part="more" aria-expanded={open} className="min-h-11 min-w-11 hover:underline" onClick={() => setOpen(!open)}>
          {open ? 'Less' : long ? 'More' : 'Details'}
        </button>
      )}
      {followOn && (
        <span data-part="move" className="min-w-0 text-[13px] [overflow-wrap:anywhere]">
          {followOn}
        </span>
      )}
      {hasControls && (
        <span className="inline-flex items-center gap-2 sm:gap-3">
          {canEdit && (
            <button type="button" className="min-h-11 min-w-11 text-blue-700 hover:underline dark:text-blue-300" onClick={() => onEdit(true)}>
              {ownNote ? 'Edit' : 'Edit note'}
            </button>
          )}
          {canDelete && note && (
            <DeleteButton
              noteId={note.id}
              customerId={customerId}
              label={ownNote ? 'Delete' : 'Delete note'}
              question={
                ownNote
                  ? 'Delete this note? This cannot be undone.'
                  : `Delete the note on this ${item.channel === 'email' ? 'email' : 'call'}? The ${
                      item.channel === 'email' ? 'email' : 'call'
                    } itself stays in History. This cannot be undone.`
              }
            />
          )}
        </span>
      )}

    </div>
  );
  // A rep's words: the note being changed, or the line's own.
  const words =
    editing && note ? (
      <NoteEditor noteId={note.id} customerId={customerId} initialBody={note.body} onDone={() => onEdit(false)} />
    ) : item.text && !isText && !savedMail ? (
      <p className={`mt-1.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${cut}`}>{item.text}</p>
    ) : null;
  const folds = (
    <>
      {item.source === 'calls' && (
        <CallFold item={item as TimelineItem<CallDetail<NoteRow>>} repLabel={mine ? 'You' : who ?? 'The rep'} person={person} />
      )}
      {item.source === 'email_log' && item.tone === 'bad' && (
        // The mail service said it did not arrive, or was marked as spam: say
        // where it was sent, since that is the thing to check.
        <p className="text-xs text-red-600 dark:text-red-400 break-words">
          {(item.detail as EmailDetail).email.status?.toLowerCase() === 'failed' ? 'Address' : 'Sent to'}{' '}
          {(item.detail as EmailDetail).email.to_email}. Check the address before writing again.
        </p>
      )}
      {item.source === 'email_log' && <EmailFold item={item as TimelineItem<EmailDetail<NoteRow>>} open={emailOpen} />}
      {item.source === 'follow_ups' && <FollowUpFacts item={item as TimelineItem<FollowUpDetail>} ctx={ctx} />}
      {MORE_SOURCES.map((s) =>
        s.source === item.source && s.Fold && (s.source !== 'text_messages' || open || textNeedsSaying) ? (
          <s.Fold key={s.source} item={item} ctx={ctx} open={savedMail ? emailOpen : open} />
        ) : null,
      )}
    </>
  );

  const target = { id, tabIndex: -1 };
  if (side === 'none') {
    return (
      // As wide as its words, and the full width while it is being changed.
      <div
        {...target}
        className={`focus:ring-2 focus:ring-accent mx-auto max-w-[94%] rounded-xl bg-ink-100 px-3 py-1.5 dark:bg-ink-800/70 sm:max-w-[80%] ${
          editing ? 'w-full' : 'w-fit'
        }`}
      >
        {head}
        {words}
        {folds}
        {foot}
      </div>
    );
  }

  // Ours: the rep's initials. Theirs: the person's, or the channel's picture
  // where the app does not know who it was.
  const patch = ours ? (
    <span
      aria-hidden="true"
      title={who ?? undefined}
      className={`${PATCH} ${who ? 'bg-accent/10 text-accent dark:bg-accent/20 dark:text-blue-300' : ''}`}
    >
      {who ? initialsOf(who) : ''}
    </span>
  ) : (
    <span
      aria-hidden="true"
      title={person ? personName(person) : undefined}
      className={`${PATCH} bg-ink-200 text-ink-800 dark:bg-ink-700 dark:text-ink-100 [&>svg]:h-3.5 [&>svg]:w-3.5`}
    >
      {person ? initialsOf(personName(person)) : <MarkPicture mark={markOf(item)} />}
    </span>
  );
  // A red edge is for what wants a second look: an email that did not arrive,
  // and a call from the sponsor that nobody took. A call out that was not
  // answered is an ordinary day's work: its outcome is red, its card is not.
  const needsALook = item.tone === 'bad' && (item.direction === 'in' || item.channel === 'email');

  return (
    <div {...target} className={`focus:ring-2 focus:ring-accent flex items-start gap-2 ${ours ? 'justify-end' : ''}`}>
      {!ours && patch}
      {isText ? (
        // A text: its first row, then its words in a bubble as wide as they are.
        <div className={`flex min-w-0 max-w-[88%] flex-col sm:max-w-[80%] ${ours ? 'items-end' : 'items-start'}`}>
          {head}
          {item.text && (
            <p
              className={`mt-1 w-fit max-w-full rounded-2xl px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere] ${
                ours
                  ? 'rounded-br-sm bg-accent text-white'
                  : 'rounded-bl-sm bg-ink-100 text-ink-900 dark:bg-ink-700 dark:text-ink-50'
              }`}
            >
              {item.text}
            </p>
          )}
          {folds}
          {foot}
        </div>
      ) : (
        // A card keeps one width, so its rows line up down the page and what
        // opens inside it has room.
        <div
          className={`w-[90%] min-w-0 rounded-2xl border px-3 pb-2 pt-3 sm:w-[80%] sm:px-4 ${ours
            ? 'rounded-br-md bg-blue-50/70 dark:bg-blue-950/35'
            : 'rounded-bl-md bg-white dark:bg-ink-800/50'} ${
            needsALook ? 'border-red-300 dark:border-red-500/50' : ours ? 'border-blue-100 dark:border-blue-900/70' : 'border-ink-200 dark:border-ink-700/80'
          }`}
        >
          {head}
          {words}
          {folds}
          {foot}
        </div>
      )}
      {ours && patch}
    </div>
  );
}

function CallFold({
  item,
  repLabel,
  person,
}: {
  item: TimelineItem<CallDetail<NoteRow>>;
  repLabel: string;
  person: TimelineCtx['people'][number] | null;
}) {
  const { call } = item.detail;
  return (
    // How it ended is on the line above; this adds the transcript and the recording.
    <CallDetails
      call={call}
      repLabel={repLabel}
      otherLabel={person ? personName(person) : call.direction === 'inbound' ? 'the caller' : 'the sponsor'}
      showFacts={false}
    />
  );
}

// The copy the app kept of an email, opened on demand. The email is drawn in
// a box of its own that can run nothing and reach nothing on this page.
function EmailFold({ item, open }: { item: TimelineItem<EmailDetail<NoteRow>>; open: boolean }) {
  const { email } = item.detail;
  const body = useEmailBody(email.id, open);
  return (
    <div className={open ? 'mt-1.5' : undefined}>
      {open && (
        <div className="rounded-lg border border-ink-100 dark:border-ink-800 p-3 space-y-2">
          <p className="text-xs text-ink-600 dark:text-ink-300 break-words">
            <span className="font-medium">To</span> {email.to_email} · <span className="font-medium">Subject</span>{' '}
            {email.subject}
          </p>
          {body.isLoading ? (
            <p className="text-sm text-ink-400 dark:text-ink-500">Loading...</p>
          ) : body.error ? (
            <p className="text-sm text-red-600">Could not load the email.</p>
          ) : body.data ? (
            <iframe
              title={`Email: ${email.subject}`}
              sandbox=""
              referrerPolicy="no-referrer"
              srcDoc={body.data}
              className="w-full h-96 rounded border border-ink-100 dark:border-ink-800 bg-white"
            />
          ) : (
            <p className="text-sm text-ink-500 dark:text-ink-400">
              The app kept no copy of this email&rsquo;s words, only that it was sent.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function FollowUpFacts({ item, ctx }: { item: TimelineItem<FollowUpDetail>; ctx: TimelineCtx }) {
  const f = item.detail.followUp;
  const time = timeLabel(f.due_time);
  const owner = f.assigned_to !== undefined ? ownerLabel(f.assigned_to ?? null, ctx.userId, ctx.teammates) : null;
  return (
    <>
      <p className="text-xs text-ink-500 dark:text-ink-400">
        Due {shortDate(f.due_date, toYmd(new Date()))}
        {time ? `, ${time}` : ''}
        {owner ? ` · ${owner}` : ''}
      </p>
      {f.google_meeting_id && f.status !== 'done' && <MeetingActions id={f.google_meeting_id} charity={ctx.charityId} />}
    </>
  );
}

function NoteEditor({
  noteId,
  customerId,
  initialBody,
  onDone,
}: {
  noteId: string;
  customerId: string;
  initialBody: string;
  onDone: () => void;
}) {
  const [draft, setDraft] = useState(initialBody);
  const update = useUpdateNote();

  async function save() {
    const trimmed = draft.trim();
    if (!trimmed || trimmed === initialBody.trim()) {
      onDone();
      return;
    }
    try {
      await update.mutateAsync({ id: noteId, customer_id: customerId, body: trimmed });
      onDone();
    } catch (err) {
      // The database's refusal is the likely failure here (the day ran out
      // while the page was open). Say why, so the save does not just vanish.
      const msg = err instanceof Error ? err.message : 'Could not save note';
      alert(msg);
    }
  }

  return (
    <div className="space-y-2">
      <textarea className="field" rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          className="rounded-lg bg-accent text-white px-3 py-1.5 text-sm font-medium hover:bg-accent-hover disabled:bg-ink-200 disabled:text-ink-500 disabled:cursor-not-allowed dark:disabled:bg-ink-800"
          onClick={save}
          disabled={update.isPending}
        >
          {update.isPending ? 'Saving...' : 'Save'}
        </button>
        <button
          type="button"
          className="rounded-lg bg-ink-100 dark:bg-ink-800 text-ink-700 dark:text-ink-200 px-3 py-1.5 text-sm font-medium hover:bg-ink-200 dark:hover:bg-ink-700 disabled:opacity-50 disabled:cursor-not-allowed"
          onClick={onDone}
          disabled={update.isPending}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

function DeleteButton({
  noteId,
  customerId,
  label,
  question,
}: {
  noteId: string;
  customerId: string;
  label: string;
  question: string;
}) {
  const del = useDeleteNote();

  async function handleClick() {
    if (!(await askConfirm(question, { confirmLabel: 'Delete', danger: true }))) return;
    try {
      await del.mutateAsync({ id: noteId, customer_id: customerId });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not delete note';
      alert(msg);
    }
  }

  return (
    <button
      type="button"
      className="min-h-11 min-w-11 text-red-700 hover:underline disabled:opacity-50 dark:text-red-300"
      onClick={handleClick}
      disabled={del.isPending}
    >
      {del.isPending ? 'Deleting...' : label}
    </button>
  );
}
