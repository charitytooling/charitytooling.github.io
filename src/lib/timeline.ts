// The sponsor's timeline: every call, email, text, saved Gmail conversation,
// note and follow-up with one sponsor as one list, newest first.
//
// Each channel is read from its own table and turned into the same small
// shape, a TimelineItem. Nothing is copied into a shared table: a new channel
// is a new reader of this shape (a TimelineSource), merged here. The rules in
// this file are plain functions over rows, so scripts/timeline-check.mjs can
// try them with made-up rows and no database.

import { isLive, spokenFor, usNumber, type Call } from '@/lib/phone';
import { daysBetweenYmd, isContactNote, toYmd } from '@/lib/relationships';

// --- The shape every channel answers in -----------------------------------------

// The chip an item is filed under.
export type TimelineChannel = 'call' | 'email' | 'text' | 'gmail' | 'note';

// How the outcome reads: good (it got through), bad (it did not), or neither.
export type TimelineTone = 'good' | 'bad' | 'plain';

export type TimelineItem<D = unknown> = {
  // Unique in the list: `${source}:${the row's id}`.
  key: string;
  // The table the row was read from: 'calls', 'email_log', 'notes',
  // 'follow_ups', and each new channel's own. The timeline picks the fold to
  // draw under an item by this.
  source: string;
  channel: TimelineChannel;
  // When it happened, as the database gives it (ISO).
  at: string;
  // 'out': the charity reached out. 'in': the sponsor did. null: neither (a
  // typed note, a follow-up).
  direction: 'out' | 'in' | null;
  // The rep on the charity's side (profiles.id), or null when nobody is on
  // record, as for a call that came in and nobody took.
  repId: string | null;
  // The sponsor's person it was with (customer_contacts.id), when known.
  contactId: string | null;
  // The sponsor. Always set on a sponsor's page; a charity-wide list needs it
  // to link each line to its sponsor.
  customerId: string | null;
  // The small word that starts the line: "Call", "Email", "Text", "Meeting".
  label: string;
  // How it ended, in plain words: "No answer", "Delivered", "Bounced". null
  // when there is nothing to say (a typed note).
  outcome: string | null;
  tone: TimelineTone;
  // For the "Last tried / last answered" line at the top.
  //   'tried'     the charity reached out, and nobody is known to have answered
  //   'answered'  the sponsor answered, or wrote or called and was heard
  //   null        neither: a note, a call that never rang the sponsor
  attempt: 'tried' | 'answered' | null;
  // True when a person typed it (a note, a follow-up): the Notes chip.
  typed: boolean;
  // The words shown under the line: a subject, a note's body, a text's words.
  text: string | null;
  // The channel's own row, for its own fold.
  detail: D;
};

// What a source is asked for. On a sponsor's page: one sponsor. On the
// charity-wide Activity page (not built yet): everything since a day, for one
// rep or for all of them. A source that cannot answer a scope answers nothing.
export type TimelineScope =
  | { kind: 'sponsor'; charityId: string; customerId: string }
  | { kind: 'charity'; charityId: string; since: string; repId: string | null };

// What a source's hook answers. `items` is empty, never an error, while the
// channel's table does not exist or cannot be read: the rest of History must
// still show.
// `cut` is true when the range asked for held more rows than were read, so the
// page can say that there is more than it shows.
export type TimelineRead<D = unknown> = { items: TimelineItem<D>[]; loading: boolean; cut?: boolean };

// --- The rows the built-in channels are made from ---------------------------------

export type TimelineNote = {
  id: string;
  customer_id?: string | null;
  kind: 'call' | 'email' | 'meeting' | 'research' | 'other';
  body: string;
  contact_id: string | null;
  created_by: string | null;
  created_at: string;
};

export type TimelineEmail = {
  resend_id?: string | null;
  customer?: { id: string; customer_contacts: { id: string; email: string | null }[] } | null;
  id: string;
  customer_id?: string | null;
  subject: string;
  to_email: string;
  status: string | null;
  sent_by: string | null;
  sent_at: string;
};

