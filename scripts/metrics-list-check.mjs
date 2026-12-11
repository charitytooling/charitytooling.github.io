// Checks the DAF Metrics page's export, pager and filters without a browser.
//
//   node scripts/metrics-list-check.mjs
//
// It bundles src/lib/metricsCsv.ts and src/routes/metrics/metricBands.ts as
// they are and asks them for a file, a page and a filtered list. Every
// sponsor in here is made up.
//
// It proves what is in the file, that a cell cannot run as a formula, which
// rows a page holds and which rows a filter leaves. It cannot prove that a
// browser saves the file or how the page looks: a browser does that.

import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(join(tmpdir(), 'metrics-list-'));

let checks = 0;
const check = (name, fn) => {
  fn();
  checks++;
  console.log(`ok  ${name}`);
};

async function load(entry, name) {
  const out = join(dir, `${name}.mjs`);
  await build({
    entryPoints: [join(root, entry)],
    outfile: out,
    bundle: true,
    format: 'esm',
    platform: 'node',
    logLevel: 'silent',
    alias: { '@': join(root, 'src') },
  });
  return import(pathToFileURL(out).href);
}

// A sponsor-year as the page holds it. Made up.
const row = (over = {}) => ({
  ein: '123456789',
  year: 2024,
  type: 'National',
  subtype: 'Standard',
  name: 'Example Giving Fund',
  state: 'OH',
  ntee_major: 'T',
  fiscal_year_end: 2024,
  end_of_tax_period: null,
  operating_status: null,
  vetted_status: null,
  accounts: 200,
  contributions: 3_000_000,
  grants: 2_000_000,
  eoy_assets: 10_000_000,
  prior_assets: 9_000_000,
  is_latest: true,
  payout_pct: 21.0526,
  payout_approx: false,
  avg_grant: 10000,
  net_flow: 1_000_000,
  velocity: 0.5,
  ...over,
});

// Reads a file back the way a spreadsheet would: quoted cells, doubled quotes.
function parseCsv(text) {
  const rows = [];
  let cell = '';
  let line = [];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { line.push(cell); cell = ''; }
    else if (c === '\r' && text[i + 1] === '\n') { line.push(cell); rows.push(line); line = []; cell = ''; i++; }
    else cell += c;
  }
  if (cell || line.length) { line.push(cell); rows.push(line); }
  return rows;
}

