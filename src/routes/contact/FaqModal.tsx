import { useId, useMemo, useRef, useState } from 'react';
import { Modal } from '@/components/Modal';
import { BoldHint, FilledText, GapNote, NeedsFactTag, hasGaps } from '@/components/FilledText';
import { InsertFact } from '@/components/InsertFact';
import { StarterSetPointer } from '@/components/StarterSetPointer';
import { withoutBold } from '@/lib/bold';
import { fillFields, type Filled } from '@/lib/fields';
import { useFieldValues } from '@/state/fields';
import { useIsCharityAdmin } from '@/state/profile';
import {
  useCreateFaqEntry,
  useDeleteFaqEntry,
  useFaqEntries,
  useFaqOrderColumn,
  useReorderFaqEntries,
  useUpdateFaqEntry,
  type FaqRow,
} from '@/state/faq';
import { askConfirm } from '@/components/ConfirmDialog';
import { thisDevice } from '@/lib/phone';

export function FaqModal({
  charityId,
  onClose,
}: {
  charityId: string;
  onClose: () => void;
}) {
  // The search box takes the focus on a computer only, where typing is the
  // quickest way to an answer. On a phone or a tablet the focus brings the
  // keyboard up, and the keyboard moves the rows: read on an iPhone on
  // 2026-12-11, Safari pushed the screen up 337px to show the box, the list
  // then drew and the dialog grew upward, and its top, the box with it, stood
  // 302px above the screen. A tap on a question takes the focus off the box,
  // the keyboard drops, and every row comes 337px back down under the finger.
  // It was reported as: press one thing, and the thing below it opens.
  // There the box is one tap away, as it is on the call screen.
  const typeFirst = thisDevice() === 'computer';
  return (
    <Modal title="FAQ" onClose={onClose} tall>
      <div className="space-y-3">
        <Faq charityId={charityId} autoFocus={typeFirst} />
        <div className="pt-1">
          <button type="button" className="btn-ghost w-full" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}

// The questions themselves, with no frame: the modal above shows them, and so
// does the call screen while a call is going on (card #7). There the search
// box does not take the focus, so a phone's keyboard stays down; in the modal
// it takes it on a computer only (see above).
export function Faq({ charityId, autoFocus = false }: { charityId: string; autoFocus?: boolean }) {
  const entries = useFaqEntries(charityId);
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);

  // Answers name the charity's facts (to-do card #8). They are filled here,
  // for this charity, and the search reads the filled words: looking for the
  // EIN finds the answer that holds it.
  const fields = useFieldValues(charityId);
  // Who may change the list (to-do card #14, step 4): any member adds an
  // entry, for a question they were just asked; an admin of the charity edits
  // and deletes. The screen holds to that before the database does: until the
  // card's migration has run, the rules there still let any member write.
  const isAdmin = useIsCharityAdmin(charityId);
  // The order is an admin's to set, once the database can hold one (to-do
  // card #14, step 3). Until its migration has run nothing here shows.
  const canReorder = useFaqOrderColumn().has && isAdmin;
  const [reorderMode, setReorderMode] = useState(false);

  const list = useMemo(
    () =>
      (entries.data ?? []).map((entry) => ({
        entry,
        question: fillFields(entry.question, fields.values, 'charity'),
        answer: fillFields(entry.answer, fields.values, 'charity'),
      })),
    [entries.data, fields.values],
  );
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return list;
    // The words as they read, so a search is not stopped by a `**` in them.
    return list.filter(
      (e) =>
        withoutBold(e.question.pieces).toLowerCase().includes(needle) ||
        withoutBold(e.answer.pieces).toLowerCase().includes(needle),
    );
  }, [list, q]);

  // Moving needs two entries, and is done on the whole list, not on a search.
  const offerReorder = canReorder && list.length > 1 && !adding;
  const reordering = reorderMode && offerReorder;

  if (reordering) {
    return <ReorderList list={list} charityId={charityId} onDone={() => setReorderMode(false)} />;
  }

  return (
      <div className="space-y-3">
        {offerReorder && (
          <div className="flex items-center justify-between text-xs text-ink-500 dark:text-ink-400">
            <span>{list.length} questions</span>
            <button
              type="button"
              className="text-accent text-sm font-medium"
              onClick={() => {
                setQ('');
                setReorderMode(true);
              }}
            >
              Reorder
            </button>
          </div>
        )}
        <input
          className="field"
          placeholder="Search FAQs..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoFocus={autoFocus}
        />

        {/* isPending, not isLoading: the list waits for the order probe, and a
            list that has not been asked for yet is not an empty one. */}
        {entries.isPending || !fields.ready ? (
          <p className="text-sm text-ink-400 dark:text-ink-500">Loading...</p>
        ) : list.length === 0 && !adding ? (
          <EmptyState onAdd={() => setAdding(true)} charityId={charityId} isAdmin={isAdmin} />
        ) : (
          <>
            {filtered.length === 0 && !adding && (
              <p className="text-sm text-ink-500 dark:text-ink-400">
                No FAQs match "{q.trim()}".
              </p>
            )}
            <ul className="space-y-2">
              {filtered.map((e) => (
                <FaqCard
                  key={e.entry.id}
                  entry={e.entry}
                  question={e.question}
                  answer={e.answer}
                  charityId={charityId}
                  isAdmin={isAdmin}
                />
              ))}
            </ul>
          </>
        )}

        {adding ? (
          <AddForm
            charityId={charityId}
            initialQuestion={q.trim()}
            onCancel={() => setAdding(false)}
            onSaved={() => {
              setAdding(false);
              setQ('');
            }}
          />
        ) : (
          <button
            type="button"
            className="btn-ghost w-full"
            onClick={() => setAdding(true)}
          >
            + Add FAQ
          </button>
        )}

        {!isAdmin && list.length > 0 && (
          <p className="text-xs text-ink-500 dark:text-ink-400">
            Anyone on the team can add a question. An admin of the charity changes or deletes one.
          </p>
        )}
      </div>
  );
}