export type TimelineFollowUp = {
  google_meeting_id?: string | null;
  id: string;
  customer_id?: string | null;
  due_date: string;
  due_time?: string | null;
  status: 'open' | 'done' | 'snoozed';
  reason: string | null;
  contact_id?: string | null;
  assigned_to?: string | null;
  created_by: string | null;
  created_at: string;
};

export type CallDetail<N extends TimelineNote = TimelineNote> = {
  call: Call;
  // The History note the call wrote, when it wrote one. Its words are shown
  // only when a person has changed them.
  note: N | null;
  // The rest of the facts, after the outcome: "recorded".
  facts: string | null;
};
export type EmailDetail<N extends TimelineNote = TimelineNote> = {
  email: TimelineEmail;
  // The History note the send wrote, when one was matched.
  note: N | null;
};
export type NoteDetail<N extends TimelineNote = TimelineNote> = { note: N };
export type FollowUpDetail = { followUp: TimelineFollowUp };

// --- Calls --------------------------------------------------------------------------

// The words the phone functions write into a call's note themselves
// (NOTE_WORDS in supabase/functions/phone-webhook). A note that still reads
// like one of these says nothing the call's own line does not.
// The whole note has to be one of them: a rep who adds a word has said
// something, and it shows.
const MACHINE_CALL_NOTE =
  /^(?:(?:Call|Took a call) through the app, (?:\d+ min|under a minute)\. Recorded\.|Called through the app\. (?:No answer|The line was busy|Hung up before an answer)\.)$/;

export function isMachineCallNote(body: string): boolean {
  return MACHINE_CALL_NOTE.test(body.trim());
}

// How a call ended, in a rep's words.
export function callOutcome(call: Call): { outcome: string; tone: TimelineTone; attempt: 'tried' | 'answered' | null } {
  const inbound = call.direction === 'inbound';
  switch (call.status) {
    case 'completed':
    case 'answered': {
      const mins = call.duration_seconds != null ? `, ${spokenFor(call.duration_seconds)}` : '';
      return { outcome: `Answered${mins}`, tone: 'good', attempt: 'answered' };
    }
    case 'no_answer':
      return { outcome: 'No answer', tone: 'bad', attempt: 'tried' };
    case 'busy':
      return { outcome: 'Busy', tone: 'bad', attempt: 'tried' };
    case 'canceled':
      return { outcome: 'Hung up before an answer', tone: 'bad', attempt: 'tried' };
    case 'failed':
      return { outcome: 'Did not go through', tone: 'bad', attempt: 'tried' };
    case 'rep_missed':
      // The rep's own phone rang and was not picked up: the sponsor was never
      // rung, so it is no try at the sponsor.
      return { outcome: 'The rep did not pick up, so nobody was called', tone: 'bad', attempt: null };
    case 'missed':
      return { outcome: 'Missed: nobody took it', tone: 'bad', attempt: null };
    case 'voicemail':
      return {
        outcome: call.recording_seconds != null ? `Voicemail, ${call.recording_seconds} sec` : 'Voicemail',
        tone: 'plain',
        attempt: null,
      };
    default:
      // Still marked as going on long after it began: its ending never arrived.
      return {
        outcome: 'No ending on record',
        tone: 'plain',
        attempt: inbound ? null : 'tried',
      };
  }
}

const THREE_HOURS = 3 * 60 * 60_000;

// A sponsor's calls as items. A call that is going on now is left to the call
// bar; it joins the list when it ends. `notesById` finds the note a call wrote.
export function callItems<N extends TimelineNote>(
  calls: Call[],
  notesById: Map<string, N>,
  now: number = Date.now(),
): TimelineItem<CallDetail<N>>[] {
  const out: TimelineItem<CallDetail<N>>[] = [];
  for (const call of calls) {
    if (isLive(call.status) && now - new Date(call.started_at).getTime() < THREE_HOURS) continue;
    const note = call.note_id ? notesById.get(call.note_id) ?? null : null;
    const o = callOutcome(call);
    const facts =
      call.recording_status === 'stored' && call.status !== 'voicemail'
        ? 'recorded'
        : call.recording_status === 'expired'
          ? 'audio deleted after a year'
          : null;
    out.push({
      key: `calls:${call.id}`,
      source: 'calls',
      channel: 'call',
      at: call.started_at,
      direction: call.direction === 'inbound' ? 'in' : 'out',
      repId: call.rep_id,
      contactId: call.contact_id ?? note?.contact_id ?? null,
      customerId: call.customer_id,
      label: call.direction === 'inbound' ? 'Call in' : 'Call',
      outcome: o.outcome,
      tone: o.tone,
      attempt: o.attempt,
      typed: false,
      text: note && !isMachineCallNote(note.body) ? note.body : null,
      detail: { call, note, facts },
    });
  }
  return out;
}

