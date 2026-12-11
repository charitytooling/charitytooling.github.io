import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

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

// For the shell (Layout.tsx): every page of the app reached by a link, or by
// an address typed over the app's own, starts at its top.
//
// The router changes the page without loading anything, so the browser keeps
// the scroll of the page that was left, as far as the new page is long enough
// to hold it. My activity, opened from a sponsor's page scrolled well down,
// was seen to open 347px down with its heading above the screen. So when the
// page's path changes the app goes to the top, before the new page is painted.
// A change to what follows the "?" alone is the same page and is left be.
//
// Not on Back or Forward: there the browser puts the page where it was (and
// the Ledger puts itself there, see Ledger.tsx). The router calls a typed
// address a POP as well, but it numbers every entry it has seen (`idx` in the
// entry's state) and a typed address has no state, which tells the two apart.
// The app's first page has a number by the time this runs, so a reload is
// left to the browser too.
//
// On iOS the page is also held at its top for a moment, the way a sponsor's
// page is (see useStartAtTop below, which says what the hold is and why). In
// Safari on an iPhone with its bar at full size, the Calendar, Search, the
// Ledger and a sponsor's page opened by a typed address were seen to come to
// rest 40px down although each had been sent to the top: each is short when
// first painted, 40px taller than the screen, and Safari's own scroll view
// settles that far down a moment later. Only on iOS, so nothing changes
// anywhere else.
export function useTopOnNewPage(): void {
  const { pathname } = useLocation();
  // Read through a ref: how the page was reached matters only as it stands
  // when the path changes.
  const how = useNavigationType();
  const reachedBy = useRef(how);
  reachedBy.current = how;
  useLayoutEffect(() => {
    const seenEntry = (window.history.state as { idx?: number } | null)?.idx != null;
    if (reachedBy.current === 'POP' && seenEntry) return;
    scrollAppToTop();
    if (IOS) return holdAtTop();
  }, [pathname]);
}

// How long a page opened by a link is held at its top (see below).
// It outlasts the last nudge by 0.4s. With one second, a page was once left at
// scrollY 1: the nudge's move back to 0 was dropped (the page had not yet
// been told it was at 1), and when it was told, the hold was over and nothing
// undid it.
const SETTLE_MS = 1300;
// What a person does to move the page themselves. Any of these ends the hold.
const OWN_MOVES = ['touchstart', 'wheel', 'keydown', 'pointerdown'] as const;
// When, after the page is sent to its top, it is nudged (see below), and how
// long each nudge leaves between its two moves.
const NUDGE_AT_MS = [120, 400, 850];
const NUDGE_GAP_MS = 60;
// Nudges under way, across every hold: while one is, no hold undoes its move.
let nudging = 0;
// The nudge is for iOS alone, where the fault it mends lives. This is the
// test index.css uses for iOS: only it knows `-webkit-touch-callout`.
const IOS = typeof CSS !== 'undefined' && CSS.supports('-webkit-touch-callout', 'none');

// For a page that must open at its top: a sponsor's page. Each time `key`
// changes to something (the sponsor in the address, then the sponsor loaded)
// the page goes to the top before it is painted.
//
// When the page was opened by a link, it is also held there for a moment. A
// sponsor opened from the middle of the Ledger was seen on an iPhone to start
// a little way down, its heading partly under the top bar, though the page
// had been sent to the top. So for SETTLE_MS any scroll the person did not
// make is undone. A touch, the wheel, a key or a click ends the hold at once,
// so nobody is ever pulled back.
//
// What that was, read on an iPhone on 2026-12-11: the page said it was at the
// top (`scrollY` 0) while the screen showed it 40px down. The "Loading..." page
// is as tall as the screen with Safari's bars small, which is 40px more than
// the screen with the bar at full size, and Safari's own scroll view came to
// rest that 40px down on it after the page had asked for the top. The page
// was never told, so it still believed 0, and a browser drops a scroll to 0,0
// from a page that believes it is there already: the second send to the top,
// when the sponsor loaded, did nothing, and the hold saw no scroll to undo.
//
// So on iOS the page is nudged: sent to 1, and to 0 a moment later. The first
// is a real move, so the second is carried out, and Safari's view comes into
// line with the page. Both moves in one go, before the paint, did not do it
// (tried in pull request 241, and seen to fail); the same two moves 60ms
// apart, made by hand once Safari had settled, did. So the nudge is made a
// few times through the hold, the two moves apart each time. One pixel for
// 60ms is not seen. A touch ends the hold and every nudge still to come.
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
    return holdAtTop();
  }, [key]);
}

