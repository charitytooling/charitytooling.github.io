import { localParts } from '../../supabase/functions/_shared/meeting_time';
import type { Database } from './database.types';
import { byDayThenTime } from './followUpTime';
import { dueLabel } from './relationships';
import { didNotGo } from './texts';
import { emailOutcome } from './timeline';

type Tables = Database['public']['Tables'];
type Row<T extends keyof Tables, K extends keyof Tables[T]['Row']> = Pick<Tables[T]['Row'], K>;
type EventKeys = 'id' | 'charity_id' | 'customer_id';
type Task = Tables['follow_ups']['Row'];
type Meeting = Row<'meetings', EventKeys | 'rep_id' | 'starts_at' | 'minutes' | 'meet_url'>;
type Gift = Row<'donations', EventKeys | 'created_by' | 'receipt_sent_at' | 'received_date' | 'amount_cents' | 'currency'>;

export type TodaySources = {
  tasks: Task[];
  meetings: Meeting[];
  approaches: Row<'approaches', 'charity_id' | 'customer_id' | 'rep_id' | 'closed_at'>[];
  calls: Row<'calls', EventKeys | 'contact_id' | 'rep_id' | 'started_at' | 'direction' | 'status'>[];
  texts: Row<'text_messages', EventKeys | 'contact_id' | 'rep_id' | 'other_number' | 'created_at' | 'direction' | 'status' | 'keyword'>[];
  emails: Row<'email_log', EventKeys | 'to_email' | 'status' | 'sent_by' | 'sent_at'>[];
  mail: (Row<'sponsor_mail_messages', EventKeys | 'thread_id' | 'sent_at' | 'from_sponsor'> & {
    thread: Row<'sponsor_mail_threads', 'user_id' | 'last_mail_at' | 'customer_id' | 'charity_id'> | null;
  })[];
  gifts: Gift[];
  prospects: (Row<'customers', 'id' | 'charity_id' | 'fit' | 'fit_set_by' | 'archived_at' | 'last_contacted_at' | 'website_phone' | 'filing_phone'> & {
    customer_contacts: Row<'customer_contacts', 'email' | 'phone'>[];
  })[];
};

type Review = { at: number; label: string; kind: 'call' | 'reply' | 'delivery' };
export type DayItem = {
  key: string;
  customerId: string;
  group: 'overdue' | 'schedule' | 'review' | 'receipts' | 'suggestions';
  task?: Task;
  meeting?: Meeting;
  gift?: Gift;
  events: Review[];
};

// Keep the charity's calendar day even if the delegate's device is elsewhere.
export function charityDay(now: Date, zone: string) {
  try {
    return localParts(now, zone).day;
  } catch {
    return null;
  }
}

// A rep opening a sponsor from Today may be a calendar day ahead of the charity.
// If the charity clock is unavailable, show the stored date without guessing.
export function commitmentDate(due: string, now: Date, zone?: string | null) {
  const day = zone && charityDay(now, zone);
  return day ? dueLabel(due, day).text : due;
}

