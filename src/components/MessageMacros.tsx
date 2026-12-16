import { useRef, useState } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { fieldToken, type FieldValues } from '@/lib/fields';
import { addMacros, expandMacro, invalidMacro, macroFields, macroKey, readMacros, writeMacros, type Macro } from '@/lib/messageMacros';
import { TEXT_MAX_CHARS } from '@/lib/texts';
import { askConfirm } from './ConfirmDialog';
import { Modal } from './Modal';

type Draft = {
  channel: 'email' | 'text';
  values: FieldValues;
  body: string;
  signature?: string;
  onInsert: (body: string) => void;
};

const action = 'inline-flex min-h-11 items-center justify-center text-sm font-semibold text-accent dark:text-blue-300';
const muted = 'text-sm text-ink-600 dark:text-ink-300';
const empty = { id: '', name: '', text: '' };

export function MessageMacros({ charityId, draft, disabled }: {
  charityId: string; draft?: Draft; disabled?: boolean;
}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  if (!user) return null;
  const storageKey = macroKey(user.id, charityId);
  return <>
    <button type="button" aria-haspopup="dialog" disabled={disabled}
      className={draft ? action + ' gap-1.5 disabled:opacity-50' : 'btn-primary'}
      onClick={() => setOpen(true)}>
      <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M13 2 4 14h7l-1 8 10-13h-8l1-7Z" />
      </svg>
      {draft ? 'Macros' : 'Manage macros'}
    </button>
    {open && <MacroLibrary key={storageKey} storageKey={storageKey} draft={draft} disabled={disabled} close={() => setOpen(false)} />}
  </>;
}

