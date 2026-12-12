import { useEffect, useRef } from 'react';
import { liveTurns, nearFoot, type LiveWord } from '@/lib/liveWords';

// Live words on the call screen (card #7): what each side says, a moment
// after it is said, newest at the foot. The panel keeps to the foot as words
// arrive, unless the rep has scrolled up to read something; scrolling back
// down picks the foot up again. It keeps to the foot when its own height
// changes too: when the call ends the bar under it grows taller, and the
// newest words would otherwise slip under it.
//
// It is the scrolling part itself, so the call screen gives it the place and
// says whether it is the part in view (`shown`: on a phone only one of the
// call script, the FAQ and this is).
export function LiveWordsPanel({
  id,
  className,
  headingClassName,
  rows,
  otherLabel,
  talking,
  failed,
  shown,
}: {
  id: string;
  className: string;
  headingClassName: string;
  rows: LiveWord[];
  // What to call the other side. The rep is "You".
  otherLabel: string;
  // The call is going on, so more words may come.
  talking: boolean;
  // The words could not be read.
  failed: boolean;
  shown: boolean;
}) {
  const box = useRef<HTMLElement>(null);
  const atFoot = useRef(true);
  const turns = liveTurns(rows);
  // Every phrase changes this, a new turn or more words in the last one.
  const size = rows.length;

  // On a wide screen the part is in view whichever tab was last picked, so
  // this does not wait for `shown`; it runs again when the part comes into
  // view on a phone, where it had no height to scroll while it was hidden.
  useEffect(() => {
    const el = box.current;
    if (el && atFoot.current) el.scrollTop = el.scrollHeight;
  }, [size, shown]);

  // The part's own height changing (the bar under it growing or shrinking,
  // the window, a phone turned on its side) moves nothing by itself, and
  // fires no scroll, so `atFoot` still says where the reader was before it.
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => {
      if (atFoot.current) el.scrollTop = el.scrollHeight;
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  return (
    <section
      id={id}
      ref={box}
      aria-label="Live words"
      className={className}
      onScroll={(e) => {
        const el = e.currentTarget;
        atFoot.current = nearFoot(el.scrollHeight, el.scrollTop, el.clientHeight);
      }}
    >
      <h3 className={headingClassName}>Live words</h3>
      <p className="mb-3 text-xs text-ink-500 dark:text-ink-400">
        Words show a moment after they are said, and some will be wrong. The record is the transcript in History.
      </p>
      {turns.length === 0 ? (
        <p className="text-sm text-ink-500 dark:text-ink-400">
          {failed
            ? 'The words could not be read. The call itself is not affected.'
            : talking
              ? 'Listening. Nothing has been said yet.'
              : 'No words were kept for this call.'}
        </p>
      ) : (
        <>
          <LiveTurns turns={turns} repLabel="You" otherLabel={otherLabel} />
          {failed && (
            <p className="mt-3 text-xs text-ink-500 dark:text-ink-400">
              New words could not be read just now. The call itself is not affected.
            </p>
          )}
        </>
      )}
    </section>
  );
}

// The turns, each under whoever said it. Also what History shows for a call
// whose transcript never came.
export function LiveTurns({
  turns,
  repLabel,
  otherLabel,
}: {
  turns: ReturnType<typeof liveTurns>;
  repLabel: string;
  otherLabel: string;
}) {
  return (
    <ol className="space-y-2">
      {turns.map((t) => (
        <li key={t.key}>
          <div className="text-xs font-medium text-ink-700 dark:text-ink-200">{t.who === 'rep' ? repLabel : otherLabel}</div>
          <p className="text-sm whitespace-pre-wrap break-words">{t.text}</p>
        </li>
      ))}
    </ol>
  );
}
