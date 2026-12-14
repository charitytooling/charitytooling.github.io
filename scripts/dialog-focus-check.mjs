// Exercise the modal's real listeners against a small document. Its controls
// supply the layout and visibility information a browser normally computes.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { transform } from 'esbuild';

const source = await readFile(new URL('../src/lib/dialogFocus.ts', import.meta.url), 'utf8');
const { code } = await transform(source, { loader: 'ts', format: 'esm' });
const { holdDialogFocus, restoreDialogFocus } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));

let checks = 0;
function check(actual, expected, message) {
  assert.equal(actual, expected, message);
  checks++;
}

const listeners = { focusin: new Set(), keydown: new Set() };
const panels = [];
const doc = {
  body: {}, higher: null,
  querySelector: (selector) => selector.includes('alertdialog') ? doc.higher : null,
  querySelectorAll: (selector) => selector === '[data-ct-modal]' ? panels : [],
  addEventListener: (type, fn) => listeners[type].add(fn),
  removeEventListener: (type, fn) => listeners[type].delete(fn),
};
function key(key, options) {
  const event = { key, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...options };
  for (const fn of listeners.keydown) fn(event);
  return event.defaultPrevented;
}
class Control {
  ownerDocument = doc;
  isConnected = true;
  tabIndex = 0;
  visibility = 'visible';
  controls = [];
  constructor(props) { Object.assign(this, props); }
  contains(el) { return this === el || this.controls.includes(el); }
  hasAttribute(name) { return name === 'data-ct-modal' && panels.includes(this); }
  querySelectorAll() { return this.controls; }
  getClientRects() { return this.hidden ? [] : [{}]; }
  matches(selector) { return selector === ':disabled' ? this.disabled : this.checked; }
  closest(selector) { return selector === '[data-ct-modal]' ? this.panel ?? null : this.inert ? this : null; }
  focus(options) {
    if (this.disabled || !this.isConnected) return;
    this.options = options;
    doc.activeElement = this;
    for (const fn of listeners.focusin) fn();
  }
}
globalThis.HTMLInputElement = class extends Control {};
globalThis.getComputedStyle = (el) => el;
function mount(...controls) {
  const panel = new Control({ controls, tabIndex: -1 });
  for (const el of controls) el.panel = panel;
  panels.push(panel);
  return panel;
}
function unmount(panel, cleanup) {
  panels.splice(panels.indexOf(panel), 1);
  for (const el of [panel, ...panel.controls]) el.isConnected = false;
  if (panel.contains(doc.activeElement)) doc.activeElement = doc.body;
  cleanup();
}

const opener = new Control();
opener.focus();
const close = new Control();
const edit = new Control();
const save = new Control();
const outer = mount(close, edit, save, new Control({ hidden: true }), new Control({ disabled: true }),
  new Control({ tabIndex: -1 }), new Control({ inert: true }), new Control({ visibility: 'hidden' }));
let dismissed = 0;
const release = holdDialogFocus(outer, opener, () => dismissed++);
check(doc.activeElement, close, 'initial focus goes to Close');
check(close.options.preventScroll, true, 'opening does not move the page');
check(key('Tab'), false, 'normal Tab stays native');
check(key('Tab', { shiftKey: true }), true, 'reverse Tab wraps');
check(doc.activeElement, save, 'skip hidden, disabled, inert and negative tab stops');
check(key('Tab'), true, 'forward Tab wraps');
check(doc.activeElement, close, 'returned to first control');
save.disabled = true;
key('Tab', { shiftKey: true });
check(doc.activeElement, edit, 'recompute after form updates');
opener.focus();
check(doc.activeElement, close, 'redirect focus that escaped to the page');
const radio = new HTMLInputElement({ type: 'radio', name: 'channel', checked: true });
outer.controls.push(radio, new HTMLInputElement({ type: 'radio', name: 'channel' }));
key('Tab', { shiftKey: true });
check(doc.activeElement, radio, 'respect the selected radio in a group');

edit.focus();
const input = new Control();
const inner = mount(new Control(), input);
input.focus(); // React autoFocus before the new effect runs.
let answered = 0;
const start = () => holdDialogFocus(inner, edit, () => answered++);
start()(); // development effect replay
const finish = start();
check(doc.activeElement, input, 'the underlying modal and replay both preserve autofocus');
key('Escape', { isComposing: true });
key('Escape', { defaultPrevented: true });
key('Escape', { repeat: true });
check(answered, 0, 'composition, consumed keys and held Escape leave the dialog open');
doc.higher = new Control();
doc.higher.focus();
check(doc.activeElement, doc.higher, 'confirmation keeps its own focus');
check(key('Tab'), false, 'confirmation owns Tab');
check(key('Escape'), false, 'confirmation owns Escape');
doc.higher = null;
doc.activeElement = doc.body;
restoreDialogFocus(doc, input);
check(doc.activeElement, input, 'confirmation returns to the form control');
check(input.options.preventScroll, true, 'closing a question preserves the page position');
doc.activeElement = doc.body;
input.disabled = true;
restoreDialogFocus(doc, input);
check(doc.activeElement, inner.controls[0], 'disabled confirmation opener falls back to Close');
input.disabled = false;
restoreDialogFocus(doc, input);
check(doc.activeElement, inner.controls[0], 'do not steal focus from an active control');
input.focus();
check(key('Escape'), true, 'the top dialog consumes Escape');
check(answered, 1, 'only one dismissal');
check(dismissed, 0, 'the parent stays open');
unmount(inner, finish);
check(doc.activeElement, edit, 'return to the control inside the parent');
check(edit.options.preventScroll, true, 'restoring does not move the page');
const nested = mount(new Control());
const leave = holdDialogFocus(nested, edit, () => {});
edit.isConnected = false;
outer.controls.splice(outer.controls.indexOf(edit), 1);
unmount(nested, leave);
check(doc.activeElement, close, 'a removed row falls back to the parent dialog');
key('Escape');
check(dismissed, 1, 'the parent now handles Escape');
unmount(outer, release);
check(doc.activeElement, opener, 'return to the page opener');

// React renders each new Modal while the old one still has focus. Then it
// removes the previous portal, mounts the new DOM and runs passive effects.
function replace(previous, cleanup, next, autofocus = false) {
  const from = doc.activeElement;
  const panel = mount(new Control(), next);
  if (autofocus) next.focus();
  unmount(previous, cleanup);
  return [panel, holdDialogFocus(panel, from, () => {})];
}
for (const autofocus of [false, true]) {
  const verification = mount(new Control());
  const stop = holdDialogFocus(verification, opener, () => {});
  const field = new Control();
  const [editor, dismiss] = replace(verification, stop, field, autofocus);
  check(doc.activeElement, autofocus ? field : editor.controls[0], 'verification yields to the editor');
  field.focus();
  // Switching people mounts another verification dialog and editor.
  const [checking, cancel] = replace(editor, dismiss, new Control());
  const [second, exit] = replace(checking, cancel, new Control(), autofocus);
  unmount(second, exit);
  check(doc.activeElement, opener, 'return through recipient checks and editor replacements to the sponsor action');
}

const empty = mount();
const done = holdDialogFocus(empty, opener, () => {});
check(doc.activeElement, empty, 'an empty panel can receive focus');
check(key('Tab'), true, 'an empty panel holds Tab');
opener.isConnected = false;
unmount(empty, done);
check(doc.activeElement, doc.body, 'skip an opener removed by the action');
check(listeners.focusin.size + listeners.keydown.size, 0, 'no listeners left behind');
console.log(checks + ' checks passed.');
