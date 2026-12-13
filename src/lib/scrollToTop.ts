import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { takesKeyboard } from './freezePage';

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
    // A sponsor's conversation that opens at its foot (useStartAtFoot) has
    // been sent there already, in this same draw, where the sponsor was
    // loaded before: a page's own effects run before the shell's.
    if (footPins) return;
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
// Conversations being kept at their foot (useStartAtFoot). While one is,
// nothing sends the page to its top or holds it there.
let footPins = 0;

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
  if (footPins) return () => {};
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

// How long a conversation is kept at its foot while its lines are still
// arriving (see below): this long from when the sponsor loaded, and for the
// second time after each arrival, up to the third in all.
const FOOT_SETTLE_MS = 4000;
const FOOT_QUIET_MS = 1500;
const FOOT_LONGEST_MS = 12000;
// The least room left between the newest line and a composer stuck over it.
const FOOT_CLEAR_PX = 8;
// How long after the screen last changed size the page is looked at once
// more: an iPhone moves its own view as the keyboard goes.
const FOOT_AFTER_RESIZE_MS = 350;

// For a page that opens at its foot: a sponsor's conversation with its newest
// line last (card #23, carriage 5). Each time `key` changes to something (the
// sponsor loaded; and, for the same sponsor, the switch coming back to
// Conversation, or the composer changing height with the page at its foot:
// see useAtFoot) the page goes to `foot`, an element that
// marks where the conversation ends; its own `scroll-margin-bottom` keeps it
// clear of the tab bar.
//
// The lines of a conversation arrive in turns (the notes, then the emails,
// then texts and saved mail), and each makes the page longer. So for a few
// seconds the page is sent to the foot again whenever it grows. A touch, the
// wheel, a key or a click ends that at once, so nobody is ever pulled back.
//
// Any hold at the top is ended each time (useStartAtTop, and the shell's own
// on iOS): it would take this for a stray scroll and undo it. And while the
// page is being kept at its foot no hold at the top starts, nor does the
// shell send the page to its top. A sponsor loaded before, opened by a tap
// inside the app, was seen on an iPhone to rest at its top: it is drawn
// whole at once, so this ran first and the shell's send to the top after it.
//
// What sits just above the mark may be stuck to the foot of the screen (the
// composer), and where that is against the mark differs from one browser to
// the next: on an iPhone it was seen to rest over a third of the newest
// line. So if it has come to rest over what is above it, the page goes down
// by as much as it covers.
//
// The screen changing size is watched too, for an iPhone's keyboard. In
// Safari, "Save note" takes the keyboard away, and the page is sent to its
// foot while it is still going: the composer is then stuck above the
// keyboard, over the newest lines, so the page goes further down to clear
// them, as far as its very end. With the keyboard gone the composer drops,
// and the page was left at its end with the new line under the top bar
// (seen 2026-12-13, iOS 26.4 simulator, Safari). So each change of the
// screen's size sends the page to its foot again, and once more a moment
// after the last one.
//
// The browser is told not to put this page back where it was on Back or
// Forward. It would do so a moment after this had sent the page to its foot,
// and on an iPhone that left the page at its top with the bars that stay on
// screen not drawn until it was touched.
//
// However the page was reached, Back and a typed address included: a browser
// cannot put a page back where it was while its lines are still arriving, and
// a conversation left half way up is better met at its newest line.
// Send the page to `mark`, the foot of a conversation, as useStartAtFoot
// does: the mark's own scroll margin keeps it clear of the tab bar, and if
// what sticks just above it has come to rest over the line above that, the
// page goes down by as much as it covers.
function goToFoot(mark: HTMLElement): void {
  releaseTopHold();
  mark.scrollIntoView({ block: 'end' });
  const stuck = mark.previousElementSibling;
  const above = stuck?.previousElementSibling;
  if (!stuck || !above || getComputedStyle(stuck).position !== 'sticky') return;
  const covered = above.getBoundingClientRect().bottom + FOOT_CLEAR_PX - stuck.getBoundingClientRect().top;
  if (covered > 0) window.scrollBy({ top: covered, left: 0 });
}