export function buildDay(data: TodaySources, charity: string, rep: string, day: string, zone: string): DayItem[] {
  if (!charity || !rep) return [];
  const items = new Map<string, DayItem>();
  const accounts = new Set(data.approaches.filter((a) =>
    a.charity_id === charity && a.rep_id === rep && a.closed_at === null).map((a) => a.customer_id));
  const meetings = new Map(data.meetings.filter((m) =>
    m.charity_id === charity && m.rep_id === rep && m.meet_url).map((m) => [m.id, m]));
  const due = new Map<string, DayItem>();
  const busy = new Set(accounts);
  for (const t of data.tasks) {
    if (t.charity_id !== charity || t.assigned_to !== rep || !['open', 'snoozed'].includes(t.status)) continue;
    busy.add(t.customer_id);
    // A scheduled Meet is already a follow-up. Use the actual instant for
    // today's slot, even if the charity changed zones after scheduling.
    const meeting = t.google_meeting_id ? meetings.get(t.google_meeting_id) : undefined;
    if (meeting && meeting.customer_id !== t.customer_id) continue;
    const slot = meeting && localParts(new Date(meeting.starts_at), zone);
    const task = slot ? { ...t, due_date: slot.day, due_time: slot.time } : t;
    if (task.due_date > day || (task.google_meeting_id && task.due_date === day && !meeting)) continue;
    const key = task.google_meeting_id ? 'meet:' + task.google_meeting_id : 'task:' + task.id;
    if (items.has(key)) continue;
    const item: DayItem = {
      key, customerId: task.customer_id, group: task.due_date < day ? 'overdue' : 'schedule',
      task, meeting: task.due_date === day ? meeting : undefined, events: [],
    };
    items.set(key, item);
    if (!task.google_meeting_id) {
      const person = task.customer_id + ':' + (task.contact_id ?? '');
      const first = due.get(person);
      if (!first?.task || byDayThenTime(task, first.task) < 0) due.set(person, item);
    }
  }

  // A shared inbound event belongs in context on an assigned task, or on
  // an account this rep holds. Never infer ownership from saving a note.
  function review(id: string, event: Review, incoming?: { contact_id: string | null; rep_id: string | null }) {
    if (incoming) {
      const task = due.get(id + ':' + (incoming.contact_id ?? '')) ?? due.get(id + ':');
      if (task) {
        task.events.push(event);
        return;
      }
      if (!incoming.rep_id && !accounts.has(id)) return;
    }
    const key = 'review:' + id;
    const item = items.get(key) ?? { key, customerId: id, group: 'review', events: [] };
    item.events.push(event);
    items.set(key, item);
    busy.add(id);
  }

  // Sources arrive newest first. Compare before filtering by sender so
  // another rep's later message to the same destination counts too.
  const seen = new Set<string>();
  function newest(key: string) {
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }
  for (const c of data.calls) {
    const id = c.customer_id;
    if (!id || c.charity_id !== charity || c.direction !== 'inbound' ||
      (c.status !== 'missed' && c.status !== 'voicemail') || !newest('call:' + id)) continue;
    if (c.rep_id && c.rep_id !== rep) continue;
    review(id, { kind: 'call', label: c.status === 'voicemail' ? 'Voicemail' : 'Missed call', at: Date.parse(c.started_at) },
      c);
  }
  for (const t of data.texts) {
    const id = t.customer_id;
    if (!id || t.charity_id !== charity || !t.other_number || !newest('text:' + id + ':' + t.other_number)) continue;
    if (t.keyword || (t.rep_id && t.rep_id !== rep)) continue;
    const at = Date.parse(t.created_at);
    if (t.direction === 'inbound' && t.status === 'received') {
      review(id, { kind: 'reply', label: 'Incoming text', at }, t);
    } else if (t.direction === 'outbound' && t.rep_id === rep && didNotGo(t)) {
      review(id, { kind: 'delivery', label: 'Text didn’t arrive', at });
    }
  }
  for (const e of data.emails) {
    const id = e.customer_id;
    if (!id || e.charity_id !== charity || !newest('email:' + id + ':' + e.to_email.trim().toLowerCase())) continue;
    const outcome = emailOutcome(e.status);
    if (e.sent_by === rep && outcome.tone === 'bad') {
      review(id, { kind: 'delivery', label: 'Email · ' + outcome.outcome, at: Date.parse(e.sent_at) });
    }
  }
  for (const m of data.mail) {
    if (m.charity_id !== charity || m.thread?.user_id !== rep || m.thread.charity_id !== charity ||
      m.thread.customer_id !== m.customer_id || !m.sent_at || !m.from_sponsor ||
      Date.parse(m.sent_at) !== Date.parse(m.thread.last_mail_at ?? '') || !newest('mail:' + m.thread_id)) continue;
    review(m.customer_id, { kind: 'reply', label: 'Saved email reply', at: Date.parse(m.sent_at) });
  }
  for (const gift of data.gifts) {
    if (gift.charity_id !== charity || gift.created_by !== rep || gift.receipt_sent_at !== null) continue;
    const key = 'gift:' + gift.id;
    busy.add(gift.customer_id);
    items.set(key, { key, group: 'receipts', customerId: gift.customer_id, gift, events: [] });
  }
  for (const s of data.prospects) {
    if (s.charity_id !== charity || s.archived_at !== null || s.fit !== 'fit' || s.fit_set_by !== rep ||
      s.last_contacted_at || busy.has(s.id)) continue;
    if (!s.website_phone?.trim() && !s.filing_phone?.trim() &&
      !s.customer_contacts.some((c) => c.phone?.trim() || c.email?.trim())) continue;
    const key = 'fit:' + s.id;
    items.set(key, { key, group: 'suggestions', customerId: s.id, events: [] });
  }
  for (const item of items.values()) item.events.sort((a, b) => b.at - a.at);
  return [...items.values()];
}
