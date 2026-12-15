import { createContext, useContext, useState, type ReactNode } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { normEin } from '@/lib/approaches';
import { usNumber } from '@/lib/phone';
import { useApproachSignals, useApproachesTable } from '@/state/approaches';
import { useMyCharities } from '@/state/charities';
import { displayName, useCustomer } from '@/state/customers';
import { useMeeting, useSchedule, type Meeting, type Slot } from '@/state/meetings';
import { useAppCalling } from '@/state/phone';
import { useCustomerTexts, useLineTexts } from '@/state/texts';
import { EmailComposer } from '@/routes/contact/EmailComposer';
import { inviteLine } from '@/routes/contact/MeetingDraft';
import { TextComposer } from '@/routes/contact/TextComposer';
import { askConfirm } from './ConfirmDialog';
import { MeetingTime, meetingWhen } from './MeetingTime';
import { Modal } from './Modal';

const Manage = createContext<(meeting: Meeting) => void>(() => {});

// Moving a meeting can unmount its row (different day, month or filter).
// Keep the result and the optional update text outside the agenda.
export function MeetingProvider({ children }: { children: ReactNode }) {
  const [editing, setEditing] = useState<Meeting | null>(null);
  return (
    <Manage.Provider value={setEditing}>
      {children}
      {editing && <ManageMeeting key={editing.id} meeting={editing} close={() => setEditing(null)} />}
    </Manage.Provider>
  );
}

export function MeetingActions({ id, charity, done }: { id: string; charity: string; done?: boolean }) {
  const { user } = useAuth();
  const manage = useContext(Manage);
  const { data: meeting, isError } = useMeeting(id, charity);
  if (!meeting) return <p className="text-xs" role="status">{isError ? 'Meeting unavailable. Refresh to check your calendar.' : 'Loading meeting…'}</p>;
  const mine = user?.id === meeting.rep_id;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <span className="text-ink-500 dark:text-ink-400">{meeting.minutes} min{mine && ' · On your Google calendar'}</span>
      {!done && (
        <a className="inline-flex min-h-11 items-center font-semibold text-accent dark:text-blue-300" href={meeting.meet_url}
          target="_blank" rel="noopener noreferrer">Join Meet ↗</a>
      )}
      {mine && <button type="button" className="min-h-11 font-medium text-accent dark:text-blue-300" onClick={() => manage(meeting)}>
        Manage meeting
      </button>}
    </div>
  );
}

