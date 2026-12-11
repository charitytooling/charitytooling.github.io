// Tries the bold rule (src/lib/bold.ts) without a browser and without a
// database.
//
//   node scripts/bold-check.mjs
//
// It bundles the file as it is, fills made-up call script steps from a
// made-up charity's facts with `fillFields`, and reads which words come out
// bold. Then it draws the steps to text through `FilledText`, the one
// component that shows a script step or a FAQ entry, and reads what was
// written. Every name and line in here is made up.
//
// It proves the rule: which stars make a pair, that a pair works around,
// before and after a fill-in, that an unmatched pair is shown as typed, and
// that nothing typed into a step is ever written as markup. It cannot show
// how bold looks on a screen, light or dark. That wants a look in a browser.

import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = mkdtempSync(join(tmpdir(), 'bold-check-'));
const file = join(out, 'bold.mjs');
await build({
  stdin: {
    contents: `
      import { createElement } from 'react';
      import { renderToStaticMarkup } from 'react-dom/server';
      import { FilledText } from '@/components/FilledText';
      export * from '@/lib/bold';
      export { fillFields } from '@/lib/fields';
      export const draw = (filled) => renderToStaticMarkup(createElement(FilledText, { filled }));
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
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
});
const { boldPieces, withoutBold, fillFields, draw } = await import(pathToFileURL(file).href);
rmSync(out, { recursive: true, force: true });

let checks = 0;

// Safari before 16.4 cannot read a look-behind in a pattern, and one anywhere
// in the app's script stops the whole app from loading there.
{
  const { readFileSync } = await import('node:fs');
  const source = readFileSync(join(root, 'src/lib/bold.ts'), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  assert.equal(/\(\?<[!=]/.test(source), false, 'no look-behind in src/lib/bold.ts');
  checks += 1;
}

const same = (got, want, what) => {
  assert.deepEqual(got, want, what);
  checks += 1;
};

// A made-up charity. One fact has stars of its own in it.
const values = {
  'charity.name': 'Riverbend Pantry',
  'charity.ein': '',
  'charity.what_we_do': 'we run a **free** market',
  'charity.story_2': '',
};
const fill = (source) => fillFields(source, values, 'charity');
// A step as short text: bold words in [square brackets], a fact's value in
// (round ones), a gap in <angle ones>.
const read = (source) =>
  boldPieces(fill(source).pieces)
    .map((p) => {
      const t = p.kind === 'value' ? `(${p.text})` : p.kind === 'gap' ? `<${p.text}>` : p.text;
      return p.bold ? `[${t}]` : t;
    })
    .join('');

// --- Which stars make a pair -------------------------------------------------

same(read('Ask who looks after grants.'), 'Ask who looks after grants.', 'no stars, nothing bold');
same(read('Ask for **the grants officer** by name.'), 'Ask for [the grants officer] by name.', 'a pair makes its words bold');
same(read('**Stop** if they ask, **and say so**.'), '[Stop] if they ask, [and say so].', 'two pairs in one step');
same(read('**All of it**'), '[All of it]', 'a whole step');
same(read('A **two\nline** pair'), 'A [two\nline] pair', 'a pair may run over a line break');
same(read('**a * b**'), '[a * b]', 'one star inside a pair is a word');

// --- What is shown as typed --------------------------------------------------

same(read('Rate it ** out of five.'), 'Rate it ** out of five.', 'one marker alone is shown as typed');
same(read('**Stop** and note ** the time'), '[Stop] and note ** the time', 'a third marker with no fourth is shown as typed');
same(read('Dial *67 first'), 'Dial *67 first', 'one star is a word');
same(read('***loud***'), '***loud***', 'three stars in a row are not a marker');
same(read('****'), '****', 'four stars are not a pair around nothing');
same(read('** **'), '** **', 'a pair around a space is shown as typed');
same(read('** **now**'), '** [now]', 'and the second of them may open a pair of its own');
same(read('**First line\n\nsecond** line'), '**First line\n\nsecond** line', 'a pair does not cross a blank line');
same(read('**First\n \nsecond** and **third**'), '**First\n \nsecond[ and ]third**', 'after a blank line the pairing starts again');
same(read('_under_ and `tick` and # head and [a](b)'), '_under_ and `tick` and # head and [a](b)', 'nothing else from markdown is read');

// --- With the fill-ins, in either order --------------------------------------

same(read('**We are {{charity.name}}** and we are local.'), '[We are ][(Riverbend Pantry)] and we are local.', 'a fill-in inside a pair is bold with it');
same(read('**{{charity.name}}**'), '[(Riverbend Pantry)]', 'a pair around a fill-in alone');
same(read('{{charity.name}} is **small**.'), '(Riverbend Pantry) is [small].', 'a pair after a fill-in');
same(read('**Say** {{charity.name}}.'), '[Say] (Riverbend Pantry).', 'a pair before a fill-in');
same(read('**Our EIN is {{charity.ein}}**'), '[Our EIN is ][<EIN: not filled in yet>]', 'a gap inside a pair is bold, and still a gap');
same(fill('**Our EIN is {{charity.ein}}**').missing, ['EIN'], 'and the gap is still counted as missing');
same(read('**{{charity.nope}}** now'), '[<charity.nope: not a field here>] now', 'a name that is not a field, inside a pair');
same(fill('**{{charity.nope}}** now').unknown, ['charity.nope'], 'and it is still told apart as unknown');

// --- Stars inside a fact's value are never read -------------------------------

same(read('Say: {{charity.what_we_do}}.'), 'Say: (we run a **free** market).', "a value's own stars are shown as typed");
same(read('**Say: {{charity.what_we_do}}'), '**Say: (we run a **free** market)', "a marker in the step does not pair with one in a value");
same(read('**Say:** {{charity.what_we_do}}'), '[Say:] (we run a **free** market)', 'and a pair beside such a value still works');

// The one case the rule's comment names: nothing is left between the pair.
same(read('Tell **{{charity.story_2}}** too'), 'Tell **** too', 'a pair around only an empty optional fact is shown as four stars');

// --- Nothing is lost ---------------------------------------------------------

for (const source of [
  'Ask for **the grants officer** by name.',
  '**We are {{charity.name}}** and **we** are ** local.',
  '***loud*** **\n\n** {{charity.ein}}',
]) {
  const filled = fill(source);
  const back = boldPieces(filled.pieces);
  same(
    back.map((p) => p.text).join(''),
    withoutBold(filled.pieces),
    'the pieces read the same as the search text',
  );
  same(
    back.filter((p) => p.kind !== 'text').map((p) => [p.kind, p.text]),
    filled.pieces.filter((p) => p.kind !== 'text').map((p) => [p.kind, p.text]),
    'every value and gap comes through once, unchanged',
  );
}
same(withoutBold(fill('Ask for **the grants officer** by ** name.').pieces), 'Ask for the grants officer by ** name.', 'the search text drops a pair and keeps a marker left alone');

// --- Drawn to text -----------------------------------------------------------

same(
  draw(fill('Ask for **the grants officer** by name.')),
  '<span>Ask for </span><strong><span>the grants officer</span></strong><span> by name.</span>',
  'a pair is drawn as a strong element',
);
same(draw(fill('Rate it ** out of five.')), '<span>Rate it ** out of five.</span>', 'a marker alone is drawn as typed');
{
  const html = draw(fill('**<b>bad</b> <img src=x onerror=alert(1)>** & <script>x</script>'));
  same(
    html,
    '<strong><span>&lt;b&gt;bad&lt;/b&gt; &lt;img src=x onerror=alert(1)&gt;</span></strong><span> &amp; &lt;script&gt;x&lt;/script&gt;</span>',
    'markup typed into a step is written as words, in a pair and out of one',
  );
}
{
  const html = draw(fill('**Our EIN is {{charity.ein}}**'));
  same((html.match(/<strong>/g) ?? []).length, 2, 'a gap in a pair sits in a strong element of its own');
  same(html.includes('EIN: not filled in yet'), true, 'and still says what is missing');
  same(html.includes('bg-amber-500/10'), true, 'and still reads in amber');
}

console.log(`bold-check: ${checks} checks passed`);
