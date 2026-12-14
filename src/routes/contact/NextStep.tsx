import { useLayoutEffect, useRef, useState } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { TimePicker, WhenPicker } from '@/components/FollowUpParts';
import { timeLabel } from '@/lib/followUpTime';
import { ownerLabel, personName, shortDate, type Teammate } from '@/lib/relationships';
import { charityDay } from '@/lib/today';
import { useActiveCharity } from '@/state/activeCharity';
import { useMyCharities, type CharitySummary } from '@/state/charities';
import { displayName, useCustomer } from '@/state/customers';
import { useCreateFollowUp, useFollowUps, useUpdateFollowUp } from '@/state/notes';
import { useFollowUpTime, useRelationshipColumns, useTeammates } from '@/state/relationships';
import { matchingTask, type Outreach } from './outreach';

const outcome = { note: 'Note saved', email: 'Email sent', text: 'Text accepted', call: 'Call ended' };
type Props = { to: Outreach; onClose: () => void };

// A prompt belongs to the interaction, never to whoever happens to be the
// primary contact when a request finishes. Calls can end on another page.
export function NextStep({ to, onClose }: Props) {
  const { user } = useAuth();
  const { activeCharityId } = useActiveCharity();
  const charity = useMyCharities().data?.find((c) => c.id === to.charity);
  const customer = useCustomer(to.sponsor);
  const person = customer.data?.customer_contacts.find((p) => p.id === to.person);
  const team = useTeammates(to.charity);
  const withPeople = useRelationshipColumns();
  const today = charity && charityDay(new Date(), charity.default_tz);
  if (
    !to.user || user?.id !== to.user || activeCharityId !== to.charity || !charity || !today ||
    !withPeople || team.error || !team.data?.some((member) => member.user_id === to.user) ||
    customer.error || customer.data?.id !== to.sponsor || customer.data.charity_id !== to.charity ||
    customer.data.archived_at || (to.person !== null && !person)
  ) {
    // The inline note replaces its editor, so always provide a way back.
    return to.channel === 'note' ? (
      <button type="button" className="btn-ghost" onClick={onClose}>Note saved · Close</button>
    ) : null;
  }

  return (
    <NextStepForm
      to={to}
      onClose={onClose}
      who={person ? personName(person) : displayName(customer.data)}
      charity={charity}
      team={team.data}
      today={today}
    />
  );
}

function NextStepForm({ to, onClose, who, charity, team, today }: Props & {
  who: string;
  charity: CharitySummary;
  team: Teammate[];
  today: string;
}) {
  const tasks = useFollowUps(to.sponsor);
  const withTime = useFollowUpTime();
  const create = useCreateFollowUp();
  const update = useUpdateFollowUp();
  const [expanded, setExpanded] = useState(to.channel === 'note');
  const [date, setDate] = useState('');
  const [time, setTime] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const current = useRef(false);
  const panel = useRef<HTMLDivElement>(null);

  // An account or sponsor change unmounts this form, even during the
  // last check for another rep's follow-up.
  useLayoutEffect(() => {
    current.current = true;
    return () => { current.current = false; };
  }, []);

  useLayoutEffect(() => {
    // A reply from History may be far from the composer.
    if (to.channel === 'email' || to.channel === 'text') {
      panel.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [to.channel, expanded]);

  const existing = tasks.data && matchingTask(to, tasks.data);
  const canFinish = to.channel === 'note' && existing?.assigned_to === to.user && !existing.google_meeting_id;

  const unavailable = tasks.error || !tasks.data;
  const canSave = !unavailable && (existing ? canFinish : expanded && !!date && date >= today);

  async function save() {
    if (saving.current || !current.current || !canSave) return;
    if (!navigator.onLine) {
      setError('Reconnect before saving a follow-up.');
      return;
    }
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      // The list may have changed since the composer opened. Recheck before
      // writing, including on retry after an uncertain insert.
      const fresh = await tasks.refetch({ throwOnError: true });
      if (!current.current) return;
      if (!fresh.data || !navigator.onLine) throw new Error();
      const match = matchingTask(to, fresh.data);
      if (existing) {
        if (!match || match.id !== existing.id || match.assigned_to !== to.user || match.google_meeting_id) return;
        await update.mutateAsync({ id: match.id, status: 'done' });
      } else {
        if (match) return;
        await create.mutateAsync({
          charity_id: to.charity,
          customer_id: to.sponsor,
          contact_id: to.person,
          assigned_to: to.user,
          due_date: date,
          ...(withTime ? { due_time: time } : {}),
          reason: reason.trim() || null,
        });
      }
      if (current.current) onClose();
    } catch {
      setError('Couldn’t confirm the change. Check Follow-ups before trying again.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const close = () => {
    if (saving.current) return;
    if (to.channel === 'call') setExpanded(false);
    else onClose();
  };
  const summary = existing && (
    <p role="status">
      {existing.google_meeting_id ? 'Google Meet' : 'Already scheduled'} · {shortDate(existing.due_date, today)}
      {existing.due_time && ' · ' + timeLabel(existing.due_time)} · {ownerLabel(existing.assigned_to, to.user, team)}
      {existing.reason && ' · ' + existing.reason}
    </p>
  );
  const compact = !expanded && !existing;
  // The call screen keeps its own Close button and script.
  const showDismiss = to.channel !== 'call' || (expanded && !existing && !unavailable);
  const form = (
    <div className="space-y-3 text-sm [overflow-wrap:anywhere]" role="group" aria-label="When next?">
      <p role="status" className="font-medium">{outcome[to.channel]} · {who}</p>
      {unavailable ? (
        <p role="status">{tasks.error ? 'Couldn’t check for existing follow-ups.' : 'Checking follow-ups…'}</p>
      ) : existing ? summary : !compact && (
        <>
          <p className="text-xs text-ink-600 dark:text-ink-300">My calendar · {charity.name} · {charity.default_tz}</p>
          <WhenPicker choices={['tomorrow', 'threeDays', 'week']} todayYmd={today} value={date} onChange={setDate} disabled={busy} />
          {withTime && <TimePicker value={time} onChange={setTime} disabled={busy} />}
          <input className="field" aria-label="Why" placeholder="What for? (optional)" value={reason}
            disabled={busy} onChange={(e) => setReason(e.target.value)} />
        </>
      )}
      {error && <p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {showDismiss && (
          <button type="button" className="btn-ghost flex-1 px-2 text-sm" onClick={close} disabled={busy}>
            {existing || unavailable ? 'Close' : 'No follow-up'}
          </button>
        )}
        {!unavailable && compact && (
          <button type="button" className="btn-primary flex-1 px-2 text-sm" onClick={() => setExpanded(true)}>
            Follow up
          </button>
        )}
        {!unavailable && !compact && (!existing || canFinish) && (
          <button type="button" className="btn-primary flex-1 px-2 text-sm" onClick={save} disabled={busy || !canSave}>
            {busy ? 'Saving…' : existing ? 'Mark mine done' : date ? 'Set for ' + shortDate(date, today) : 'Set follow-up'}
          </button>
        )}
      </div>
    </div>
  );

  if (to.channel === 'note') return form;
  return (
    <div ref={panel} className="card max-h-[50dvh] scroll-mt-[var(--top-bar-height)] overflow-y-auto overscroll-contain">
      {form}
    </div>
  );
}
