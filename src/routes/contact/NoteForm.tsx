import { useState } from 'react';
import { WithPicker, type PersonChoice } from '@/components/FollowUpParts';
import { asksWhenNext, nameablePeople } from '@/lib/relationships';
import { useCreateNote } from '@/state/notes';
import { NextStep } from './NextStep';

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
  withPeople,
  myId,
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
  withPeople: boolean;
  myId: string | null;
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
    onSaved?.();
    if (spoken && myId && withPeople) setAsked({ contactId });
    else onDone?.();
  }

  if (asked && myId) {
    return (
      <NextStep
        to={{ user: myId, sponsor: customerId, charity: charityId, person: asked.contactId, channel: 'note' }}
        onClose={() => {
          setAsked(null);
          onDone?.();
        }}
      />
    );
  }

  return (
    <div data-update-dirty={!!body} className="space-y-2">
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
