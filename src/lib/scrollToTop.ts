import { useCallback, useLayoutEffect, useRef } from 'react';
import { useNavigationType } from 'react-router-dom';

// Scroll the app back to the top.
//
// The page itself is what scrolls: the shell in Layout.tsx grows with its
// content, so its `<main>` never scrolls although it is written as a scroll
// box (card #18 found this). Both are scrolled, so this still holds if the
// shell is ever given a fixed height and `<main>` starts to scroll.
export function scrollAppToTop(): void {
  document.querySelector('main')?.scrollTo({ top: 0, left: 0 });
  window.scrollTo({ top: 0, left: 0 });
}

// For a change that redraws a list (a search, a filter, the sort): back to the
// top, where the new list starts, once the new list is drawn. Scrolling first
// is not enough on a page whose list follows the page's scroll (Search, the
// Ledger): the list measures its new rows against the old position and puts
// that position back. Call the returned function from the handler.
export function useScrollToTopAfterDraw(): () => void {
  const pending = useRef(false);
  useLayoutEffect(() => {
    if (!pending.current) return;
    pending.current = false;
    scrollAppToTop();
  });
  return useCallback(() => {
    pending.current = true;
  }, []);
}

// How long a page opened by a link is held at its top (see below).
const SETTLE_MS = 700;
// What a person does to move the page themselves. Any of these ends the hold.
const OWN_MOVES = ['touchstart', 'wheel', 'keydown', 'pointerdown'] as const;

// For a page that must open at its top: a sponsor's page. Each time `key`
// changes to something (the sponsor in the address, then the sponsor loaded)
// the page goes to the top before it is painted.
//
// When the page was opened by a link, it is also held there for a moment. A
// sponsor opened from the middle of the Ledger was seen on an iPhone to start
// a little way down, its heading partly under the top bar, though the page
// had been sent to the top: the long list goes, a short "Loading..." page
// stands in for it, the sponsor's page arrives, and somewhere in that Safari
// moves the page again by itself. So for SETTLE_MS any scroll the person did
// not make is undone. A touch, the wheel, a key or a click ends the hold at
// once, so nobody is ever pulled back.
//
// Not on Back or Forward: there the browser puts the page where it was, and
// that is left to it.
export function useStartAtTop(key: string | null): void {
  // How the page was reached, as it stands when `key` changes. Read through a
  // ref so that a later change to the address alone (a parameter dropped,
  // say) does not send the page to the top again.
  const byLink = useRef(true);
  byLink.current = useNavigationType() !== 'POP';
  useLayoutEffect(() => {
    if (!key) return;
    scrollAppToTop();
    if (!byLink.current) return;
    const back = () => {
      if (window.scrollY !== 0) window.scrollTo({ top: 0, left: 0 });
    };
    let over = false;
    const end = () => {
      if (over) return;
      over = true;
      window.clearTimeout(timer);
      window.removeEventListener('scroll', back);
      for (const move of OWN_MOVES) window.removeEventListener(move, end, true);
    };
    const timer = window.setTimeout(end, SETTLE_MS);
    window.addEventListener('scroll', back, { passive: true });
    for (const move of OWN_MOVES) window.addEventListener(move, end, { capture: true, passive: true });
    return end;
  }, [key]);
}
