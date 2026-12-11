import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

// The top bar's charity menu on a computer: a button that shows the charity in
// view, and under it a list of the person's charities with that one ticked.
// CharitySwitcher.tsx draws it where there is a mouse, in place of the
// browser's own menu, and keeps the browser's own where the screen is worked
// by touch. Picking is the caller's: this only says which charity was picked.
//
// It is the "listbox button" of the ARIA practices. While the list is open
// the keyboard's focus is on the list itself, and the list names the option
// the arrow keys have reached (aria-activedescendant), which is what a screen
// reader speaks. Up and Down, Home and End move; Enter or Space picks; a typed
// letter jumps to the next name that starts with it, and letters typed quickly
// spell out more of the name; Escape, Tab, a click elsewhere or the button
// itself closes it.

// `tag` is a short word shown beside the name in the list: "Sandbox" for a
// charity kept for testing. `note` is a line under the name: which of the
// person's mailboxes the charity reads, or that one can be connected.
export type CharityMenuItem = { id: string; name: string; tag?: string; note?: string };

// How long typed letters keep adding to the same word.
const TYPING_PAUSE_MS = 600;

export function CharityMenu({
  charities,
  activeId,
  onPick,
}: {
  charities: CharityMenuItem[];
  activeId: string | null;
  onPick: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  // The option the keys or the mouse have reached, by its place in the list.
  const [reached, setReached] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typed = useRef({ word: '', at: 0 });
  // Where the mouse last was. When the keys scroll the list under a mouse
  // that is lying still, some browsers report a move all the same, and the
  // option under the mouse would take the place the keys had just reached.
  const mouseAt = useRef({ x: -1, y: -1 });
  // Space picked an option, and the key is still down. Letting go of it finds
  // the focus back on the button, where a browser may take it for a press of
  // the button and open the list again.
  const spacePicked = useRef(false);
  const listId = useId();
  const optionId = (i: number) => `${listId}-option-${i}`;

  const current = charities.find((c) => c.id === activeId) ?? null;

  function show() {
    const at = charities.findIndex((c) => c.id === activeId);
    setReached(at < 0 ? 0 : at);
    typed.current = { word: '', at: 0 };
    setOpen(true);
  }

  // `toButton`: put the keyboard back on the button. Not after a click
  // elsewhere, which has its own idea of where the focus goes.
  function hide(toButton: boolean) {
    setOpen(false);
    if (toButton) buttonRef.current?.focus();
  }

  function pick(i: number) {
    const c = charities[i];
    if (!c) return;
    hide(true);
    onPick(c.id);
  }

  // Opened: the keyboard goes to the list.
  useLayoutEffect(() => {
    if (open) listRef.current?.focus();
  }, [open]);

  // A long list scrolls to keep the reached option in view.
  useLayoutEffect(() => {
    if (!open) return;
    document.getElementById(`${listId}-option-${reached}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, reached, listId]);

  // A press anywhere outside closes it.
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (e.target instanceof Node && wrapRef.current?.contains(e.target)) return;
      hide(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  function onButtonKey(e: React.KeyboardEvent) {
    // Enter and Space reach the button as a click.
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) show();
    }
  }

  function onListKey(e: React.KeyboardEvent) {
    const last = charities.length - 1;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setReached((i) => Math.min(i + 1, last));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setReached((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Home' || e.key === 'PageUp') {
      e.preventDefault();
      setReached(0);
    } else if (e.key === 'End' || e.key === 'PageDown') {
      e.preventDefault();
      setReached(last);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(reached);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      // Not also for anything else that listens for Escape on the page.
      e.stopPropagation();
      hide(true);
    } else if (e.key === 'Tab') {
      // Closed, and the focus put back on the button first, so Tab goes on
      // from the button to whatever follows it in the bar.
      hide(true);
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const now = Date.now();
      const more = now - typed.current.at < TYPING_PAUSE_MS;
      // Space picks, unless it is a space inside a name being typed.
      if (e.key === ' ' && !(more && typed.current.word)) {
        e.preventDefault();
        spacePicked.current = true;
        pick(reached);
        return;
      }
      e.preventDefault();
      const word = (more ? typed.current.word : '') + e.key.toLowerCase();
      typed.current = { word, at: now };
      // One letter, perhaps pressed again and again: the next name that
      // starts with it, round and round. More letters: the first name from
      // the reached one on that starts with the word so far.
      const oneLetter = [...word].every((ch) => ch === word[0]);
      const look = oneLetter ? word[0] : word;
      const from = oneLetter ? reached + 1 : reached;
      for (let n = 0; n < charities.length; n++) {
        const i = (from + n) % charities.length;
        if (charities[i].name.toLowerCase().startsWith(look)) {
          setReached(i);
          break;
        }
      }
    }
  }

  // Tab is the only key that moves the focus off the list to something else
  // on the page, and it is handled above. This is for the rest: a screen
  // reader's own commands, or a script that moves the focus.
  function onListBlur(e: React.FocusEvent) {
    const to = e.relatedTarget;
    if (to instanceof Node && !wrapRef.current?.contains(to)) hide(false);
  }

  return (
    <div ref={wrapRef} className="relative min-w-0">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? hide(true) : show())}
        onKeyDown={onButtonKey}
        onKeyUp={(e) => {
          if (e.key === ' ' && spacePicked.current) e.preventDefault();
          spacePicked.current = false;
        }}
        className={[
          'flex max-w-[16rem] items-center gap-1 rounded-lg py-1 pl-2 pr-1 text-sm font-semibold',
          'hover:bg-ink-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 dark:hover:bg-ink-800',
          open ? 'bg-ink-100 dark:bg-ink-800' : '',
        ].join(' ')}
      >
        <span className="sr-only">Active charity: </span>
        <span className="truncate">{current?.name ?? 'Choose a charity'}</span>
        <ChevronIcon className={['h-4 w-4 shrink-0 text-ink-400 transition-transform', open ? 'rotate-180' : ''].join(' ')} />
      </button>
      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label="Switch charity"
          aria-activedescendant={optionId(reached)}
          tabIndex={-1}
          onKeyDown={onListKey}
          onBlur={onListBlur}
          className={[
            'absolute left-0 top-full z-40 mt-2 w-72 max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain',
            // Short enough to end above the tabs on a short window.
            'max-h-[min(24rem,calc(100vh-11rem))]',
            'rounded-xl border border-ink-200 bg-white p-1 shadow-xl shadow-ink-900/10 focus:outline-none',
            'dark:border-ink-700 dark:bg-ink-900 dark:shadow-black/40',
          ].join(' ')}
        >
          {charities.map((c, i) => {
            const isCurrent = c.id === activeId;
            return (
              <li
                key={c.id}
                id={optionId(i)}
                role="option"
                aria-selected={isCurrent}
                onMouseMove={(e) => {
                  const was = mouseAt.current;
                  if (was.x === e.clientX && was.y === e.clientY) return;
                  mouseAt.current = { x: e.clientX, y: e.clientY };
                  setReached(i);
                }}
                onClick={() => pick(i)}
                className={[
                  'flex cursor-pointer select-none items-center gap-2 rounded-lg px-2 py-2 text-sm',
                  i === reached ? 'bg-ink-100 dark:bg-ink-800' : '',
                  isCurrent ? 'font-semibold text-ink-900 dark:text-white' : 'text-ink-700 dark:text-ink-200',
                ].join(' ')}
              >
                <CheckIcon className={['h-4 w-4 shrink-0 text-accent', isCurrent ? '' : 'invisible'].join(' ')} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate" title={c.name}>
                    {c.name}
                  </span>
                  {c.note && (
                    <span className="block truncate text-xs font-normal text-ink-500 dark:text-ink-400" title={c.note}>
                      {c.note}
                    </span>
                  )}
                </span>
                {c.tag && (
                  <span className="shrink-0 rounded-full border border-ink-300 px-2 py-0.5 text-[11px] font-medium text-ink-500 dark:border-ink-600 dark:text-ink-400">
                    {c.tag}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}
