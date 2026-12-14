// Exercise the real shared overlay store with an in-memory browser. No account
// or database is needed for the races between sign-in and Settings replay.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createRequire } from 'node:module';

const saved = new Map();
globalThis.window = { localStorage: {
  getItem: key => saved.get(key) ?? null,
  setItem: (key, value) => saved.set(key, value),
} };
const result = await build({
  entryPoints: ['src/state/tutorial.ts'], bundle: true, format: 'cjs', platform: 'node', write: false,
  plugins: [{ name: 'snapshot', setup(b) {
    b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'snapshot' }));
    b.onLoad({ filter: /.*/, namespace: 'snapshot' }, () => ({
      contents: 'export const useSyncExternalStore = (_, read) => read();',
    }));
  } }],
});
const mod = {};
new Function('require', 'module', result.outputFiles[0].text)(createRequire(import.meta.url), mod);
const { markTutorialDue, offerFirstTutorial, openTutorial, closeTutorial, resetTutorial, useTutorialStep, goToTutorialStep } = mod.exports;
const here = () => true;
const first = async () => true;
let checks = 0;
const check = value => { assert.equal(useTutorialStep(), value); checks++; };

// Existing local completions still count. No additional account query.
saved.set('ct.tutorial.ann', 'seen');
markTutorialDue('ann');
let queried = false;
await offerFirstTutorial('ann', async () => { queried = true; return true; }, here);
assert.equal(queried, false);
check(null);

// An earlier login on a different device overrides the old browser's due flag.
saved.set('ct.tutorial.ben', 'due');
await offerFirstTutorial('ben', async () => false, here);
check(null);
assert.equal(saved.get('ct.tutorial.ben'), 'seen');

// A first-time account still gets one tour on this shared device.
markTutorialDue('cal');
await offerFirstTutorial('cal', first, here);
check(0);
closeTutorial('cal');
markTutorialDue('cal');
await offerFirstTutorial('cal', first, here);
check(null);

// Closing the app mid-tour also consumes the automatic offer.
markTutorialDue('fin');
await offerFirstTutorial('fin', first, here);
check(0);
resetTutorial();
markTutorialDue('fin');
await offerFirstTutorial('fin', first, here);
check(null);

// A late response from the previous account cannot open or advance a tour.
markTutorialDue('dee');
let active = true;
const late = offerFirstTutorial('dee', first, () => active);
active = false;
resetTutorial();
await late;
check(null);

// Replaying while the check is pending must not reset the step or reopen
// after dismissal. Unmounting also closes an interrupted replay.
const pending = offerFirstTutorial('dee', first, here);
openTutorial();
goToTutorialStep(2);
await pending;
check(2);
resetTutorial();
check(null);
const pendingAgain = offerFirstTutorial('dee', first, here);
openTutorial();
closeTutorial('dee');
await pendingAgain;
check(null);

markTutorialDue('eve');
await offerFirstTutorial('eve', async () => { throw new Error('offline'); }, here);
check(null);
openTutorial();
check(0);
closeTutorial('eve');
console.log('Tutorial: ' + checks + ' checks passed');
