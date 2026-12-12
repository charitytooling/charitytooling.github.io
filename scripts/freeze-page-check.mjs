// Tries the page's hold under a dialog (src/lib/freezePage.ts) without a
// browser: the part that puts the page back after an iPhone's keyboard.
//
//   node scripts/freeze-page-check.mjs
//
// It bundles freezePage.ts as it is and runs it against a made-up window: a
// page that can be scrolled, things that take and lose the focus, and a
// clock that is moved by hand. Once as an iPhone (the made-up CSS knows
// `-webkit-touch-callout`) and once as anything else.
//
// It proves the rules: when a place is noted, when the page is put back and
// when it is left alone. It cannot prove what iOS itself does to the page
// when a box takes the focus, or that a put-back lands: those want a look in
// the simulator, on the stand-in (scripts/standin-backend.mjs, &probe=1).

import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(join(tmpdir(), 'freeze-page-check-'));
const out = join(dir, 'freezePage.mjs');
await build({ entryPoints: [join(root, 'src/lib/freezePage.ts')], bundle: true, format: 'esm', outfile: out, logLevel: 'silent' });

// ---- The made-up window ------------------------------------------------------

class El {}
class Box extends El {
  constructor(type = 'text') {
    super();
    this.type = type;
  }
}
class Area extends El {}
class Picker extends El {}
Object.assign(globalThis, { Element: El, HTMLElement: El, HTMLInputElement: Box, HTMLTextAreaElement: Area, HTMLSelectElement: Picker });

function world(ios) {
  const w = { scrollY: 0, scrollX: 0, moves: [], location: { href: 'http://x/#/ledger' }, timers: [], now: 0, heard: new Map() };
  const hear = (who) => (type, fn) => w.heard.set(`${who}:${type}`, fn);
  const deaf = (who) => (type, fn) => {
    if (w.heard.get(`${who}:${type}`) === fn) w.heard.delete(`${who}:${type}`);
  };
  w.addEventListener = hear('window');
  w.removeEventListener = deaf('window');
  w.setTimeout = (fn, ms) => {
    const t = { fn, at: w.now + ms };
    w.timers.push(t);
    return t;
  };
  w.clearTimeout = (t) => {
    w.timers = w.timers.filter((x) => x !== t);
  };
  w.scrollTo = ({ top }) => {
    w.scrollY = top;
    w.moves.push(top);
  };
  const d = { documentElement: { style: { overflow: '' } }, body: {}, activeElement: null, addEventListener: hear('document'), removeEventListener: deaf('document') };
  globalThis.window = w;
  globalThis.document = d;
  globalThis.CSS = { supports: () => ios };
  // The clock, moved by hand: every timer due by then runs, in order.
  const wait = (ms) => {
    const until = w.now + ms;
    for (;;) {
      const due = w.timers.filter((t) => t.at <= until).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      w.timers = w.timers.filter((t) => t !== due);
      w.now = due.at;
      due.fn();
    }
    w.now = until;
  };
  const focus = (el) => {
    const was = d.activeElement;
    if (was) w.heard.get('document:focusout')?.({ target: was });
    d.activeElement = el;
    if (el) w.heard.get('document:focusin')?.({ target: el });
  };
  // iOS moving its own view to show a box: the page is somewhere else, and
  // nobody asked.
  const iosMoves = (to) => {
    w.scrollY = to;
  };
  // A layer closing with the focus in one of its boxes: the box is taken off
  // the page, the focus falls to <body>, and no focusout is told.
  const boxGoes = () => {
    d.activeElement = d.body;
  };
  return { w, d, wait, focus, iosMoves, boxGoes };
}

let n = 0;
let passed = 0;
async function check(what, ios, run) {
  n += 1;
  const it = world(ios);
  // A fresh copy each time, so nothing is left over from the last check.
  const { freezePage } = await import(`${pathToFileURL(out).href}?${n}`);
  try {
    run({ ...it, freezePage });
    passed += 1;
    console.log(`ok   ${what}`);
  } catch (e) {
    console.log(`FAIL ${what}\n     ${e.message}`);
  }
}

// ---- As an iPhone -----------------------------------------------------------

await check('a layer hides the page from the wheel, and lets it go as it found it', true, ({ d, freezePage }) => {
  d.documentElement.style.overflow = 'clip';
  const letGo = freezePage();
  assert.equal(d.documentElement.style.overflow, 'hidden');
  letGo();
  assert.equal(d.documentElement.style.overflow, 'clip');
});

await check('a box takes the focus, iOS moves the page, the box loses it: the page is put back', true, ({ w, wait, focus, iosMoves, freezePage }) => {
  w.scrollY = 300;
  freezePage();
  focus(new Box());
  iosMoves(421);
  wait(5000);
  assert.deepEqual(w.moves, [], 'nothing is undone while the keyboard is up');
  focus(null);
  wait(349);
  assert.deepEqual(w.moves, [], 'not before the keyboard has gone');
  wait(1);
  assert.deepEqual(w.moves, [300]);
});