// Holds under way, so that the app's own scroll can end them (below).
const holds = new Set<() => void>();

// End every hold at the top that is under way. For a scroll the app itself
// makes on arriving at a page (the Update page going to the field a link
// named): without this the hold would take it for a stray scroll and undo it.
export function releaseTopHold(): void {
  for (const end of [...holds]) end();
}

// Hold the page at its top for SETTLE_MS, or until the person moves it, with
// the nudges on iOS. What it is for is said above useStartAtTop. The page has
// already been sent to the top. Returns what ends the hold early.
function holdAtTop(): () => void {
  const back = () => {
    if (!nudging && window.scrollY !== 0) window.scrollTo({ top: 0, left: 0 });
  };
  let over = false;
  const timers: number[] = [];
  // A nudge whose second move has not been made yet, so the hold can make
  // it at once if it ends in between.
  let half: number | null = null;
  const settle = () => {
    if (half === null) return;
    window.clearTimeout(half);
    half = null;
    nudging -= 1;
  };
  const nudge = () => {
    if (over || half !== null) return;
    nudging += 1;
    window.scrollTo({ top: 1, left: 0 });
    half = window.setTimeout(() => {
      settle();
      window.scrollTo({ top: 0, left: 0 });
    }, NUDGE_GAP_MS);
  };
  const end = () => {
    if (over) return;
    over = true;
    for (const t of timers) window.clearTimeout(t);
    // Ended by the person halfway through a nudge: the nudge is dropped and
    // the page is left to their finger, one pixel down at most.
    settle();
    holds.delete(end);
    window.removeEventListener('scroll', back);
    for (const move of OWN_MOVES) window.removeEventListener(move, end, true);
  };
  timers.push(window.setTimeout(end, SETTLE_MS));
  if (IOS) for (const at of NUDGE_AT_MS) timers.push(window.setTimeout(nudge, at));
  window.addEventListener('scroll', back, { passive: true });
  for (const move of OWN_MOVES) window.addEventListener(move, end, { capture: true, passive: true });
  holds.add(end);
  return end;
}

// How long a conversation opened by a link is kept at its foot while the lines
// above it are still arriving (see below).
const FOOT_SETTLE_MS = 4000;

// For a page that opens at its foot: a sponsor's conversation with its newest
// line last (card #23, carriage 5). Each time `key` changes to something (the
// sponsor loaded) the page goes to `foot`, an element that marks where the
// conversation ends; its own `scroll-margin-bottom` keeps it clear of the
// tab bar.
//
// The lines of a conversation arrive in turns (the notes, then the emails,
// then texts and saved mail), and each makes the page longer. So for a few
// seconds the page is sent to the foot again whenever it grows. A touch, the
// wheel, a key or a click ends that at once, so nobody is ever pulled back.
//
// Any hold at the top is ended first (useStartAtTop, and the shell's own on
// iOS): it would take this for a stray scroll and undo it.
//
// However the page was reached, Back and a typed address included: a browser
// cannot put a page back where it was while its lines are still arriving, and
// a conversation left half way up is better met at its newest line.
export function useStartAtFoot(key: string | null, foot: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    if (!key) return;
    releaseTopHold();
    const go = () => foot.current?.scrollIntoView({ block: 'end' });
    go();
    let over = false;
    const again = () => {
      if (!over) go();
    };
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(again);
    // Lines arriving are also watched for directly. A change of size is only
    // told when the browser next draws, and a browser that is busy or drawing
    // little may tell it late or, as seen in a headless one, not at all.
    const arrivals = typeof MutationObserver === 'undefined' ? null : new MutationObserver(again);
    const end = () => {
      if (over) return;
      over = true;
      window.clearTimeout(timer);
      watch?.disconnect();
      arrivals?.disconnect();
      for (const move of OWN_MOVES) window.removeEventListener(move, end, true);
    };
    const timer = window.setTimeout(end, FOOT_SETTLE_MS);
    // What is watched is the shell's <main>, which is there from the start
    // and grows with the page. Not the body: the shell holds it to the
    // screen's height (index.css), so it never changes however long the page
    // gets. And not the mark's own box: the mark may not be drawn yet when
    // the sponsor arrives, and is looked for afresh each time the page grows.
    const page = document.querySelector('main') ?? document.body;
    watch?.observe(page);
    arrivals?.observe(page, { childList: true, subtree: true });
    for (const move of OWN_MOVES) window.addEventListener(move, end, { capture: true, passive: true });
    return end;
  }, [key, foot]);
}
