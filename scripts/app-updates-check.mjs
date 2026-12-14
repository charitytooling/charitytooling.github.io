// Run the real check and reload logic against a controllable clock and worker.
// No waiting for a release and no connection to a website.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const result = await build({
  entryPoints: ['src/lib/appUpdates.ts'], bundle: true, format: 'esm', write: false,
});
const { watchUpdates } = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'));

const timers = new Map();
const saved = new Map();
const messages = [];
const worker = { postMessage: data => messages.push(data) };
let updates = 0, reloads = 0, time = 0, busy = null, status, dirty = false, dialog = false;
const check = 15 * 60_000;
const idle = 60_000;
Date.now = () => time;
globalThis.window = Object.assign(new EventTarget(), {
  location: { reload: () => reloads++ },
  setInterval(callback, ms) { assert(!timers.has(ms)); timers.set(ms, callback); return ms; },
  clearInterval(ms) { timers.delete(ms); },
});
globalThis.sessionStorage = { getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value) };
globalThis.Element = class { closest(selector) { return selector.includes('textarea') ? this : null; } };
globalThis.HTMLInputElement = class extends Element {};
const field = new HTMLInputElement();
const controls = [];
globalThis.document = Object.assign(new EventTarget(), {
  visibilityState: 'visible',
  querySelector(selector) {
    if (selector.startsWith('script')) return { src: 'https://example.org/assets/index-abc.js' };
    if (selector.startsWith('link')) return { href: 'https://example.org/assets/index-abc.css' };
    if (selector.startsWith('dialog')) return dialog;
    if (selector.startsWith('[data-update-dirty')) return dirty;
    throw Error(selector);
  },
  querySelectorAll: () => controls,
});
const workers = Object.assign(new EventTarget(), {
  controller: worker,
  ready: Promise.resolve({ update: async () => {
    updates++;
    if (updates === 1) throw Error('network unavailable');
  } }),
});
const network = { serviceWorker: workers, onLine: true };
Object.defineProperty(globalThis, 'navigator', { value: network, configurable: true });
const emit = (target, type) => target.dispatchEvent(new Event(type));
function report(target, source = worker) {
  workers.dispatchEvent(Object.assign(new Event('message'), { source, data: { type: 'ct:build', target } }));
}
const start = () => watchUpdates(() => busy, (ready, reason) => { status = ready ? reason : 'current'; });
const settle = () => new Promise(resolve => setImmediate(resolve));
const tick = () => timers.get(1000)();
const abandoned = start();
abandoned.stop();
const watcher = start();
await settle();
assert.equal(updates, 1);
assert.deepEqual(messages[0].assets, ['/assets/index-abc.js', '/assets/index-abc.css']);
report(null);
report('foreign', {});
assert.equal(timers.size, 1);
await timers.get(check)();
assert.equal(updates, 2);

document.visibilityState = 'hidden';
emit(document, 'visibilitychange');
await timers.get(check)();
assert.equal(updates, 2);
document.visibilityState = 'visible';
emit(document, 'visibilitychange');
await settle();
assert.equal(updates, 3);
network.onLine = false;
await timers.get(check)();
assert.equal(updates, 3);
network.onLine = true;
emit(window, 'online');
await settle();
assert.equal(updates, 4);

emit(workers, 'controllerchange');
assert.equal(messages.length, 5);
report('next');
report('next');
assert.equal(timers.size, 2);
time += idle - 1;
tick();
emit(document, 'keydown');
time += idle - 1;
tick();
assert.equal(reloads, 0);
for (busy of ['call', 'saving']) {
  time += idle;
  tick();
  watcher.now();
  assert.equal(status, busy);
}
busy = null;
dirty = true;
tick();
assert.equal(status, 'editing');
dirty = false;
dialog = true;
tick();
assert.equal(status, 'dialog');
dialog = false;
document.activeElement = field;
tick();
assert.equal(status, 'editing');
document.activeElement = null;
// The change happened before the update, then focus left the field. A hidden
// draft still counts until the editor unmounts, even with no mutation pending.
report(null);
controls.push(field);
document.dispatchEvent(Object.defineProperty(new Event('input'), 'target', { value: field }));
report('next');
time += idle;
tick();
assert.equal(status, 'editing');
assert.equal(reloads, 0);
controls.pop();
network.onLine = false;
tick();
assert.equal(status, 'offline');
network.onLine = true;
assert.equal(reloads, 0);
tick();
tick();
assert.equal(reloads, 1);
watcher.stop();
assert.equal(timers.size, 0);

// A stale HTML response can't start an automatic reload loop.
const retry = start();
await settle();
report('next');
time += idle;
tick();
assert.equal(reloads, 1);
report(null);
assert.equal(status, 'current');
assert.equal(timers.size, 1);
report('newer');
retry.now();
assert.equal(reloads, 2);
retry.stop();
emit(window, 'focus');
report('even-newer');
assert.equal(timers.size, 0);
console.log('Update checks passed for startup, retry, resume, idle, calls, saves, editing, manual reload and loop prevention');
