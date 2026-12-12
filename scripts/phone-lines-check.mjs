// Tries the super admin's phone-line screens (to-do card #7) without a
// browser and without a database.
//
//   node scripts/phone-lines-check.mjs
//
// It bundles src/lib/phoneLines.ts as it is and checks its rules: how a typed
// number is kept, the shape of Twilio's two ids, the words for each refusal,
// and what the move and retire questions say before anything is done. Then it
// bundles the Phone line card and the Phone lines page as they are, with the
// questions they put to the database answered from made-up rows, and reads
// the words each one draws: a charity with no line, a sandbox with none, a
// charity with a line, and all of them on a database where the migration has
// not run. Every number, id and name in here is made up.
//
// It proves the rules and the words. It cannot prove a press, a width or a
// colour: those want a look in a browser. What the database's functions allow
// is tried by scripts/phone-line-admin-check.sh.

import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = mkdtempSync(join(tmpdir(), 'phone-lines-check-'));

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

const libFile = join(out, 'phoneLines.mjs');
await build({
  stdin: { contents: "export * from '@/lib/phoneLines';", resolveDir: root, loader: 'ts' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: libFile,
  logLevel: 'silent',
  alias: { '@': join(root, 'src') },
});
const pl = await import(pathToFileURL(libFile).href);

same(pl.tidyLineNumber('(555) 201-0100'), '+15552010100', 'ten digits typed any way are a US number');
same(pl.tidyLineNumber('1 555 201 0100'), '+15552010100', 'eleven digits starting with 1 are a US number');
same(pl.tidyLineNumber(' +1 555-201-0100 '), '+15552010100', 'a plus is kept');
same(pl.tidyLineNumber('+44 20 7946 0958'), '+442079460958', 'a number outside the US, typed with its plus');
same(pl.tidyLineNumber('201-0100'), null, 'seven digits are not a number');
same(pl.tidyLineNumber('+0 555 201 0100'), null, 'no country code starts with 0');
same(pl.tidyLineNumber(''), null, 'nothing typed');

const ACC = 'AC' + 'b'.repeat(32);
const PN = 'PN' + 'd'.repeat(32);
ok(pl.isAccountId(` ${ACC} `), 'an account id, spaces around it or not');
ok(!pl.isAccountId(PN), 'a number id is not an account id');
ok(!pl.isAccountId(ACC.slice(0, 20)), 'a short account id');
ok(!pl.isAccountId('AC' + 'z'.repeat(32)), 'an account id with letters past f');
ok(pl.isNumberId(PN) && !pl.isNumberId(ACC), 'a number id');

same(pl.lineRefusal({ message: 'forbidden', code: '42501' }), 'forbidden', 'the database refusing a person who is not a super admin');
same(pl.lineRefusal({ message: 'permission denied for function add_phone_line', code: '42501' }), 'forbidden', 'the database refusing by grant');
same(pl.lineRefusal({ message: 'number-in-use', code: 'P0001' }), 'number-in-use', 'a refusal with a word of its own');
same(pl.lineRefusal(new Error('Failed to fetch')), 'Failed to fetch', 'no connection is not one of the words');
const words = ['forbidden', 'bad-number', 'bad-account', 'bad-number-id', 'charity-has-line', 'number-in-use', 'same-charity', 'no-line', 'no-charity'];
const fallback = pl.lineRefusalWords('Failed to fetch');
ok(/Nothing was changed/.test(fallback), 'a failure nobody named says nothing was changed');
for (const w of words) ok(pl.lineRefusalWords(w) !== fallback && pl.lineRefusalWords(w).length > 20, `${w} has words of its own`);
ok(/already another charity/.test(pl.lineRefusalWords('number-in-use')), 'a number in use says whose it is: another charity');

const LINE = { phone_number: '+15552010100' };
const q = pl.moveQuestion(LINE, 'Sandbox A', { name: 'Charity B', is_sandbox: false });
ok(q.includes('(555) 201-0100') && q.includes('from Sandbox A to Charity B'), 'the move question names the number and both charities');
ok(/filed under Charity B/.test(q), 'it says where calls and texts will be filed');
ok(/Sandbox A's History stays there/.test(q), 'it says the history stays');
ok(/Call here, calls coming in and texts all off/.test(q) && /recording notice on/.test(q), 'it says every switch comes back off, the notice on');
ok(/Sandbox A will have no line/.test(q), 'it says what the old charity is left with');
ok(/Nothing changes at Twilio/.test(q), 'it says Twilio is not touched');
ok(pl.moveQuestion(LINE, 'Charity B', { name: 'Sandbox A', is_sandbox: true }).includes('to Sandbox A (a sandbox)'), 'a move to a sandbox says so');
const r = pl.retireQuestion(LINE, 'Charity B');
ok(/Retire \(555\) 201-0100 as Charity B's line/.test(r) && /History stays/.test(r) && /not released at Twilio/.test(r), 'the retire question says what stops and what stays');
ok(/turned away/.test(r) && /added again later/.test(r), 'and that calls in are turned away, and it can be added again');

same(pl.switchWord(true), 'on');
same(pl.switchWord(false), 'off');
same(pl.switchWord(null), 'not known', 'a switch that cannot be read is not called off');
ok(/^moved to Charity B on .*2026.* by Super Two$/.test(pl.endWords({ moved_to_charity_name: 'Charity B', retired_at: '2026-12-11T12:00:00Z', retired_by_name: 'Super Two' })), 'a moved line says where, when and who');
same(pl.endWords({ moved_to_charity_name: null, retired_at: null, retired_by_name: null }), 'retired', 'a line made inactive by hand before the screen');

// --- The screens, drawn to text ----------------------------------------------------

// What the screens ask the database, answered from here.
const world = { hasPhone: true, lineOf: {}, lines: null, talk: {}, texts: {}, live: {}, charities: [], isSuper: true };
globalThis.__lineCheck = world;
const pending = { isPending: false, mutateAsync: async () => {} };
const stubs = {
  '@/state/phone': `
    const w = globalThis.__lineCheck;
    export const usePhoneTables = () => w.hasPhone;
    export const usePhoneLine = (id) => ({ data: w.lineOf[id] ?? null, isLoading: false, error: null });
    export const useLineTalkSwitch = (id) => ({ known: id in w.talk, on: w.talk[id] === true });`,
  '@/state/texts': `
    const w = globalThis.__lineCheck;
    export const useLineTextsSwitch = (id) => ({ known: id in w.texts, on: w.texts[id] === true });
    export const useSetLineTexts = () => (${JSON.stringify(pending)});
    // The line's name for texts (the text_terms migration): not known here, so that part draws nothing.
    export const useLineTextsBrand = () => ({ known: false, name: null });
    export const useSetLineTextsBrand = () => (${JSON.stringify(pending)});`,
  '@/state/liveWords': `
    const w = globalThis.__lineCheck;
    // Live words (the phone_live_words migration): known only where the line's row has the switch.
    export const useLineLiveSwitch = (id) => ({ known: id in w.live, on: w.live[id] === true });
    export const useSetLineLive = () => (${JSON.stringify(pending)});`,
  '@/state/phoneLines': `
    const w = globalThis.__lineCheck;
    const m = () => ({ isPending: false, mutateAsync: async () => {} });
    export const useAllLines = (enabled) => ({ data: enabled ? w.lines : undefined, isLoading: false });
    export const useAddLine = m, useMoveLine = m, useRetireLine = m, useSetLineSwitch = m;`,
  '@/state/charities': `
    const w = globalThis.__lineCheck;
    export const useMyCharities = () => ({ data: w.charities, isLoading: false });`,
  '@/state/profile': `
    const w = globalThis.__lineCheck;
    export const useIsSuperAdmin = () => w.isSuper;`,
  '@/components/ConfirmDialog': `export const askConfirm = async () => false;`,
};
const screenFile = join(out, 'screens.mjs');
await build({
  stdin: {
    contents: `
      import { createElement as h } from 'react';
      import { renderToStaticMarkup } from 'react-dom/server';
      import { StaticRouter } from 'react-router-dom/server';
      import { PhoneLineCard, PhoneSetupSteps } from '@/routes/admin/PhoneLineCard';
      import { PhoneLines } from '@/routes/admin/PhoneLines';
      const text = (el) => renderToStaticMarkup(h(StaticRouter, { location: '/admin/lines' }, el));
      export const card = (props) => text(h(PhoneLineCard, props));
      export const steps = () => text(h(PhoneSetupSteps));
      export const page = () => text(h(PhoneLines));`,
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
        b.onResolve({ filter: /^@\/(state|components)\// }, (args) => (stubs[args.path] ? { path: args.path, namespace: 'answers' } : null));
        b.onLoad({ filter: /.*/, namespace: 'answers' }, (args) => ({ contents: stubs[args.path], loader: 'js' }));
        b.onResolve({ filter: /^@\// }, (args) => b.resolve('./src/' + args.path.slice(2), { resolveDir: root, kind: args.kind }));
      },
    },
  ],
});
const screens = await import(pathToFileURL(screenFile).href);
rmSync(out, { recursive: true, force: true });

// Tags out, so what is left is what a person reads.
const read = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

const SANDBOX = 'c0a0', REAL = 'c0b0', BARE = 'c0c0';
const row = (over) => ({
  id: 'line-1', charity_id: SANDBOX, charity_name: 'Sandbox A', charity_is_sandbox: true, phone_number: '+15552010100', active: true,
  talk_enabled: false, inbound_enabled: false, texts_enabled: false, notice_enabled: true, account_tail: 'bbbb', has_number_id: true,
  created_at: '2026-12-10T12:00:00Z', added_by_name: 'Super One', retired_at: null, retired_by_name: null, moved_from: null, moved_to_charity_name: null,
  ...over,
});
world.charities = [
  { id: SANDBOX, name: 'Sandbox A', is_sandbox: true, default_tz: 'UTC', role: 'super_admin' },
  { id: REAL, name: 'Charity B', is_sandbox: false, default_tz: 'UTC', role: 'super_admin' },
  { id: BARE, name: 'Charity C', is_sandbox: false, default_tz: 'UTC', role: 'super_admin' },
];
const cardOf = (id) => {
  const c = world.charities.find((x) => x.id === id);
  return read(screens.card({ charityId: id, charityName: c.name, isSandbox: c.is_sandbox }));
};

// Before the migration: list_phone_lines() is refused, so the list is null.
world.lines = null;
world.lineOf = { [SANDBOX]: { id: 'line-1', charity_id: SANDBOX, phone_number: '+15552010100', recording_notice: null, active: true } };
world.talk = { 'line-1': false };
let t = cardOf(SANDBOX);
ok(t.includes('Calls from the app go out from (555) 201-0100'), 'before the migration: a line still shows its number');
ok(!/Move this line|Retire this line|Turn Call here|Turn calls coming in/.test(t), 'before the migration: no button that would be refused');
ok(!/[Ll]ive words/.test(t), 'before the live-words migration: the card says nothing about live words');
same(cardOf(BARE).includes('Add this charity'), false, 'before the migration: no Add on a charity with no line');
ok(/Have the number added here as the charity’s line\./.test(cardOf(BARE)), 'before the migration: the step says someone must add it');
world.lineOf = {};
same(screens.card({ charityId: SANDBOX, charityName: 'Sandbox A', isSandbox: true }), '', 'before the migration: a sandbox with no line shows nothing, as before');
ok(/could not be read/.test(read(screens.page())), 'before the migration: the list page says it cannot be read');

// After it, with no line anywhere.
world.lines = [];
t = cardOf(SANDBOX);
ok(t.includes('Phone line: none') && t.includes('Add this charity’s line'), 'a sandbox with no line can be given one');
ok(!/compliance profile/.test(t), 'and is asked for nothing at Twilio');
t = cardOf(BARE);
ok(t.includes('Phone line: not set up') && t.includes('Add this charity’s line'), 'a charity with no line: the steps, then Add');
ok(!t.includes('There is no screen for that yet'), 'the card no longer says there is no screen');
ok(/under Phone line, “Add this charity’s line”/.test(t), 'step 5 says where the number is added');
ok(/Turn Call here on for the line, with the button/.test(t), 'the Call here step names the button');
ok(/under Phone line/.test(read(screens.steps())), 'the New charity page reads the same step');
t = read(screens.page());
ok(t.includes('No charity has a line.') && t.includes('Charities with no line'), 'the list with no line in it');
ok(['Sandbox A', 'Charity B', 'Charity C'].every((n) => t.includes(n)), 'every charity is named as having none');

// The sandbox has a line; charity B had one that was moved to it; charity C has none.
world.lines = [
  row({ id: 'line-2', moved_from: 'line-0', created_at: '2026-12-11T09:00:00Z', added_by_name: 'Super Two', talk_enabled: true }),
  row({ id: 'line-0', charity_id: REAL, charity_name: 'Charity B', charity_is_sandbox: false, active: false, retired_at: '2026-12-11T09:00:00Z', retired_by_name: 'Super Two', moved_to_charity_name: 'Sandbox A', texts_enabled: true }),
];
world.lineOf = { [SANDBOX]: { id: 'line-2', charity_id: SANDBOX, phone_number: '+15552010100', recording_notice: null, active: true } };
world.talk = { 'line-2': true };
world.texts = { 'line-2': false };
t = cardOf(SANDBOX);
ok(/Moved here from Charity B on .*2026.* by Super Two\. Twilio account ending bbbb\./.test(t), 'a line says where it came from, when and who, and which account');
ok(t.includes('Turn Call here off') && t.includes('Turn calls coming in on') && t.includes('Turn texts on'), 'each switch has a button that says what a press does');
ok(/phone-webhook\?step=incoming/.test(t) && /phone-webhook\?step=in-status/.test(t), 'calls coming in, while off, lists both addresses for Twilio');
ok(t.includes('Move this line to another charity') && t.includes('Retire this line'), 'a line can be moved or retired');
ok(t.includes('Choose a charity') && t.includes('Charity B') && t.includes('Charity C'), 'the picker names the charities with no line');
ok(!/<option[^>]*>Sandbox A/.test(screens.card({ charityId: SANDBOX, charityName: 'Sandbox A', isSandbox: true })), 'and not the charity the line is on');
ok(!/[Ll]ive words/.test(t), 'a line whose live-words switch cannot be read: nothing about live words, and no button');
world.live = { 'line-2': false };
t = cardOf(SANDBOX);
ok(t.includes('Live words are off for this line') && t.includes('Turn live words on'), 'live words off: the card says so, with a button to turn them on');
ok(/AI\/ML addendum/.test(t) && /by the minute/.test(t) && /Calls coming in and messages left on the line are not listened to/.test(t), 'and what turning it on needs, costs and covers');
ok(/kept only until the call’s transcript is filed/.test(t), 'and how long the words are kept');
world.live = { 'line-2': true };
t = cardOf(SANDBOX);
ok(t.includes('Live words are on for this line') && t.includes('Turn live words off') && !t.includes('Turn live words on'), 'live words on: the card says so, with a button to turn them off');
ok(t.includes('Turn Call here off') && t.includes('Turn calls coming in on') && t.includes('Turn texts on'), 'the other switches are as they were');
world.live = {};
t = cardOf(REAL);
ok(t.includes('Phone line: not set up') && t.includes('Earlier lines'), 'the charity it left has no line, and its earlier one on record');
ok(/\(555\) 201-0100: moved to Sandbox A on .*2026.* by Super Two/.test(t), 'the earlier line says where it went');
// A second charity takes a line, so the picker has one fewer.
world.lines.push(row({ id: 'line-3', charity_id: BARE, charity_name: 'Charity C', charity_is_sandbox: false, phone_number: '+15552010155' }));
ok(!/<option[^>]*>Charity C/.test(screens.card({ charityId: SANDBOX, charityName: 'Sandbox A', isSandbox: true })), 'a charity that has a line is not offered in the picker');
t = read(screens.page());
ok(t.includes('Lines in use') && t.includes('(555) 201-0100') && t.includes('(555) 201-0155'), 'the list shows each number in use');
ok(/Call here: on/.test(t) && /Calls coming in: off/.test(t) && /Recording notice: on/.test(t), 'with each switch in words');
ok(/Charities with no line Charity B/.test(t), 'the charity with none is listed apart');
ok(/Retired lines/.test(t) && /moved to Sandbox A on .*\. What was filed on it stays with Charity B\./.test(t), 'a retired line says what became of it and where its history is');
ok(!/AC[0-9a-f]{32}|PN[0-9a-f]{32}/.test(screens.page()), 'no Twilio id is drawn whole');

// Not a super admin: the page is not for them.
world.isSuper = false;
// The router remarks that a page drawn to text cannot be sent anywhere; that is the point here.
const warn = console.warn;
console.warn = () => {};
same(screens.page(), '', 'the list page draws nothing for anyone else and sends them back to Admin');
console.warn = warn;

console.log(`phone-lines-check: ${checks} checks pass`);
