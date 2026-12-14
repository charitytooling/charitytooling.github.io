import { useEffect, useState } from 'react';
import { hhmm, timeLabel } from '@/lib/followUpTime';
import {
  WHEN_LABEL,
  WHEN_LATER,
  WHEN_NEW,
  canOwn,
  nameablePeople,
  personName,
  shortDate,
  teammateLabel,
  toYmd,
  whenChoiceFor,
  whenYmd,
  type Teammate,
  type WhenChoice,
} from '@/lib/relationships';
import { useFollowUpTime } from '@/state/relationships';

// The pieces a follow-up is made and moved with (card #4): who it is with,
// when, why and whose. Shared by the Contact page, the Calendar and the
// question asked after a note, so the three never drift apart.

export type PersonChoice = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
};

export function Chip({
  active,
  onClick,
  children,
  disabled,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={[
        'rounded-full px-3 py-1.5 text-xs font-medium border whitespace-nowrap disabled:opacity-50',
        active
          ? 'bg-accent text-white border-accent'
          : 'bg-white dark:bg-ink-900 text-ink-700 dark:text-ink-200 border-ink-200 dark:border-ink-700',
      ].join(' ')}
    >
      {children}
    </button>
  );
}

function GroupLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
      {children}
    </div>
  );
}

// Tomorrow, 1 week, 1 month, 3 months, or a date picked by hand. Every chip
// counts from today.
export function WhenPicker({
  value,
  onChange,
  choices = WHEN_NEW,
  todayYmd = toYmd(new Date()),
  disabled,
}: {
  value: string;
  onChange: (ymd: string) => void;
  choices?: WhenChoice[];
  todayYmd?: string;
  disabled?: boolean;
}) {
  const chosen = whenChoiceFor(value, todayYmd, choices);
  const [picking, setPicking] = useState(false);
  const byHand = picking || (!!value && chosen === null);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {choices.map((c) => (
          <Chip
            key={c}
            active={!picking && chosen === c}
            disabled={disabled}
            onClick={() => {
              setPicking(false);
              onChange(whenYmd(c, todayYmd));
            }}
          >
            {WHEN_LABEL[c]}
          </Chip>
        ))}
        <Chip active={byHand} disabled={disabled} onClick={() => setPicking(true)}>
          Pick a date
        </Chip>
      </div>
      {byHand && (
        <input
          type="date"
          className="field"
          aria-label="Date"
          value={value}
          min={todayYmd}
          disabled={disabled}
          onChange={(e) => {
            if (e.target.value) onChange(e.target.value);
          }}
        />
      )}
    </div>
  );
}

// A time box. On an iPhone an empty one is a blank white box: the system's own
// look is off for date and time boxes (index.css, so they keep to their
// column), and without it iOS draws nothing until a time is picked. So the
// box says "Pick a time" while it is empty, there alone: the words show only
// where the browser knows `-webkit-touch-callout`, which is iOS. Every other
// browser draws its own "--:--" in an empty time box, and words over that
// would be two things in one place. `wrap` is the box's place in its row.
export function TimeBox({
  wrap = '',
  value,
  ...rest
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'className' | 'value'> & {
  wrap?: string;
  value: string;
}) {
  return (
    <span className={`relative block ${wrap}`}>
      <input type="time" className="field" value={value} {...rest} />
      {!value && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-[17px] hidden items-center text-base text-ink-400 dark:text-ink-500 supports-[-webkit-touch-callout:none]:flex"
        >
          Pick a time
        </span>
      )}
    </span>
  );
}

