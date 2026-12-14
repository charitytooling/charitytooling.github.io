import { useId, useState, type ReactNode } from 'react';
import { durations, localParts, meetingOverlap, meetingStart, meetingWhen } from '../../supabase/functions/_shared/meeting_time';
import { useMeetingTimes, type Meeting, type Slot } from '@/state/meetings';

export { meetingWhen };

function suggested(zone: string): Slot {
  const now = new Date();
  const next = new Date(Math.ceil((now.getTime() + 15 * 60000) / 1800000) * 1800000);
  const local = localParts(next, zone);
  if (local.time >= '17:30') {
    const tomorrow = new Date(Date.parse(local.day + 'T00:00Z') + 86400000);
    return { day: tomorrow.toISOString().slice(0, 10), time: '09:00', minutes: 30 };
  }
  return { ...local, time: local.time < '09:00' ? '09:00' : local.time, minutes: 30 };
}

export function MeetingTime({ charity, zone, current, disabled, label, children, onSubmit }: {
  charity: string; zone: string; current?: Meeting; disabled: boolean; label: string; children: ReactNode;
  onSubmit: (slot: Slot) => void;
}) {
  const summaryId = useId();
  const [slot, setSlot] = useState<Slot>(() => current
    ? { ...localParts(new Date(current.starts_at), zone), minutes: current.minutes }
    : suggested(zone));
  const start = meetingStart(slot.day, slot.time, zone);
  const times = useMeetingTimes(charity, slot.day);
  const overlap = start && times.data?.find((other) => current?.id !== other.id && meetingOverlap(start, slot.minutes, other));
  const unchanged = current && start && Date.parse(start) === Date.parse(current.starts_at) && slot.minutes === current.minutes;
  const issue = !slot.day || !slot.time ? 'Choose a date and time.'
    : !start ? 'The clock changes at this time. Choose a different time.'
    : Date.parse(start) <= Date.now() ? 'Choose a time in the future.' : null;
  const end = start && new Date(Date.parse(start) + slot.minutes * 60000);
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-3 [overflow-wrap:anywhere]">
      <legend className="sr-only">Meeting time</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="min-w-0"><span className="label">Date</span>
          <input type="date" className="field min-w-0 max-w-full text-base" min={localParts(new Date(), zone).day}
            aria-required="true" aria-invalid={!slot.day || (!!slot.time && !!issue)} aria-describedby={summaryId}
            value={slot.day} onChange={(e) => setSlot({ ...slot, day: e.target.value })} />
        </label>
        <label className="min-w-0"><span className="label">Start time</span>
          <input type="time" className="field min-w-0 max-w-full text-base"
            aria-required="true" aria-invalid={!slot.time || (!!slot.day && !!issue)} aria-describedby={summaryId}
            value={slot.time} onChange={(e) => setSlot({ ...slot, time: e.target.value })} />
        </label>
      </div>
      <label className="block"><span className="label">Duration</span>
        <select className="field text-base" value={slot.minutes} onChange={(e) => setSlot({ ...slot, minutes: Number(e.target.value) })}>
          {durations.map((m) => <option key={m} value={m}>{m} minutes</option>)}
        </select>
      </label>
      <div id={summaryId} role="status" aria-atomic="true" className="text-sm">
        {issue ? <p className="text-red-700 dark:text-red-300">{issue}</p> : start && end && (
          <p className="font-medium">{meetingWhen(start, zone)} – {end.toLocaleTimeString('en-US', {
            timeZone: zone, hour: 'numeric', minute: '2-digit',
            ...(localParts(end, zone).day !== slot.day ? { weekday: 'short' } : {}),
          })}</p>
        )}
        <p className="text-xs text-ink-500 dark:text-ink-400">Charity time · {zone.replaceAll('_', ' ')}</p>
      </div>
      {!issue && overlap && (
        <p role="status" className="rounded-lg bg-amber-100 p-2 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          You have another call for this charity at {meetingWhen(overlap.starts_at, zone)} ({overlap.minutes} min).
          Choose another time or continue if the overlap is intentional.
        </p>
      )}
      {children}
      <button type="button" className="btn-primary w-full min-h-11" disabled={disabled || !!issue || !!unchanged}
        aria-describedby={summaryId}
        onClick={() => onSubmit(slot)}>{disabled ? 'Working…' : label}</button>
    </fieldset>
  );
}
