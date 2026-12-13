import { useState } from 'react';
import { TimePicker, WhenPicker, WithPicker, type PersonChoice } from '@/components/FollowUpParts';
import { timeLabel } from '@/lib/followUpTime';
import {
  asksWhenNext,
  nameablePeople,
  personFirstName,
  shortDate,
  toYmd,
  whenYmd,
} from '@/lib/relationships';
import { useFollowUpTime } from '@/state/relationships';
import {
  useCreateFollowUp,
  useCreateNote,
  useUpdateFollowUp,
  type FollowUpRow,
} from '@/state/notes';

type Kind = 'call' | 'email' | 'meeting' | 'research' | 'other';

const KINDS: { value: Kind; label: string }[] = [
  { value: 'call', label: 'Call' },
  { value: 'email', label: 'Email' },
  { value: 'meeting', label: 'Meeting' },
  { value: 'research', label: 'Research' },
  { value: 'other', label: 'Other' },
];

// What the question after a note is about: who the note was with (null for
// nobody), and which note it follows.
type Asked = { contactId: string | null };

export function NoteForm({
  customerId,
  charityId,
  people,
  primaryId,
  followUps,
  withPeople,
  ownsFollowUps,
  lockedFor = null,
  heldBy = null,
  onSaved,
  onDone,
}: {
  customerId: string;
  charityId: string;
  // The people on this sponsor, for With.
  people: PersonChoice[];
  primaryId: string | null;
  // The sponsor's follow-ups, so the question after a note can offer to
  // finish the one this call answers.
  followUps: FollowUpRow[];
  // True once the database can say who a note was with.
  withPeople: boolean;
  // False for someone who is not a member of this charity: a follow-up they
  // set belongs to nobody.
  ownsFollowUps: boolean;
  // Card #6. The other charity this rep is locked in for at this sponsor: a
  // call, email or meeting saves with a warning. Null when they are free.
  lockedFor?: string | null;
  // The teammate whose approach this is, when it is not the rep's own.
  heldBy?: string | null;
  // Told once a note is saved, before its line has arrived in History.
  onSaved?: () => void;
  // Told when the form has nothing more to ask: at once after a note that
  // asks for no next date, and when "When next?" is answered or passed over.
  onDone?: () => void;
}) {
  const [kind, setKind] = useState<Kind>('call');
  const [body, setBody] = useState('');
  const nameable = nameablePeople(people);
  // Starts on the primary person. "Nobody" is a choice the rep makes.
  const [withId, setWithId] = useState<string | null>(() =>
    nameable.some((p) => p.id === primaryId) ? primaryId : null,
  );
  const [asked, setAsked] = useState<Asked | null>(null);
  const create = useCreateNote();

  // A call, an email or a meeting is with someone. Research is about the
  // sponsor, so it names nobody and asks for no next date.
  const spoken = asksWhenNext(kind);
  const showWith = withPeople && spoken && nameable.length > 0;

  async function submit() {
    if (!body.trim()) return;
    const contactId = showWith ? withId : null;
    await create.mutateAsync({
      charity_id: charityId,
      customer_id: customerId,
      kind,
      body: body.trim(),
      ...(withPeople ? { contact_id: contactId } : {}),
    });
    setBody('');
    if (spoken) setAsked({ contactId });
    onSaved?.();
    if (!spoken) onDone?.();
  }

  if (asked) {
    return (
      <WhenNext
        // A second note in a row asks again from scratch.
        key={asked.contactId ?? 'nobody'}
        customerId={customerId}
        charityId={charityId}
        person={asked.contactId ? people.find((p) => p.id === asked.contactId) ?? null : null}
        followUps={followUps}
        withPeople={withPeople}
        ownsFollowUps={ownsFollowUps}
        onClose={() => {
          setAsked(null);
          onDone?.();
        }}
      />
    );
  }

  return (
    <div className="space-y-2">
      {/* All five fit on one row at a phone's width. On anything narrower, or
          with larger text, the row wraps: it never scrolls a kind out of sight. */}
      <div className="flex flex-wrap gap-1">
        {KINDS.map((k) => (
          <button
            key={k.value}
            type="button"
            onClick={() => setKind(k.value)}
            className={[
              'px-2.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap',
              kind === k.value ? 'bg-accent text-white' : 'bg-ink-100 dark:bg-ink-800 text-ink-700 dark:text-ink-200',
            ].join(' ')}
          >
            {k.label}
          </button>
        ))}
      </div>
      {showWith && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">With</div>
          <WithPicker people={people} value={withId} onChange={setWithId} nobodyLabel="Nobody" />
        </div>
      )}
      <textarea
        className="field"
        rows={3}
        placeholder="What happened?"
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      {create.error && <p className="text-red-600 text-sm">{(create.error as Error).message}</p>}
      <button
        type="button"
        className="btn-primary w-full"
        disabled={create.isPending || !body.trim()}
        onClick={submit}
      >
        {create.isPending ? 'Saving...' : 'Save note'}
      </button>
      {lockedFor && spoken ? (
        <p className="text-xs text-amber-700 dark:text-amber-400">
          You are locked in with this sponsor for {lockedFor}. This still saves, and the lock stays with{' '}
          {lockedFor}.
        </p>
      ) : heldBy && spoken ? (
        <p className="text-xs text-ink-500 dark:text-ink-400">
          Saved under your name. {heldBy.charAt(0).toUpperCase() + heldBy.slice(1)} stays the account man.
        </p>
      ) : null}
    </div>
  );
}

