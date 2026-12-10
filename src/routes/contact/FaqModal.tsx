import { useMemo, useRef, useState } from 'react';
import { Modal } from '@/components/Modal';
import { FilledText, GapNote, NeedsFactTag, hasGaps } from '@/components/FilledText';
import { InsertFact } from '@/components/InsertFact';
import { StarterSetPointer } from '@/components/StarterSetPointer';
import { fillFields, type Filled } from '@/lib/fields';
import { useFieldValues } from '@/state/fields';
import { useIsCharityAdmin } from '@/state/profile';
import {
  useCreateFaqEntry,
  useDeleteFaqEntry,
  useFaqEntries,
  useUpdateFaqEntry,
  type FaqRow,
} from '@/state/faq';
import { askConfirm } from '@/components/ConfirmDialog';

export function FaqModal({
  charityId,
  onClose,
}: {
  charityId: string;
  onClose: () => void;
}) {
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
    return list.filter(
      (e) =>
        e.question.text.toLowerCase().includes(needle) || e.answer.text.toLowerCase().includes(needle),
    );
  }, [list, q]);

  return (
    <Modal title="FAQ" onClose={onClose}>
      <div className="space-y-3">
        <input
          className="field"
          placeholder="Search FAQs..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoFocus
        />

        {entries.isLoading || !fields.ready ? (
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

        <div className="pt-1">
          <button type="button" className="btn-ghost w-full" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </Modal>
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
        <label className="label">Question</label>
        <input
          className="field"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          autoFocus
        />
      </div>
      <div>
        <label className="label">Answer</label>
        <textarea
          ref={answerRef}
          className="field"
          rows={4}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
        />
      </div>
      <InsertFact targetRef={answerRef} value={answer} onChange={setAnswer} scope="charity" />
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
        <label className="label">Question</label>
        <input
          className="field"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
      </div>
      <div>
        <label className="label">Answer</label>
        <textarea
          ref={answerRef}
          className="field"
          rows={4}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
        />
      </div>
      <InsertFact targetRef={answerRef} value={answer} onChange={setAnswer} scope="charity" />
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
