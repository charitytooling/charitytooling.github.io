// Checks the Search page's "In ledger" switch without a browser.
//
//   node scripts/search-ledger-view-check.mjs
//
// It bundles src/lib/searchLedgerView.ts as it is and asks it which rows are
// drawn, how many are in the ledger and what the count line says, with the
// switch on and off. Every organization in here is made up.
//
// It proves the sorting out and the words. It cannot prove how the row's
// green or the switch look: a browser does that.

import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(join(tmpdir(), 'search-ledger-view-'));
const out = join(dir, 'searchLedgerView.mjs');

let checks = 0;
const check = (name, fn) => {
  fn();
  checks++;
  console.log(`ok  ${name}`);
};

try {
  await build({
    entryPoints: [join(root, 'src/lib/searchLedgerView.ts')],
    outfile: out,
    bundle: true,
    format: 'esm',
    platform: 'node',
    logLevel: 'silent',
  });
  const { ledgerView, shownLine, readShowInLedger, writeShowInLedger, SHOW_IN_LEDGER_KEY } = await import(
    pathToFileURL(out).href
  );

  // --- Made-up results, in the order a search gave them ----------------------
  const rows = [
    { ein: '900000001', name: 'Maple Street Food Pantry' },
    { ein: '900000002', name: 'Harbor Lights Youth Choir' },
    { ein: '900000003', name: 'Tall Pines Community Fund' },
    { ein: '900000004', name: 'Riverbend Animal Rescue' },
    { ein: '900000005', name: 'Quiet Hills Hospice' },
    { ein: '900000006', name: 'Lantern Row Arts Trust' },
  ];
  const ledger = new Set(['900000002', '900000003', '900000006']);
  const inLedger = (ein) => ledger.has(ein);
  const none = new Set();
  const eins = (view) => view.visible.map((r) => r.ein);

  check('switch on: every row is drawn, in its order, and three are counted in the ledger', () => {
    const v = ledgerView(rows, inLedger, true, none);
    assert.deepEqual(eins(v), rows.map((r) => r.ein));
    assert.equal(v.inLedger, 3);
    assert.equal(v.hidden, 0);
  });

  check('switch off: the three in the ledger are left out and the rest keep their order', () => {
    const v = ledgerView(rows, inLedger, false, none);
    assert.deepEqual(eins(v), ['900000001', '900000004', '900000005']);
    assert.equal(v.inLedger, 3);
    assert.equal(v.hidden, 3);
  });

  check('what is drawn and what is hidden always add up to what loaded', () => {
    for (const show of [true, false]) {
      for (const stayed of [none, new Set(['900000003']), new Set(['900000001'])]) {
        const v = ledgerView(rows, inLedger, show, stayed);
        assert.equal(v.visible.length + v.hidden, rows.length);
      }
    }
  });

  check('switch off, a row just added stays where it is; the others in the ledger stay out', () => {
    // 900000004 is swiped in while the switch is off.
    const after = new Set([...ledger, '900000004']);
    const v = ledgerView(rows, (ein) => after.has(ein), false, new Set(['900000004']));
    assert.deepEqual(eins(v), ['900000001', '900000004', '900000005']);
    assert.equal(v.inLedger, 4);
    assert.equal(v.hidden, 3);
  });

  check('a row that stayed but is not in the ledger is an ordinary row', () => {
    // Opening a row marks it to stay, whether or not it is then added.
    const v = ledgerView(rows, inLedger, false, new Set(['900000001']));
    assert.deepEqual(eins(v), ['900000001', '900000004', '900000005']);
    assert.equal(v.hidden, 3);
  });

  check('switch off and every loaded row in the ledger: nothing is drawn, all are counted hidden', () => {
    const v = ledgerView(rows.slice(1, 3), inLedger, false, none);
    assert.deepEqual(eins(v), []);
    assert.equal(v.inLedger, 2);
    assert.equal(v.hidden, 2);
  });

  check('no results, and an empty ledger', () => {
    assert.deepEqual(ledgerView([], inLedger, false, none), { visible: [], inLedger: 0, hidden: 0 });
    const v = ledgerView(rows, () => false, false, none);
    assert.equal(v.visible.length, rows.length);
    assert.equal(v.inLedger, 0);
    assert.equal(v.hidden, 0);
  });

  check('the rows handed in are not changed', () => {
    const copy = rows.map((r) => ({ ...r }));
    ledgerView(rows, inLedger, false, none);
    assert.deepEqual(rows, copy);
  });

  check('the count line: as before with nothing hidden, and the hidden ones counted when there are some', () => {
    assert.equal(shownLine(50, 812, 0), '50 of 812 shown');
    assert.equal(shownLine(47, 812, 3), '47 of 812 shown · 3 in ledger hidden');
    assert.equal(shownLine(0, 2, 2), '0 of 2 shown · 2 in ledger hidden');
    const big = shownLine(1200, 569594, 0);
    assert.equal(big, `${(1200).toLocaleString()} of ${(569594).toLocaleString()} shown`);
  });

  check('the switch is remembered: on unless it was turned off', () => {
    const kept = new Map();
    const store = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v) };
    assert.equal(readShowInLedger(store), true);
    writeShowInLedger(false, store);
    assert.equal(kept.get(SHOW_IN_LEDGER_KEY), '0');
    assert.equal(readShowInLedger(store), false);
    writeShowInLedger(true, store);
    assert.equal(readShowInLedger(store), true);
  });

  check('storage switched off or throwing: the switch is on and nothing breaks', () => {
    const broken = {
      getItem: () => {
        throw new Error('no storage');
      },
      setItem: () => {
        throw new Error('no storage');
      },
    };
    assert.equal(readShowInLedger(broken), true);
    assert.doesNotThrow(() => writeShowInLedger(false, broken));
    assert.equal(readShowInLedger(null), true);
    assert.doesNotThrow(() => writeShowInLedger(false, null));
    // Node has no localStorage of its own here: the default must cope too.
    assert.equal(readShowInLedger(), true);
    assert.doesNotThrow(() => writeShowInLedger(false));
  });

  console.log(`\n${checks} checks passed.`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
