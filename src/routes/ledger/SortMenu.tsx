import { useEffect, useRef, useState } from 'react';
import { DEFAULT_SORT, LEDGER_SORTS, sortLabel, type LedgerSort } from '@/lib/ledgerView';

// The Sort button beside Filters, and the menu under it. The button says which
// sort is on: a word at phone width, the whole line where there is room.
//
// A menu of ours and not the browser's <select>: a select cannot carry the
// icon, and on a phone it shows the longest line cut short.
export function SortMenu({
  value,
  onChange,
  disabled,
}: {
  value: LedgerSort;
  onChange: (next: LedgerSort) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const current = sortLabel(value);

  // A press anywhere else, or Escape, closes it.
  useEffect(() => {
    if (!open) return;
    function onDown(e: PointerEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    }
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Opened, the sort that is on has the keyboard, so the arrows start there.
  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
  }, [open]);

  function onMenuKey(e: React.KeyboardEvent) {
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])];
    if (!items.length) return;
    const at = items.indexOf(document.activeElement as HTMLElement);
    let to = -1;
    if (e.key === 'ArrowDown') to = at < 0 ? 0 : (at + 1) % items.length;
    else if (e.key === 'ArrowUp') to = at < 0 ? items.length - 1 : (at - 1 + items.length) % items.length;
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = items.length - 1;
    else if (e.key === 'Tab') {
      setOpen(false);
      return;
    }
    if (to < 0) return;
    e.preventDefault();
    items[to].focus();
  }

  function choose(next: LedgerSort) {
    setOpen(false);
    buttonRef.current?.focus({ preventScroll: true });
    if (next !== value) onChange(next);
  }

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Sort: ${current.label}`}
        title={`Sort: ${current.label}`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={[
          'btn gap-1.5 px-3 py-3 text-sm',
          value !== DEFAULT_SORT || open
            ? 'bg-accent/10 text-accent'
            : 'bg-ink-100 text-ink-700 dark:bg-ink-800 dark:text-ink-200',
        ].join(' ')}
      >
        <SortIcon className="h-4 w-4 shrink-0" />
        <span className="md:hidden">{current.short}</span>
        <span className="hidden md:inline">{current.label}</span>
      </button>
      {open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label="Sort saved sponsors by"
          onKeyDown={onMenuKey}
          className="absolute right-0 top-full z-20 mt-1 max-h-[min(60vh,calc(100dvh-16rem))] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border border-ink-100 bg-white py-1 shadow-lg dark:border-ink-700 dark:bg-ink-900"
        >
          {LEDGER_SORTS.map((o) => {
            const on = o.value === value;
            return (
              <button
                key={o.value}
                type="button"
                role="menuitemradio"
                aria-checked={on}
                onClick={() => choose(o.value)}
                className={[
                  'flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm',
                  'hover:bg-ink-100 focus:bg-ink-100 focus:outline-none dark:hover:bg-ink-800 dark:focus:bg-ink-800',
                  on ? 'font-medium text-accent' : 'text-ink-800 dark:text-ink-100',
                ].join(' ')}
              >
                <span>{o.label}</span>
                {on && <CheckIcon className="h-4 w-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SortIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 4v16" />
      <path d="M3 8l4-4 4 4" />
      <path d="M17 20V4" />
      <path d="M21 16l-4 4-4-4" />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}