// Asked after every call, email and meeting note: when next? One tap sets a
// follow-up on the rep's own calendar, under the person the note was with.
// "No follow-up needed" is always one tap away. Nothing is written unless the
// rep presses one of the two buttons.
function WhenNext({
  customerId,
  charityId,
  person,
  followUps,
  withPeople,
  ownsFollowUps,
  onClose,
}: {
  customerId: string;
  charityId: string;
  person: PersonChoice | null;
  followUps: FollowUpRow[];
  withPeople: boolean;
  ownsFollowUps: boolean;
  onClose: () => void;
}) {
  const todayYmd = toYmd(new Date());
  const [dueDate, setDueDate] = useState(() => whenYmd('month', todayYmd));
  // True once the database has follow_ups.due_time.
  const withTime = useFollowUpTime();
  const [dueTime, setDueTime] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const create = useCreateFollowUp();
  const update = useUpdateFollowUp();
  const [error, setError] = useState<string | null>(null);
  const busy = create.isPending || update.isPending;

  // The follow-up this note most likely answers: the earliest one still open
  // with the same person (or with nobody, for a note with nobody). Offered,
  // ticked, so one call does not leave two.
  const answered =
    followUps
      .filter((f) => f.status !== 'done' && (f.contact_id ?? null) === (person?.id ?? null))
      .sort((a, b) => (a.due_date < b.due_date ? -1 : a.due_date > b.due_date ? 1 : 0))[0] ?? null;
  const [finishOld, setFinishOld] = useState(true);

  async function finish(setNext: boolean) {
    setError(null);
    try {
      if (answered && finishOld) await update.mutateAsync({ id: answered.id, status: 'done' });
      if (setNext) {
        await create.mutateAsync({
          customer_id: customerId,
          charity_id: charityId,
          due_date: dueDate,
          reason: reason.trim() || null,
          // The database gives it to whoever made it.
          ...(withPeople ? { contact_id: person?.id ?? null } : {}),
          ...(withTime ? { due_time: dueTime } : {}),
        });
      }
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
    }
  }

  const who = person ? personFirstName(person) : null;

  return (
    <div className="space-y-3" role="group" aria-label="When next?">
      <p className="font-medium">
        Saved. {who ? `When do you speak to ${who} next?` : 'When do you follow up next?'}
      </p>
      <WhenPicker value={dueDate} onChange={setDueDate} disabled={busy} />
      {withTime && <TimePicker value={dueTime} onChange={setDueTime} disabled={busy} />}
      <input
        type="text"
        className="field"
        aria-label="Why"
        placeholder="What for? (optional)"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      {answered && (
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4"
            checked={finishOld}
            onChange={(e) => setFinishOld(e.target.checked)}
          />
          <span>
            Mark the follow-up due {shortDate(answered.due_date, todayYmd)} done
            {answered.reason ? `: ${answered.reason}` : ''}
          </span>
        </label>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn-ghost flex-1 py-2 text-sm" onClick={() => finish(false)} disabled={busy}>
          No follow-up needed
        </button>
        <button type="button" className="btn-primary flex-1 py-2 text-sm" onClick={() => finish(true)} disabled={busy || !dueDate}>
          Set for {shortDate(dueDate, todayYmd)}
          {withTime && dueTime ? `, ${timeLabel(dueTime)}` : ''}
        </button>
      </div>
      <p className="text-xs text-ink-500 dark:text-ink-400">
        {ownsFollowUps
          ? `It goes on your calendar${who ? `, under ${who}` : ''}.`
          : 'You are not a member of this charity, so it belongs to nobody until a member takes it under Everyone.'}
      </p>
    </div>
  );
}