// --- Emails -------------------------------------------------------------------------

// What the mail service last said about an email, in a rep's words. Anything
// the app does not know reads as "Sent", which is all that is certain.
export function emailOutcome(status: string | null | undefined): { outcome: string; tone: TimelineTone } {
  switch ((status ?? '').toLowerCase()) {
    case 'delivered':
      return { outcome: 'Delivered', tone: 'good' };
    case 'bounced':
      return { outcome: 'Bounced: it did not arrive', tone: 'bad' };
    case 'complained':
      return { outcome: 'Marked as spam by the reader', tone: 'bad' };
    case 'delayed':
      return { outcome: 'Delayed: still trying', tone: 'plain' };
    case 'failed':
      return { outcome: 'Not sent', tone: 'bad' };
    default:
      return { outcome: 'Sent', tone: 'plain' };
  }
}

// What an email's note says that the email's own line does not. A first line
// the sender wrote says nothing new, and what follows it is kept: the
// "Materials: ..." line of an email that carried library materials. A note a
// rep has changed is shown whole.
export function emailNoteWords(body: string, subject: string): string | null {
  const nl = body.indexOf('\n');
  const first = (nl < 0 ? body : body.slice(0, nl)).trim();
  if (first !== `Email sent: ${subject}`.trim()) return body.trim() || null;
  return nl < 0 ? null : body.slice(nl + 1).trim() || null;
}

// Repeated reads of a log row and duplicate records of the same provider
// message are one delivery. Separate provider IDs are separate attempts.
// Never let a stale copy turn a failure back into a successful send.
function distinctEmails(emails: TimelineEmail[]): TimelineEmail[] {
  const rank = (email: TimelineEmail) => {
    if (emailOutcome(email.status).tone === 'bad') return 3;
    switch (email.status?.toLowerCase()) {
      case 'delivered': return 2;
      case 'delayed': return 1;
      default: return 0;
    }
  };
  const unique = new Map<string, TimelineEmail>();
  for (const email of emails) {
    const key = email.resend_id?.trim()
      ? JSON.stringify([email.resend_id, email.customer_id, email.sent_by, email.to_email, email.subject])
      : email.id;
    const prior = unique.get(key);
    if (!prior) {
      unique.set(key, email);
      continue;
    }
    // Keep the original send time and body link, even when a later copy
    // carries the more advanced delivery status.
    const gap = Date.parse(email.sent_at) - Date.parse(prior.sent_at);
    const original = gap < 0 || (gap === 0 && email.id < prior.id) ? email : prior;
    const status = rank(email) > rank(prior) ? email.status : rank(email) < rank(prior) ? prior.status : original.status;
    unique.set(key, { ...original, status });
  }
  return [...unique.values()];
}

// No message ID is stored on the note. The sender writes the log first,
// then an exact subject line, optionally followed by meeting or material
// details. Payment notes omit the subject and even receipts can have a
// custom subject. Never award a note to the closest send or the first read.
const NOTE_AFTER_MS = 120_000;

export function matchEmailNotes<N extends TimelineNote>(
  emails: TimelineEmail[],
  notes: N[],
): Map<string, N> {
  const candidates = new Map<string, N | null>();
  const sendCounts = new Map<string, number>();
  for (const note of new Map(notes.map((n) => [n.id, n])).values()) {
    if (note.kind !== 'email' || !note.customer_id || !note.created_by) continue;
    const first = note.body.split('\n', 1)[0].trim();
    if (!first.startsWith('Email sent: ')) continue;
    const written = Date.parse(note.created_at);
    for (const email of emails) {
      if (email.customer_id !== note.customer_id || email.sent_by !== note.created_by) continue;
      if (!email.subject.trim() || first !== `Email sent: ${email.subject}`.trim()) continue;
      const gap = written - Date.parse(email.sent_at);
      if (!(gap >= 0 && gap <= NOTE_AFTER_MS)) continue;
      sendCounts.set(note.id, (sendCounts.get(note.id) ?? 0) + 1);
      candidates.set(email.id, candidates.has(email.id) ? null : note);
    }
  }
  // Both sides must be unique, even when removing one pair would appear
  // to leave just one choice for another.
  const byEmail = new Map<string, N>();
  for (const [id, note] of candidates) {
    if (note && sendCounts.get(note.id) === 1) byEmail.set(id, note);
  }
  return byEmail;
}

