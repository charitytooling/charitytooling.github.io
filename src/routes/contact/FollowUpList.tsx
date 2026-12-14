import { useFollowUpDay } from '@/state/followUpDay';
import { MeetingActions } from '@/components/MeetingActions';
import { useEffect, useRef, useState } from 'react';
import { FollowUpForm, LaterBox, type PersonChoice } from '@/components/FollowUpParts';
import { byDayThenTime, timeLabel } from '@/lib/followUpTime';
import { dueLabel, ownerLabel, personName, shortDate, type Teammate } from '@/lib/relationships';
import { useCreateFollowUp, useUpdateFollowUp, type FollowUpRow } from '@/state/notes';

type Person = PersonChoice & { title?: string | null };

export function FollowUpList({
  customerId,
  charityId,
  followUps,
  people,
  myId,
  teammates,
  withPeople,
  showNew,
  newContactId,
  onShowNewChange,
}: {
  customerId: string;
  charityId: string;
  followUps: FollowUpRow[];
  // The people on this sponsor, for With and for naming each row.
  people: Person[];
  myId: string | null;
  teammates: Teammate[];
  // True once the database can hold a follow-up's person and owner.
  withPeople: boolean;
  // Controlled by the parent so an outside button (e.g. the "+ Follow-up"
  // shortcut next to the Log a note header, or the one beside a person) can
  // deep-link straight into the new-follow-up form.
  showNew: boolean;
  // Who the new follow-up starts on: a person's id, or null for nobody yet.
  newContactId: string | null;
  onShowNewChange: (next: boolean) => void;
}) {
  const { todayYmd } = useFollowUpDay(charityId);
  // Earliest first; within a day the ones with a time lead.
  const open = followUps.filter((f) => f.status !== 'done').sort(byDayThenTime);
  const done = followUps.filter((f) => f.status === 'done').slice(0, 3);
  const personById = new Map(people.map((p) => [p.id, p] as const));

  const create = useCreateFollowUp();

  // "+ Follow-up" beside Log a note, and a person's own Follow-up button,
  // open this card's form from elsewhere on the page. Since History moved up
  // (card #23) this card can be a long way under the button that was pressed,
  // so the form is brought into view. Pressing the card's own "+ Add" moves
  // nothing: the card is already on screen.
  const card = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!showNew) return;
    const el = card.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    if (box.top < 0 || box.bottom > window.innerHeight) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [showNew]);

  return (
    <section ref={card} className="card space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Follow-ups</h2>
        <button type="button" onClick={() => onShowNewChange(!showNew)} className="text-accent text-sm">
          {showNew ? 'Cancel' : '+ Add'}
        </button>
      </div>

      {showNew && (
        <FollowUpForm
          todayYmd={todayYmd}
          // A different person pressed while the form is open starts it again.
          key={newContactId ?? 'nobody'}
          people={people}
          initialContactId={newContactId}
          myId={myId}
          teammates={teammates}
          withPeople={withPeople}
          onCancel={() => onShowNewChange(false)}
          onSubmit={async (draft) => {
            await create.mutateAsync({
              customer_id: customerId,
              charity_id: charityId,
              ...draft,
            });
            onShowNewChange(false);
          }}
        />
      )}

      {open.length === 0 && !showNew && (
        <p className="text-sm text-ink-500 dark:text-ink-400">No open follow-ups.</p>
      )}

      <ul className="space-y-2">
        {open.map((f) => (
          <OpenFollowUp
            key={f.id}
            followUp={f}
            person={f.contact_id ? personById.get(f.contact_id) ?? null : null}
            todayYmd={todayYmd}
            myId={myId}
            teammates={teammates}
            withPeople={withPeople}
          />
        ))}
      </ul>

      {done.length > 0 && (
        <details className="text-xs">
          <summary className="text-ink-500 dark:text-ink-400 cursor-pointer">Recently completed ({done.length})</summary>
          <ul className="mt-2 space-y-1">
            {done.map((f) => {
              const person = f.contact_id ? personById.get(f.contact_id) : null;
              return (
                <li key={f.id} className="text-ink-500 dark:text-ink-400">
                  {person ? `${personName(person)}: ` : ''}
                  {f.reason ?? 'Follow up'} - {shortDate(f.due_date, todayYmd)}
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </section>
  );
}

function OpenFollowUp({
  followUp: f,
  person,
  todayYmd,
  myId,
  teammates,
  withPeople,
}: {
  followUp: FollowUpRow;
  person: Person | null;
  todayYmd: string;
  myId: string | null;
  teammates: Teammate[];
  withPeople: boolean;
}) {
  const update = useUpdateFollowUp();
  const [laterOpen, setLaterOpen] = useState(false);
  const due = dueLabel(f.due_date, todayYmd);
  const at = timeLabel(f.due_time);

  return (
    <li className="bg-ink-50 dark:bg-ink-950 rounded-lg px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          {person && (
            <div className="text-sm font-medium truncate">
              {personName(person)}
              {person.title && (
                <span className="font-normal text-ink-500 dark:text-ink-400"> · {person.title}</span>
              )}
            </div>
          )}
          <div className={person ? 'text-sm' : 'text-sm font-medium'}>
            {f.reason ?? 'Follow up'}
          </div>
          <div className="text-xs text-ink-500 dark:text-ink-400">
            {due.late ? (
              <>
                Due {shortDate(f.due_date, todayYmd)}
                {at && `, ${at}`} · <span className="text-red-600 font-medium">{due.text}</span>
              </>
            ) : (
              <>
                Due {due.text}
                {at && `, ${at}`}
              </>
            )}
            {withPeople && f.assigned_to !== myId && <> · {ownerLabel(f.assigned_to, myId, teammates)}</>}
          </div>
        </div>
        <div className="flex gap-1 shrink-0">
          {!f.google_meeting_id && <button
            type="button"
            aria-expanded={laterOpen}
            className="text-xs bg-white dark:bg-ink-900 border border-ink-200 dark:border-ink-700 rounded-md px-2 py-1"
            onClick={() => setLaterOpen((v) => !v)}
          >
            Later {laterOpen ? '▴' : '▾'}
          </button>}
          <button
            type="button"
            className="text-xs bg-accent text-white rounded-md px-2 py-1"
            onClick={() => update.mutate({ id: f.id, status: 'done' })}
            disabled={update.isPending}
          >
            Done
          </button>
        </div>
      </div>
      {f.google_meeting_id && <MeetingActions id={f.google_meeting_id} charity={f.charity_id} />}
      {!f.google_meeting_id && laterOpen && (
        <LaterBox
          todayYmd={todayYmd}
          dueDate={f.due_date}
          dueTime={f.due_time}
          assignedTo={f.assigned_to ?? null}
          myId={myId}
          teammates={teammates}
          withPeople={withPeople}
          busy={update.isPending}
          onMove={(ymd) => {
            // A moved follow-up is an open one with a new date.
            update.mutate({ id: f.id, due_date: ymd, status: 'open' });
            setLaterOpen(false);
          }}
          onTime={(time) => {
            update.mutate({ id: f.id, due_time: time });
            setLaterOpen(false);
          }}
          onHandOver={(userId) => {
            update.mutate({ id: f.id, assigned_to: userId });
            setLaterOpen(false);
          }}
        />
      )}
      {update.error && <p className="mt-1 text-xs text-red-600">{(update.error as Error).message}</p>}
    </li>
  );
}
