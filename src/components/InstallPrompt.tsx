import { useEffect, useState, type ReactNode } from 'react';
import { isIOS, isStandalone } from '@/lib/push';

const DISMISS_KEY = 'ct.installPromptDismissedAt';

export function InstallPrompt() {
  const [dismissed, setDismissed] = useState(false);
  const [deferredEvent, setDeferredEvent] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const last = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
    if (last && Date.now() - last < 7 * 24 * 3600_000) {
      setDismissed(true);
    }
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (dismissed || isStandalone()) return null;

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setDismissed(true);
  }

  if (isIOS()) {
    return (
      <Shell onDismiss={dismiss}>
        <p className="text-sm leading-snug text-ink-600 dark:text-ink-300">
          Tap <ShareIcon /> in Safari, then <span className="font-semibold text-ink-900 dark:text-white">Add to Home Screen</span>{' '}
          for offline use and alerts.
        </p>
      </Shell>
    );
  }

  if (deferredEvent) {
    return (
      <Shell
        onDismiss={dismiss}
        action={
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-accent-hover active:scale-[0.98]"
            onClick={async () => {
              await deferredEvent.prompt();
              dismiss();
            }}
          >
            <DownloadIcon />
            Install
          </button>
        }
      >
        <p className="text-sm leading-snug text-ink-600 dark:text-ink-300">Faster launch, works offline.</p>
      </Shell>
    );
  }

  return null;
}

// The card both prompts share: the app's own icon, the words, and the buttons.
// On a phone it floats above the tabs, "Not now" at the right of the title's
// row (it draws small, its press area is 44 tall, and the first line of the
// words wraps short of it) and Install, where there is
// one, under the words: so the iPhone card is the words and nothing under
// them. On anything wider it is one row in the page's own flow, under the top
// bar and as wide as the page's column, both buttons at its right end: it
// takes its own room and scrolls away with the page, so at no width does it
// sit over a list. (As a card floating in the bottom right corner it covered
// the ends of the rows on any screen narrower than about 1,500px.) Layout.tsx
// draws it before <main> for this; index.css keeps it above the tabs.
function Shell({
  children,
  action,
  onDismiss,
}: {
  children: ReactNode;
  action?: ReactNode;
  onDismiss: () => void;
}) {
  return (
    <div
      role="region"
      aria-label="Install CharityTooling"
      className="install-prompt fixed inset-x-3 z-30 sm:static sm:z-auto sm:mx-auto sm:w-full sm:max-w-3xl sm:px-4 sm:pt-3"
    >
      <div className="relative rounded-2xl border border-ink-200 bg-white p-3 shadow-xl shadow-ink-900/10 dark:border-ink-700 dark:bg-ink-900 dark:shadow-black/40 sm:flex sm:items-center sm:gap-3 sm:shadow-sm">
        <div className="flex items-start gap-3 sm:min-w-0 sm:flex-1 sm:items-center">
          <img
            src="/icon.svg"
            alt=""
            width={44}
            height={44}
            className="h-9 w-9 shrink-0 rounded-[10px] ring-1 ring-ink-900/5 dark:ring-white/10 sm:h-11 sm:w-11 sm:rounded-xl"
          />
          <div className="min-w-0 flex-1">
            <p className="pr-[4.5rem] font-semibold leading-snug text-ink-900 dark:text-white sm:pr-0">Install CharityTooling</p>
            {/* On a phone "Not now"'s press area, 44 tall, reaches past the
                title's row into the first line of the words. This keeps that
                line's end clear of it, so a tap on a word is not a dismissal. */}
            <span aria-hidden="true" className="float-right h-3.5 w-[4.5rem] sm:hidden" />
            {children}
          </div>
        </div>
        <div className={`flex items-center justify-end gap-1 sm:mt-0 sm:shrink-0 ${action ? 'mt-2' : ''}`}>
          <button
            type="button"
            onClick={onDismiss}
            className="absolute right-1 top-0.5 inline-flex min-h-11 items-center rounded-lg px-2.5 text-sm font-medium text-ink-600 transition-colors hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-ink-800 sm:static sm:min-h-0 sm:px-3 sm:py-2"
          >
            Not now
          </button>
          {action}
        </div>
      </div>
    </div>
  );
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" className="inline-block h-4 w-4 -mt-0.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12" />
      <path d="M8 7l4-4 4 4" />
      <path d="M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 4v11" />
      <path d="M7.5 10.5 12 15l4.5-4.5" />
      <path d="M5 19h14" />
    </svg>
  );
}

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}
