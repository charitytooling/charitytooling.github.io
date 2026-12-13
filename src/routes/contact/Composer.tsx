import { useState, type ReactNode } from 'react';

// The one place on a sponsor's page to act from (card #23): a tab each for a
// note, an email, a text and a call, in place of the separate Reach out,
// For the call and Log a note blocks. What each tab holds is the page's own:
// the note form, the button that opens the email window, the text button,
// both call buttons with the call script and the FAQ. This only shows one at
// a time, and remembers which.
export type ComposerTabId = 'note' | 'email' | 'text' | 'call';

export type ComposerTab = {
  id: ComposerTabId;
  label: string;
  icon: ReactNode;
  // What the tab holds. Every panel stays on the page while another is shown,
  // so a note half typed is still there after a look at the Call tab.
  panel: ReactNode;
  // Set for a tab that is shown and cannot be used yet: why, in one line.
  off?: string;
};

// The tab a rep used last on this device, so someone calling down a list
// finds the call buttons already showing on the next sponsor.
const KEY = 'ct.composer.tab';
function lastTab(): string {
  try {
    return (typeof localStorage !== 'undefined' && localStorage.getItem(KEY)) || 'note';
  } catch {
    return 'note';
  }
}

// Whether a composer that can fold starts open: as it was left on this
// device; before that, open where there is room beside it (a computer's
// width) and folded on a phone, where it rests over the conversation.
const OPEN_KEY = 'ct.composer.open';
function startsOpen(): boolean {
  try {
    const left = typeof localStorage !== 'undefined' ? localStorage.getItem(OPEN_KEY) : null;
    if (left === '1' || left === '0') return left === '1';
    return typeof window === 'undefined' || !window.matchMedia || window.matchMedia('(min-width: 1024px)').matches;
  } catch {
    return true;
  }
}

export function Composer({
  tabs,
  title,
  foldable = false,
  foldCount = 0,
  onBeforeResize,
}: {
  tabs: ComposerTab[];
  // Who it writes to and calls, said over the tabs. For a composer that rests
  // at the foot of the screen, where the sponsor's name has scrolled away.
  title?: string;
  // Whether it can fold down to its row of tabs (card #23, carriage 5).
  foldable?: boolean;
  // Each time this counts, a composer that can fold folds: a note has been
  // saved and there is nothing more to ask. Not kept on the device, which
  // remembers only what the rep's own press left.
  foldCount?: number;
  // Told just before it opens, folds or shows another tab, which changes how
  // tall it is: the page then says where it should stand (Contact.tsx).
  onBeforeResize?: () => void;
}) {
  const [picked, setPicked] = useState<string>(lastTab);
  const [open, setOpen] = useState<boolean>(() => !foldable || startsOpen());
  const [folds, setFolds] = useState(foldCount);
  if (folds !== foldCount) {
    // During the draw, so the page that counted sees it folded in that draw.
    setFolds(foldCount);
    if (foldable) setOpen(false);
  }
  const showing = !foldable || open;
  const fold = (next: boolean) => {
    onBeforeResize?.();
    setOpen(next);
    try {
      localStorage.setItem(OPEN_KEY, next ? '1' : '0');
    } catch {
      // Nothing kept: it still folds.
    }
  };
  const usable = tabs.filter((t) => !t.off);
  // A tab that is not offered here (no text line on this charity) falls back
  // to the first one.
  const active = usable.some((t) => t.id === picked) ? picked : usable[0]?.id ?? 'note';
  const pick = (id: ComposerTabId) => {
    // Where it can fold, a press on the tab that is showing folds it away;
    // any other press shows that tab.
    if (foldable) {
      if (open && id === active) return fold(false);
      fold(true);
    } else if (id !== active) {
      onBeforeResize?.();
    }
    setPicked(id);
    try {
      localStorage.setItem(KEY, id);
    } catch {
      // A browser that keeps nothing still shows the tab that was pressed.
    }
  };

  return (
    <section className="card space-y-3" data-block="composer">
      {title && (
        <p data-part="title" className="-mb-1 truncate text-xs font-medium text-ink-500 dark:text-ink-400">
          {title}
        </p>
      )}
      <div role="tablist" aria-label="Note, email, text or call" className="flex gap-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`composer-tab-${t.id}`}
            data-tab={t.id}
            aria-selected={showing && active === t.id}
            aria-controls={t.off ? undefined : `composer-panel-${t.id}`}
            disabled={!!t.off}
            onClick={() => pick(t.id)}
            className={[
              // A thumb high on a phone, where the four share the row with
              // the picture over the word; side by side from sm up.
              'inline-flex min-h-[48px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-xs font-medium sm:min-h-[44px] sm:flex-none sm:flex-row sm:gap-1.5 sm:px-4 sm:text-sm',
              // Folded, no tab is showing, so none is lit.
              showing && active === t.id
                ? 'bg-accent/10 text-accent dark:bg-accent/20 dark:text-blue-300'
                : 'text-ink-600 hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-ink-800',
              t.off ? 'cursor-not-allowed opacity-50 hover:bg-transparent dark:hover:bg-transparent' : '',
            ].join(' ')}
          >
            <span aria-hidden="true" className="shrink-0">
              {t.icon}
            </span>
            {t.label}
          </button>
        ))}
        {foldable && (
          <button
            type="button"
            data-part="fold"
            aria-expanded={open}
            aria-label={open ? 'Fold the composer away' : 'Open the composer'}
            onClick={() => fold(!open)}
            className="ml-auto inline-flex min-h-[44px] w-10 shrink-0 items-center justify-center rounded-xl text-ink-500 hover:bg-ink-100 dark:text-ink-400 dark:hover:bg-ink-800"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={open ? '' : 'rotate-180'}>
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        )}
      </div>
      {usable.map((t) => (
        <div
          key={t.id}
          role="tabpanel"
          id={`composer-panel-${t.id}`}
          aria-labelledby={`composer-tab-${t.id}`}
          hidden={!showing || active !== t.id}
        >
          {t.panel}
        </div>
      ))}
      {showing &&
        tabs
        .filter((t) => t.off)
        .map((t) => (
          <p key={t.id} className="text-xs text-ink-500 dark:text-ink-400">
            {t.off}
          </p>
        ))}
    </section>
  );
}
