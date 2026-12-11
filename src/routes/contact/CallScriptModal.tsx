import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
  type RefObject,
} from 'react';
import { Modal } from '@/components/Modal';
import { BoldHint, FilledText, GapNote, hasGaps } from '@/components/FilledText';
import { GrowingTextarea } from '@/components/GrowingTextarea';
import { InsertFact } from '@/components/InsertFact';
import { StarterSetPointer } from '@/components/StarterSetPointer';
import { toggleBold } from '@/lib/bold';
import { moveItem } from '@/lib/callScriptOrder';
import { fillFields, type FieldValues } from '@/lib/fields';
import { useFieldValues } from '@/state/fields';
import { useIsCharityAdmin } from '@/state/profile';
import {
  useCallScriptItems,
  useCallScriptTicks,
  useCreateCallScriptItem,
  useDeleteCallScriptItem,
  useMoveCallScriptItem,
  useSaveCallScriptBody,
  useToggleCallScriptTick,
  type CallScriptItemRow,
} from '@/state/callScript';
import { askConfirm } from '@/components/ConfirmDialog';

export function CallScriptModal({
  customerId,
  charityId,
  onClose,
}: {
  customerId: string;
  charityId: string;
  onClose: () => void;
}) {
  return (
    <Modal title="Call script" onClose={onClose}>
      <div className="space-y-3">
        <CallScript customerId={customerId} charityId={charityId} />
        <div className="pt-2">
          <button type="button" className="btn-ghost w-full" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}

// The script itself, with no frame: the modal above shows it, and so does the
// call screen while a call is going on (card #7).
export function CallScript({ customerId, charityId }: { customerId: string; charityId: string }) {
  const items = useCallScriptItems(charityId);
  const ticks = useCallScriptTicks(customerId);
  const [editMode, setEditMode] = useState(false);
  // A step can name one of the charity's facts (to-do card #8).
  const fields = useFieldValues(charityId);
  // Every member reads the script and ticks it; an admin of the charity
  // writes it (to-do card #14, step 4). The screen holds to that before the
  // database does: until the card's migration has run, the rules there still
  // let any member write.
  const isAdmin = useIsCharityAdmin(charityId);
  const editing = editMode && isAdmin;

  const tickedIds = useMemo(
    () => new Set((ticks.data ?? []).map((t) => t.item_id)),
    [ticks.data],
  );
  const tickedAtById = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of ticks.data ?? []) map.set(t.item_id, t.ticked_at);
    return map;
  }, [ticks.data]);

  const list = items.data ?? [];
  const total = list.length;
  const done = list.reduce((n, it) => n + (tickedIds.has(it.id) ? 1 : 0), 0);

  return (
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs text-ink-500 dark:text-ink-400">
          <span>
            {editing
              ? `${total} item${total === 1 ? '' : 's'}`
              : total > 0
              ? `${done} of ${total} complete`
              : 'No items yet'}
          </span>
          {isAdmin && (
            <button
              type="button"
              className="text-accent text-sm font-medium"
              onClick={() => setEditMode((v) => !v)}
            >
              {editing ? 'Done' : 'Edit'}
            </button>
          )}
        </div>

        {items.isLoading || !fields.ready ? (
          <p className="text-sm text-ink-400 dark:text-ink-500">Loading...</p>
        ) : editing ? (
          <EditList items={list} charityId={charityId} />
        ) : list.length === 0 ? (
          <EmptyState onStart={() => setEditMode(true)} charityId={charityId} isAdmin={isAdmin} />
        ) : (
          <RunList
            items={list}
            tickedIds={tickedIds}
            tickedAtById={tickedAtById}
            customerId={customerId}
            charityId={charityId}
            values={fields.values}
            isAdmin={isAdmin}
          />
        )}
      </div>
  );
}

// -----------------------------------------------------------------------------
// Run mode
// -----------------------------------------------------------------------------

