import { useState } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { TimeBox } from '@/components/FollowUpParts';
import { hhmm } from '@/lib/followUpTime';
import { meetingReason, timeWords } from '@/lib/meetingLink';
import { canOwn, personFirstName, shortDate } from '@/lib/relationships';
import { useFollowUpDay } from '@/state/followUpDay';
import { useCreateFollowUp } from '@/state/notes';
import { useFollowUpTime, useRelationshipColumns, useTeammates } from '@/state/relationships';

// Asked once an email with the rep's meeting link has gone (card #7, step 4):
// when is the call? A date, and a time if there is one, set a follow-up on
// the rep's own calendar under the person the email went to. Once a
// follow-up can hold a time of day (card #4, question 6) the time goes there
// and the words are "Video call". Until then the time is kept in the words:
// "Video call at 2:00 pm". Nothing is written unless the rep presses Set.
export function MeetingFollowUp({
  customerId,
  charityId,
  person,
  lead = 'Sent. ',
  onClose,
}: {
  customerId: string;
  charityId: string;
  // The person the email went to, or null.
  person: { id: string; first_name: string | null; last_name: string | null; email?: string | null } | null;
  // What the question opens with.
  lead?: string;
  onClose: () => void;
}) {
  const { user } = useAuth();
  // True once the database can say who a follow-up is with.
  const withPeople = useRelationshipColumns();
  const teammates = useTeammates(charityId);
  // Someone who is not a member of this charity cannot own a follow-up.
  const ownsFollowUps = !withPeople || canOwn(user?.id ?? null, teammates.data ?? []);
  const { todayYmd, zone } = useFollowUpDay(charityId);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const create = useCreateFollowUp();
  const [error, setError] = useState<string | null>(null);

  // True once the database has follow_ups.due_time.
  const withTime = useFollowUpTime();
  const who = person ? personFirstName(person) : null;
  const reason = meetingReason(withTime ? '' : time);
  // Said after the words when the time is held beside them, not in them.
  const at = withTime && timeWords(time) ? ` at ${timeWords(time)}` : '';

  async function set() {
    if (!date || date < todayYmd) return;
    setError(null);
    try {
      await create.mutateAsync({
        customer_id: customerId,
        charity_id: charityId,
        due_date: date,
        reason,
        // The database gives it to whoever made it.
        ...(withPeople ? { contact_id: person?.id ?? null } : {}),
        ...(withTime ? { due_time: hhmm(time) } : {}),
      });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the follow-up.');
    }
  }

  return (
    <div className="space-y-3" role="group" aria-label="When is the video call?">
      <p className="font-medium">
        {lead}
        {who ? `When is the video call with ${who}?` : 'When is the video call?'}
      </p>
      <p className="text-xs text-ink-500 dark:text-ink-400">
        If a day is agreed, put it on your calendar now. If you are waiting to hear, leave it and set it when they
        answer.
      </p>
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <label className="label" htmlFor="meeting-date">
            Day · {zone ?? 'Device time'}
          </label>
          <input
            id="meeting-date"
            type="date"
            className="field"
            value={date}
            min={todayYmd}
            disabled={create.isPending}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div className="min-w-0 flex-1">
          <label className="label" htmlFor="meeting-time">
            Time (optional)
          </label>
          <TimeBox
            id="meeting-time"
            value={time}
            disabled={create.isPending}
            onChange={(e) => setTime(e.target.value)}
          />
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn-ghost flex-1 py-2 text-sm" onClick={onClose} disabled={create.isPending}>
          No day yet
        </button>
        <button type="button" className="btn-primary flex-1 py-2 text-sm" onClick={set} disabled={create.isPending || !date || date < todayYmd}>
          {create.isPending ? 'Saving...' : date ? `Set for ${shortDate(date, todayYmd)}` : 'Set follow-up'}
        </button>
      </div>
      <p className="text-xs text-ink-500 dark:text-ink-400">
        {ownsFollowUps
          ? `It goes on your calendar as "${reason}"${at}${who ? `, under ${who}` : ''}.`
          : `You are not a member of this charity, so "${reason}"${at} belongs to nobody until a member takes it under Everyone.`}
      </p>
    </div>
  );
}