try {
  const { csvCell, toCsv, einDashed, metricsCsv, metricsCsvName, pageOf, METRICS_PAGE_SIZE } = await load(
    'src/lib/metricsCsv.ts',
    'metricsCsv',
  );
  const bands = await load('src/routes/metrics/metricBands.ts', 'metricBands');
  const { applyMetricFilters, DEFAULT_METRIC_FILTERS, computeMetricStats, datasetSummary } = bands;

  // --- A cell --------------------------------------------------------------

  check('a text cell that starts with =, +, - or @ is held as text', () => {
    for (const bad of ['=1+1', '+1', '-1+2', '@SUM(A1)', '=HYPERLINK("http://example.com","x")']) {
      const cell = csvCell(bad);
      const first = cell.startsWith('"') ? cell[1] : cell[0];
      assert.equal(first, "'", `${bad} -> ${cell}`);
    }
  });

  check('and so is one that hides the sign behind a space, a tab or a line break', () => {
    for (const bad of [' =1+1', '\t=1+1', '\r=1+1', '\n@x', '  -2+3']) {
      const cell = csvCell(bad);
      const first = cell.startsWith('"') ? cell[1] : cell[0];
      assert.equal(first, "'", JSON.stringify(bad));
    }
  });

  check('an ordinary name is left alone', () => {
    assert.equal(csvCell('Example Giving Fund'), 'Example Giving Fund');
    assert.equal(csvCell('A-B Fund'), 'A-B Fund');
    assert.equal(csvCell('Fund @ Example'), 'Fund @ Example');
  });

  check('a comma, a quote or a line break is quoted, and a quote doubled', () => {
    assert.equal(csvCell('Fund, Inc.'), '"Fund, Inc."');
    assert.equal(csvCell('The "Big" Fund'), '"The ""Big"" Fund"');
    assert.equal(csvCell('Two\nlines'), '"Two\nlines"');
  });

  check('a number stays a number, a negative one too', () => {
    assert.equal(csvCell(-1500000), '-1500000');
    assert.equal(csvCell(0), '0');
    assert.equal(csvCell(21.05), '21.05');
  });

  check('nothing, and a number that is not one, are empty cells', () => {
    assert.equal(csvCell(null), '');
    assert.equal(csvCell(undefined), '');
    assert.equal(csvCell(NaN), '');
    assert.equal(csvCell(Infinity), '');
  });

  check('yes and no for a switch', () => {
    assert.equal(csvCell(true), 'yes');
    assert.equal(csvCell(false), 'no');
  });

  check('an EIN keeps its leading zero behind the dash', () => {
    assert.equal(einDashed('012345678'), '01-2345678');
    assert.equal(einDashed('12-3456789'), '12-3456789');
    assert.equal(einDashed('1234567'), '00-1234567');
  });

  // --- The file ------------------------------------------------------------

  check('the file starts with the UTF-8 mark and a header row, and ends each line with CRLF', () => {
    const text = toCsv(['A', 'B'], [[1, 'x']]);
    assert.equal(text, '﻿A,B\r\n1,x\r\n');
  });

  const label = (m) => ({ T: 'Philanthropy' })[m] ?? '';

  check('one line for each row, in the order given, under the header', () => {
    const rows = [row({ ein: '111111111', name: 'B Fund' }), row({ ein: '222222222', name: 'A Fund' })];
    const parsed = parseCsv(metricsCsv(rows, { categoryLabel: label }).slice(1));
    assert.equal(parsed.length, 3);
    assert.deepEqual(parsed[0], [
      'Sponsor', 'EIN', 'Year', 'State', 'Type', 'Subtype', 'Category', 'EOY assets', 'Accounts',
      'Contributions', 'Grants', 'Payout %', 'Payout uses EOY assets only', 'Avg grant', 'Net flow', 'Velocity',
    ]);
    assert.deepEqual(parsed.slice(1).map((r) => r[0]), ['B Fund', 'A Fund']);
  });

  check('a row holds what the page shows for it', () => {
    const parsed = parseCsv(metricsCsv([row()], { categoryLabel: label }).slice(1));
    assert.deepEqual(parsed[1], [
      'Example Giving Fund', '12-3456789', '2024', 'OH', 'National', 'Standard', 'T · Philanthropy',
      '10000000', '200', '3000000', '2000000', '21.05', 'no', '10000', '1000000', '0.5',
    ]);
  });

  check('and no column the page does not show: no prior-year assets, no status, no dates', () => {
    const text = metricsCsv([row({ prior_assets: 987654321 })], { categoryLabel: label });
    assert.ok(!text.includes('987654321'));
    assert.ok(!/prior|status|period/i.test(text.split('\r\n')[0]));
  });

  check('a sponsor with gaps leaves empty cells, not zeros or dashes', () => {
    const r = row({
      name: null, state: null, type: null, subtype: null, ntee_major: null, accounts: null, contributions: null,
      grants: null, eoy_assets: null, payout_pct: null, payout_approx: null, avg_grant: null, net_flow: null,
      velocity: null,
    });
    const parsed = parseCsv(metricsCsv([r], { categoryLabel: label }).slice(1));
    assert.deepEqual(parsed[1], ['', '12-3456789', '2024', '', '', '', '', '', '', '', '', '', '', '', '', '']);
  });

  check('a negative net flow is a number in the file', () => {
    const parsed = parseCsv(metricsCsv([row({ net_flow: -2500000.4 })], { categoryLabel: label }).slice(1));
    assert.equal(parsed[1][14], '-2500000.4');
    assert.equal(Number(parsed[1][14]), -2500000.4);
  });

  check('the star on a payout comes out as yes', () => {
    const parsed = parseCsv(metricsCsv([row({ payout_approx: true })], { categoryLabel: label }).slice(1));
    assert.equal(parsed[1][12], 'yes');
  });

  check('a sponsor whose name is a formula cannot run in the file', () => {
    const text = metricsCsv([row({ name: '=cmd|\' /C calc\'!A0', type: '@x', subtype: '+1', state: '-1' })], {
      categoryLabel: label,
    });
    const parsed = parseCsv(text.slice(1));
    for (const i of [0, 3, 4, 5]) assert.equal(parsed[1][i][0], "'", `column ${i}: ${parsed[1][i]}`);
    // No line of the file starts a cell with one of the four signs.
    for (const line of parsed.slice(1)) for (const cell of line) {
      if (cell !== '' && !Number.isFinite(Number(cell))) assert.ok(!/^[=+\-@]/.test(cell), cell);
    }
  });

  check('with a charity chosen there is an In ledger column, yes or no', () => {
    const rows = [row({ ein: '111111111' }), row({ ein: '222222222' })];
    const parsed = parseCsv(
      metricsCsv(rows, { categoryLabel: label, inLedger: (ein) => ein === '222222222' }).slice(1),
    );
    assert.equal(parsed[0].at(-1), 'In ledger');
    assert.deepEqual(parsed.slice(1).map((r) => r.at(-1)), ['no', 'yes']);
  });

  check('more rows than a page go into the file: 1,612 in, 1,612 out', () => {
    const rows = Array.from({ length: 1612 }, (_, i) => row({ ein: String(100000000 + i) }));
    const parsed = parseCsv(metricsCsv(rows, { categoryLabel: label }).slice(1));
    assert.equal(parsed.length, 1613);
    assert.ok(parsed.every((r) => r.length === 16));
  });

  check('the file has a plain name with the day in it', () => {
    assert.equal(metricsCsvName(new Date(2026, 11, 11)), 'daf-metrics-2026-12-11.csv');
    assert.equal(metricsCsvName(new Date(2027, 0, 5)), 'daf-metrics-2027-01-05.csv');
  });

  // --- The pager -----------------------------------------------------------

  const list = Array.from({ length: 250 }, (_, i) => i);

  check('a page is a hundred rows', () => {
    assert.equal(METRICS_PAGE_SIZE, 100);
    const p = pageOf(list, 0);
    assert.equal(p.rows.length, 100);
    assert.deepEqual([p.page, p.pages, p.first, p.last, p.total], [0, 3, 1, 100, 250]);
  });

  check('the last page holds what is left', () => {
    const p = pageOf(list, 2);
    assert.deepEqual(p.rows, list.slice(200));
    assert.deepEqual([p.first, p.last], [201, 250]);
  });

  check('every row is on exactly one page', () => {
    const seen = [];
    for (let i = 0; i < pageOf(list, 0).pages; i++) seen.push(...pageOf(list, i).rows);
    assert.deepEqual(seen, list);
  });

  check('a page past the end, or before the start, is pulled back in', () => {
    assert.equal(pageOf(list, 99).page, 2);
    assert.equal(pageOf(list, -4).page, 0);
    assert.equal(pageOf(list, NaN).page, 0);
  });

  check('an empty list is one empty page, rows 0 to 0', () => {
    const p = pageOf([], 3);
    assert.deepEqual([p.rows.length, p.page, p.pages, p.first, p.last, p.total], [0, 0, 1, 0, 0, 0]);
  });

  check('a list that fits is one page', () => {
    const p = pageOf(list.slice(0, 100), 0);
    assert.deepEqual([p.pages, p.first, p.last], [1, 1, 100]);
  });

  // --- The filters ---------------------------------------------------------

  const all = [
    row({ ein: '111111111', name: 'Alpha Community Fund', state: 'OH', type: 'Community', ntee_major: 'T', eoy_assets: 5e6 }),
    row({ ein: '111111111', name: 'Alpha Community Fund', state: 'OH', type: 'Community', year: 2023, is_latest: false, eoy_assets: 4e6 }),
    row({ ein: '222222222', name: 'Beta National Fund', state: 'NY', type: 'National', ntee_major: 'T', eoy_assets: 5e9 }),
    row({ ein: '333333333', name: 'Gamma Mission Fund', state: 'TX', type: 'Single-Issue', ntee_major: 'X', eoy_assets: 5e7 }),
    row({ ein: '444444444', name: null, state: null, type: null, ntee_major: null, eoy_assets: null }),
  ];
  const f = (over) => ({ ...DEFAULT_METRIC_FILTERS, ...over });
  const eins = (rows) => rows.map((r) => `${r.ein}/${r.year}`);

  check('as the page opens: one row for each sponsor, its latest year', () => {
    assert.deepEqual(eins(applyMetricFilters(all, DEFAULT_METRIC_FILTERS)), [
      '111111111/2024', '222222222/2024', '333333333/2024', '444444444/2024',
    ]);
  });

  check('Latest yr unticked lists every year', () => {
    assert.equal(applyMetricFilters(all, f({ latestOnly: false })).length, 5);
  });

  check('the box finds a sponsor by part of its name, in any case, or by EIN', () => {
    assert.deepEqual(eins(applyMetricFilters(all, f({ q: '  beta ' }))), ['222222222/2024']);
    assert.deepEqual(eins(applyMetricFilters(all, f({ q: '3333' }))), ['333333333/2024']);
    assert.deepEqual(eins(applyMetricFilters(all, f({ q: 'no such fund' }))), []);
  });

  check('chips in one group are "any of"; groups together are "all of"', () => {
    assert.deepEqual(eins(applyMetricFilters(all, f({ states: ['OH', 'NY'] }))), ['111111111/2024', '222222222/2024']);
    assert.deepEqual(eins(applyMetricFilters(all, f({ states: ['OH', 'NY'], types: ['National'] }))), ['222222222/2024']);
    assert.deepEqual(eins(applyMetricFilters(all, f({ nteeMajors: ['X'] }))), ['333333333/2024']);
  });

  check('a sponsor with no state, type or category is left out once that group is used', () => {
    assert.ok(!eins(applyMetricFilters(all, f({ states: ['OH'] }))).includes('444444444/2024'));
    assert.ok(!eins(applyMetricFilters(all, f({ types: ['National'] }))).includes('444444444/2024'));
  });

  check('asset tiers: the edges fall in the upper tier', () => {
    assert.deepEqual(eins(applyMetricFilters(all, f({ assetTiers: ['t3'] }))), ['222222222/2024']);
    assert.deepEqual(eins(applyMetricFilters(all, f({ assetTiers: ['t1'] }))), ['333333333/2024']);
    const edge = [row({ eoy_assets: 1e7 })];
    assert.equal(applyMetricFilters(edge, f({ assetTiers: ['t0'] })).length, 0);
    assert.equal(applyMetricFilters(edge, f({ assetTiers: ['t1'] })).length, 1);
  });

  check('what the filter leaves is what the file holds', () => {
    const left = applyMetricFilters(all, f({ states: ['OH', 'NY'] }));
    const parsed = parseCsv(metricsCsv(left, { categoryLabel: label }).slice(1));
    assert.deepEqual(parsed.slice(1).map((r) => r[1]), ['11-1111111', '22-2222222']);
  });

  // --- The cards and the data line -----------------------------------------

  check('the weighted cards divide the sums, as the line under each says', () => {
    const s = computeMetricStats([
      row({ ein: '1', grants: 100, eoy_assets: 1000, prior_assets: 1000, accounts: 10, contributions: 300, net_flow: 200 }),
      row({ ein: '2', grants: 900, eoy_assets: 9000, prior_assets: null, accounts: 10, contributions: 100, net_flow: -800 }),
    ]);
    assert.equal(s.sponsors, 2);
    assert.equal(s.totalAssets, 10000);
    assert.equal(s.weightedPayout, 10);
    assert.equal(s.weightedAvgGrant, 50);
    assert.equal(s.totalNetFlow, -600);
    assert.equal(s.weightedVelocity, 0.14);
  });

  check('the data line counts the whole set and reads its years from the rows', () => {
    assert.deepEqual(datasetSummary(all), { sponsors: 4, rows: 5, minYear: 2023, maxYear: 2024 });
    assert.deepEqual(datasetSummary([]), { sponsors: 0, rows: 0, minYear: null, maxYear: null });
  });

  check('the colour table is written from the numbers that colour the cells', () => {
    const { BAND_ROWS, payoutClass, avgGrantClass, velocityClass, PAYOUT_BANDS, AVG_GRANT_BANDS, VELOCITY_BANDS, BAND_TONES } = bands;
    assert.deepEqual(BAND_ROWS.map((b) => b.label), ['Payout', 'Avg grant', 'Velocity']);
    assert.equal(BAND_ROWS[0].red, 'under 5%');
    assert.equal(BAND_ROWS[0].green, '20% and up');
    assert.equal(BAND_ROWS[2].amber, '0.10 to 0.20');
    for (const [cls, b] of [[payoutClass, PAYOUT_BANDS], [avgGrantClass, AVG_GRANT_BANDS], [velocityClass, VELOCITY_BANDS]]) {
      assert.equal(cls(b.low - 0.001), BAND_TONES.red);
      assert.equal(cls(b.low), BAND_TONES.amber);
      assert.equal(cls(b.mid), BAND_TONES.plain);
      assert.equal(cls(b.high), BAND_TONES.green);
    }
  });

  check('over the ledger green every band colour has a stronger one, and plain stays plain', () => {
    const { onLedgerWash, payoutClass, netFlowClass, BAND_TONES } = bands;
    const tones = [payoutClass(null), BAND_TONES.red, BAND_TONES.amber, BAND_TONES.green, netFlowClass(5e6), netFlowClass(-5e6)];
    assert.equal(new Set(tones).size, 6);
    for (const t of tones) {
      const strong = onLedgerWash(t);
      assert.notEqual(strong, t);
      assert.match(strong, /^text-\w+-(600|800) dark:text-\w+-300$/);
    }
    assert.equal(new Set(tones.map(onLedgerWash)).size, 6);
    assert.equal(onLedgerWash(''), '');
  });

  console.log(`\n${checks} checks passed.`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
