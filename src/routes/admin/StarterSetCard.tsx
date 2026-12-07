import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/auth/AuthProvider';
import { Modal } from '@/components/Modal';
import { useFaqEntries } from '@/state/faq';
import { useCallScriptItems } from '@/state/callScript';
import { useTemplates } from '@/state/templates';
import { useCharityFactsColumns } from '@/state/fields';
import { FIELDS, listWords } from '@/lib/fields';
import {
  STARTER_FAQ,
  STARTER_SCRIPT,
  STARTER_TEMPLATES,
  faqTimes,
  planStarterSet,
  type StarterPlan,
} from '@/lib/starterSet';

function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

// A step that names a fact, as the list shows it: the fact's label in square
// brackets where the field is, since the list is read before any fact is filled.
function withLabels(text: string): string {
  return text.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_m, key: string) => {
    const field = FIELDS.find((f) => f.key === key);
    return `[${field ? field.label : key}]`;
  });
}

const TOTAL = STARTER_FAQ.length + STARTER_SCRIPT.length + STARTER_TEMPLATES.length;

// The standard set (to-do card #8, step 4): one button that gives a charity
// the standard questions, call script and email, so a new charity does not
// start from an empty FAQ. The wording names the charity's facts, so it reads
// as that charity's own once the facts above are saved.
//
// It shows the list first, adds only what the charity does not have, and
// changes and deletes nothing. Only an admin sees it: saving an email
// template is an admin's job in the database. Hidden until the fact columns
// exist, because the wording is made of facts.
export function StarterSetCard({ charityId }: { charityId: string }) {
  const hasColumns = useCharityFactsColumns();
  const faq = useFaqEntries(charityId);
  const script = useCallScriptItems(charityId);
  const templates = useTemplates(charityId);
  const [open, setOpen] = useState(false);

  const plan = useMemo(
    () =>
      planStarterSet({
        questions: (faq.data ?? []).map((f) => f.question),
        steps: (script.data ?? []).map((s) => s.body),
        templateNames: (templates.data ?? []).map((t) => t.name),
      }),
    [faq.data, script.data, templates.data],
  );

  if (!hasColumns) return null;

  const ready = !!faq.data && !!script.data && !!templates.data;
  const failed = faq.isError || script.isError || templates.isError;
  const toAdd = plan.faq.add.length + plan.script.add.length + plan.templates.add.length;

  return (
    <section className="card space-y-3">
      <h2 className="font-semibold">Standard FAQ, script and email</h2>
      <p className="text-sm text-ink-500 dark:text-ink-400">
        {count(STARTER_FAQ.length, 'question', 'questions')} a sponsor asks, a call script of{' '}
        {count(STARTER_SCRIPT.length, 'step', 'steps')}, and {count(STARTER_TEMPLATES.length, 'email', 'emails')} to
        send after a call. The wording names the facts above, so it reads as this charity's own.
      </p>
      {failed ? (
        <p className="text-sm text-red-600">What this charity has already could not be read. Reload the page.</p>
      ) : !ready ? (
        <div className="text-ink-400 dark:text-ink-500 text-sm">Loading...</div>
      ) : toAdd === 0 ? (
        <p className="text-sm font-medium text-green-700 dark:text-green-400">
          This charity has all {TOTAL} already. There is nothing to add.
        </p>
      ) : (
        <>
          {toAdd < TOTAL && (
            <p className="text-sm text-ink-500 dark:text-ink-400">
              This charity has {TOTAL - toAdd} of the {TOTAL} already. Those are left exactly as they are.
            </p>
          )}
          <button type="button" className="btn-primary w-full" onClick={() => setOpen(true)}>
            Add the standard FAQ, script and email
          </button>
        </>
      )}
      {open && <StarterSetDialog charityId={charityId} plan={plan} onClose={() => setOpen(false)} />}
    </section>
  );
}

type Added = { questions: number; steps: number; emails: number };

