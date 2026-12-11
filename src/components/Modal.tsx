import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

type Props = {
  title: string;
  children: ReactNode;
  onClose: () => void;
  // A wider panel on a tablet or a computer, for a window with a wide table
  // (a sponsor's years on DAF Metrics). On a phone it is as wide as any other.
  wide?: boolean;
  // On a phone, the panel is as tall as it may be from the start, for a
  // window whose rows open and shut (the FAQ). The panel sits on the foot of
  // the screen there, so one that grows, grows upward: with three questions,
  // opening the second was seen to move its own heading and the row above it
  // 210px up the screen, and the row below came under the finger. A list
  // still loading did the same to the whole dialog as it drew. At its full
  // height nothing above an opening row moves. On a wider screen the panel
  // is in the middle and is as tall as what it holds, as before.
  tall?: boolean;
};

export function Modal({ title, children, onClose, wide = false, tall = false }: Props) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Freeze the page behind the modal while it is open. We lock both <html>
  // and <body> overflow so that wheel/touch events on the backdrop have no
  // scrollable ancestor to consume them, and we save+restore the previous
  // values so unrelated callers (e.g. layouts that intentionally lock body
  // scroll for other reasons) aren't disturbed when the modal closes.
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
    };
  }, []);

  // Render to document.body so the modal escapes any ancestor with
  // `transform` (which would otherwise capture `position: fixed` and shrink
  // the backdrop to that ancestor's box) or with `opacity-*` (which would
  // multiply into the panel and let background text bleed through). The
  // ledger virtualizer is the proximate offender on both counts -- its
  // virtual rows use `transform: translateY(...)` and archived/deleting
  // rows additionally apply `opacity-60`/`opacity-40`.
  //
  // In the installed app on an iPhone the page runs under the status bar. The
  // panel was held to 90vh of the whole screen and sat on the foot of a layer
  // that is shorter than the screen while a dialog is open (812 of 874 px on
  // an iPhone 17 Pro), so its top came to 25 px, and its heading and "×" sat
  // in the clock's row. The layer now keeps clear of the status bar (its
  // safe area) and the panel is never taller than the room that leaves.
  // Where there is no safe area, 90vh is the smaller of the two, as before.
  return createPortal(
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-ink-900/40 px-3 pt-[env(safe-area-inset-top)] overscroll-contain"
      onClick={onClose}
    >
      <div
        className={[
          'w-full max-w-md max-h-[min(90vh,100%)] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-ink-900 p-4 shadow-xl safe-bottom',
          wide ? 'sm:max-w-2xl' : '',
          tall ? 'h-[min(90vh,100%)] sm:h-auto' : '',
        ].join(' ')}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            // The "×" is 12 by 20 px. It carries an unseen press area of 44
            // (its own ::after, inside the panel's padding), and the app's
            // ring, which follows the "×" and not the unseen area.
            className="relative rounded text-ink-500 dark:text-ink-400 text-xl leading-none after:absolute after:-inset-x-4 after:-inset-y-3 after:content-[''] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            aria-label="Close"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
