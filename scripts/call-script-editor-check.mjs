// Tries the call script's editor (src/routes/contact/CallScriptModal.tsx)
// without a browser and without a database.
//
//   node scripts/call-script-editor-check.mjs
//
// Two things. First the rule for moving an item up or down one place
// (src/lib/callScriptOrder.ts): which rows are written, and with what
// numbers. Then it draws the editor to text over three made-up items and
// reads what was written: a box for each item with its whole wording in it,
// the item's number, and its four buttons by name, in order.
//
// A drawing to text shows which words and controls are written and inside
// what. It cannot show where they land on a phone, that a box grows to fit
// its words, or what a press does: a save, a move, the Bold button, a fact
// going into the box the cursor was last in. Those want a look in a browser.
// Every line in here is made up.

import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = mkdtempSync(join(tmpdir(), 'call-script-editor-check-'));
const file = join(out, 'editor.mjs');
await build({
  stdin: {
    contents: `
      import { createElement } from 'react';
      import { renderToStaticMarkup } from 'react-dom/server';
      import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
      import { EditList } from '@/routes/contact/CallScriptModal';
      export * from '@/lib/callScriptOrder';
      export const draw = (props, cache) => {
        const qc = new QueryClient();
        for (const [key, data] of cache) qc.setQueryData(key, data);
        return renderToStaticMarkup(createElement(QueryClientProvider, { client: qc }, createElement(EditList, props)));
      };
    `,
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: file,
  logLevel: 'silent',
  jsx: 'automatic',
  alias: { '@': join(root, 'src') },
  define: { 'import.meta.env': '{}' },
  // No backend and no sign-in: nothing is read or written while drawing.
  plugins: [
    {
      name: 'no-backend',
      setup(b) {
        b.onResolve({ filter: /(^|\/)supabase$/ }, () => ({ path: 'supabase', namespace: 'no-backend' }));
        b.onResolve({ filter: /auth\/AuthProvider$/ }, () => ({ path: 'auth', namespace: 'no-backend' }));
        b.onLoad({ filter: /.*/, namespace: 'no-backend' }, (args) => ({
          contents: args.path === 'auth' ? "export const useAuth = () => ({ user: { id: 'rep-1' } });" : 'export const supabase = {};',
          loader: 'js',
        }));
      },
    },
  ],
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
});
const { moveItem, draw } = await import(pathToFileURL(file).href);
rmSync(out, { recursive: true, force: true });

let checks = 0;
const same = (got, want, what) => {
  assert.deepEqual(got, want, what);
  checks += 1;
};

// --- Moving an item ----------------------------------------------------------

const rows = (...numbers) => numbers.map((n, i) => ({ id: 'abc'[i], sort_order: n }));
const ids = (move) => move.next.map((r) => r.id).join('');
{
  const m = moveItem(rows(10, 20, 30), 0, 1);
  same(ids(m), 'bac', 'down one place');
  same(m.changes, [{ id: 'b', sort_order: 10 }, { id: 'a', sort_order: 20 }], 'two rows are written, with each other\'s numbers');
  same(m.next.map((r) => r.sort_order), [10, 20, 30], 'and the numbers still run upwards');
}
{
  const m = moveItem(rows(10, 20, 30), 2, -1);
  same(ids(m), 'acb', 'up one place');
  same(m.changes.length, 2, 'two rows again');
}
same(moveItem(rows(10, 20, 30), 0, -1), null, 'the first item does not move up');
same(moveItem(rows(10, 20, 30), 2, 1), null, 'the last item does not move down');
{
  // Three items that share a number: a swap of numbers would move nothing.
  const m = moveItem(rows(0, 0, 0), 0, 1);
  same(ids(m), 'bac', 'items that share a number still move');
  same(m.next.map((r) => r.sort_order), [10, 20, 30], 'by numbering the list afresh');
  same(m.changes.length, 3, 'and writing every row whose number changed');
}
{
  const m = moveItem(rows(10, 20, 20), 1, 1);
  same(ids(m), 'acb', 'two that share a number, moved past each other');
  same(m.changes, [{ id: 'b', sort_order: 30 }], 'only the row whose number changed is written');
}
{
  // Two moves, one after the other, each from the list the last one left.
  const first = moveItem(rows(10, 20, 30), 0, 1);
  const second = moveItem(first.next, 1, 1);
  same(ids(second), 'bca', 'a second move starts from the first one\'s list');
  same(second.next.map((r) => r.sort_order), [10, 20, 30], 'and the numbers still run upwards');
}

// --- The editor, drawn to text -------------------------------------------------

{
  const warnings = [];
  const realError = console.error;
  console.error = (...args) => warnings.push(args.map(String).join(' '));

  const long =
    'Say what we do in two sentences, then stop and listen. **Do not read the whole page aloud**, and if they ask who we are, say {{charity.name}} and nothing more until they ask again.';
  const items = [
    { id: 'item-a', charity_id: 'ch', body: 'Ask who looks after grants.', sort_order: 10 },
    { id: 'item-b', charity_id: 'ch', body: long, sort_order: 20 },
    { id: 'item-c', charity_id: 'ch', body: 'Two lines:\nthank them & say <goodbye>.', sort_order: 30 },
  ];
  const html = draw({ items, charityId: 'ch' }, [
    [['charity_facts_columns'], true],
    [['email_signature', 'rep-1'], { available: true, signature: '' }],
  ]);
  console.error = realError;

  const unescape = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&');
  const rowsHtml = html.split('<li').slice(1).map((r) => r.split('</li>')[0]);
  same(rowsHtml.length, 3, 'a row for each item');

  rowsHtml.forEach((row, i) => {
    const n = i + 1;
    const box = row.match(/<textarea([^>]*)>([\s\S]*?)<\/textarea>/);
    same(unescape(box[2]).replace(/^\n/, ''), items[i].body, `item ${n}: the box holds the whole wording, stars and fill-in names as typed`);
    same(/aria-label="Item \d+"/.exec(box[1])?.[0], `aria-label="Item ${n}"`, `item ${n}: the box is named by its number`);
    same(box[1].includes('resize-none') && box[1].includes('overflow-hidden'), true, `item ${n}: the box has no grip and nothing scrolled out of sight`);
    same(new RegExp(`<span aria-hidden="true"[^>]*>${n}</span>`).test(row), true, `item ${n}: its number is shown`);

    const buttons = [...row.matchAll(/<button([^>]*)>/g)].map((m) => m[1]);
    same(
      buttons.map((b) => /aria-label="([^"]*)"/.exec(b)?.[1]),
      [`Move item ${n} up`, `Move item ${n} down`, `Bold in item ${n}`, `Delete item ${n}`],
      `item ${n}: four buttons, in this order, each with a name`,
    );
    same(buttons.every((b) => b.includes('h-11 w-11')), true, `item ${n}: each button is 44 px square`);
    same(buttons.every((b) => /type="button"/.test(b)), true, `item ${n}: none of them submits anything`);
    same(row.indexOf('<textarea') < row.indexOf('<button'), true, `item ${n}: the buttons come after the box, under it`);
    same(
      [/disabled=""[^>]*aria-label="Move item \d+ up"|aria-label="Move item \d+ up"[^>]*disabled=""/.test(row), /disabled=""[^>]*aria-label="Move item \d+ down"|aria-label="Move item \d+ down"[^>]*disabled=""/.test(row)],
      [n === 1, n === 3],
      `item ${n}: up is off on the first item and down on the last, and nowhere else`,
    );
    same(/>\s*Delete\s*</.test(row), false, `item ${n}: Delete is a picture, not a word in the row`);
    same(/Saved|Saving|Not saved/.test(row), false, `item ${n}: nothing is said about saving before anything is typed`);
  });

  const rest = html.split('</ul>')[1];
  const newBox = rest.match(/<textarea([^>]*)>/)[1];
  same(/aria-label="New checklist item"/.test(newBox), true, 'the new-item box is named');
  same(newBox.includes('resize-none'), true, 'and grows like the others');
  same(new RegExp('<span aria-hidden="true"[^>]*>4</span>').test(rest), true, 'it shows the number the new item will have');
  const addButtons = [...rest.split('Insert a fact')[0].matchAll(/<button([^>]*)>/g)].map((m) => m[1]);
  same(addButtons.map((b) => /aria-label="([^"]*)"/.exec(b)?.[1] ?? 'Add'), ['Bold in the new item', 'Add'], 'a Bold button and Add under it');
  same(/disabled=""/.test(addButtons[1]), true, 'Add is off while the box is empty');
  same(rest.includes('Insert a fact into the new item'), true, 'the fact buttons say which box they work on: the new item, to begin with');
  same(rest.includes('>Charity name</button>'), true, 'and the fact buttons are there');
  same(rest.includes('type its name'), false, 'the hint about typing a fill-in name by hand is gone');
  same(rest.includes('Two stars on each side'), true, 'the hint about stars is still there');
  // A box measures itself once it is on a page, which a drawing to text never
  // is. React says so for each box; that is the one thing it may say here.
  same(
    warnings.filter((w) => !w.includes('useLayoutEffect does nothing on the server')),
    [],
    'React had nothing else to say about the drawing',
  );
}

console.log(`call-script-editor-check: ${checks} checks passed`);
