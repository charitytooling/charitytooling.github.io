import { createContext, useContext, useState, type ReactNode } from 'react';
import { useDebouncedSave } from '@/lib/useDebouncedSave';
import { useUpdateContact } from '@/state/contacts';
import type { CustomerContactRow } from '@/state/customers';

type Field = 'first_name' | 'last_name' | 'title' | 'email' | 'phone' | 'note';
type Patch = Partial<Pick<CustomerContactRow, Field>>;
type Edit = { customer: string; patch: Patch; failed?: boolean };
type Edits = Record<string, Edit>;
const Context = createContext<{ edits: Edits; change: (id: string, edit: Edit) => void } | null>(null);

// Update and the inline editor in Details share the same pending values.
// The provider lives for one sponsor. No contact data goes into storage.
export function ContactEdits({ children, sponsor }: { children: ReactNode; sponsor?: string }) {
  const [edits, setEdits] = useState<Edits>({});
  const update = useUpdateContact(sponsor);
  const save = useDebouncedSave<Edits>(async batch => {
    await Promise.all(Object.entries(batch).map(async ([id, edit]) => {
      let failed = false;
      try {
        await update.mutateAsync({ id, customer_id: edit.customer, patch: edit.patch });
      } catch {
        failed = true;
      }
      setEdits(current => {
        // A later edit includes the unsaved fields. Its own save will
        // clear them, even if an earlier request finishes out of order.
        if (current[id] !== edit) return current;
        const next = { ...current };
        if (failed) next[id] = { ...edit, failed };
        else delete next[id];
        return next;
      });
    }));
  }, 1000, (queued, next) => ({ ...queued, ...next }));
  function change(id: string, edit: Edit) {
    setEdits(current => ({ ...current, [id]: edit }));
    save.schedule({ [id]: edit });
  }
  return (
    <Context.Provider value={{ edits, change }}>
      {Object.keys(edits).length > 0 && <span hidden data-update-dirty="true" />}
      {children}
    </Context.Provider>
  );
}

export function useContactFields(person: CustomerContactRow) {
  const ctx = useContext(Context);
  const edit = ctx?.edits[person.id];
  function setField(key: Field, value: string | null) {
    ctx?.change(person.id, { customer: person.customer_id, patch: { ...edit?.patch, [key]: value } });
  }
  function val(key: Field) {
    return (edit && key in edit.patch ? edit.patch[key] : person[key]) ?? '';
  }
  return { val, setField, edit, retry: () => {
    if (edit) ctx?.change(person.id, { ...edit, failed: false });
  } };
}

export function usePendingAddress(id: string | null, field: 'email' | 'phone') {
  const ctx = useContext(Context);
  const edit = id && ctx?.edits[id];
  return !!edit && field in edit.patch;
}

export function ContactSaveStatus({ person }: { person: CustomerContactRow }) {
  const { edit, retry } = useContactFields(person);
  return <span role="status" className="text-xs text-ink-600 dark:text-ink-300">
    {edit?.failed ? <button type="button" className="min-h-11 text-red-600 dark:text-red-300" onClick={retry}>
      Save failed · Retry
    </button> : edit ? 'Saving…' : 'Saved'}
  </span>;
}