export function useStartAtFoot(key: string | null, foot: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    if (!key) return;
    footPins += 1;
    try {
      window.history.scrollRestoration = 'manual';
    } catch {
      // A browser that will not be told: it is left to put the page back.
    }
    const go = () => {
      if (foot.current) goToFoot(foot.current);
    };
    go();
    let over = false;
    const started = Date.now();
    let timer = window.setTimeout(() => end(), FOOT_SETTLE_MS);
    const again = () => {
      if (over) return;
      go();
      // Lines are still arriving: keep the page at its foot a little longer.
      const left = started + FOOT_LONGEST_MS - Date.now();
      const wanted = Math.max(started + FOOT_SETTLE_MS - Date.now(), FOOT_QUIET_MS);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => end(), Math.max(0, Math.min(left, wanted)));
    };
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(again);
    // Lines arriving are also watched for directly. A change of size is only
    // told when the browser next draws, and a browser that is busy or drawing
    // little may tell it late or, as seen in a headless one, not at all.
    const arrivals = typeof MutationObserver === 'undefined' ? null : new MutationObserver(again);
    let afterResize = 0;
    const resized = () => {
      if (over) return;
      again();
      window.clearTimeout(afterResize);
      afterResize = window.setTimeout(again, FOOT_AFTER_RESIZE_MS);
    };
    const end = () => {
      if (over) return;
      over = true;
      footPins -= 1;
      window.clearTimeout(timer);
      window.clearTimeout(afterResize);
      window.visualViewport?.removeEventListener('resize', resized);
      window.removeEventListener('resize', resized);
      watch?.disconnect();
      arrivals?.disconnect();
      for (const move of OWN_MOVES) window.removeEventListener(move, end, true);
    };
    // The size watched is that of the shell's <main>, which grows with the
    // page. Not the body: the shell holds it to the screen's height
    // (index.css), so it never changes however long the page gets. The
    // arrivals watched are those of the conversation the mark ends, so that
    // a clock ticking elsewhere on the page is not taken for one.
    const page = document.querySelector('main') ?? document.body;
    watch?.observe(page);
    arrivals?.observe(foot.current?.parentElement ?? page, { childList: true, subtree: true });
    for (const move of OWN_MOVES) window.addEventListener(move, end, { capture: true, passive: true });
    window.visualViewport?.addEventListener('resize', resized);
    window.addEventListener('resize', resized);
    return () => {
      end();
      try {
        window.history.scrollRestoration = 'auto';
      } catch {
        // As above.
      }
    };
  }, [key, foot]);
}

// How near its foot a conversation counts as being there: the end of its
// lines no more than this far under where the composer sticks, which is the
// newest line still partly on the screen.
const FOOT_NEAR_PX = 120;
// How long after a box has lost the focus the keyboard may still be going.
const KEYBOARD_GOING_MS = 1000;
// When, after a composer box has lost the focus on iOS, the page is put back.
const PUT_BACK_AT_MS = [350, 700, 1200];