function ManageMeeting({ meeting: m, close }: { meeting: Meeting; close: () => void }) {
  const schedule = useSchedule();
  const [result, setResult] = useState<{ moved?: Meeting } | null>(null);
  const [writing, setWriting] = useState(false);
  const customer = useCustomer(m.customer_id).data;
  const charity = useMyCharities().data?.find((c) => c.id === m.charity_id);
  const isText = m.channel === 'text';
  const calling = useAppCalling(isText ? m.charity_id : null, m.rep_id);
  const textsOn = useLineTexts(calling.line?.id);
  const texts = useCustomerTexts(isText ? m.customer_id : null, isText && calling.hasTables, textsOn);
  const hasApproaches = useApproachesTable();
  const signals = useApproachSignals(m.charity_id, hasApproaches);
  const person = customer?.customer_contacts?.find((c) => c.id === m.contact_id);
  const name = [person?.first_name, person?.last_name].filter(Boolean).join(' ') || (customer ? displayName(customer) : 'Google Meet');
  const number = usNumber(person?.phone?.trim() || customer?.website_phone?.trim() || customer?.filing_phone);
  const before = meetingWhen(m.starts_at, m.time_zone);
  const canText = isText && textsOn && customer && !customer.archived_at && (!m.contact_id || person);
  const canEmail = !isText && customer && !customer.archived_at && person?.email?.trim();
  const lock = signals.data?.get(normEin(customer?.ein) ?? '')?.mine_charity_name ?? null;
  const moved = result?.moved;
  const when = moved ? meetingWhen(moved.starts_at, moved.time_zone) : before;

  const durationOnly = moved && Date.parse(moved.starts_at) === Date.parse(m.starts_at);
  const update = moved && (durationOnly
    ? 'Our video call on ' + when + ' will now last ' + moved.minutes + ' minutes.'
    : 'Our video call is now scheduled for ' + when + ' (' + moved.minutes + ' minutes).');

  function move(slot: Slot) {
    schedule.mutate({ action: 'move', charity_id: m.charity_id, meeting_id: m.id, previous: m.starts_at, previous_minutes: m.minutes, ...slot },
      { onSuccess: (meeting) => setResult({ moved: meeting }) });
  }

  async function cancel() {
    if (!await askConfirm('Remove the meeting for ' + before + ' and its follow-up? ' +
      (isText ? 'You can send a cancellation text afterward.' : 'Google will notify the guest.'),
      { confirmLabel: 'Cancel meeting', cancelLabel: 'Keep meeting', danger: true })) return;
    schedule.mutate({ action: 'cancel', charity_id: m.charity_id, meeting_id: m.id,
      previous: m.starts_at, previous_minutes: m.minutes }, { onSuccess: () => setResult({}) });
  }
  if (writing && canEmail && customer) {
    return <EmailComposer customer={customer} initialContactId={m.contact_id} existingMeeting={m} lockedFor={lock} onClose={close} />;
  }
  if (writing && canText && number && calling.line && customer) {
    return <TextComposer
      charityId={m.charity_id} customerId={m.customer_id} contactId={m.contact_id}
      sponsorName={displayName(customer)} person={person}
      who={name || 'the sponsor'} number={number} charityName={charity?.name ?? 'this charity'}
      lineNumber={calling.line.phone_number} lockedFor={lock}
      hasEarlierTexts={(texts.data ?? []).some((t) => t.direction === 'outbound' && t.other_number === number && t.status !== 'refused' && t.status !== 'failed')}
      updatedMeeting={result ? moved : m}
      initialMessage={!result ? inviteLine(m) : moved ? update + '\n' + moved.meet_url : 'Our video call for ' + before + ' has been canceled.'}
      onClose={close}
    />;
  }
  return (
    <Modal title={result ? moved ? 'Meeting updated' : 'Meeting canceled' : 'Manage Google Meet'}
      onClose={() => { if (!schedule.isPending) close(); }}>
      <div className="space-y-3 text-sm">
        <p className="font-medium">{name} · {when} · {moved?.minutes ?? m.minutes} min</p>
        {result ? (
          <>
            <p role="status">{moved ? 'Your calendar and follow-up are up to date. The link is unchanged.'
              : 'The event and follow-up were removed.'} {isText ? 'No text was sent.' : 'Google was asked to notify the guest.'}</p>
            {canText && number && calling.line && <button className="btn-primary w-full" onClick={() => setWriting(true)}>
              {moved ? 'Review update text' : 'Review cancellation text'}
            </button>}
            <button type="button" className="btn-ghost w-full" onClick={close}>Done</button>
          </>
        ) : (
          <>
            {Date.parse(m.starts_at) > Date.now() && (canEmail || (canText && number && calling.line)) && (
              <button type="button" className="btn-ghost w-full" disabled={schedule.isPending}
                onClick={() => setWriting(true)}>
                {isText ? 'Draft a text with this link' : 'Draft an email with this link'}
              </button>
            )}
            <MeetingTime charity={m.charity_id} current={m} zone={m.time_zone} disabled={schedule.isPending}
              label={isText ? 'Save changes' : 'Save and notify guest'} onSubmit={move}>
              <p className="text-xs">{isText ? 'You can review an update text after saving changes.'
                : 'Google will email the guest about the change.'}</p>
            </MeetingTime>
            {schedule.error && <p role="alert" className="text-red-600 dark:text-red-400">{schedule.error.message}</p>}
            <button type="button" disabled={schedule.isPending} className="w-full min-h-11 text-red-600 dark:text-red-400" onClick={cancel}>Cancel meeting</button>
          </>
        )}
      </div>
    </Modal>
  );
}