// -----------------------------------------------------------------------------
// Reorder (an admin, once faq_entries.sort_order exists)
// -----------------------------------------------------------------------------

// The whole list as plain rows with an up and a down arrow, the way the call
// script's steps are moved. A question still reads with its facts filled in.
function ReorderList({
  list,
  charityId,
  onDone,
}: {
  list: { entry: FaqRow; question: Filled }[];
  charityId: string;
  onDone: () => void;
}) {
  const reorder = useReorderFaqEntries();

  function move(index: number, dir: -1 | 1) {
    const ids = list.map((e) => e.entry.id);
    const to = index + dir;
    if (to < 0 || to >= ids.length) return;
    [ids[index], ids[to]] = [ids[to], ids[index]];
    reorder.mutate({ charity_id: charityId, ids, rows: list.map((e) => e.entry) });
  }

  const arrow =
    'h-8 w-8 rounded-md hover:bg-ink-100 dark:hover:bg-ink-800 disabled:opacity-30 disabled:hover:bg-transparent';

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-ink-500 dark:text-ink-400">
        <span>The order everyone reads them in</span>
        <button type="button" className="text-accent text-sm font-medium" onClick={onDone}>
          Done
        </button>
      </div>
      <ul className="divide-y divide-ink-100 dark:divide-ink-800 -mx-4">
        {list.map((e, idx) => (
          <li key={e.entry.id} className="px-4 py-2 flex items-center gap-2">
            <div className="flex shrink-0 gap-1 text-ink-500 dark:text-ink-400">
              <button
                type="button"
                aria-label="Move up"
                className={arrow}
                onClick={() => move(idx, -1)}
                disabled={idx === 0 || reorder.isPending}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label="Move down"
                className={arrow}
                onClick={() => move(idx, 1)}
                disabled={idx === list.length - 1 || reorder.isPending}
              >
                ↓
              </button>
            </div>
            <span className="min-w-0 flex-1 text-sm font-medium">
              <FilledText filled={e.question} />
            </span>
          </li>
        ))}
      </ul>
      {reorder.error && <p className="text-red-600 text-sm">{(reorder.error as Error).message}</p>}
      <p className="text-xs text-ink-500 dark:text-ink-400">
        A question added later comes first until it is moved.
      </p>
      <div className="pt-1">
        <button type="button" className="btn-ghost w-full" onClick={onDone}>
          Done
        </button>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// FAQ card (view + inline edit)
// -----------------------------------------------------------------------------

function FaqCard({
  entry,
  question,
  answer,
  charityId,
  isAdmin,
}: {
  entry: FaqRow;
  // The question and the answer with the charity's facts filled in.
  question: Filled;
  answer: Filled;
  charityId: string;
  isAdmin: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);

  if (editing && isAdmin) {
    return (
      <li className="rounded-xl border border-ink-200 dark:border-ink-700 bg-ink-50 dark:bg-ink-950 p-3">
        <EditForm
          entry={entry}
          charityId={charityId}
          onDone={() => setEditing(false)}
        />
      </li>
    );
  }

  return (
    <li className="rounded-xl border border-ink-200 dark:border-ink-700 bg-white dark:bg-ink-900">
      <button
        type="button"
        className="w-full text-left px-3 py-2 flex items-start gap-2"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="text-ink-400 dark:text-ink-500 mt-0.5 shrink-0">
          {open ? '▾' : '▸'}
        </span>
        <span className="font-medium text-sm flex-1 min-w-0">
          <FilledText filled={question} />
          {(hasGaps(question) || hasGaps(answer)) && <NeedsFactTag />}
        </span>
      </button>
      {open && (
        <div className="px-3 pb-3 pl-8 space-y-2">
          <p className="text-sm whitespace-pre-wrap text-ink-700 dark:text-ink-200">
            <FilledText filled={answer} />
          </p>
          <GapNote
            filled={answer}
            charityId={charityId}
            isAdmin={isAdmin}
            title="Not ready to read out"
            advice="If you are asked, say you will send it today, and log a follow-up."
          />
          {isAdmin && (
            <div className="flex gap-3 text-xs">
              <button
                type="button"
                className="text-accent hover:underline"
                onClick={() => setEditing(true)}
              >
                Edit
              </button>
              <DeleteButton id={entry.id} charityId={charityId} />
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function DeleteButton({ id, charityId }: { id: string; charityId: string }) {
  const del = useDeleteFaqEntry();
  async function onDelete() {
    if (!(await askConfirm('Delete this FAQ?', { confirmLabel: 'Delete', danger: true }))) return;
    await del.mutateAsync({ id, charity_id: charityId });
  }
  return (
    <button
      type="button"
      className="text-ink-500 dark:text-ink-400 hover:text-red-600 disabled:opacity-50"
      onClick={onDelete}
      disabled={del.isPending}
    >
      Delete
    </button>
  );
}

// -----------------------------------------------------------------------------
// Forms
// -----------------------------------------------------------------------------

function AddForm({
  charityId,
  initialQuestion,
  onCancel,
  onSaved,
}: {
  charityId: string;
  initialQuestion: string;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const create = useCreateFaqEntry();
  const [question, setQuestion] = useState(initialQuestion);
  const [answer, setAnswer] = useState('');
  const answerRef = useRef<HTMLTextAreaElement>(null);
  const questionId = useId();
  const answerId = useId();

  async function submit() {
    const q = question.trim();
    const a = answer.trim();
    if (!q || !a) return;
    await create.mutateAsync({ charity_id: charityId, question: q, answer: a });
    onSaved();
  }

  return (
    <div className="rounded-xl border border-ink-200 dark:border-ink-700 bg-ink-50 dark:bg-ink-950 p-3 space-y-2">
      <div>
        <label className="label" htmlFor={questionId}>Question</label>
        <input
          id={questionId}
          className="field"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          autoFocus
        />
      </div>
      <div>
        <label className="label" htmlFor={answerId}>Answer</label>
        <textarea
          id={answerId}
          ref={answerRef}
          className="field"
          rows={4}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
        />
      </div>
      <InsertFact targetRef={answerRef} value={answer} onChange={setAnswer} scope="charity" />
      <BoldHint />
      {create.error && (
        <p className="text-red-600 text-sm">{(create.error as Error).message}</p>
      )}
      <div className="flex gap-2 pt-1">
        <button
          type="button"
          className="btn-ghost flex-1 py-2 text-sm"
          onClick={onCancel}
          disabled={create.isPending}
        >
          Cancel
        </button>
        <button
          type="button"
          className="btn-primary flex-1 py-2 text-sm"
          disabled={!question.trim() || !answer.trim() || create.isPending}
          onClick={() => void submit()}
        >
          {create.isPending ? 'Saving...' : 'Save'}
        </button>
      </div>
    </div>
  );
}

function EditForm({
  entry,
  charityId,
  onDone,
}: {
  entry: FaqRow;
  charityId: string;
  onDone: () => void;
}) {
  const update = useUpdateFaqEntry();
  const [question, setQuestion] = useState(entry.question);
  const [answer, setAnswer] = useState(entry.answer);
  const answerRef = useRef<HTMLTextAreaElement>(null);
  const questionId = useId();
  const answerId = useId();

  async function submit() {
    const q = question.trim();
    const a = answer.trim();
    if (!q || !a) return;
    await update.mutateAsync({
      id: entry.id,
      charity_id: charityId,
      patch: { question: q, answer: a },
    });
    onDone();
  }

  return (
    <div className="space-y-2">
      <div>
        <label className="label" htmlFor={questionId}>Question</label>
        <input
          id={questionId}
          className="field"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
      </div>
      <div>
        <label className="label" htmlFor={answerId}>Answer</label>
        <textarea
          id={answerId}
          ref={answerRef}
          className="field"
          rows={4}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
        />
      </div>
      <InsertFact targetRef={answerRef} value={answer} onChange={setAnswer} scope="charity" />
      <BoldHint />
      {update.error && (
        <p className="text-red-600 text-sm">{(update.error as Error).message}</p>
      )}
      <div className="flex gap-2 pt-1">
        <button
          type="button"
          className="btn-ghost flex-1 py-2 text-sm"
          onClick={onDone}
          disabled={update.isPending}
        >
          Cancel
        </button>
        <button
          type="button"
          className="btn-primary flex-1 py-2 text-sm"
          disabled={!question.trim() || !answer.trim() || update.isPending}
          onClick={() => void submit()}
        >
          {update.isPending ? 'Saving...' : 'Save'}
        </button>
      </div>
    </div>
  );
}

function EmptyState({ onAdd, charityId, isAdmin }: { onAdd: () => void; charityId: string; isAdmin: boolean }) {
  return (
    <div className="text-center py-6 space-y-2">
      <p className="text-sm text-ink-500 dark:text-ink-400">No FAQs yet.</p>
      <button type="button" className="text-accent text-sm font-medium" onClick={onAdd}>
        Add your first FAQ
      </button>
      <StarterSetPointer charityId={charityId} isAdmin={isAdmin} what="questions" />
    </div>
  );
}