function MacroLibrary({ storageKey, draft, disabled, close }: {
  storageKey: string; draft?: Draft; disabled?: boolean; close: () => void;
}) {
  const [items, setItems] = useState<Macro[] | null>(() => {
    try { return readMacros(storageKey); } catch { return null; }
  });
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState<Macro | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const original = items?.find(m => m.id === editing?.id) ?? empty;
  const dirty = editing && (editing.name !== original.name || editing.text !== original.text);
  const selectedItems = selected.flatMap(id => items?.find(m => m.id === id) ?? []);
  const parts = draft ? selectedItems.map(m => expandMacro(m.text, draft.values)) : [];
  const problem = parts.find(p => p.problem)?.problem;
  const next = draft ? addMacros(draft.body, parts.map(p => p.text), draft.channel, draft.signature) : '';
  const tooLong = draft?.channel === 'text' && [...next.trim()].length > TEXT_MAX_CHARS;

  function edit(m: Macro | null) {
    setEditing(m);
    setError('');
  }
  async function leave() {
    if (dirty && !await askConfirm('Discard unsaved changes to this macro?', { confirmLabel: 'Discard changes', danger: true })) return;
    if (editing) edit(null);
    else close();
  }
  function change(list: Macro[]) {
    if (!items) return false;
    try {
      writeMacros(storageKey, items, list);
      setItems(list);
      edit(null);
      return true;
    } catch (e) {
      setError(e instanceof Error && e.message.includes('another tab') ? e.message :
        'Could not save. Check browser storage and try again. Your message is unchanged.');
      return false;
    }
  }
  function save() {
    if (!items || !editing) return;
    const name = editing.name.trim(), text = editing.text.trim();
    if (!name || !text) return setError('Enter a name and wording for this macro.');
    if (items.some(m => m.id !== editing.id && m.name.toLowerCase() === name.toLowerCase())) {
      return setError('A macro with this name already exists. Choose another name.');
    }
    const invalid = invalidMacro(text);
    if (invalid) return setError(invalid);
    const entry = { name, text, id: editing.id || crypto.randomUUID() };
    if (change(editing.id ? items.map(m => m.id === entry.id ? entry : m) : [...items, entry])
      && draft && !editing.id) setSelected([...selected, entry.id]);
  }
  async function remove(m: Macro) {
    if (!items || !await askConfirm('Delete “' + m.name + '”? Existing messages will stay unchanged.',
      { confirmLabel: 'Delete macro', danger: true })) return;
    if (change(items.filter(item => item.id !== m.id))) setSelected(selected.filter(id => id !== m.id));
  }
  function insertField(key: string) {
    const el = input.current;
    if (!el || !editing || !key) return;
    const start = el.selectionStart, token = fieldToken(key);
    edit({ ...editing, text: editing.text.slice(0, start) + token + editing.text.slice(el.selectionEnd) });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  }

  return <Modal title={editing ? editing.id ? 'Edit macro' : 'New macro' : 'My macros'} onClose={() => void leave()}>
    <div className="space-y-3 [overflow-wrap:anywhere]">
      {!items ? <p role="alert">Could not read macros in this browser. Your draft is unchanged.</p> : editing ? <>
        <label className="block"><span className="label">Macro name</span>
          <input className="field" placeholder="Introduction" maxLength={80} value={editing.name}
            onChange={e => edit({ ...editing, name: e.target.value })} />
        </label>
        <label className="block"><span className="label">Wording</span>
          <textarea ref={input} className="field" rows={5} placeholder="Write something you use often." value={editing.text}
            onChange={e => edit({ ...editing, text: e.target.value })} />
        </label>
        <select aria-label="Insert a field" className="field" value="" onChange={e => insertField(e.target.value)}>
          <option value="">Insert a field…</option>
          {(['person', 'rep', 'charity'] as const).map(group =>
            <optgroup key={group} label={{ person: 'Recipient', rep: 'You', charity: 'Charity' }[group]}>
              {macroFields.filter(f => f.group === group).map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
            </optgroup>)}
        </select>
        <p className={muted}>Fields fill in for each recipient. Use fields instead of saving personal details.</p>
        {draft && editing.text.trim() && <Preview text={editing.text} values={draft.values} />}
        <div className="flex gap-2">
          <button type="button" className="btn-ghost" onClick={() => void leave()}>Cancel</button>
          <button type="button" className="btn-primary flex-1" onClick={save}>Save macro</button>
        </div>
        {editing.id && <button type="button" className="min-h-11 text-sm text-red-700 dark:text-red-300"
          onClick={() => void remove(editing)}>Delete macro</button>}
      </> : <>
        <p className={muted}>Saved for your account and this charity in this browser only.</p>
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm">{draft ? 'Select in the order you want.' : 'For emails and texts'}</p>
          <button type="button" className={action + ' shrink-0'} onClick={() => edit(empty)}>+ New macro</button>
        </div>
        {!items.length && <div className="rounded-xl bg-ink-50 p-4 dark:bg-ink-800">
          <p className="font-semibold">Save your first introduction</p>
          <p className={muted + ' my-2'}>Use the person’s first name, your name and the charity’s name.</p>
          <button type="button" className={action} onClick={() => edit({ id: '', name: 'Introduction',
            text: 'Hi {{contact.first_name}}, I’m {{rep.name}} with {{charity.name}}.' })}>Try this example</button>
        </div>}
        {items.map(m => {
          const index = selected.indexOf(m.id);
          return <div key={m.id} className={'flex items-start gap-2 rounded-xl border p-2 ' +
            (index >= 0 ? 'border-blue-500 bg-blue-50 dark:bg-blue-950' : 'border-ink-200 dark:border-ink-700')}>
            {draft ? <button type="button" className="min-w-0 flex-1 p-1 text-left" aria-pressed={index >= 0} aria-label={m.name}
              onClick={() => setSelected(index >= 0 ? selected.filter(id => id !== m.id) : [...selected, m.id])}>
              <span className="flex items-center gap-2 font-semibold"><span aria-hidden="true" className={'grid h-6 w-6 shrink-0 place-items-center rounded-full text-sm ' +
                (index >= 0 ? 'bg-blue-600 text-white' : 'border border-ink-400')}>{index >= 0 ? index + 1 : '+'}</span>{m.name}</span>
              <span className="mt-1 block"><Preview text={m.text} values={draft.values} /></span>
            </button> : <div className="min-w-0 flex-1 p-1"><b>{m.name}</b><p className={muted + ' whitespace-pre-wrap'}>{m.text}</p></div>}
            <button type="button" className={action + ' min-w-11'} aria-label={'Edit ' + m.name} onClick={() => edit(m)}>Edit</button>
          </div>;
        })}
        {/* Shown before anything is chosen, with room for a two-line message, so
            a choice does not grow the sheet and move the rows under the next tap. */}
        {draft && items.length > 0 && <div className="sticky bottom-0 space-y-2 border-t border-ink-200 bg-white py-2 dark:border-ink-700 dark:bg-ink-900">
          <p role="status" className="min-h-10 text-sm">{problem || (tooLong ? 'This would exceed ' + TEXT_MAX_CHARS + ' characters. Choose less text.' :
            selectedItems.map(m => m.name).join(' → ') || 'No macros selected')}</p>
          <button type="button" className="btn-primary w-full" disabled={!selected.length || !!problem || tooLong || disabled}
            onClick={() => { draft.onInsert(next); close(); }}>{!selected.length ? 'Insert macros' : 'Insert ' + selected.length + (selected.length === 1 ? ' macro' : ' macros')}</button>
        </div>}
      </>}
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
    </div>
  </Modal>;
}

function Preview({ text, values }: { text: string; values: FieldValues }) {
  const filled = expandMacro(text, values);
  return <span className={'block whitespace-pre-wrap ' + (filled.problem ? 'text-sm text-amber-800 dark:text-amber-300' : muted)}>
    {filled.problem || filled.text}
  </span>;
}
