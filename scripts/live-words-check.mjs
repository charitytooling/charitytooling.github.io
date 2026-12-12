// Tries live words on the page (to-do card #7) without a browser, without a
// database and without a call.
//
//   node scripts/live-words-check.mjs
//
// It bundles src/lib/liveWords.ts as it is and checks its rules: what counts
// as a phrase, how new phrases join the ones the screen has, how phrases
// become turns, and what the switch's question says. Then it bundles the
// call screen's Live words part and History's call details as they are, with
// the questions they put to the database answered from made-up rows, and
// reads the words each one draws. Every name and word in here is made up.
//
// It proves the rules and the words. It cannot prove the screen keeping to
// its foot, a width or a colour: those want a look in a browser, on the
// stand-in (scripts/standin-backend.mjs, /standin?calls=1&live=1). What the
// function keeps is tried by scripts/phone-replay.mjs, and what the database
// allows by scripts/phone-live-words-check.sh.

import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = mkdtempSync(join(tmpdir(), 'live-words-check-'));

let checks = 0;
const ok = (cond, msg) => {
  assert.ok(cond, msg);
  checks += 1;
};
const same = (a, b, msg) => {
  assert.deepEqual(a, b, msg);
  checks += 1;
};

// --- The rules -------------------------------------------------------------------