function StarterSetDialog({ charityId, plan, onClose }: { charityId: string; plan: StarterPlan; onClose: () => void }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  // What is listed is what was missing when the dialog opened. It stays as it
  // was, so the list does not empty itself under the admin once it is added.
  const [shown] = useState(plan);
  const [questions, setQuestions] = useState(() => new Set(shown.faq.add.map((f) => f.question)));
  const [steps, setSteps] = useState(() => new Set(shown.script.add));
  const [emails, setEmails] = useState(() => new Set(shown.templates.add.map((t) => t.name)));
  const [added, setAdded] = useState<Added | null>(null);

  const add = useMutation({
    mutationFn: async (): Promise<Added> => {
      // Read what the charity has again, now, so that a second press, or
      // another admin who was quicker, never adds an entry twice.
      const [f, s, t] = await Promise.all([
        supabase.from('faq_entries').select('question').eq('charity_id', charityId),
        supabase.from('call_script_items').select('body, sort_order').eq('charity_id', charityId),
        supabase.from('email_templates').select('name').eq('charity_id', charityId),
      ]);
      const readError = f.error ?? s.error ?? t.error;
      if (readError) throw readError;

      const now = planStarterSet({
        questions: (f.data ?? []).map((r) => r.question),
        steps: (s.data ?? []).map((r) => r.body),
        templateNames: (t.data ?? []).map((r) => r.name),
      });
      const newQuestions = now.faq.add.filter((q) => questions.has(q.question));
      const newSteps = now.script.add.filter((b) => steps.has(b));
      const newEmails = now.templates.add.filter((e) => emails.has(e.name));

      if (newQuestions.length > 0) {
        const times = faqTimes(newQuestions.length);
        const { error } = await supabase.from('faq_entries').insert(
          newQuestions.map((q, i) => ({
            charity_id: charityId,
            question: q.question,
            answer: q.answer,
            created_by: user?.id ?? null,
            created_at: times[i],
          })),
        );
        if (error) throw error;
      }
      if (newSteps.length > 0) {
        // After the charity's own steps, in the order of a call.
        const last = Math.max(0, ...(s.data ?? []).map((r) => r.sort_order));
        const { error } = await supabase.from('call_script_items').insert(
          newSteps.map((body, i) => ({
            charity_id: charityId,
            body,
            sort_order: last + (i + 1) * 10,
            created_by: user?.id ?? null,
          })),
        );
        if (error) throw error;
      }
      if (newEmails.length > 0) {
        const { error } = await supabase.from('email_templates').insert(
          newEmails.map((e) => ({
            charity_id: charityId,
            kind: e.kind,
            name: e.name,
            subject: e.subject,
            body_md: e.body_md,
            is_default: false,
          })),
        );
        if (error) throw error;
      }
      return { questions: newQuestions.length, steps: newSteps.length, emails: newEmails.length };
    },
    onSuccess: (result) => setAdded(result),
    // Whatever happened, show what the charity has now.
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['faq', charityId] });
      qc.invalidateQueries({ queryKey: ['call_script', charityId] });
      qc.invalidateQueries({ queryKey: ['templates', charityId] });
    },
  });

  const chosen = questions.size + steps.size + emails.size;

  if (added) {
    const total = added.questions + added.steps + added.emails;
    return (
      <Modal title="Add the standard set" onClose={onClose}>
        <div className="space-y-3">
          <p className="text-sm">
            {total === 0
              ? 'Nothing was added: this charity already had everything you ticked.'
              : `Added ${listWords(
                  [
                    added.questions > 0 ? count(added.questions, 'question', 'questions') : '',
                    added.steps > 0 ? count(added.steps, 'script step', 'script steps') : '',
                    added.emails > 0 ? count(added.emails, 'email', 'emails') : '',
                  ].filter(Boolean),
                )}.`}
          </p>
          {total > 0 && (
            <p className="text-sm text-ink-500 dark:text-ink-400">
              They are this charity's own now: change the wording in the FAQ, in the call script, or under Email
              templates below. Where a fact above is empty, the answer says so until the fact is saved.
            </p>
          )}
          <button type="button" className="btn-primary w-full" onClick={onClose}>
            Done
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Add the standard set" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-ink-500 dark:text-ink-400">
          Untick anything you do not want. Nothing this charity has is changed or deleted.
        </p>
        <Group
          title="FAQ"
          add={shown.faq.add.map((f) => f.question)}
          kept={shown.faq.kept.map((f) => f.question)}
          ticked={questions}
          onChange={setQuestions}
          disabled={add.isPending}
        />
        <Group
          title="Call script"
          add={shown.script.add}
          kept={shown.script.kept}
          ticked={steps}
          onChange={setSteps}
          disabled={add.isPending}
        />
        <Group
          title="Email"
          add={shown.templates.add.map((t) => t.name)}
          kept={shown.templates.kept.map((t) => t.name)}
          ticked={emails}
          onChange={setEmails}
          disabled={add.isPending}
        />
        {add.error && (
          <p className="text-sm text-red-600">
            It stopped part of the way: {(add.error as Error).message} Press Add again; what was added is not added
            twice.
          </p>
        )}
        <div className="flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={onClose} disabled={add.isPending}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary flex-1"
            disabled={chosen === 0 || add.isPending}
            onClick={() => add.mutate()}
          >
            {add.isPending ? 'Adding...' : `Add ${chosen}`}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// One kind of entry: what would be added, each with a tick box, then what
// the charity has already.
function Group({
  title,
  add,
  kept,
  ticked,
  onChange,
  disabled,
}: {
  title: string;
  add: string[];
  kept: string[];
  ticked: Set<string>;
  onChange: (next: Set<string>) => void;
  disabled: boolean;
}) {
  function toggle(item: string) {
    const next = new Set(ticked);
    if (next.has(item)) next.delete(item);
    else next.add(item);
    onChange(next);
  }
  return (
    <fieldset className="space-y-1.5" disabled={disabled}>
      <legend className="text-xs font-bold uppercase tracking-wide text-ink-500 dark:text-ink-400">
        {title}
        {add.length > 0 && <span className="font-normal normal-case tracking-normal"> · {add.length} to add</span>}
      </legend>
      {add.map((item) => (
        <label key={item} className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1 shrink-0" checked={ticked.has(item)} onChange={() => toggle(item)} />
          <span className="min-w-0 break-words">{withLabels(item)}</span>
        </label>
      ))}
      {kept.length > 0 && (
        <div className="text-xs text-ink-500 dark:text-ink-400">
          <div className="font-medium">Already there, left as it is:</div>
          <ul className="list-disc pl-5">
            {kept.map((item) => (
              <li key={item} className="break-words">
                {withLabels(item)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </fieldset>
  );
}
