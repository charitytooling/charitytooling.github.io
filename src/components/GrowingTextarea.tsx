import { forwardRef, useCallback, useEffect, useLayoutEffect, useRef, type TextareaHTMLAttributes } from 'react';

// A text box that is as tall as its words: it grows as they are typed and is
// never scrolled or cut off inside. For wording a person has to read whole
// before changing it, like a call script item.
//
// The box measures itself: it is let go to its least height, asked how tall
// its words are, and set to that. While it is let go, the frame around it is
// held at the old height, so a dialog scrolled to its foot does not jump.
// It measures again when its width changes: a phone turned, a window
// resized, or a box that was hidden (the call screen's other tab) and is
// shown.
type Props = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  // For the frame around the box, which takes the box's place in a row.
  frameClassName?: string;
};

export const GrowingTextarea = forwardRef<HTMLTextAreaElement, Props>(function GrowingTextarea(
  { className = '', frameClassName = '', value, ...rest },
  outer,
) {
  const inner = useRef<HTMLTextAreaElement | null>(null);
  const setRef = useCallback(
    (el: HTMLTextAreaElement | null) => {
      inner.current = el;
      if (typeof outer === 'function') outer(el);
      else if (outer) outer.current = el;
    },
    [outer],
  );

  const fit = useCallback(() => {
    const el = inner.current;
    const frame = el?.parentElement;
    // Nothing to measure in a box that is not shown.
    if (!el || !frame || el.clientWidth === 0) return;
    const edges = el.offsetHeight - el.clientHeight;
    frame.style.minHeight = `${el.offsetHeight}px`;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + edges}px`;
    frame.style.minHeight = '';
  }, []);

  useLayoutEffect(fit, [fit, value]);

  useEffect(() => {
    const el = inner.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let width = el.clientWidth;
    const watch = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fit();
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [fit]);

  return (
    <div className={frameClassName}>
      <textarea
        ref={setRef}
        rows={1}
        value={value}
        className={`resize-none overflow-hidden ${className}`}
        {...rest}
      />
    </div>
  );
});
