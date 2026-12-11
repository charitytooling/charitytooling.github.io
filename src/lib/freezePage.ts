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

export function freezePage(): () => void {
  const html = document.documentElement;
  if (layers === 0) {
    before = html.style.overflow;
    html.style.overflow = 'hidden';
    document.addEventListener('touchstart', fingerDown, { capture: true, passive: true });
    document.addEventListener('touchmove', fingerMoved, { passive: false });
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
  };
}