const libFile = join(out, 'liveWords.mjs');
await build({
  stdin: { contents: "export * from '@/lib/liveWords';", resolveDir: root, loader: 'ts' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: libFile,
  logLevel: 'silent',
  alias: { '@': join(root, 'src') },
});
const lw = await import(pathToFileURL(libFile).href);

const CALL = '00000000-0000-4000-8000-00000000ca11';
const T0 = Date.parse('2026-12-12T15:00:00Z');
const word = (id, side, words, secs, more = {}) => ({ id, call_id: CALL, seq: id, side, words, said_at: new Date(T0 + secs * 1000).toISOString(), ...more });

const raw = [
  word(1, 'rep', '  Good morning.  ', 1),
  { ...word(2, 'other', 'Good morning to you.', 3), id: '2' },
  word(3, 'both', 'Whose words?', 4),
  word(4, 'rep', '   ', 5),
  { side: 'rep', words: 'No id.' },
  null,
  'a string',
];
const tidy = lw.tidyLiveWords(raw);
same(tidy.map((w) => [w.id, w.side, w.words]), [[1, 'rep', 'Good morning.'], [2, 'other', 'Good morning to you.']], 'only a phrase with an id, a side and words is kept, trimmed; an id written as text is a number');
same(lw.tidyLiveWords(null), [], 'nothing came back');
same(lw.tidyLiveWords({ id: 1 }), [], 'not a list');

const have = [word(1, 'rep', 'One.', 1), word(2, 'other', 'Two.', 2)];
ok(lw.mergeLiveWords(have, []) === have, 'nothing new: the very list it was handed, so the screen does not draw again');
ok(lw.mergeLiveWords(have, [word(2, 'other', 'Two again.', 2)]) === have, 'a phrase it already has is not added twice, and still nothing changes');
const merged = lw.mergeLiveWords(have, [word(4, 'rep', 'Four.', 4), word(2, 'other', 'Two again.', 2), word(3, 'other', 'Three.', 3), word(4, 'rep', 'Four twice.', 4)]);
same(merged.map((w) => [w.id, w.words]), [[1, 'One.'], [2, 'Two.'], [3, 'Three.'], [4, 'Four.']], 'new phrases join in the order they were kept, each once, as it first came');
same(lw.lastLiveId([]), 0, 'no phrase yet: ask for everything');
same(lw.lastLiveId(merged), 4, 'the last phrase the screen has');
same(lw.lastLiveId([word(9, 'rep', 'x', 1), word(3, 'rep', 'y', 2)]), 9, 'whatever order they are in');

same(lw.liveTurns([]), [], 'no phrases, no turns');
same(
  lw.liveTurns([word(1, 'rep', 'Hello.', 1), word(2, 'rep', 'Is this a good time?', 2), word(3, 'other', 'It is.', 3), word(4, 'rep', 'Good.', 4)]),
  [{ key: 1, who: 'rep', text: 'Hello. Is this a good time?' }, { key: 3, who: 'other', text: 'It is.' }, { key: 4, who: 'rep', text: 'Good.' }],
  'phrases one side says in a row are one turn',
);
same(
  lw.liveTurns([word(5, 'other', 'Second.', 8), word(6, 'rep', 'First.', 6)]).map((t) => t.text),
  ['First.', 'Second.'],
  "a phrase that arrived late sits where Twilio's time puts it",
);
same(
  lw.liveTurns([word(7, 'rep', 'Timed.', 2), word(8, 'other', 'No time.', 0, { said_at: '' }), word(9, 'rep', 'Also none.', 0, { said_at: 'not a time' })]).map((t) => t.text),
  ['Timed.', 'No time.', 'Also none.'],
  'a phrase with no time goes last, in the order it arrived',
);
same(lw.liveTurns([word(2, 'rep', 'b', 5), word(1, 'other', 'a', 5)]).map((t) => t.text), ['a', 'b'], 'two at the same moment: the order they arrived');
const before = [word(1, 'rep', 'Hello.', 1), word(2, 'rep', 'Again.', 2)];
lw.liveTurns(before);
same(before.map((w) => w.words), ['Hello.', 'Again.'], 'the rows it was handed are not changed');

// Keeping to the foot: only a reader who was already there is brought back.
ok(lw.nearFoot(900, 500, 400), 'at the very foot');
ok(lw.nearFoot(900, 470, 400), 'a line or two short of it still counts as following');
ok(!lw.nearFoot(900, 452, 400), 'scrolled up to read back: left where it is');
ok(!lw.nearFoot(900, 0, 400), 'at the top');
ok(lw.nearFoot(300, 0, 400), 'everything fits: nothing to scroll, so it is at its foot');
// The fault a walker found on 2026-12-12: the call ends, the bar under the
// part grows by 32, and the part, 32 shorter, has moved nowhere, so its last
// 32 are out of view. A reader who was at the foot is brought back to it;
// one who had scrolled up to read is not. (The part doing so when its height
// changes is a browser's to show: there is no screen here.)
ok(lw.nearFoot(900, 500, 400 - 32), 'at the foot when the part lost 32 of its height: still following');
ok(!lw.nearFoot(900, 420, 400 - 32), 'reading back when it did: still left alone');
ok(lw.nearFoot(0, 0, 0), 'a part that is not in view counts as at its foot, so it shows the newest when it comes back');

const on = lw.liveSwitchQuestion(true);
ok(/Turn live words on for this line\?/.test(on) && /every call going out/.test(on), 'the question to turn it on says what will happen');
ok(/charges for it by the minute/.test(on) && /AI\/ML addendum/.test(on), 'and that it costs, and is agreeing to the addendum');
ok(/A call going on now is not changed/.test(on), 'and that a call going on is left alone');
const off = lw.liveSwitchQuestion(false);
ok(/Turn live words off for this line\?/.test(off) && /transcript still comes to History/.test(off) && /keeps its words/.test(off), 'the question to turn it off says what stays');
same(lw.LIVE_WORD_COLUMNS, 'id, call_id, seq, side, words, said_at', 'the columns a member is granted, and no others');

// --- The screens, drawn to text ----------------------------------------------------

// What History asks the database, answered from here.
const world = { kept: {}, asked: [], turns: [] };
globalThis.__liveCheck = world;
const stubs = {
  '@/state/phone': `
    const w = globalThis.__liveCheck;
    export const useCallTranscript = () => ({ data: w.turns, isLoading: false, error: null });
    export const useCallNoticeOff = () => false;
    export const useRecordingUrl = () => ({ data: null, isLoading: false, error: null });`,
  '@/state/liveWords': `
    const w = globalThis.__liveCheck;
    export const useKeptLiveWords = (id, enabled) => { if (enabled) w.asked.push(id); return { data: enabled ? (w.kept[id] ?? []) : undefined, isLoading: false }; };`,
};
const screenFile = join(out, 'screens.mjs');
await build({
  stdin: {
    contents: `
      import { createElement as h, useState } from 'react';
      import { renderToStaticMarkup } from 'react-dom/server';
      import { LiveWordsPanel } from '@/components/LiveWords';
      import { CallDetails } from '@/routes/contact/CallDetails';
      export const panel = (props) => renderToStaticMarkup(h(LiveWordsPanel, { id: 'call-screen-live', className: 'part', headingClassName: 'heading', shown: true, ...props }));
      export const details = (call) => renderToStaticMarkup(h(CallDetails, { call, repLabel: 'Dana Rep', otherLabel: 'Harlow Community Foundation' }));`,
    resolveDir: root,
    loader: 'tsx',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: screenFile,
  logLevel: 'silent',
  jsx: 'automatic',
  define: { 'import.meta.env.VITE_SUPABASE_URL': '"https://project.example.test"' },
  // CommonJS packages bundled into an ES module still ask for `require`.
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  plugins: [
    {
      name: 'answers',
      setup(b) {
        b.onResolve({ filter: /^@\/state\// }, (args) => (stubs[args.path] ? { path: args.path, namespace: 'answers' } : null));
        b.onLoad({ filter: /.*/, namespace: 'answers' }, (args) => ({ contents: stubs[args.path], loader: 'js' }));
        b.onResolve({ filter: /^@\// }, (args) => b.resolve('./src/' + args.path.slice(2), { resolveDir: root, kind: args.kind }));
      },
    },
  ],
});
const screens = await import(pathToFileURL(screenFile).href);
rmSync(out, { recursive: true, force: true });

// Tags out, so what is left is what a person reads.
const read = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

// The call screen's part.
let html = screens.panel({ rows: [], otherLabel: 'Harlow Community Foundation', talking: true, failed: false });
let t = read(html);
ok(/<section[^>]*id="call-screen-live"[^>]*aria-label="Live words"/.test(html), 'the part is named for a screen reader, with the id its tab points at');
ok(t.includes('Listening. Nothing has been said yet.'), 'answered and nothing said yet: it says it is listening');
ok(t.includes('The record is the transcript in History.'), 'it always says where the record is');
ok(!/aria-live/.test(html), 'the words are not read out over the call by a screen reader');

const rows = [
  word(1, 'rep', 'Good morning, this is Dana.', 1),
  word(2, 'other', 'Good morning.', 3),
  word(3, 'other', 'How can I help?', 4),
  word(4, 'rep', 'I am calling about <b>the spring round</b> & its dates.', 6),
];
html = screens.panel({ rows, otherLabel: 'Harlow Community Foundation', talking: true, failed: false });
t = read(html);
ok(/You Good morning, this is Dana\. Harlow Community Foundation Good morning\. How can I help\? You I am calling about/.test(t), 'each turn sits under "You" or the sponsor\'s name, in the order said, newest at the foot');
same((html.match(/<li>/g) ?? []).length, 3, 'two phrases in a row from one side are one turn');
ok(html.includes('&lt;b&gt;the spring round&lt;/b&gt; &amp; its dates') && !html.includes('<b>'), 'words are drawn as words, never as markup');
ok(!t.includes('Listening.'), 'with words on it, it no longer says nothing has been said');

t = read(screens.panel({ rows, otherLabel: 'The sponsor', talking: true, failed: true }));
ok(t.includes('Good morning, this is Dana.') && t.includes('New words could not be read just now. The call itself is not affected.'), 'a read that fails keeps what it has and says the call is not affected');
t = read(screens.panel({ rows: [], otherLabel: 'The sponsor', talking: true, failed: true }));
ok(t.includes('The words could not be read. The call itself is not affected.'), 'a read that fails from the start says so');
t = read(screens.panel({ rows: [], otherLabel: 'The sponsor', talking: false, failed: false }));
ok(t.includes('No words were kept for this call.'), 'the call is over and nothing was kept');
t = read(screens.panel({ rows, otherLabel: '', talking: false, failed: false }));
ok(t.includes('Good morning, this is Dana.'), 'the call is over: what was read stays on the screen');

// History.
const call = (over) => ({
  id: CALL, charity_id: 'c', line_id: 'l', customer_id: 's', contact_id: null, rep_id: 'r', direction: 'outbound', status: 'completed',
  other_number: '+15553010177', started_at: '2026-12-12T15:00:00Z', answered_at: '2026-12-12T15:00:10Z', ended_at: '2026-12-12T15:03:10Z',
  duration_seconds: 180, notice_played_at: '2026-12-12T15:00:10Z', recording_status: 'stored', recording_path: 'c/x.mp3', recording_seconds: 178,
  transcript_status: 'ready', summary: null, note_id: null, created_at: '2026-12-12T15:00:00Z',
  ...over,
});
world.kept = { [CALL]: lw.tidyLiveWords(rows) };

world.asked = [];
t = read(screens.details(call({})));
ok(t.includes('Read the transcript') && !/live words/i.test(t), 'a call with its transcript offers the transcript, and nothing about live words');
same(world.asked, [], 'and its live words are not asked for');

world.asked = [];
t = read(screens.details(call({ transcript_status: 'pending' })));
ok(t.includes('The transcript is being written.') && !/live words/i.test(t), 'while the transcript is on its way: nothing about live words');
same(world.asked, [], 'and they are not asked for');

world.asked = [];
t = read(screens.details(call({ transcript_status: 'failed' })));
ok(t.includes('Read the live words') && t.includes('No transcript could be written for this call.'), 'no transcript came, and the live words were kept: History offers them, and still says no transcript was written');
ok(t.includes('Play the recording'), 'beside the recording');
same(world.asked, [CALL], 'asked once, for that call');

t = read(screens.details(call({ transcript_status: 'none', recording_status: 'none', recording_path: null })));
ok(t.includes('Read the live words'), 'no recording and so no transcript: the live words are offered too');

world.kept = {};
t = read(screens.details(call({ transcript_status: 'failed' })));
ok(!/live words/i.test(t) && t.includes('No transcript could be written for this call.'), 'no transcript and no live words kept: as it was');

world.kept = { [CALL]: lw.tidyLiveWords(rows) };
world.asked = [];
t = read(screens.details(call({ status: 'no_answer', answered_at: null, transcript_status: 'none', recording_status: 'none', recording_path: null })));
ok(!/live words/i.test(t), 'a call nobody answered has none');
same(world.asked, [], 'and is not asked about');

console.log(`live-words-check: ${checks} checks pass`);