// A conversation that opens at its foot, kept there when the composer
// changes height or an iPhone's keyboard goes (card #23). `foot` is the mark
// useStartAtFoot goes to; `key` is the sponsor loaded, so the watching
// starts once the mark is drawn. Returns whether the page was at its foot
// as the rep last left it, for a caller that is about to change the page
// (a note saved: its line arrives at the foot).
//
// "At its foot" is the end of the lines no more than FOOT_NEAR_PX under
// where the composer sticks (or the foot of the screen, where nothing
// sticks): the newest line still partly on the screen. A page past its foot,
// at its very end with the composer floating over the queue's Next bar,
// counts too. It is read each time the page scrolls, so that what follows
// sees where the page was before it changed.
//
// - The composer's height is watched: it opens, folds, shows another tab,
//   another kind of note (Call has a "With" row), or turns into "When next?"
//   and back. If the page was at its foot, it is sent there again, so a
//   composer that grew does not cover the newest line and one that shrank
//   does not float over the Next bar. Anywhere higher the page is left be:
//   the rep went up to read, and the composer grows or shrinks at the foot of
//   the screen, under what they read.
//
// - On iOS, a box in the composer bringing the keyboard up. iOS moves the
//   page to show the box above the keyboard, and Safari draws what sticks
//   above the keyboard too, so nothing is measured while the keyboard is up
//   or going. The page's place is noted as the box takes the focus, before
//   any of that, and once the keyboard has gone (the box lost the focus, by a
//   save or otherwise) the page is put back: at its foot if it was there, and
//   else where the rep had it, the line they were reading where it was. Seen
//   on 2026-12-13 in Safari and the installed app: a note saved after a drag
//   up a screen left the page past its foot, the folded composer 42 to 177
//   points over the tab bar, with the Next bar in view. What a press of
//   their own does after the keyboard has gone ends the putting back.
export function useAtFoot(foot: RefObject<HTMLElement | null>, key: string | null): () => boolean {
  const last = useRef(false);
  useEffect(() => {
    const mark = foot.current;
    const region = mark?.parentElement;
    if (!key || !mark || !region) return;
    const composer = () => {
      const el = mark.previousElementSibling;
      return el instanceof HTMLElement && getComputedStyle(el).position === 'sticky' ? el : null;
    };
    const measure = () => {
      // Not drawn (the Details side is showing on a phone): as last seen.
      if (mark.getClientRects().length === 0) return;
      const line = composer()?.getBoundingClientRect().bottom ?? window.innerHeight;
      last.current = mark.getBoundingClientRect().top - line <= FOOT_NEAR_PX;
    };
    // Whether the page has come to rest past its foot: the composer above the
    // place it sticks to.
    const pastFoot = () => {
      const el = composer();
      if (!el) return false;
      const sticksAt = window.innerHeight - (parseFloat(getComputedStyle(el).bottom) || 0);
      return el.getBoundingClientRect().bottom < sticksAt - 2;
    };
    let keyboardAt = 0;
    const keyboardAbout = () =>
      IOS && (takesKeyboard(document.activeElement) || Date.now() - keyboardAt < KEYBOARD_GOING_MS);
    measure();

    const scrolled = () => {
      if (!keyboardAbout()) measure();
    };

    // The composer's height, as last seen drawn.
    const heightOf = () => Math.round(composer()?.getBoundingClientRect().height ?? 0);
    let height = heightOf();
    const resized = () => {
      const now = heightOf();
      // Hidden (Details), or only the lines changed.
      if (now === 0 || now === height) return;
      height = now;
      if (keyboardAbout() || !last.current) return;
      goToFoot(mark);
      measure();
    };
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resized);
    watch?.observe(region);

    // iOS: the place noted as a composer box takes the keyboard.
    let place: { y: number; foot: boolean } | null = null;
    let putBacks: number[] = [];
    const stopPutBacks = () => {
      for (const t of putBacks) window.clearTimeout(t);
      putBacks = [];
      window.removeEventListener('touchstart', forget, true);
    };
    const forget = () => {
      stopPutBacks();
      place = null;
    };
    const inComposer = (t: EventTarget | null) => t instanceof Node && !!composer()?.contains(t);
    const took = (e: FocusEvent) => {
      if (!takesKeyboard(e.target) || !inComposer(e.target)) return;
      // From one box to the next, or back before the keyboard has gone: the
      // keyboard stays up and the place noted first still stands.
      stopPutBacks();
      if (place === null) {
        if (Date.now() - keyboardAt >= KEYBOARD_GOING_MS) measure();
        place = { y: window.scrollY, foot: last.current };
      }
      keyboardAt = Date.now();
    };
    const putBack = (lastTry: boolean) => {
      if (!place) return;
      // A box has the focus again: the keyboard is up, or coming back.
      if (takesKeyboard(document.activeElement)) {
        if (lastTry) forget();
        return;
      }
      if (place.foot) {
        goToFoot(mark);
      } else {
        if (Math.abs(window.scrollY - place.y) > 1) window.scrollTo({ top: place.y, left: window.scrollX });
        // The page is shorter than it was (the composer folded) and the
        // place is past its new end: at its foot, not over the Next bar.
        if (pastFoot()) goToFoot(mark);
      }
      if (lastTry) {
        forget();
        measure();
        height = heightOf();
      }
    };
    const lost = (e: FocusEvent) => {
      if (!takesKeyboard(e.target) || !inComposer(e.target)) return;
      keyboardAt = Date.now();
      if (!place) return;
      stopPutBacks();
      // The keyboard takes about a third of a second to go, and iOS moves its
      // view as it goes, so the page is looked at again after the first time.
      putBacks = PUT_BACK_AT_MS.map((ms, i) => window.setTimeout(() => putBack(i === PUT_BACK_AT_MS.length - 1), ms));
      // The press that took the focus away (Save) came before this; a touch
      // after it is the rep's own, and the page is theirs.
      window.addEventListener('touchstart', forget, { capture: true, passive: true });
    };

    window.addEventListener('scroll', scrolled, { passive: true });
    if (IOS) {
      document.addEventListener('focusin', took, true);
      document.addEventListener('focusout', lost, true);
    }
    return () => {
      forget();
      watch?.disconnect();
      window.removeEventListener('scroll', scrolled);
      document.removeEventListener('focusin', took, true);
      document.removeEventListener('focusout', lost, true);
    };
  }, [foot, key]);
  return useCallback(() => last.current, []);
}
