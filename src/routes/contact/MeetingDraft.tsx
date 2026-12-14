import { useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { askConfirm } from '@/components/ConfirmDialog';
import { MeetingTime, meetingWhen } from '@/components/MeetingTime';
import { addToMessage } from '@/lib/materials';
import { meetingMarkdown } from '@/lib/meetingLink';
import { useMyCharities } from '@/state/charities';
import { MeetingError, useMeetingStatus, useSchedule, type Meeting, type Request, type Slot } from '@/state/meetings';

type Make = Extract<Request, { action: 'make' }>;
type Options = {
  charity: string; sponsor: string; person: string | null; channel: Meeting['channel'];
  email?: string | null; body: string; setBody: Dispatch<SetStateAction<string>>;
  existing?: Meeting;
  draftId: string;
  signature?: string; enabled?: boolean; onMade?: () => void; onCanceled?: () => void;
};

export function meetingMessage(m: Meeting, recipient: string) {
  return { meeting_id: m.id, meeting_start: m.starts_at, meeting_minutes: m.minutes, meeting_recipient: recipient };
}

export function inviteLine(m: Meeting) {
  const link = m.channel === 'text' ? m.meet_url : meetingMarkdown(m.meet_url);
  return 'Our video call is scheduled for ' + meetingWhen(m.starts_at, m.time_zone) + ' (' + m.minutes + ' minutes).\n' + link;
}

// Only the request id and time survive an interrupted tab. Never store a
// name, address, phone number, meeting URL or message in browser storage.
type Pending = Slot & { meeting_id: string; expires: number };
function pendingFor(key: string): Pending | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(key) ?? 'null') as Pending | null;
    if (!p || !Number.isFinite(p.expires) || p.expires <= Date.now() || typeof p.day !== 'string' || typeof p.time !== 'string' ||
        typeof p.meeting_id !== 'string' || !Number.isFinite(p.minutes)) return null;
    return p;
  } catch { return null; }
}

function remember(key: string, request?: Make) {
  try {
    if (!request) sessionStorage.removeItem(key);
    else {
      const { meeting_id, day, time, minutes } = request;
      sessionStorage.setItem(key, JSON.stringify({ meeting_id, day, time, minutes, expires: Date.now() + 86400000 }));
    }
  } catch { /* In private browsing, the in-memory retry still works. */ }
}