// A time of day, which most follow-ups do not have (card #4, question 6). It
// is one chip until the rep asks for it, so a form is no longer for the many
// follow-ups that are for the day as a whole. `value` is 'HH:MM' or null.
export function TimePicker({
  value,
  onChange,
  disabled,
}: {
  value: string | null;
  onChange: (time: string | null) => void;
  disabled?: boolean;
}) {
  const [asked, setAsked] = useState(false);
  if (!asked && value === null) {
    return (
      <div className="flex">
        <Chip active={false} disabled={disabled} onClick={() => setAsked(true)}>
          Add a time
        </Chip>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <TimeBox
        wrap="min-w-0 flex-1"
        aria-label="Time"
        value={value ?? ''}
        disabled={disabled}
        onChange={(e) => onChange(hhmm(e.target.value))}
      />
      <button
        type="button"
        className="btn-ghost shrink-0 px-3 py-2 text-sm"
        disabled={disabled}
        onClick={() => {
          setAsked(false);
          onChange(null);
        }}
      >
        No time
      </button>
    </div>
  );
}

// A person on this sponsor, or nobody.
export function WithPicker({
  people,
  value,
  onChange,
  nobodyLabel,
}: {
  people: PersonChoice[];
  value: string | null;
  onChange: (contactId: string | null) => void;
  nobodyLabel: string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {nameablePeople(people).map((p) => (
        <Chip key={p.id} active={value === p.id} onClick={() => onChange(p.id)}>
          {personName(p)}
        </Chip>
      ))}
      <Chip active={value === null} onClick={() => onChange(null)}>
        {nobodyLabel}
      </Chip>
    </div>
  );
}

// Me, or a teammate. `value` is a user id.
export function WhosePicker({
  myId,
  teammates,
  value,
  onChange,
  disabled,
}: {
  myId: string | null;
  teammates: Teammate[];
  value: string | null;
  onChange: (userId: string) => void;
  disabled?: boolean;
}) {
  const others = teammates.filter((t) => t.user_id !== myId);
  return (
    <div className="flex flex-wrap gap-1.5">
      {myId && canOwn(myId, teammates) && (
        <Chip active={value === myId} disabled={disabled} onClick={() => onChange(myId)}>
          Me
        </Chip>
      )}
      {others.map((t) => (
        <Chip key={t.user_id} active={value === t.user_id} disabled={disabled} onClick={() => onChange(t.user_id)}>
          {teammateLabel(t)}
        </Chip>
      ))}
    </div>
  );
}

export type FollowUpDraft = {
  due_date: string;
  reason: string | null;
  // Left out entirely when the database cannot hold them yet.
  contact_id?: string | null;
  assigned_to?: string | null;
  // 'HH:MM', or null for the day as a whole.
  due_time?: string | null;
};

// The new follow-up form: With, When, Why, Whose. Without the relationship
// columns it is the old form with better dates: When and Why only.
export function FollowUpForm({
  todayYmd,
  people,
  initialContactId,
  myId,
  teammates,
  withPeople,
  onSubmit,
  onCancel,
}: {
  todayYmd: string;
  people: PersonChoice[];
  initialContactId: string | null;
  myId: string | null;
  teammates: Teammate[];
  // True once the database has follow_ups.contact_id and assigned_to.
  withPeople: boolean;
  onSubmit: (draft: FollowUpDraft) => Promise<void>;
  onCancel: () => void;
}) {
  // An empty placeholder row is nobody, so it cannot be who this is with.
  const [contactId, setContactId] = useState<string | null>(() =>
    nameablePeople(people).some((p) => p.id === initialContactId) ? initialContactId : null,
  );
  const [dueDate, setDueDate] = useState(() => whenYmd('week', todayYmd));
  // True once the database has follow_ups.due_time.
  const withTime = useFollowUpTime();
  const [dueTime, setDueTime] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [picked, setWhose] = useState<string | null>(myId);
  // Someone who is not a member of this charity cannot own a follow-up.
  // Theirs starts with nobody unless they pick a member.
  const member = canOwn(myId, teammates);
  const whose = picked === myId && !member ? null : picked;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const draft: FollowUpDraft = { due_date: dueDate, reason: reason.trim() || null };
      if (withPeople) {
        draft.contact_id = contactId;
        // Null lets the database give it to whoever made it.
        draft.assigned_to = whose;
      }
      if (withTime) draft.due_time = dueTime;
      await onSubmit(draft);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the follow-up.');
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3 bg-ink-50 dark:bg-ink-950 p-3 rounded-lg">
      {withPeople && (
        <div className="space-y-1.5">
          <GroupLabel>With</GroupLabel>
          <WithPicker people={people} value={contactId} onChange={setContactId} nobodyLabel="Nobody yet" />
        </div>
      )}
      <div className="space-y-1.5">
        <GroupLabel>When</GroupLabel>
        <WhenPicker todayYmd={todayYmd} value={dueDate} onChange={setDueDate} />
        {withTime && <TimePicker value={dueTime} onChange={setDueTime} disabled={saving} />}
      </div>
      <div className="space-y-1.5">
        <GroupLabel>Why</GroupLabel>
        <input
          type="text"
          className="field"
          aria-label="Why"
          placeholder="What for? (optional)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </div>
      {withPeople && teammates.some((t) => t.user_id !== myId) && (
        <div className="space-y-1.5">
          <GroupLabel>Whose</GroupLabel>
          <WhosePicker myId={myId} teammates={teammates} value={whose} onChange={setWhose} />
          {!member && (
            <p className="text-xs text-ink-500 dark:text-ink-400">
              You are not a member of this charity, so it belongs to nobody unless you pick someone.
            </p>
          )}
        </div>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn-ghost flex-1 py-2 text-sm" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
        <button type="button" className="btn-primary flex-1 py-2 text-sm" onClick={save} disabled={saving || !dueDate}>
          {saving
            ? 'Saving...'
            : `Save for ${shortDate(dueDate, todayYmd)}${withTime && dueTime ? `, ${timeLabel(dueTime)}` : ''}`}
        </button>
      </div>
    </div>
  );
}

// What opens under a follow-up when Later is pressed: a new date, a time of
// day, and whose it is. Picking a date moves it at once and keeps its time;
// picking a person hands it over. A time is set with its own button, because
// a phone's time wheel passes through other times on the way.
export function LaterBox({
  todayYmd,
  dueDate,
  dueTime,
  assignedTo,
  myId,
  teammates,
  withPeople,
  busy,
  onMove,
  onTime,
  onHandOver,
}: {
  todayYmd: string;
  dueDate: string;
  // As the database holds it, or null or missing for the day as a whole.
  dueTime: string | null | undefined;
  assignedTo: string | null;
  myId: string | null;
  teammates: Teammate[];
  withPeople: boolean;
  busy: boolean;
  onMove: (ymd: string) => void;
  // 'HH:MM' to set the time, null to take it off.
  onTime: (time: string | null) => void;
  onHandOver: (userId: string) => void;
}) {
  const withTime = useFollowUpTime();
  const savedTime = hhmm(dueTime);
  const [time, setTime] = useState(savedTime ?? '');
  useEffect(() => {
    setTime(savedTime ?? '');
  }, [savedTime]);
  // A chip is only lit when the follow-up already sits on that date.
  const showWhose = withPeople && (teammates.some((t) => t.user_id !== myId) || assignedTo !== myId);
  return (
    <div className="mt-2 space-y-2 rounded-lg bg-ink-50 dark:bg-ink-950 p-2">
      <div className="space-y-1.5">
        <GroupLabel>Move to</GroupLabel>
        <WhenPicker
          todayYmd={todayYmd}
          value={dueDate >= todayYmd ? dueDate : ''}
          choices={WHEN_LATER}
          disabled={busy}
          onChange={onMove}
        />
      </div>
      {withTime && (
        <div className="space-y-1.5">
          <GroupLabel>Time</GroupLabel>
          {/* On a narrow phone "No time" drops to a line of its own. */}
          <div className="flex flex-wrap items-center gap-2">
            <TimeBox
              wrap="min-w-[9rem] flex-1"
              aria-label="Time"
              value={time}
              disabled={busy}
              onChange={(e) => setTime(e.target.value)}
            />
            <button
              type="button"
              className="btn-primary shrink-0 px-3 py-2 text-sm"
              disabled={busy || hhmm(time) === null || hhmm(time) === savedTime}
              onClick={() => onTime(hhmm(time))}
            >
              Set time
            </button>
            {savedTime && (
              <button
                type="button"
                className="btn-ghost shrink-0 px-3 py-2 text-sm"
                disabled={busy}
                onClick={() => onTime(null)}
              >
                No time
              </button>
            )}
          </div>
        </div>
      )}
      {showWhose && (
        <div className="space-y-1.5">
          <GroupLabel>Whose</GroupLabel>
          <WhosePicker
            myId={myId}
            teammates={teammates}
            value={assignedTo}
            disabled={busy}
            onChange={(id) => {
              if (id !== assignedTo) onHandOver(id);
            }}
          />
        </div>
      )}
    </div>
  );
}