// An address in the log is evidence even when there is no note (receipts).
// A shared address, missing person or conflicting note is not a destination.
function recipient(email: TimelineEmail): string | null {
  const address = email.to_email.trim().toLowerCase();
  if (!address || !email.customer || email.customer.id !== email.customer_id) return null;
  const matches = email.customer.customer_contacts?.filter((p) => p.email?.trim().toLowerCase() === address);
  return matches?.length === 1 ? matches[0].id : null;
}

export function emailItems<N extends TimelineNote>(
  emails: TimelineEmail[],
  noteByEmail: Map<string, N>,
): TimelineItem<EmailDetail<N>>[] {
  return emails.map((email) => {
    const candidate = noteByEmail.get(email.id);
    const person = recipient(email);
    const conflict = candidate && (!person || candidate.contact_id !== person);
    const note = conflict ? null : candidate ?? null;
    const o = emailOutcome(email.status);
    return {
      key: `email_log:${email.id}`,
      source: 'email_log',
      channel: 'email',
      at: email.sent_at,
      direction: 'out',
      repId: email.sent_by,
      contactId: conflict ? null : person,
      customerId: email.customer_id ?? null,
      label: 'Email',
      outcome: o.outcome,
      tone: o.tone,
      attempt: 'tried',
      typed: false,
      text: [email.subject, note ? emailNoteWords(note.body, email.subject) : null].filter(Boolean).join('\n'),
      detail: { email, note },
    };
  });
}

// --- Notes and follow-ups -------------------------------------------------------------

const NOTE_LABEL: Record<TimelineNote['kind'], string> = {
  call: 'Call',
  email: 'Email note',
  meeting: 'Meeting',
  research: 'Research',
  other: 'Note',
};

// The notes a person typed, and the ones no call or email row stands for.
// `spoken` is the ids of the notes already shown as a call's or an email's.
export function noteItems<N extends TimelineNote>(notes: N[], spoken: Set<string>): TimelineItem<NoteDetail<N>>[] {
  const out: TimelineItem<NoteDetail<N>>[] = [];
  for (const note of notes) {
    if (spoken.has(note.id)) continue;
    out.push({
      key: `notes:${note.id}`,
      source: 'notes',
      channel: note.kind === 'call' ? 'call' : note.kind === 'email' ? 'email' : 'note',
      at: note.created_at,
      direction: null,
      repId: note.created_by,
      contactId: note.contact_id,
      customerId: note.customer_id ?? null,
      label: NOTE_LABEL[note.kind] ?? 'Note',
      outcome: null,
      tone: 'plain',
      // A typed call or email is a try whose answer the app cannot know. A
      // meeting takes two.
      attempt: note.kind === 'meeting' ? 'answered' : isContactNote(note.kind) ? 'tried' : null,
      typed: true,
      text: note.body,
      detail: { note },
    });
  }
  return out;
}

export function followUpItems(followUps: TimelineFollowUp[]): TimelineItem<FollowUpDetail>[] {
  return followUps.map((f) => ({
    key: `follow_ups:${f.id}`,
    source: 'follow_ups',
    channel: 'note',
    at: f.created_at,
    direction: null,
    repId: f.created_by,
    contactId: f.contact_id ?? null,
    customerId: f.customer_id ?? null,
    label: 'Follow-up',
    outcome: f.status === 'done' ? 'Done' : f.status === 'snoozed' ? 'Put off' : 'Open',
    tone: f.status === 'done' ? 'good' : 'plain',
    attempt: null,
    typed: true,
    text: f.reason?.trim() || null,
    detail: { followUp: f },
  }));
}

