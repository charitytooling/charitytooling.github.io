import { useCallback, useLayoutEffect, useRef } from 'react';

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
