// Freeze the page behind a layer that covers it (Modal, ConfirmDialog, the
// call screen), so that a wheel or a finger on the layer does not scroll what
// is underneath, and the page is where it was when the layer goes. Returns
// what lets the page go again.
//
// Two things hold the page.
//
// <html> is given `overflow: hidden`. The page itself is what scrolls (see
// scrollToTop.ts), and <html>'s `overflow` is the one a browser reads for the
// page, so a wheel, a key or a finger has nothing to move. <body> is left
// alone and is no scroll box of its own.
//
// A finger's move is also turned away itself, unless it scrolls a box inside
// the layer (a long dialog, the call screen's script). Safari on an iPhone
// does not always mind `overflow: hidden` on the page: before iOS 26.4 it
// let a finger scroll such a page while its bar was small, which is how it
// is on a page that has been scrolled down. The tutorial holds the page the
// same way (Tutorial.tsx).
//
// Until 2026-12-11 <body> was given `overflow: hidden` as well, and that was
// what held the page on an iPhone, at the cost of a person's place: index.css
// makes <body> as tall as the screen, so it cut the page off at that height.
// The document was then no taller than the screen (1637px became 812px on a
// sponsor's page at phone size), which left a finger nothing to scroll, but
// the browser put the scroll at 0 and it stayed at 0 after the layer closed.
// With <body> left alone the document keeps its height and the page stays
// where it was, while the layer is up and after.
//
// A third thing, on an iPhone alone, is the keyboard. When a box takes the
// focus, iOS moves its own view to show the box above the keyboard, whatever
// `overflow` says and although a layer does not move with the page. With the
// page at its foot that is a lift of the screen which drops again with the
// keyboard. With room left to scroll it was seen to stay: the Ledger stood
// 81 to 167 points further down its list after each add-a-sponsor dialog
// (2026-12-12, iPhone 17 Pro simulator, iOS 26.4). So the page's place is
// noted as a box takes the focus under a layer, and put back once the
// keyboard has gone: when the box loses the focus, or when the last layer
// closes with the keyboard still up. Nothing is undone while the keyboard is
// up, because that move is what shows the box being typed in.
//
// Layers stack (a question over a dialog) and do not always close in the
// order they opened, so they are counted: the first one in freezes the page
// and the last one out puts back what was there before.
let layers = 0;
let before = '';
// Where the finger went down, to tell which way it has moved since.
let downX = 0;
let downY = 0;

function fingerDown(e: TouchEvent): void {
  if (e.touches.length !== 1) return;
  downX = e.touches[0].clientX;
  downY = e.touches[0].clientY;
}

function fingerMoved(e: TouchEvent): void {
  // Two fingers are the browser's zoom, left alone. Once a box has started
  // to scroll under the finger the move can no longer be turned away.
  if (!e.cancelable || e.touches.length !== 1) return;
  const dx = e.touches[0].clientX - downX;
  const dy = e.touches[0].clientY - downY;
  if (dx === 0 && dy === 0) return;
  if (!scrollsABox(e.target, dx, dy)) e.preventDefault();
}

// Whether a finger that went down on `on` and has moved by dx, dy scrolls a
// box of the app's own: one between `on` and the page that scrolls that way
// and is not yet at that end. At its end the move is turned away, so that it
// is not handed on to the page (`overscroll-behavior` stops that too, where
// it is known). A slider is moved by the finger and is left alone.
function scrollsABox(on: EventTarget | null, dx: number, dy: number): boolean {
  if (!(on instanceof Element)) return false;
  if (on.closest('input[type="range"]')) return true;
  const sideways = Math.abs(dx) > Math.abs(dy);
  for (let el: Element | null = on; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    const style = getComputedStyle(el);
    if (!/auto|scroll/.test(sideways ? style.overflowX : style.overflowY)) continue;
    const room = sideways ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight;
    if (room <= 0) continue;
    const at = sideways ? el.scrollLeft : el.scrollTop;
    // The finger going up or left asks for what is further down or right.
    const further = (sideways ? dx : dy) < 0;
    if (further ? at < room - 1 : at > 0) return true;
  }
  return false;
}

// The keyboard's part is for iOS alone, where the fault it mends lives. This
// is the test scrollToTop.ts and index.css use for iOS: only it knows
// `-webkit-touch-callout`.
const IOS = typeof CSS !== 'undefined' && CSS.supports('-webkit-touch-callout', 'none');
// Where the page was when a box under a layer first took the focus, and the
// address then. Null while there is nothing to put back.
let place: number | null = null;
let placeAt = '';
// When, after the focus has left a box, the page is put back. The keyboard
// takes about a third of a second to go, and iOS moves its view as it goes,
// so the page is looked at again after the first time.
const PUT_BACK_AT_MS = [350, 700, 1200];
const NUDGE_GAP_MS = 60;
let putBacks: number[] = [];