// --- The merge ----------------------------------------------------------------------

// Newest first. Two items at the same instant keep one order every time.
export function mergeTimeline(...lists: TimelineItem[][]): TimelineItem[] {
  const seen = new Set<string>();
  const all: TimelineItem[] = [];
  for (const list of lists) {
    for (const item of list) {
      if (seen.has(item.key)) continue;
      seen.add(item.key);
      all.push(item);
    }
  }
  return all.sort((a, b) => {
    const d = new Date(b.at).getTime() - new Date(a.at).getTime();
    return d !== 0 ? d : a.key.localeCompare(b.key);
  });
}

// The channels the app has always had, from their rows: each call and each
// email once, with the note it wrote folded into it, then every other note
// and every follow-up.
export function coreTimeline<N extends TimelineNote>(rows: {
  notes: N[];
  calls: Call[];
  emails: TimelineEmail[];
  followUps: TimelineFollowUp[];
  now?: number;
}): TimelineItem[] {
  const notesById = new Map(rows.notes.map((n) => [n.id, n] as const));
  const calls = callItems(rows.calls, notesById, rows.now);
  const sends = distinctEmails(rows.emails);
  const emails = emailItems(sends, matchEmailNotes(sends, rows.notes));

  const spoken = new Set<string>();
  for (const c of calls) if (c.detail.note) spoken.add(c.detail.note.id);
  for (const e of emails) if (e.detail.note) spoken.add(e.detail.note.id);

  return mergeTimeline(calls, emails, noteItems(rows.notes, spoken), followUpItems(rows.followUps));
}

// --- Chips ----------------------------------------------------------------------------

export type TimelineChip = 'all' | 'call' | 'email' | 'text' | 'gmail' | 'note';

export const CHIP_LABEL: Record<TimelineChip, string> = {
  all: 'All',
  call: 'Calls',
  email: 'Emails',
  text: 'Texts',
  gmail: 'Gmail',
  note: 'Notes',
};

// Each line is under exactly one chip besides All, so the counts add up to
// All (the owner, 2026-12-11: "make the chip counts sum"). A call note or an
// email note a rep typed by hand records a try at the sponsor, so it is under
// Calls or Emails with the app's own, and no longer under Notes as well.
export function inChip(item: TimelineItem, chip: TimelineChip): boolean {
  return chip === 'all' || item.channel === chip;
}

// The chips to offer, in order, each with its count. Texts and Gmail are
// offered only once they have something to show.
export function chipsFor(items: TimelineItem[]): { chip: TimelineChip; label: string; count: number }[] {
  const order: TimelineChip[] = ['all', 'call', 'email', 'text', 'gmail', 'note'];
  return order
    .map((chip) => ({ chip, label: CHIP_LABEL[chip], count: items.filter((i) => inChip(i, chip)).length }))
    .filter((c) => (c.chip === 'text' || c.chip === 'gmail' ? c.count > 0 : true));
}

// --- Last tried, last answered ------------------------------------------------------

// The newest time the charity reached out, by any channel. Items arrive
// newest first.
export function lastTried(items: TimelineItem[]): TimelineItem | null {
  return items.find((i) => i.attempt !== null && i.direction !== 'in') ?? null;
}

// The newest time the sponsor is known to have answered, or to have called or
// written and been heard.
export function lastAnswered(items: TimelineItem[]): TimelineItem | null {
  return items.find((i) => i.attempt === 'answered') ?? null;
}

