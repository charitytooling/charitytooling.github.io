import { onlineManager } from '@tanstack/react-query';
import { coreTimeline, hasOutcome, mergeTimeline, type EmailDetail, type TimelineItem } from '@/lib/timeline';
import type { TextMessage } from '@/lib/texts';
import type { InboxEmail, InboxMail, InboxText, Ownership, useInbox, useInboxOwnership } from '@/state/inbox';
import { savedMailItem } from '../contact/timeline/gmailSource';
import { textItems } from '../contact/timeline/textSource';

export type Review = {
  key: string;
  customerId: string;
  sponsor: string;
  at: string;
  contactId: string | null;
  repId: string | null;
  guidance: string;
  label: string;
  text: string | null;
  source: 'texts' | 'emails' | 'mail';
  outcome: 'answered' | 'undelivered';
};

// A task for another person at the same sponsor is never evidence here.
export function matchingTasks(ownership: Ownership, customer: string, contact: string | null) {
  return (ownership.tasks.get(customer) ?? []).filter((t) => t.contact_id === null || t.contact_id === contact);
}

function guidance(failed: boolean, text: TextMessage | null, email?: string | null) {
  if (!failed) return 'Check for a later response.';
  if (text?.status === 'refused' || text?.error_code === 21610 || text?.refused_for === 'opted-out') {
    return 'Opt-out recorded. Do not text this number.';
  }
  switch (email?.toLowerCase()) {
    case 'bounced': return 'Check the address before any further email.';
    case 'complained': return 'Review the complaint. Do not resend.';
    default: return 'Check delivery details and consent.';
  }
}

// History identifies the event, never its subject or the person who filed it.
export function historyLink(customerId: string, event: string) {
  return `/contact/${customerId}?${new URLSearchParams({ event })}`;
}

// Use History's keys, outcomes and provider deduplication. Newer team
// activity wins even when a filter would hide the rep who responded.
export function reviewList(
  { texts = [], emails = [], mail = [] }: { texts?: InboxText[]; emails?: InboxEmail[]; mail?: InboxMail[] },
  rep: string | null, ownership?: Ownership,
): Review[] {
  const names = new Map<string, string>();
  for (const row of [...texts, ...emails, ...mail]) {
    if (row.customer) names.set(row.customer.id, row.customer.display_name?.trim() || 'Unnamed sponsor');
  }
  // A message can be saved from two mailboxes. A later message in
  // either saved conversation supersedes both copies of the same reply.
  const superseded = new Set<string>();
  const saved = new Map<string, { thread: string; message: string }>();
  const contacts = new Map<string, string | null>();
  const messages: TimelineItem[] = [];
  for (const m of mail) {
    const thread = m.thread;
    if (!m.sent_at || !thread || thread.id !== m.thread_id || thread.customer_id !== m.customer_id ||
      thread.charity_id !== m.charity_id) continue;
    const message = m.customer_id + ':' + (m.rfc_message_id?.trim() || m.id);
    const last = Date.parse(thread.last_mail_at ?? '');
    if (Date.parse(m.sent_at) < last) superseded.add(message);
    if (Date.parse(m.sent_at) !== last) continue;
    const item = savedMailItem(m, thread);
    // Copies saved against different people only support sponsor-wide tasks.
    if (!contacts.has(message)) contacts.set(message, item.contactId);
    else if (contacts.get(message) !== item.contactId) contacts.set(message, null);
    saved.set(item.key, { thread: thread.id, message });
    messages.push(item);
  }
  const items = mergeTimeline(
    textItems(texts.filter((t) => !t.set_aside_at)),
    coreTimeline({ emails, notes: [], calls: [], followUps: [] }),
    messages,
  );
  const newest = new Map<string, TimelineItem>();
  const ambiguous = new Set<string>();
  const reviews = new Map<string, Review>();
  for (const item of items) {
    const id = item.customerId;
    if (!id || !names.has(id)) continue;
    const text = item.source === 'text_messages' ? item.detail as TextMessage : null;
    const email = item.source === 'email_log' ? (item.detail as EmailDetail).email : null;
    const savedMail = saved.get(item.key);
    const destination = text?.other_number || email?.to_email.trim().toLowerCase() || savedMail?.thread;
    if (!destination) continue;
    const conversation = [item.source, id, destination].join(':');
    const prior = newest.get(conversation);
    if (prior) {
      // A display tie-break cannot decide whether STOP or a send came last.
      if (Date.parse(prior.at) === Date.parse(item.at)) ambiguous.add(prior.key);
      continue;
    }
    newest.set(conversation, item);
    if (text && (text.keyword || (item.direction === 'in' && text.status !== 'received'))) continue;
    if (savedMail && superseded.has(savedMail.message)) continue;
    const failed = hasOutcome(item, 'undelivered');
    if (!failed && !(item.direction === 'in' && hasOutcome(item, 'answered'))) continue;
    if (rep && item.repId !== rep) {
      // Future tasks provide context but do not expand Today's shared-line rule.
      if (!text || failed || item.repId || !ownership) continue;
      const { day } = ownership;
      const due = day && matchingTasks(ownership, id, item.contactId)
        .some((t) => t.assigned_to === rep && t.due_date <= day);
      if (!ownership.accounts.get(id)?.includes(rep) && !due) continue;
    }
    const key = savedMail?.message ?? item.key;
    if (reviews.has(key)) continue;
    reviews.set(key, {
      key: item.key, customerId: id, sponsor: names.get(id)!, at: item.at, repId: item.repId, text: item.text,
      contactId: savedMail ? contacts.get(savedMail.message) ?? null : item.contactId,
      guidance: guidance(failed, text, email?.status),
      label: failed ? item.label + ' · ' + item.outcome : text ? 'Incoming text' : 'Saved email reply',
      source: text ? 'texts' : email ? 'emails' : 'mail',
      outcome: failed ? 'undelivered' : 'answered',
    });
  }
  return [...reviews.values()].filter((r) => !ambiguous.has(r.key));
}

// A teammate can reply, file the message elsewhere or hand off the sponsor
// while this list is open. Recheck the evidence that put this row in view.
export async function checkReview(
  row: Review, inbox: ReturnType<typeof useInbox>, rep: string | null,
  ownership: ReturnType<typeof useInboxOwnership>,
) {
  const shared = row.source === 'texts' && row.outcome === 'answered' && !row.repId && !!rep;
  if (!onlineManager.isOnline() || inbox[row.source].isPaused || (shared && ownership.isPaused)) return 'unavailable';
  // A cancelled refetch can otherwise resolve with the previous data.
  const [result, assignments] = await Promise.all([
    inbox[row.source].refetch({ throwOnError: true }).catch(() => null),
    shared ? ownership.refetch({ throwOnError: true }).catch(() => null) : null,
  ]);
  if (!result?.isSuccess || result.isPaused) return 'unavailable';
  const source = { [row.source]: result.data.rows };
  const matches = (r: Review) => r.key === row.key && r.customerId === row.customerId;
  if (shared && (!assignments?.isSuccess || assignments.isPaused)) return 'unavailable';
  const data = assignments?.data;
  if (reviewList(source, rep, data).some(matches)) return 'current';
  if (shared && reviewList(source, null).some(matches)) {
    return data?.missing.length || data?.cut || !data?.day ? 'unavailable' : 'coverage';
  }
  return 'changed';
}