// Whether a thing with the focus brings the keyboard, or a picker, up.
export function takesKeyboard(el: EventTarget | null): boolean {
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true;
  if (el instanceof HTMLInputElement) {
    return !/^(button|checkbox|color|file|hidden|image|radio|range|reset|submit)$/.test(el.type);
  }
  return el instanceof HTMLElement && el.isContentEditable;
}

function stopPutBacks(): void {
  for (const t of putBacks) window.clearTimeout(t);
  putBacks = [];
}

// Nothing more to put back: it is done, or the person has moved the page
// themselves since the last layer closed, or the app is on another page.
function forget(): void {
  stopPutBacks();
  place = null;
  window.removeEventListener('touchstart', forget, true);
}

function notePlace(): void {
  // The focus going from one box to the next keeps the keyboard up, and the
  // place noted for the first box still stands.
  stopPutBacks();
  if (place !== null) return;
  place = window.scrollY;
  placeAt = window.location.href;
}

function boxTookFocus(e: FocusEvent): void {
  if (takesKeyboard(e.target)) notePlace();
}

function boxLostFocus(e: FocusEvent): void {
  if (takesKeyboard(e.target)) putBackSoon();
}

function putBackSoon(): void {
  if (place === null) return;
  stopPutBacks();
  PUT_BACK_AT_MS.forEach((ms, i) => {
    putBacks.push(window.setTimeout(() => putBack(i === PUT_BACK_AT_MS.length - 1), ms));
  });
}

function putBack(last: boolean): void {
  const to = place;
  if (to === null) return;
  // A save that went on to another page (a new sponsor's own), which starts
  // where it starts.
  if (window.location.href !== placeAt) return forget();
  // The focus is in a box again: the keyboard is up, or coming back up.
  if (takesKeyboard(document.activeElement)) {
    if (last) forget();
    return;
  }
  if (Math.abs(window.scrollY - to) > 1) window.scrollTo({ top: to, left: window.scrollX });
  if (!last) return;
  forget();
  // Safari's own view can rest somewhere the page was never told of, and a
  // move to where the page believes it already is, is dropped (scrollToTop.ts
  // found this, and mends it the same way). So the last time the page is
  // moved one pixel and back: a real move, which brings the two into line.
  if (to < 1) return;
  window.scrollTo({ top: to - 1, left: window.scrollX });
  window.setTimeout(() => {
    if (window.location.href === placeAt && Math.abs(window.scrollY - (to - 1)) <= 1) {
      window.scrollTo({ top: to, left: window.scrollX });
    }
  }, NUDGE_GAP_MS);
}

export function freezePage(): () => void {
  const html = document.documentElement;
  if (layers === 0) {
    before = html.style.overflow;
    html.style.overflow = 'hidden';
    document.addEventListener('touchstart', fingerDown, { capture: true, passive: true });
    document.addEventListener('touchmove', fingerMoved, { passive: false });
    if (IOS) {
      // A finger cannot move the page now, so a touch no longer means the
      // person has moved it (see below).
      window.removeEventListener('touchstart', forget, true);
      document.addEventListener('focusin', boxTookFocus, true);
      document.addEventListener('focusout', boxLostFocus, true);
      // A dialog that puts the focus in a box as it opens has done so
      // already: a layer freezes the page just after it is drawn.
      if (takesKeyboard(document.activeElement)) notePlace();
    }
  }
  layers += 1;
  let letGo = false;
  return () => {
    if (letGo) return;
    letGo = true;
    layers -= 1;
    if (layers > 0) return;
    html.style.overflow = before;
    document.removeEventListener('touchstart', fingerDown, true);
    document.removeEventListener('touchmove', fingerMoved);
    if (IOS) {
      document.removeEventListener('focusin', boxTookFocus, true);
      document.removeEventListener('focusout', boxLostFocus, true);
      if (place === null) return;
      // Closed with the keyboard up (Cancel pressed from a box): the box goes
      // with the layer, and a box taken off the page does not say it has lost
      // the focus. From here a finger moves the page again, and a person who
      // does so is not pulled back.
      putBackSoon();
      window.addEventListener('touchstart', forget, { capture: true, passive: true });
    }
  };
}
