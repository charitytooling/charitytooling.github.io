import { byDayThenTime } from '@/lib/followUpTime';
import type { Call } from '@/lib/phone';
import type { FollowUpRow } from '@/state/notes';
import type { Destination } from './outgoingDraft';

export type Outreach = Pick<Destination, 'user' | 'charity' | 'sponsor' | 'person'> & {
  channel: 'email' | 'text' | 'call' | 'note';
};

// Use the recipient at dispatch, including a non-primary person picked in the
// email editor. A scheduled or pasted Meet link needs no general reminder.
export function messageOutreach(to: Destination, body: string, meeting: boolean, status?: string): Outreach | null {
  if (meeting || /\bmeet\.google\.com\//i.test(body)) return null;
  if (to.channel === 'text' && !['queued', 'sending', 'sent', 'delivered'].includes(status ?? '')) return null;
  const { user, charity, sponsor, person, channel } = to;
  return { user, charity, sponsor, person, channel };
}

export function callOutreach(call: Call, customerId: string | null, charityId: string | null): Outreach | null {
  if (call.direction !== 'outbound' || call.status !== 'completed' || !call.answered_at || !call.rep_id ||
      !customerId || call.customer_id !== customerId || call.charity_id !== charityId) return null;
  return { user: call.rep_id, charity: call.charity_id, sponsor: customerId, person: call.contact_id, channel: 'call' };
}

// Ownership never narrows the search. A teammate's commitment, an unassigned
// task, a snoozed item or a scheduled Meet also occupies this person's slot.
export function matchingTask(to: Outreach, rows: FollowUpRow[]) {
  return rows.filter((row) => row.customer_id === to.sponsor && row.charity_id === to.charity &&
    (row.contact_id ?? null) === to.person && row.status !== 'done').sort(byDayThenTime)[0];
}
