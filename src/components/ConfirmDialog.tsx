import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// The app's own yes-or-no question, in place of the browser's `confirm()`.
//
// The browser's question is not the app's to count on. Safari on a phone was
// seen to stop showing it until the page was reloaded, and a browser that
// shows no dialogs answers Cancel every time; either way a Delete press did
// nothing and said nothing. This one is part of the page, so it always shows.
//
// `askConfirm('Delete this note?')` resolves true on the confirm button and
// false on Cancel, Escape or a tap outside. `<ConfirmHost />` is mounted once,
// in main.tsx, and draws whichever question is waiting.

export type ConfirmOptions = {
  // The word on the button that says yes. "OK" when left out.
  confirmLabel?: string;
  cancelLabel?: string;
  // The yes button is red: for a delete, or anything else that cannot be undone.
  danger?: boolean;
};

type Pending = ConfirmOptions & { message: string; resolve: (ok: boolean) => void };

let present: ((p: Pending) => void) | null = null;

// How long a question is up before a tap on it counts.
const TAP_GUARD_MS = 350;

export function askConfirm(message: string, options: ConfirmOptions = {}): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    // No host on the page: ask the browser instead of losing the question.
    if (!present) {
      resolve(window.confirm(message));
      return;
    }
    present({ ...options, message, resolve });
  });
}

export function ConfirmHost() {
  const [queue, setQueue] = useState<Pending[]>([]);
  const waiting = useRef<Pending[]>([]);
  waiting.current = queue;
  const current = queue[0] ?? null;
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const shownAt = useRef(0);

  useEffect(() => {
    present = (p) => setQueue((q) => [...q, p]);
    return () => {
      present = null;
      // Nobody is left to answer: a question still waiting is a no.
      for (const p of waiting.current) p.resolve(false);
    };
  }, []);

  function answer(ok: boolean) {
    if (!current) return;
    current.resolve(ok);
    // Two fast taps must not also answer the question behind this one.
    setQueue((q) => (q[0] === current ? q.slice(1) : q));
  }

  // While a question is up: Escape says no, Tab stays on the two buttons, the
  // page behind does not scroll, and the focus goes back where it was after.
  useEffect(() => {
    if (!current) return;
    shownAt.current = performance.now();
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // Cancel has the focus, so Enter or Space pressed out of habit says no.
    cancelRef.current?.focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        // Capture phase and stopped here: a Modal underneath must not close too.
        e.stopPropagation();
        e.preventDefault();
        answer(false);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        const onCancel = document.activeElement === cancelRef.current;
        (onCancel ? confirmRef : cancelRef).current?.focus();
      }
    }
    document.addEventListener('keydown', onKey, true);

    const html = document.documentElement;
    const body = document.body;
    const prevHtml = html.style.overflow;
    const prevBody = body.style.overflow;
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKey, true);
      html.style.overflow = prevHtml;
      body.style.overflow = prevBody;
      if (before && document.contains(before)) before.focus();
    };
    // `answer` closes over `current`, which is the one dependency.
  }, [current]);

  // A tap can land twice, on a phone and in the simulator. The second landing
  // of the tap that opened the question, or of the tap that answered the one
  // before it, must not answer this one: taps count only once the question
  // has been up for a moment. Keys are not held back.
  function tapped(ok: boolean) {
    if (performance.now() - shownAt.current < TAP_GUARD_MS) return;
    answer(ok);
  }

  if (!current) return null;

  // On document.body, above a Modal (z-40), for the reasons Modal gives.
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-900/50 px-3 overscroll-contain"
      onClick={() => tapped(false)}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white dark:bg-ink-900 p-4 shadow-xl safe-bottom mb-3 sm:mb-0"
        onClick={(e) => e.stopPropagation()}
        role="alertdialog"
        aria-modal="true"
        aria-describedby="confirm-dialog-message"
      >
        <p id="confirm-dialog-message" className="text-base whitespace-pre-line break-words">
          {current.message}
        </p>
        <div className="mt-4 flex gap-2">
          <button ref={cancelRef} type="button" className="btn-ghost flex-1" onClick={(e) => (e.detail === 0 ? answer(false) : tapped(false))}>
            {current.cancelLabel ?? 'Cancel'}
          </button>
          <button
            ref={confirmRef}
            type="button"
            className={
              current.danger ? 'btn flex-1 bg-red-600 text-white hover:bg-red-700' : 'btn-primary flex-1'
            }
            onClick={(e) => (e.detail === 0 ? answer(true) : tapped(true))}
          >
            {current.confirmLabel ?? 'OK'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
