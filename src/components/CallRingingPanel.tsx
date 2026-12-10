import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { prettyNumber, type CallStatus, type CallVia } from '@/lib/phone';

// How long the line rings the rep's own phone before it gives up. The
// phone-call function sets the same number (RING_SECONDS there).
const RING_SECONDS = 25;

// The three things that happen between the press of Call and the sponsor's
// phone ringing, and which of them the call is at.
function stepOf(status: CallStatus): 1 | 2 | 3 {
  if (status === 'rep_answered') return 2;
  if (status === 'dialing') return 3;
  return 1;
}

// The panel a rep sees from the press of Call until the sponsor answers
// (card #7). It says which phone is ringing, by its number, which number the
// call comes from, and the one key to press. Once the sponsor answers it goes
// by itself and the bar takes over, so the sponsor's page is free to read
// during the call. Hide puts it away sooner; the bar is still there.
//
// For Talk here (`via` is 'browser') there is no phone to answer and no key
// to press: the panel says the computer is connecting, then that the
// sponsor's phone is ringing, and it carries Hang up, since there is no
// phone to hang up.
export function CallRingingPanel({
  status,
  via = 'phone',
  who,
  myNumber,
  lineNumber,
  otherNumber,
  onHide,
  onHangUp,
}: {
  status: CallStatus;
  via?: CallVia;
  // The person or sponsor being called, or '' when the call was picked up
  // again after a reload.
  who: string;
  // The rep's own proved phone and the charity's line, as stored (+1 and ten
  // digits), or null while they are still being read.
  myNumber: string | null;
  lineNumber: string | null;
  otherNumber: string | null;
  onHide: () => void;
  // Talk here only: ends the call from the page.
  onHangUp?: () => void;
}) {
  const browser = via === 'browser';
  const step = browser ? (status === 'dialing' ? 3 : 1) : stepOf(status);
  const hideRef = useRef<HTMLButtonElement>(null);

  // Seconds since the panel came up, for the bar that shows the ring running
  // out. Counted here, not from the call's own clock, so a phone whose clock
  // is off still counts from zero.
  const [waited, setWaited] = useState(0);
  useEffect(() => {
    if (step !== 1 || browser) return;
    const from = Date.now();
    const tick = setInterval(() => setWaited((Date.now() - from) / 1000), 500);
    return () => clearInterval(tick);
  }, [step, browser]);
  const left = Math.max(0, Math.ceil(RING_SECONDS - waited));

  // Escape puts it away, and the focus goes back where it was.
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    hideRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onHide();
      }
    }
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      if (before && document.contains(before)) before.focus();
    };
  }, [onHide]);

  const mine = prettyNumber(myNumber);
  const line = prettyNumber(lineNumber);
  const other = prettyNumber(otherNumber);
  const them = who || 'the sponsor';

  const headline =
    step === 3
      ? `Ringing ${them}`
      : browser
        ? 'Connecting this computer'
        : step === 1
          ? 'Your phone is ringing'
          : 'Now press 1';
  // The number under the headline: the phone that is ringing right now.
  const number = step === 3 ? other : browser ? '' : mine;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-900/60 px-3 overscroll-contain"
      onClick={onHide}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white dark:bg-ink-900 p-5 shadow-2xl safe-bottom mb-3 sm:mb-0 text-center"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="call-ringing-headline"
      >
        <div className="relative mx-auto h-20 w-20">
          {step !== 2 && (
            <>
              {/* The ring grows to twice its size: from here it stays inside the card. */}
              <span className="absolute inset-3 rounded-full bg-accent/30 animate-ping motion-reduce:animate-none" />
              <span className="absolute inset-1 rounded-full bg-accent/20 animate-pulse motion-reduce:animate-none" />
            </>
          )}
          <span className="absolute inset-3 flex items-center justify-center rounded-full bg-accent text-white">
            {step === 2 ? (
              <span className="text-3xl font-bold leading-none" aria-hidden="true">
                1
              </span>
            ) : (
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor" aria-hidden="true">
                <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3.57 3.6.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1L6.6 10.8z" />
              </svg>
            )}
          </span>
        </div>

        <p id="call-ringing-headline" className="mt-3 text-xl font-semibold" role="status" aria-live="polite">
          {headline}
        </p>
        {number && <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight">{number}</p>}
        {step === 1 && browser && (
          <p className="mt-1 text-sm text-ink-600 dark:text-ink-300">
            You talk through this computer&rsquo;s microphone. No phone rings on your side.
          </p>
        )}
        {step === 1 && !browser && (
          <p className="mt-1 text-sm text-ink-600 dark:text-ink-300">
            {line ? (
              <>
                The call comes from the charity&rsquo;s number, <span className="font-medium tabular-nums whitespace-nowrap">{line}</span>.
              </>
            ) : (
              'The call comes from the charity’s number.'
            )}
          </p>
        )}
        {step === 2 && (
          <p className="mt-1 text-sm text-ink-600 dark:text-ink-300">
            On your phone&rsquo;s keypad. Any other key ends the call.
          </p>
        )}
        {step === 3 && (
          <p className="mt-1 text-sm text-ink-600 dark:text-ink-300">
            {browser
              ? line
                ? <>They see the charity&rsquo;s number, <span className="font-medium tabular-nums whitespace-nowrap">{line}</span>. The call is recorded once they answer.</>
                : 'They see the charity’s number. The call is recorded once they answer.'
              : 'Stay on the line. The call is recorded once they answer.'}
          </p>
        )}

        {browser ? (
          <ol className="mt-4 space-y-2 text-left">
            <Step n={1} at={step === 3 ? 2 : 1} label="Connect this computer" />
            <Step n={2} at={step === 3 ? 2 : 1} label={`We ring ${them}`} />
          </ol>
        ) : (
          <ol className="mt-4 space-y-2 text-left">
            <Step n={1} at={step} label="Answer your phone" />
            <Step n={2} at={step} label="Press 1 to connect" />
            <Step n={3} at={step} label={`We ring ${them}`} />
          </ol>
        )}

        {step === 1 && !browser && (
          <div className="mt-4">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-500 ease-linear motion-reduce:transition-none"
                style={{ width: `${Math.max(0, 100 - (waited / RING_SECONDS) * 100)}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
              {left > 0 ? `Rings for ${left} more ${left === 1 ? 'second' : 'seconds'}.` : 'No answer yet. The line is giving up.'}
            </p>
          </div>
        )}

        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-xs text-ink-500 dark:text-ink-400 text-left">
            {browser ? 'The call lives in this tab. Closing the tab ends it.' : 'To stop, hang up your phone.'}
          </p>
          <div className="flex shrink-0 items-center gap-2">
            {browser && onHangUp && (
              <button type="button" className="btn-ghost text-red-600" onClick={onHangUp}>
                Hang up
              </button>
            )}
            <button ref={hideRef} type="button" className="btn-ghost" onClick={onHide}>
              Hide
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// One line of the three: done, the one the call is at, or still to come.
function Step({ n, at, label }: { n: 1 | 2 | 3; at: 1 | 2 | 3; label: string }) {
  const done = n < at;
  const now = n === at;
  return (
    <li
      className={
        'flex items-center gap-3 rounded-xl px-3 py-2 text-sm ' +
        (now ? 'bg-accent/10 font-semibold text-ink-900 dark:text-white' : done ? 'text-ink-500 dark:text-ink-400' : 'text-ink-400 dark:text-ink-500')
      }
      aria-current={now ? 'step' : undefined}
    >
      <span
        className={
          'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ' +
          (now
            ? 'bg-accent text-white'
            : done
              ? 'bg-emerald-600 text-white'
              : 'bg-ink-100 text-ink-500 dark:bg-ink-800 dark:text-ink-400')
        }
        aria-hidden="true"
      >
        {done ? '✓' : n}
      </span>
      <span className="min-w-0 break-words">
        {label}
        {done && <span className="sr-only"> (done)</span>}
      </span>
    </li>
  );
}