// Keep an in-flight request independent of the form. Retrying it can recover
// Google's answer without creating another event, even after a network drop.
export function useMeetingDraft(opts: Options) {
  const { charity, sponsor, person, channel, email, body, setBody, signature, enabled = true } = opts;
  const { user } = useAuth();
  // Includes the exact recipient and channel without storing an address.
  const key = ['pendingMeet', user?.id, opts.draftId].join('.');
  // Older requests had no address binding. Don't retry or cancel one
  // for what might now be a different recipient.
  const legacy = pendingFor(['pendingMeet', user?.id, charity, sponsor, person, channel].join('.'));
  const status = useMeetingStatus(charity, enabled && !opts.existing).data;
  const zone = useMyCharities().data?.find((c) => c.id === charity)?.default_tz;
  const [open, setOpen] = useState(false);
  const [meeting, setMeeting] = useState<Meeting | null>(opts.existing ?? null);
  const originalEmail = useRef(email?.trim());
  const [active, setRequest] = useState<Make | null>(null);
  const pending = !active && !meeting && enabled ? pendingFor(key) : null;
  const request: Make | null = active ?? (pending ? {
    action: 'make', charity_id: charity, customer_id: sponsor, contact_id: person,
    meeting_id: pending.meeting_id, day: pending.day, time: pending.time, minutes: pending.minutes,
    channel, recover_only: true, ...(channel === 'email' ? { guest_email: email?.trim() } : {}),
  } : null);
  const schedule = useSchedule();
  const guard = useRef(false);
  const error = schedule.error;
  const locked = !!meeting || !!request || schedule.isPending;
  const missing = !!meeting && !body.includes(meeting.meet_url);
  const guest = opts.existing ? originalEmail.current : request?.guest_email;
  const target = opts.existing ?? request;
  const changed = target && (target.contact_id !== person || (channel === 'email' && guest !== email?.trim()));
  const busy = schedule.isPending;

  function add(m: Meeting) {
    setBody((before) => addToMessage(before, inviteLine(m), signature));
  }

  async function make(slot: Slot) {
    if (guard.current || meeting || changed) return;
    const payload: Make = request ?? {
      action: 'make', charity_id: charity, customer_id: sponsor, contact_id: person,
      meeting_id: crypto.randomUUID(), channel, ...slot,
      ...(channel === 'email' ? { guest_email: email?.trim() } : {}),
    };
    guard.current = true;
    remember(key, payload);
    setRequest(payload);
    try {
      const made = await schedule.mutateAsync(payload);
      if (made) {
        // Keep the request id through a reload until the rep sends or
        // explicitly discards. Recovery can only check the original event.
        setMeeting(made);
        add(made);
        setOpen(false);
        opts.onMade?.();
      }
    } catch (e) {
      // Only a definitive rejection frees the form for a different request.
      if (e instanceof MeetingError && ['meeting-not-found', 'invalid-time', 'invalid-meeting', 'contact-changed', 'contact-unavailable',
        'sponsor-unavailable', 'not-ready', 'google-refused', 'conference-failed', 'forbidden', 'calendar-unavailable'].includes(e.code)) {
        remember(key);
        setRequest(null);
        setOpen(true);
      }
    } finally { guard.current = false; }
  }

  async function cancel() {
    if (guard.current || !request) return;
    const warning = channel === 'email' ? 'Google will notify the invited guest.' : 'The guest will not receive a text.';
    if (!await askConfirm('Remove this meeting from Google Calendar and your follow-ups? ' + warning,
      { confirmLabel: 'Cancel meeting', cancelLabel: 'Keep meeting', danger: true })) return;
    guard.current = true;
    try {
      await schedule.mutateAsync({ action: 'cancel', charity_id: charity, meeting_id: request.meeting_id,
        previous: meeting?.starts_at, previous_minutes: meeting?.minutes })
        .catch((e) => {
          // Another tab may already have canceled this meeting.
          if (!(e instanceof MeetingError && e.code === 'meeting-not-found')) throw e;
        });
      if (meeting) {
        setBody((before) => before.replace(inviteLine(meeting), '').replaceAll(meetingMarkdown(meeting.meet_url), '')
          .replaceAll(meeting.meet_url, '').trim());
      }
      remember(key);
      setRequest(null);
      setMeeting(null);
      setOpen(false);
      opts.onCanceled?.();
    } catch { /* Leave the error and the cancel action available for another try. */ }
    finally { guard.current = false; }
  }

  async function close(done: () => void) {
    if (guard.current) return;
    if (!locked || await askConfirm(
      meeting ? 'Discard this message? The meeting stays on your calendar. Use Manage meeting to share the link later or cancel it.'
        : 'Google may have created the event. Reopen this draft in the same tab to check the meeting.',
      { confirmLabel: 'Close draft', cancelLabel: 'Keep editing' },
    )) {
      if (meeting && !opts.existing) remember(key);
      done();
    }
  }

  function sent() {
    if (meeting && !opts.existing) remember(key);
  }

  return { legacy, sent, enabled, status, charity, zone, guest, existing: !!opts.existing, open, setOpen, meeting, request, make, cancel, close, add, locked, busy,
    error, reset: schedule.reset, channel, email, missing, changed,
    blockSend: busy || !!changed || missing || (!!request && !meeting) || open };
}