// "today", "yesterday", "5 days ago", then the date.
export function agoWords(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const days = daysBetweenYmd(toYmd(then), toYmd(now));
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  return then.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: then.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

// "call, no answer" / "email" / "meeting": what the top line says after the day.
export function inWords(item: TimelineItem): string {
  const what = item.label.toLowerCase();
  return item.outcome ? `${what}, ${item.outcome.charAt(0).toLowerCase()}${item.outcome.slice(1)}` : what;
}

// --- The charity-wide Activity page -------------------------------------------------

// What a manager asks of the list: who got through, who did not.
export type ActivityOutcome = 'all' | 'answered' | 'unanswered' | 'undelivered';

export const ANSWERED_EXPLANATION =
  'Answered includes connected calls, logged meetings, incoming texts (even STOP) and incoming Gmail saved to History.';

export const OUTCOME_LABEL: Record<ActivityOutcome, string> = {
  all: 'Any outcome',
  answered: 'Answered',
  unanswered: 'Calls not answered',
  undelivered: 'Emails and texts that did not arrive',
};

export function hasOutcome(item: TimelineItem, outcome: ActivityOutcome): boolean {
  switch (outcome) {
    case 'all':
      return true;
    case 'answered':
      return item.attempt === 'answered';
    case 'unanswered':
      // A call the app placed, or one that came in, that nobody picked up.
      return item.source === 'calls' && item.attempt !== 'answered';
    case 'undelivered':
      // An inbound opt-out also carries a warning, but it arrived.
      return (
        item.direction === 'out' &&
        (item.channel === 'email' || item.channel === 'text') &&
        !item.typed &&
        item.tone === 'bad'
      );
  }
}

// One rep's lines, or everyone's when `repId` is null. A call that came in
// and nobody took belongs to no rep, so it shows only under everyone.
export function forRep(items: TimelineItem[], repId: string | null): TimelineItem[] {
  return repId ? items.filter((i) => i.repId === repId) : items;
}

// Whose lines a "whose" picker's choice stands for, on the Activity page and
// in a sponsor's History alike: null for everyone. `by` is 'all', 'me', or a
// teammate's id. Every member may see everyone's lines or their own; a
// teammate is picked out for an admin alone, and only while that teammate is
// among `mates`, the ones the picker offers. Anything else is everyone.
export function pickedRep(by: string, who: { userId: string | null; isAdmin: boolean; mates: string[] }): string | null {
  if (by === 'me') return who.userId;
  return by !== 'all' && who.isAdmin && who.mates.includes(by) ? by : null;
}

// What the picker shows for a choice, and what an address should go on
// saying: the choice itself where it stands, else 'all'. A teammate's id
// that picks out nobody (not an admin's, or nobody the picker offers) is
// 'all', because everyone's lines are what the page then lists.
export function standingChoice(by: string, who: { userId: string | null; isAdmin: boolean; mates: string[] }): string {
  return by === 'me' || (by !== 'all' && pickedRep(by, who) === by) ? by : 'all';
}

// --- The Activity page's filters, as its address holds them ---------------------------
//
// #/activity?rep=me&days=30&outcome=unanswered. The address holds whose lines,
// how far back and which outcome, so a filtered view can be linked to, kept
// as a bookmark and come back to. Whatever is as the page starts (everyone,
// 7 days, any outcome) is left out, so the plain address stays plain.

export const ACTIVITY_RANGES = [7, 30, 90] as const;
export type ActivityRange = (typeof ACTIVITY_RANGES)[number];

// `rep` is 'all', 'me', or a teammate's id. The page decides who may pick
// out a teammate; an id it will not honour shows everyone.
export type ActivityFilters = { rep: string; days: ActivityRange; outcome: ActivityOutcome };

export const ACTIVITY_START: ActivityFilters = { rep: 'all', days: 7, outcome: 'all' };

// What an address asks for. Anything it does not say, or says in a way the
// page does not know, is as the page starts.
export function activityFilters(params: URLSearchParams): ActivityFilters {
  const days = ACTIVITY_RANGES.find((r) => String(r) === params.get('days')) ?? ACTIVITY_START.days;
  const asked = params.get('outcome') ?? '';
  const outcome = Object.prototype.hasOwnProperty.call(OUTCOME_LABEL, asked) ? (asked as ActivityOutcome) : ACTIVITY_START.outcome;
  const rep = params.get('rep')?.trim() || ACTIVITY_START.rep;
  return { rep, days, outcome };
}

// The address's own part for a set of filters: '' for the page as it starts,
// else '?rep=...'. `keep` is the address as it stands: anything else in it
// stays, and the three filters are written afresh.
export function activityQuery(filters: Partial<ActivityFilters>, keep?: URLSearchParams): string {
  const next = new URLSearchParams(keep);
  const want = { ...ACTIVITY_START, ...filters };
  for (const name of ['rep', 'days', 'outcome'] as const) {
    if (want[name] === ACTIVITY_START[name]) next.delete(name);
    else next.set(name, String(want[name]));
  }
  const q = next.toString();
  return q ? `?${q}` : '';
}

// Where a link to a filtered Activity page goes. The page shows one charity,
// the one in the top bar, so a link from a page about a charity names it
// (`charity=`): the Activity page moves the top bar to it, where the reader
// has it, and then drops it from the address.
export function activityAddress(filters: Partial<ActivityFilters> = {}, charityId?: string | null): string {
  return `/activity${activityQuery(filters, charityId ? new URLSearchParams({ charity: charityId }) : undefined)}`;
}

// The day a line is listed under, on this device's clock: "Today",
// "Yesterday", then the date.
export function dayHeading(iso: string, now: Date = new Date()): string {
  const words = agoWords(iso, now);
  if (words === 'today') return 'Today';
  if (words === 'yesterday') return 'Yesterday';
  // A sponsor's History runs back for years, so a day in another year says
  // which. The Activity page reaches back 90 days and sees this only in January.
  const then = new Date(iso);
  return then.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(then.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
}

// A list's lines under a heading for each day, in the order they already have.
export function byDay<T extends { at: string }>(items: T[], now: Date = new Date()): { day: string; items: T[] }[] {
  const out: { day: string; items: T[] }[] = [];
  for (const item of items) {
    const day = dayHeading(item.at, now);
    const last = out[out.length - 1];
    if (last && last.day === day) last.items.push(item);
    else out.push({ day, items: [item] });
  }
  return out;
}

// The mark a line is drawn with: its channel's, and a follow-up's own, since
// a follow-up is filed under Notes and is not a note.
export type TimelineMark = TimelineChannel | 'follow-up';
export function markOf(item: Pick<TimelineItem, 'channel' | 'source'>): TimelineMark {
  return item.source === 'follow_ups' ? 'follow-up' : item.channel;
}

// The side of the conversation a line sits on: the sponsor's, the charity's,
// or neither. It is the line's own direction, with one case to settle: a call
// or an email note typed by hand has no direction, and records a try by the
// charity, so it sits on the charity's side. A meeting takes two, and a
// research note or a follow-up was said to nobody: neither side.
export type TimelineSide = 'them' | 'us' | 'none';
export function sideOf(item: Pick<TimelineItem, 'direction' | 'typed' | 'channel'>): TimelineSide {
  if (item.direction === 'in') return 'them';
  if (item.direction === 'out') return 'us';
  return item.typed && (item.channel === 'call' || item.channel === 'email') ? 'us' : 'none';
}

// Two letters for a person, from their name or from the first part of their
// address: "Rep One" and "rep.one" are both RO, "morgan" is MO.
export function initialsOf(name: string | null | undefined): string {
  const words = (name ?? '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (words.length === 0) return '';
  const first = [...words[0]][0];
  const second = words.length > 1 ? [...words[words.length - 1]][0] : [...words[0]][1] ?? '';
  return (first + second).toUpperCase();
}

// --- The next move a line offers -----------------------------------------------------

export type FollowOnKind = 'call' | 'email' | 'text';

// One thing a rep can do from a line: ring again, write again, text back.
// `contactId` is the person the line was with, or null for the sponsor's
// primary person on calls and texts. Write again always names a contact.
// `number` is the number a call or a text came IN from: the
// page offers the move only where it would go back to that same number, so a
// reply never lands on somebody else's phone.
export type FollowOn = { reply?: { messageId: string; subject: string; email: string }; kind: FollowOnKind; label: string; contactId: string | null; number: string | null };

// The number an item came in from, where its row has one (a call's and a
// text's both call it other_number).
function cameFrom(item: TimelineItem): string | null {
  if (item.direction !== 'in') return null;
  const row = item.source === 'calls' ? (item.detail as CallDetail | null)?.call : item.detail;
  const n = (row as { other_number?: unknown } | null | undefined)?.other_number;
  return typeof n === 'string' ? n.trim() || null : null;
}

// Which lines offer a next move, by the line's key. `items` are newest first,
// as mergeTimeline leaves them.
//
// A long History would fill with "Call again" if every unanswered call offered
// it, so only the newest line of each kind, for each sponsor, may:
//   - the newest call, when it was through the app and nobody answered, and
//     nothing since shows the sponsor was reached (an answered call, a
//     meeting, a text back);
//   - the newest email, when the app sent it and it was not refused. A bounce
//     or a spam complaint offers nothing: writing again is the wrong move;
//   - the newest text, when it came from the sponsor and did not ask to stop.
// A rep's own typed call or email note counts as the newest of its kind: they
// have tried since, and the app cannot know how it went.
//
// An archived sponsor is offered nothing, on any line. `quiet` says which
// sponsors those are, by id: a sponsor's page answers for its one sponsor, the
// Activity page for each sponsor it lists. The rule is here and nowhere else,
// so the two pages cannot come to differ.
export function followOns(items: TimelineItem[], quiet?: (sponsorId: string) => boolean): Map<string, FollowOn> {
  const out = new Map<string, FollowOn>();
  const newest = new Map<string, TimelineItem>();
  const reached = new Set<string>();
  for (const item of items) {
    const sponsor = item.customerId ?? '';
    if (quiet?.(sponsor)) continue;
    const first = (kind: FollowOnKind) => {
      const k = `${sponsor}:${kind}`;
      const prior = newest.get(k);
      if (prior) {
        // A display tie-breaker cannot decide which send or STOP came last.
        if (item.key !== prior.key && Date.parse(item.at) === Date.parse(prior.at)) out.delete(prior.key);
        return false;
      }
      newest.set(k, item);
      return true;
    };
    if (item.channel === 'call' && first('call')) {
      const number = cameFrom(item);
      const canReturn = item.direction !== 'in' || !!number;
      if (canReturn && item.source === 'calls' && item.attempt !== 'answered' && !reached.has(sponsor)) {
        out.set(item.key, {
          kind: 'call',
          label: item.direction === 'in' ? 'Call back' : 'Call again',
          contactId: item.contactId,
          number,
        });
      }
    } else if (item.channel === 'email' && first('email')) {
      if (sponsor && item.source === 'email_log' && item.contactId && item.tone !== 'bad') {
        out.set(item.key, { kind: 'email', label: 'Write again', contactId: item.contactId, number: null });
      }
    } else if (item.channel === 'text' && first('text')) {
      const number = cameFrom(item);
      if (number && item.tone !== 'bad') {
        out.set(item.key, { kind: 'text', label: 'Reply by text', contactId: item.contactId, number });
      }
    }
    if (item.attempt === 'answered') reached.add(sponsor);
  }
  return out;
}

// Whether a page may offer a line's next move, given what is on file for the
// person the line was with: the number a call or a text to them would go to
// (their own, else the sponsor's front door), their email address, and
// whether the charity's line may text.
//   - a call needs a number; an email an address; a text a US number and a
//     line that may text;
//   - a call or a text that came IN is answered only at the number it came
//     from. If the number on file is another one, nothing is offered: better
//     no button than a reply on a stranger's phone.
export function mayFollowOn(
  next: FollowOn,
  on: { phone: string | null | undefined; email: string | null | undefined; mayText: boolean },
): boolean {
  const phone = on.phone?.trim() || null;
  if (next.kind === 'email') return !!next.contactId && !!on.email?.trim();
  if (!phone) return false;
  if (next.number && usNumber(phone) !== next.number) return false;
  if (next.kind === 'text') return on.mayText && !!usNumber(phone);
  return true;
}

// What a sponsor's page does with `?compose=` in its address: the word a
// Calendar row's Email and the Activity page's "Write again" send it.
// 'primary' stands for the sponsor's primary person; anything else is a
// person's id. A link can outlive that person or their address. Never open
// the composer on the primary person as a substitute.
export function composeFromAddress(
  param: string | null,
  on: {
    primaryEmail: string | null | undefined;
    contacts: readonly { id: string; email?: string | null }[];
    archived: boolean;
  },
): { open: true; to: string | null } | { open: false; noAddress: boolean } {
  if (!param) return { open: false, noAddress: false };
  if (on.archived) return { open: false, noAddress: false };
  const to = param === 'primary' ? null : param;
  const address = to ? on.contacts.find((person) => person.id === to)?.email : on.primaryEmail;
  return address?.trim() ? { open: true, to } : { open: false, noAddress: true };
}
