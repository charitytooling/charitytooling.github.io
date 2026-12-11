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

export function Composer({ tabs }: { tabs: ComposerTab[] }) {
  const [picked, setPicked] = useState<string>(lastTab);
  const usable = tabs.filter((t) => !t.off);
  // A tab that is not offered here (no text line on this charity) falls back
  // to the first one.
  const active = usable.some((t) => t.id === picked) ? picked : usable[0]?.id ?? 'note';
  const pick = (id: ComposerTabId) => {
    setPicked(id);
    try {
      localStorage.setItem(KEY, id);
    } catch {
      // A browser that keeps nothing still shows the tab that was pressed.
    }
  };

  return (
    <section className="card space-y-3" data-block="composer">
      <div role="tablist" aria-label="Note, email, text or call" className="flex gap-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`composer-tab-${t.id}`}
            data-tab={t.id}
            aria-selected={active === t.id}
            aria-controls={t.off ? undefined : `composer-panel-${t.id}`}
            disabled={!!t.off}
            onClick={() => pick(t.id)}
            className={[
              // A thumb high on a phone, where the four share the row with
              // the picture over the word; side by side from sm up.
              'inline-flex min-h-[48px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-xs font-medium sm:min-h-[44px] sm:flex-none sm:flex-row sm:gap-1.5 sm:px-4 sm:text-sm',
              active === t.id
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
      </div>
      {usable.map((t) => (
        <div key={t.id} role="tabpanel" id={`composer-panel-${t.id}`} aria-labelledby={`composer-tab-${t.id}`} hidden={active !== t.id}>
          {t.panel}
        </div>
      ))}
      {tabs
        .filter((t) => t.off)
        .map((t) => (
          <p key={t.id} className="text-xs text-ink-500 dark:text-ink-400">
            {t.off}
          </p>
        ))}
    </section>
  );
}