export function MeetingDraft({ draft: d, sending }: { draft: ReturnType<typeof useMeetingDraft>; sending: boolean }) {
  const { status, zone, channel, meeting, request, busy } = d;
  const isEmail = channel === 'email';
  if (!d.locked && (!d.enabled || !status?.available || !zone || (isEmail && !d.email))) {
    const hint = !d.enabled ? '' : status?.sign_in_with_google ? 'Sign in with Google to schedule a new Meet.'
      : status?.connect ? 'Connect your Google mailbox in Settings to schedule a new Meet.'
      : status?.not_granted ? 'Your Workspace admin hasn’t enabled Google Calendar yet.' : '';
    return hint ? <p role="status" className="text-xs text-ink-600 dark:text-ink-300">{hint}</p> : null;
  }
  if (!d.locked && d.legacy) {
    return <p role="status" className="text-sm">An earlier meeting may already exist. Check your calendar before scheduling again.</p>;
  }
  if (!d.open && !d.locked) {
    return (
      <button type="button" disabled={sending} onClick={() => { d.reset(); d.setOpen(true); }}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-accent/30 bg-accent/5 px-3 text-sm font-medium text-accent dark:text-blue-300">
        <span className="flex min-w-0 items-center gap-2 text-left">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <rect x="2" y="5" width="14" height="14" rx="3" /><path d="M16 10l6-4v12l-6-4z" />
          </svg>
          Schedule a Google Meet
        </span>
        <span aria-hidden="true" className="text-lg">+</span>
      </button>
    );
  }
  return (
    <section className="min-w-0 space-y-2 rounded-xl border border-accent/30 bg-accent/5 p-3 text-sm [overflow-wrap:anywhere]" aria-label="Google Meet">
      {status?.preview && <p className="text-xs font-medium text-amber-700 dark:text-amber-300">Preview only · No invitations or messages will be sent.</p>}
      {meeting ? (
        <div role="status" className="space-y-1">
          <p className="font-semibold text-green-700 dark:text-green-400"><span aria-hidden="true">✓ </span>Meeting scheduled</p>
          <p>{meetingWhen(meeting.starts_at, meeting.time_zone)} · {meeting.minutes} min</p>
          <p className="text-xs break-words">{isEmail ? d.existing
            ? 'This email shares the existing link. Google won’t send another invitation.'
            : (status?.preview ? 'Simulated invitation for ' : 'Google invited ') + d.guest + '. Review your email below before sending.'
            : 'Only your calendar has changed. Send the text below to share the link.'}</p>
          <p className="text-xs">Meeting messages stay in this window only.</p>
          {d.missing && (
            <>
              <p className="text-amber-800 dark:text-amber-300">Restore the meeting link before sending.</p>
              <button type="button" className="btn-ghost w-full" onClick={() => d.add(meeting)}>Restore the meeting link</button>
            </>
          )}
        </div>
      ) : request ? (
        <div role="status">
          {request.recover_only && !busy && <p>Check Calendar and History first. This meeting may already be scheduled and its message may have been sent.</p>}
          <p className="font-semibold">{request.day} · {request.time} · {request.minutes} min</p>
          {busy ? <p>Checking Google Calendar…</p> :
            <button type="button" className="btn-primary w-full mt-2" disabled={!!d.changed} onClick={() => d.make(request)}>Retry this meeting</button>}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <h3 className="font-semibold">New Google Meet</h3>
            <button type="button" aria-label="Dismiss Google Meet setup" className="text-accent dark:text-blue-300 min-h-11 px-1" onClick={() => { d.setOpen(false); d.reset(); }}>Dismiss</button>
          </div>
          <p className="text-xs">Once scheduled, this message will only be available while this window is open.</p>
          <MeetingTime charity={d.charity} zone={zone!} disabled={sending || busy} label={isEmail ? 'Schedule and invite guest' : 'Schedule and add link'} onSubmit={d.make}>
            <div className="space-y-1 text-xs break-words">
              <p>On your calendar · {status?.address}</p>
              <p>{isEmail ? <>Google will immediately invite <strong>{d.email}</strong>. You’ll send your email separately.</>
                : 'No email invitation. Review the text with the new link before sending.'}</p>
            </div>
          </MeetingTime>
        </>
      )}
      {d.changed && <p role="alert" className="text-amber-800 dark:text-amber-300">The recipient changed. Check this meeting before continuing.</p>}
      {d.error && <p role="alert" className="text-red-700 dark:text-red-300">{d.error.message}</p>}
      {request && !busy && (
        <button type="button" className="min-h-11 font-medium text-red-600 dark:text-red-400" disabled={sending} onClick={d.cancel}>
          Cancel meeting
        </button>
      )}
    </section>
  );
}