await check('iOS moves the page again as the keyboard goes: put back again, then one pixel and back', true, ({ w, wait, focus, iosMoves, freezePage }) => {
  w.scrollY = 300;
  freezePage();
  focus(new Area());
  iosMoves(421);
  focus(null);
  wait(350);
  iosMoves(310);
  wait(350);
  assert.deepEqual(w.moves, [300, 300]);
  wait(500);
  assert.deepEqual(w.moves, [300, 300, 299], 'the last time: one pixel off');
  wait(60);
  assert.deepEqual(w.moves, [300, 300, 299, 300], 'and back');
  wait(5000);
  assert.equal(w.moves.length, 4, 'and then nothing more');
});

await check('the focus goes from one box to the next: nothing moves, and the first place stands', true, ({ w, wait, focus, iosMoves, freezePage }) => {
  w.scrollY = 300;
  freezePage();
  focus(new Box());
  iosMoves(421);
  wait(2000);
  focus(new Box('email'));
  iosMoves(480);
  wait(5000);
  assert.deepEqual(w.moves, []);
  focus(null);
  wait(350);
  assert.deepEqual(w.moves, [300]);
});

await check('closed with the keyboard up (Cancel from a box): put back though the box said nothing', true, ({ w, wait, focus, iosMoves, boxGoes, freezePage }) => {
  w.scrollY = 300;
  const letGo = freezePage();
  focus(new Box());
  iosMoves(421);
  boxGoes();
  letGo();
  wait(350);
  assert.deepEqual(w.moves, [300]);
});

await check('closed, and the person moves the page themselves: not pulled back', true, ({ w, wait, focus, iosMoves, boxGoes, freezePage }) => {
  w.scrollY = 300;
  const letGo = freezePage();
  focus(new Box());
  iosMoves(421);
  boxGoes();
  letGo();
  wait(100);
  w.heard.get('window:touchstart')();
  iosMoves(900);
  wait(5000);
  assert.deepEqual(w.moves, []);
  assert.equal(w.heard.has('window:touchstart'), false, 'and it stops listening');
});

await check('closed, and the focus is in a box of the page behind (its keyboard is up): left alone', true, ({ w, d, wait, focus, iosMoves, freezePage }) => {
  w.scrollY = 300;
  const letGo = freezePage();
  focus(new Box());
  iosMoves(421);
  d.activeElement = new Box('search');
  letGo();
  wait(5000);
  assert.deepEqual(w.moves, []);
});

await check('saved, and the app is on the new sponsor\'s page: that page is left alone', true, ({ w, wait, focus, iosMoves, boxGoes, freezePage }) => {
  w.scrollY = 300;
  const letGo = freezePage();
  focus(new Box());
  iosMoves(421);
  w.location.href = 'http://x/#/contact/1';
  boxGoes();
  letGo();
  w.scrollY = 0;
  wait(5000);
  assert.deepEqual(w.moves, []);
});

await check('a dialog that put the focus in a box as it opened: the place is noted as the layer freezes', true, ({ w, d, wait, focus, iosMoves, freezePage }) => {
  w.scrollY = 300;
  d.activeElement = new Box('number');
  freezePage();
  iosMoves(421);
  focus(null);
  wait(350);
  assert.deepEqual(w.moves, [300]);
});

await check('a button or a tick box takes the focus: no place is noted and nothing is put back', true, ({ w, wait, focus, iosMoves, freezePage }) => {
  w.scrollY = 300;
  const letGo = freezePage();
  focus(new El());
  focus(new Box('checkbox'));
  iosMoves(421);
  focus(null);
  letGo();
  wait(5000);
  assert.deepEqual(w.moves, []);
});

await check('a question over a dialog: the inner layer closing leaves the hold on, the outer one ends it', true, ({ w, d, wait, focus, iosMoves, freezePage }) => {
  w.scrollY = 300;
  const outer = freezePage();
  const inner = freezePage();
  inner();
  assert.equal(d.documentElement.style.overflow, 'hidden');
  focus(new Box());
  iosMoves(421);
  focus(null);
  wait(350);
  assert.deepEqual(w.moves, [300]);
  outer();
  outer();
  assert.equal(d.documentElement.style.overflow, '');
  assert.equal(w.heard.has('document:focusin'), false);
});

await check('the page was where it should be all along: only the one pixel and back', true, ({ w, wait, focus, freezePage }) => {
  w.scrollY = 300;
  freezePage();
  focus(new Box());
  focus(null);
  wait(5000);
  assert.deepEqual(w.moves, [299, 300]);
});

// ---- As anything else ---------------------------------------------------------

await check('not an iPhone: focus under a layer is not listened for, and the page is never moved', false, ({ w, d, wait, focus, freezePage }) => {
  w.scrollY = 300;
  d.activeElement = new Box();
  const letGo = freezePage();
  assert.equal(w.heard.has('document:focusin'), false);
  focus(new Box());
  w.scrollY = 421;
  focus(null);
  letGo();
  wait(5000);
  assert.deepEqual(w.moves, []);
  assert.equal(d.documentElement.style.overflow, '');
});

rmSync(dir, { recursive: true, force: true });
console.log(`\n${passed} of ${n} checks passed`);
if (passed !== n) process.exit(1);
