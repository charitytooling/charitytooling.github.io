import { useState } from 'react';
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
  disabled,
}: {
  value: string;
  onChange: (ymd: string) => void;
  choices?: WhenChoice[];
  disabled?: boolean;
}) {
  const todayYmd = toYmd(new Date());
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
};

// The new follow-up form: With, When, Why, Whose. Without the relationship
// columns it is the old form with better dates: When and Why only.
export function FollowUpForm({
  people,
  initialContactId,
  myId,
  teammates,
  withPeople,
  onSubmit,
  onCancel,
}: {
  people: PersonChoice[];
  initialContactId: string | null;
  myId: string | null;
  teammates: Teammate[];
  // True once the database has follow_ups.contact_id and assigned_to.
  withPeople: boolean;
  onSubmit: (draft: FollowUpDraft) => Promise<void>;
  onCancel: () => void;
}) {
  const todayYmd = toYmd(new Date());
  // An empty placeholder row is nobody, so it cannot be who this is with.
  const [contactId, setContactId] = useState<string | null>(() =>
    nameablePeople(people).some((p) => p.id === initialContactId) ? initialContactId : null,
  );
  const [dueDate, setDueDate] = useState(() => whenYmd('week', todayYmd));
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
        <WhenPicker value={dueDate} onChange={setDueDate} />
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
          {saving ? 'Saving...' : `Save for ${shortDate(dueDate, todayYmd)}`}
        </button>
      </div>
    </div>
  );
}

// What opens under a follow-up when Later is pressed: a new date, and whose
// it is. Picking a date moves it at once; picking a person hands it over.
export function LaterBox({
  dueDate,
  assignedTo,
  myId,
  teammates,
  withPeople,
  busy,
  onMove,
  onHandOver,
}: {
  dueDate: string;
  assignedTo: string | null;
  myId: string | null;
  teammates: Teammate[];
  withPeople: boolean;
  busy: boolean;
  onMove: (ymd: string) => void;
  onHandOver: (userId: string) => void;
}) {
  const todayYmd = toYmd(new Date());
  // A chip is only lit when the follow-up already sits on that date.
  const showWhose = withPeople && (teammates.some((t) => t.user_id !== myId) || assignedTo !== myId);
  return (
    <div className="mt-2 space-y-2 rounded-lg bg-ink-50 dark:bg-ink-950 p-2">
      <div className="space-y-1.5">
        <GroupLabel>Move to</GroupLabel>
        <WhenPicker
          value={dueDate >= todayYmd ? dueDate : ''}
          choices={WHEN_LATER}
          disabled={busy}
          onChange={onMove}
        />
      </div>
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