function RunList({
  items,
  tickedIds,
  tickedAtById,
  customerId,
  charityId,
  values,
  isAdmin,
}: {
  items: CallScriptItemRow[];
  tickedIds: Set<string>;
  tickedAtById: Map<string, string>;
  customerId: string;
  charityId: string;
  values: FieldValues;
  isAdmin: boolean;
}) {
  const toggle = useToggleCallScriptTick();
  return (
    <ul className="divide-y divide-ink-100 dark:divide-ink-800 -mx-4">
      {items.map((item) => {
        const checked = tickedIds.has(item.id);
        const tickedAt = tickedAtById.get(item.id);
        const filled = fillFields(item.body, values, 'charity');
        return (
          <li key={item.id} className="px-4 py-2">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 accent-accent shrink-0"
                checked={checked}
                disabled={toggle.isPending}
                onChange={() =>
                  toggle.mutate({
                    customer_id: customerId,
                    item_id: item.id,
                    currentlyTicked: checked,
                  })
                }
              />
              <div className="min-w-0 flex-1">
                <p
                  className={[
                    'text-sm whitespace-pre-wrap',
                    checked ? 'line-through text-ink-400 dark:text-ink-500' : '',
                  ].join(' ')}
                >
                  <FilledText filled={filled} />
                </p>
                {hasGaps(filled) && (
                  <div className="mt-1">
                    <GapNote filled={filled} charityId={charityId} isAdmin={isAdmin} title="A fact is missing" />
                  </div>
                )}
                {checked && tickedAt && (
                  <p className="text-[11px] text-ink-400 dark:text-ink-500 mt-0.5">
                    Ticked {new Date(tickedAt).toLocaleString()}
                  </p>
                )}
              </div>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

function EmptyState({ onStart, charityId, isAdmin }: { onStart: () => void; charityId: string; isAdmin: boolean }) {
  return (
    <div className="text-center py-6 space-y-2">
      <p className="text-sm text-ink-500 dark:text-ink-400">
        No call script items yet.
      </p>
      {/* A rep is told whom to ask by the pointer below. */}
      {isAdmin && (
        <button type="button" className="text-accent text-sm font-medium" onClick={onStart}>
          Add your first item
        </button>
      )}
      <StarterSetPointer charityId={charityId} isAdmin={isAdmin} what="call script" />
    </div>
  );
}

// -----------------------------------------------------------------------------
// Edit mode
// -----------------------------------------------------------------------------
//
// Each item is a box as tall as its words, with its buttons in a row under
// it: up, down, Bold, and Delete at the far end, each 44 px. An item's
// wording is saved when its box is left, and the row says so. Leaving the
// editor (Done, Close, the dialog's own "x") saves a box that was still
// being typed in.

// What the row under a box says about its item.
type RowStatus =
  | { kind: 'saving' }
  | { kind: 'saved' }
  // `again` is whether pressing "Try again" can help: a save that failed.
  | { kind: 'error'; text: string; again: boolean }
  | { kind: 'note'; text: string };

// The new-item box, as a place the cursor was last in.
const NEW = 'new';

function without<T>(record: Record<string, T>, id: string): Record<string, T> {
  if (!(id in record)) return record;
  const next = { ...record };
  delete next[id];
  return next;
}

function words(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// Exported for scripts/call-script-editor-check.mjs, which draws it to text.
export function EditList({
  items,
  charityId,
}: {
  items: CallScriptItemRow[];
  charityId: string;
}) {
  const create = useCreateCallScriptItem();
  const save = useSaveCallScriptBody();
  const reorder = useMoveCallScriptItem();
  const del = useDeleteCallScriptItem();

  // What has been typed into an item's box and is not the saved wording yet.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Record<string, RowStatus>>({});
  const [adding, setAdding] = useState('');
  // The box the cursor was last in: an item's id, or the new item.
  const [target, setTarget] = useState<string>(NEW);
  const [moveError, setMoveError] = useState<string | null>(null);
  // Said to a screen reader after a move.
  const [moved, setMoved] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);

  const listRef = useRef<HTMLUListElement>(null);
  const boxes = useRef(new Map<string, HTMLTextAreaElement>());
  const addingRef = useRef<HTMLTextAreaElement>(null);
  // The wording being saved for an item right now, so it is not sent twice.
  const sent = useRef(new Map<string, string>());
  const mounted = useRef(true);
  const afterMove = useRef<{ id: string; dir: -1 | 1; from: number; top: number; focus: boolean } | null>(null);
  const afterDelete = useRef<{ gone: string; neighbour: string | null } | null>(null);
  const latest = useRef({ items, drafts, target, charityId, saveBody: save.mutateAsync });
  latest.current = { items, drafts, target, charityId, saveBody: save.mutateAsync };

  const setRowStatus = (id: string, next: RowStatus) => setStatus((s) => ({ ...s, [id]: next }));

  function changeDraft(id: string, text: string) {
    setDrafts((d) => ({ ...d, [id]: text }));
    setStatus((s) => without(s, id));
  }

  // Save an item's box. Called when the box is left, and by "Try again".
  async function saveItem(id: string) {
    const item = latest.current.items.find((it) => it.id === id);
    const draft = latest.current.drafts[id];
    if (!item || draft === undefined) return;
    const next = draft.trim();
    // Nothing on the row changes size here. The box is left by pressing
    // something else, and a row that grew or shrank under that press would
    // move the thing being pressed out from under it.
    if (!next) {
      // An item cannot be empty. The saved wording stays saved, and is back
      // in the box the next time the editor is opened.
      setRowStatus(id, { kind: 'note', text: 'Empty: not saved' });
      return;
    }
    // Being saved already. This comes before the next test: while a save is
    // on its way the list already shows the new wording.
    if (sent.current.get(id) === next) return;
    if (next === item.body) return;
    sent.current.set(id, next);
    setRowStatus(id, { kind: 'saving' });
    // Whether this is still the latest save of the item: a box can be typed
    // in again, and left again, before the first save has come back.
    const latestSave = () => sent.current.get(id) === next;
    try {
      await save.mutateAsync({ id, charity_id: charityId, body: next });
      if (!latestSave()) return;
      sent.current.delete(id);
      // Keep anything typed since the save began.
      setDrafts((d) => (d[id] !== undefined && d[id].trim() === next ? without(d, id) : d));
      setRowStatus(id, { kind: 'saved' });
    } catch (e) {
      if (!latestSave()) return;
      sent.current.delete(id);
      if (mounted.current) setRowStatus(id, { kind: 'error', text: `Not saved: ${words(e)}`, again: true });
      else alert(`A change to the call script was not saved: ${words(e)}`);
    }
  }

  // On the way out of the editor, save every box that was typed in and not
  // saved: the one the cursor was in when Done or Close was pressed. The
  // editor is gone by the time a failure comes back, so it is said in the
  // browser's own box.
  useEffect(() => {
    mounted.current = true;
    const sentNow = sent.current;
    return () => {
      mounted.current = false;
      const now = latest.current;
      for (const item of now.items) {
        const next = now.drafts[item.id]?.trim();
        if (!next || next === item.body || sentNow.get(item.id) === next) continue;
        now
          .saveBody({ id: item.id, charity_id: now.charityId, body: next })
          .catch((e) => alert(`A change to the call script was not saved: ${words(e)}`));
      }
    };
  }, []);

  function bodyOf(id: string): string {
    if (id === NEW) return adding;
    return drafts[id] ?? items.find((it) => it.id === id)?.body ?? '';
  }

  function boxOf(id: string): HTMLTextAreaElement | null {
    return (id === NEW ? addingRef.current : boxes.current.get(id)) ?? null;
  }

  // The Bold button, and Ctrl+B or Cmd+B in a box.
  function pressBold(id: string) {
    const el = boxOf(id);
    const value = bodyOf(id);
    const start = el?.selectionStart ?? value.length;
    const next = toggleBold(value, start, el?.selectionEnd ?? start);
    if (id === NEW) setAdding(next.value);
    else changeDraft(id, next.value);
    // Put the selection back once the new wording is in the box.
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(next.start, next.end);
    });
  }

  // Up or down one place. The list shows it at once; the rows are written
  // behind it, one move after another.
  function move(index: number, dir: -1 | 1, pressed: HTMLButtonElement) {
    const change = moveItem(items, index, dir);
    if (!change) return;
    setMoveError(null);
    setMoved(`Item ${index + 1} is now item ${index + 1 + dir}.`);
    afterMove.current = {
      id: items[index].id,
      dir,
      from: index,
      top: pressed.getBoundingClientRect().top,
      focus: document.activeElement === pressed,
    };
    reorder.mutateAsync({ charity_id: charityId, next: change.next, changes: change.changes }).catch((e) => {
      afterMove.current = null;
      const text = `The move was not saved: ${words(e)}`;
      if (mounted.current) setMoveError(text);
      else alert(text);
    });
  }

  // Once the list shows a move, two things are put right before the screen
  // is drawn. The arrow that was pressed has gone off with its item, and the
  // other item's arrow is where it was: a second press there would undo the
  // first. So the list is scrolled to bring the pressed arrow back under the
  // finger, where there is room to scroll, and an item is taken several
  // places by pressing in one spot. And a row that moves down is taken out
  // of the page and put back, which drops the keyboard's place: it goes back
  // on the pressed arrow, or on the other one when the item has reached an
  // end and that arrow is off.
  useLayoutEffect(() => {
    const want = afterMove.current;
    if (!want) return;
    // The list can change for another reason first: wait for the move.
    if (items.findIndex((it) => it.id === want.id) === want.from) return;
    afterMove.current = null;
    const arrow = (dir: number) =>
      listRef.current?.querySelector<HTMLButtonElement>(`[data-move="${want.id}:${dir}"]`);
    const pressed = arrow(want.dir);
    if (!pressed) return;
    const drift = pressed.getBoundingClientRect().top - want.top;
    if (drift) scrollWith(pressed, drift);
    if (want.focus) (pressed.disabled ? arrow(-want.dir) : pressed)?.focus({ preventScroll: true });
  }, [items]);

  // A deleted row takes the keyboard's place with it. Put it on the bin of
  // the item that was next, so the next Tab does not start from the top of
  // the page. A bin, not a box: on a phone a box would bring the keyboard up.
  useEffect(() => {
    const want = afterDelete.current;
    if (!want || items.some((it) => it.id === want.gone)) return;
    afterDelete.current = null;
    const lost = !document.activeElement || document.activeElement === document.body;
    if (!lost || !want.neighbour) return;
    listRef.current?.querySelector<HTMLButtonElement>(`[data-delete="${want.neighbour}"]`)?.focus();
  }, [items]);

  async function remove(item: CallScriptItemRow) {
    if (!(await askConfirm('Delete this checklist item? Ticks on sponsors will also be removed.', { confirmLabel: 'Delete', danger: true }))) return;
    setDeleting(item.id);
    const at = items.findIndex((it) => it.id === item.id);
    afterDelete.current = { gone: item.id, neighbour: (items[at + 1] ?? items[at - 1])?.id ?? null };
    try {
      await del.mutateAsync({ id: item.id, charity_id: charityId });
      sent.current.delete(item.id);
      if (!mounted.current) return;
      setDrafts((d) => without(d, item.id));
      setStatus((s) => without(s, item.id));
    } catch (e) {
      afterDelete.current = null;
      if (mounted.current) setRowStatus(item.id, { kind: 'error', text: `Not deleted: ${words(e)}`, again: false });
      else alert(`The call script item was not deleted: ${words(e)}`);
    } finally {
      if (mounted.current) setDeleting(null);
    }
  }

  async function submitAdd() {
    const body = adding.trim();
    if (!body || create.isPending) return;
    const maxOrder = items.reduce((m, it) => Math.max(m, it.sort_order), -1);
    try {
      await create.mutateAsync({
        charity_id: charityId,
        body,
        sort_order: maxOrder + 10,
      });
      setAdding('');
    } catch {
      // Said under the box, from `create.error`. The wording stays in it.
    }
  }

  // "Insert a fact" works on the box the cursor was last in. An item that
  // has since been deleted hands the buttons back to the new item.
  const targetIndex = items.findIndex((it) => it.id === target);
  const targetId = targetIndex < 0 ? NEW : target;
  const targetRef = useMemo<RefObject<HTMLTextAreaElement>>(
    () => ({
      get current() {
        const id = latest.current.target;
        return (id !== NEW && boxes.current.get(id)) || addingRef.current;
      },
    }),
    [],
  );

  return (
    <div className="space-y-2">
      <ul ref={listRef} className="divide-y divide-ink-100 dark:divide-ink-800 -mx-4">
        {items.map((item, idx) => {
          const draft = drafts[item.id];
          return (
            <EditRow
              key={item.id}
              id={item.id}
              number={idx + 1}
              body={draft ?? item.body}
              dirty={draft !== undefined && draft.trim() !== item.body}
              status={status[item.id]}
              canUp={idx > 0}
              canDown={idx < items.length - 1}
              deleting={deleting === item.id}
              boxRef={(el) => {
                if (el) boxes.current.set(item.id, el);
                else boxes.current.delete(item.id);
              }}
              onChange={(text) => changeDraft(item.id, text)}
              onFocus={() => setTarget(item.id)}
              onLeave={() => void saveItem(item.id)}
              onBold={() => pressBold(item.id)}
              onMove={(dir, pressed) => move(idx, dir, pressed)}
              onDelete={() => void remove(item)}
            />
          );
        })}
      </ul>
      <p className="sr-only" aria-live="polite">
        {moved}
      </p>
      {moveError && (
        <p role="alert" className="text-red-600 text-sm">
          {moveError}
        </p>
      )}
      <div className="flex items-start gap-2 pt-1">
        <span aria-hidden="true" className={`${NUMBER} text-ink-400 dark:text-ink-500`}>
          {items.length + 1}
        </span>
        <div className="min-w-0 flex-1">
          <GrowingTextarea
            ref={addingRef}
            className="field"
            placeholder="New checklist item"
            aria-label="New checklist item"
            value={adding}
            onChange={(e) => setAdding(e.target.value)}
            onFocus={() => setTarget(NEW)}
            onKeyDown={(e) => {
              if (isBoldKey(e)) {
                e.preventDefault();
                pressBold(NEW);
              } else if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                // Enter adds the item; Shift and Enter starts a new line. Not
                // the Enter that picks a word while typing Chinese, Japanese
                // or Korean, which Safari reports only by that key code.
                e.preventDefault();
                void submitAdd();
              }
            }}
          />
          <div className="mt-1 flex items-center gap-1.5">
            <BoldButton label="Bold in the new item" onPress={() => pressBold(NEW)} />
            <span className="flex-1" />
            <button
              type="button"
              className="btn-primary min-h-[44px] px-5 py-2 text-sm"
              disabled={!adding.trim() || create.isPending}
              onClick={() => void submitAdd()}
            >
              {create.isPending ? 'Adding...' : 'Add'}
            </button>
          </div>
        </div>
      </div>
      {create.error && (
        <p role="alert" className="text-red-600 text-sm">
          Not added: {(create.error as Error).message}
        </p>
      )}
      <InsertFact
        targetRef={targetRef}
        value={bodyOf(targetId)}
        onChange={(text) => (targetId === NEW ? setAdding(text) : changeDraft(targetId, text))}
        scope="charity"
        label={targetId === NEW ? 'Insert a fact into the new item' : `Insert a fact into item ${targetIndex + 1}`}
      />
      <p className="text-xs text-ink-500 dark:text-ink-400">
        A fact goes into the box you were last in, where its cursor is. The B button makes the selected words bold.
      </p>
      <BoldHint />
    </div>
  );
}

// Scroll whatever `el` scrolls in by `by` pixels: the dialog, or the call
// screen's column.
function scrollWith(el: HTMLElement, by: number) {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const y = getComputedStyle(p).overflowY;
    if ((y === 'auto' || y === 'scroll') && p.scrollHeight > p.clientHeight) {
      p.scrollTop += by;
      return;
    }
  }
}

// The narrow column an item's number sits in, level with its box's first line.
const NUMBER = 'w-5 shrink-0 pt-3 text-right text-sm tabular-nums';

function isBoldKey(e: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): boolean {
  return (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'b';
}

function EditRow({
  id,
  number,
  body,
  dirty,
  status,
  canUp,
  canDown,
  deleting,
  boxRef,
  onChange,
  onFocus,
  onLeave,
  onBold,
  onMove,
  onDelete,
}: {
  id: string;
  number: number;
  body: string;
  // Typed in and not the saved wording.
  dirty: boolean;
  status: RowStatus | undefined;
  canUp: boolean;
  canDown: boolean;
  deleting: boolean;
  boxRef: (el: HTMLTextAreaElement | null) => void;
  onChange: (text: string) => void;
  onFocus: () => void;
  onLeave: () => void;
  onBold: () => void;
  // `pressed` is the arrow itself: where it was, and whether the keyboard
  // was on it, decide where the list and the keyboard go after the move.
  onMove: (dir: -1 | 1, pressed: HTMLButtonElement) => void;
  onDelete: () => void;
}) {
  // A few words for the row, beside its buttons. A failure takes a line of
  // its own, which comes after the write has been tried and not at a press.
  const short =
    status?.kind === 'saving'
      ? 'Saving...'
      : status?.kind === 'error'
      ? ''
      : status?.kind === 'note'
      ? status.text
      : dirty
      ? 'Not saved yet'
      : status?.kind === 'saved'
      ? 'Saved'
      : '';
  const arrow = (dir: -1 | 1, on: boolean) => (
    <IconButton
      label={`Move item ${number} ${dir < 0 ? 'up' : 'down'}`}
      data-move={`${id}:${dir}`}
      disabled={!on}
      onClick={(e) => onMove(dir, e.currentTarget)}
    >
      <Icon>{dir < 0 ? <path d="M10 16V4M5 9l5-5 5 5" /> : <path d="M10 4v12M5 11l5 5 5-5" />}</Icon>
    </IconButton>
  );

  return (
    <li className="px-4 py-2">
      <div className="flex items-start gap-2">
        <span aria-hidden="true" className={`${NUMBER} text-ink-500 dark:text-ink-400`}>
          {number}
        </span>
        <div className="min-w-0 flex-1">
          <GrowingTextarea
            ref={boxRef}
            className="field"
            aria-label={`Item ${number}`}
            value={body}
            onChange={(e) => onChange(e.target.value)}
            onFocus={onFocus}
            onBlur={onLeave}
            onKeyDown={(e) => {
              if (!isBoldKey(e)) return;
              e.preventDefault();
              onBold();
            }}
          />
          <div className="mt-1 flex items-center gap-1.5">
            {arrow(-1, canUp)}
            {arrow(1, canDown)}
            <BoldButton label={`Bold in item ${number}`} onPress={onBold} />
            <span
              aria-live="polite"
              className={[
                // Two short lines on a narrow phone, never cut off.
                'min-w-0 flex-1 px-1 text-xs leading-tight',
                short === 'Saved'
                  ? 'text-green-700 dark:text-green-400'
                  : status?.kind === 'note'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-ink-500 dark:text-ink-400',
              ].join(' ')}
            >
              {short}
            </span>
            <IconButton label={`Delete item ${number}`} data-delete={id} danger disabled={deleting} onClick={onDelete}>
              <Icon>
                <path d="M3.5 5.5h13M8 5.5V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5M5.5 5.5l.7 10a1.5 1.5 0 0 0 1.5 1.4h4.6a1.5 1.5 0 0 0 1.5-1.4l.7-10M8.5 9v5M11.5 9v5" />
              </Icon>
            </IconButton>
          </div>
          {status?.kind === 'error' && (
            <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">
              {status.text}{' '}
              {status.again && (
                <button type="button" className="font-semibold underline" onClick={onLeave}>
                  Try again
                </button>
              )}
            </p>
          )}
        </div>
      </div>
    </li>
  );
}

// A 44 px square button with a picture or a letter in it. Its name is read
// out, and shown when a mouse rests on it.
function IconButton({
  label,
  danger = false,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; danger?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={[
        'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-ink-200 bg-white text-ink-700',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:opacity-40',
        'dark:border-ink-700 dark:bg-ink-900 dark:text-ink-200',
        danger
          ? 'enabled:hover:border-red-300 enabled:hover:bg-red-50 enabled:hover:text-red-600 enabled:active:bg-red-100 dark:enabled:hover:border-red-800 dark:enabled:hover:bg-red-950 dark:enabled:hover:text-red-300'
          : 'enabled:hover:bg-ink-100 enabled:active:bg-ink-200 dark:enabled:hover:bg-ink-800 dark:enabled:active:bg-ink-700',
      ].join(' ')}
      {...rest}
    >
      {children}
    </button>
  );
}

function BoldButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <IconButton
      label={label}
      // Keep the cursor, and the selected words, where they are in the box.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPress}
    >
      <span aria-hidden="true" className="text-base font-bold">
        B
      </span>
    </IconButton>
  );
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}
