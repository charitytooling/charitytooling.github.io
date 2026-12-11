// Checks the DAF Metrics page's export, pager, filters, cards and sponsor
// flags without a browser, the script that loads the flags' data, and the
// Charities tab's export.
//
//   node scripts/metrics-list-check.mjs
//
// It bundles src/lib/metricsCsv.ts, src/routes/metrics/metricBands.ts and
// src/lib/orgsCsv.ts as they are and asks them for a file, a page and a
// filtered list. Every sponsor and organization in here is made up.
//
// It proves what is in each file, that a cell cannot run as a formula, which
// rows a page holds, which rows a filter leaves (the years too), what the
// cards add up, what a status is read as, how the Charities file is gathered
// page by page (against a made-up search, not the database), and what the
// status loader would send to the database. It cannot prove that a browser
// saves the file or how the page looks: a browser does that. It reaches no
// database.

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
const checkAsync = async (name, fn) => {
  await fn();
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

  // A sponsor with three years, one with an early year only, one with a late
  // year only. `is_latest` is false on every row: the page works the latest
  // year out from the years, not from that flag.
  const years = [
    row({ ein: '111111111', year: 2022, is_latest: false, eoy_assets: 5e9 }),
    row({ ein: '111111111', year: 2023, is_latest: false, eoy_assets: 5e9 }),
    row({ ein: '111111111', year: 2024, is_latest: false, eoy_assets: 5e7 }),
    row({ ein: '222222222', year: 2022, is_latest: false, eoy_assets: 5e7 }),
    row({ ein: '333333333', year: 2024, is_latest: false, eoy_assets: 5e7 }),
  ];

  check('with no year chosen, Latest yr is each sponsor’s latest year of all', () => {
    assert.deepEqual(eins(applyMetricFilters(years, f({}))), ['111111111/2024', '222222222/2022', '333333333/2024']);
  });

  check('with years chosen, Latest yr is the latest of those, and a sponsor with none of them is left out', () => {
    assert.deepEqual(eins(applyMetricFilters(years, f({ years: [2022, 2023] }))), ['111111111/2023', '222222222/2022']);
    assert.deepEqual(eins(applyMetricFilters(years, f({ years: [2022] }))), ['111111111/2022', '222222222/2022']);
    assert.deepEqual(eins(applyMetricFilters(years, f({ years: [2019] }))), []);
  });

  check('Latest yr unticked with years chosen lists every chosen year of every sponsor', () => {
    assert.deepEqual(eins(applyMetricFilters(years, f({ latestOnly: false, years: [2023, 2024] }))), [
      '111111111/2023', '111111111/2024', '333333333/2024',
    ]);
  });

  check('the asset tier judges the one year shown, not any year of the sponsor', () => {
    // $5B in 2023, $50M in 2024: by its latest year it is not a $1B+ sponsor.
    assert.deepEqual(eins(applyMetricFilters(years, f({ assetTiers: ['t3'] }))), []);
    assert.deepEqual(eins(applyMetricFilters(years, f({ assetTiers: ['t3'], years: [2022, 2023] }))), ['111111111/2023']);
  });

  check('subtype is a group of its own: any of within it, all of with the others', () => {
    const subs = [
      row({ ein: '111111111', type: 'National', subtype: 'Donation Processor' }),
      row({ ein: '222222222', type: 'National', subtype: 'Standard' }),
      row({ ein: '333333333', type: 'Community Foundation', subtype: 'Community' }),
      row({ ein: '444444444', type: 'Community Foundation', subtype: null }),
    ];
    assert.deepEqual(eins(applyMetricFilters(subs, f({ subtypes: ['Standard', 'Community'] }))), ['222222222/2024', '333333333/2024']);
    assert.deepEqual(eins(applyMetricFilters(subs, f({ subtypes: ['Standard', 'Community'], types: ['National'] }))), ['222222222/2024']);
    assert.ok(!eins(applyMetricFilters(subs, f({ subtypes: ['Community'] }))).includes('444444444/2024'));
  });

  check('the Filters button counts the chip groups in use, and Clear all filters keeps the box and the tick', () => {
    const { activeChipGroups, clearChipFilters } = bands;
    assert.equal(activeChipGroups(DEFAULT_METRIC_FILTERS), 0);
    // The box and the tick are not chip groups.
    assert.equal(activeChipGroups(f({ q: 'fund', latestOnly: false })), 0);
    const busy = f({ q: 'fund', latestOnly: false, years: [2023], subtypes: ['Standard'], states: ['OH', 'NY'], hideStatus: ['closed'] });
    assert.equal(activeChipGroups(busy), 4);
    const cleared = clearChipFilters(busy);
    assert.deepEqual(cleared, { ...DEFAULT_METRIC_FILTERS, q: 'fund', latestOnly: false });
    assert.equal(activeChipGroups(cleared), 0);
  });

  check('the category sheet counts each sponsor once, however many years it has', () => {
    const { categoryCounts } = bands;
    const counts = categoryCounts([
      row({ ein: '111111111', ntee_major: 'T', year: 2023 }),
      row({ ein: '111111111', ntee_major: 'T', year: 2024 }),
      row({ ein: '222222222', ntee_major: 'T' }),
      row({ ein: '333333333', ntee_major: 'X' }),
      row({ ein: '444444444', ntee_major: null }),
    ]);
    assert.deepEqual([...counts].sort(), [['T', 2], ['X', 1]]);
  });

  check('the Type column is the type and the subtype together, or nothing', () => {
    const { typeLabel } = bands;
    assert.equal(typeLabel({ type: 'National', subtype: 'Donation Processor' }), 'National · Donation Processor');
    assert.equal(typeLabel({ type: 'National', subtype: null }), 'National');
    assert.equal(typeLabel({ type: null, subtype: ' ' }), null);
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

  check('the new totals add accounts, contributions and grants, and skip a gap rather than count it as nothing', () => {
    const s = computeMetricStats([
      row({ ein: '1', accounts: 10, contributions: 300, grants: 100 }),
      row({ ein: '2', accounts: null, contributions: 50.5, grants: null }),
      row({ ein: '3', accounts: 5, contributions: null, grants: 900 }),
    ]);
    assert.equal(s.totalAccounts, 15);
    assert.equal(s.totalContributions, 350.5);
    assert.equal(s.totalGrants, 1000);
    const none = computeMetricStats([]);
    assert.deepEqual([none.totalAccounts, none.totalContributions, none.totalGrants], [0, 0, 0]);
  });

  check("a sponsor's change in assets is against the year just before, and blank across a missing year", () => {
    const { assetsChangeByYear } = bands;
    const change = assetsChangeByYear([
      { year: 2019, eoy_assets: 100 },
      { year: 2020, eoy_assets: 150 },
      { year: 2021, eoy_assets: 120 },
      // 2022 missing
      { year: 2023, eoy_assets: 200 },
      { year: 2024, eoy_assets: null },
    ]);
    assert.equal(change.get(2019), null);
    assert.equal(change.get(2020), 50);
    assert.equal(change.get(2021), -20);
    assert.equal(change.get(2023), null);
    assert.equal(change.get(2024), null);
    // A year before that held nothing has no percentage to give.
    assert.equal(assetsChangeByYear([{ year: 2020, eoy_assets: 0 }, { year: 2021, eoy_assets: 5 }]).get(2021), null);
    // The order the years come in does not matter.
    assert.equal(assetsChangeByYear([{ year: 2021, eoy_assets: 110 }, { year: 2020, eoy_assets: 100 }]).get(2021), 10);
  });

  check('a change reads +, a true minus, or 0.0, and a fiscal year end reads as a month and day', () => {
    const { fmtChange, fmtYearEnd } = bands;
    assert.equal(fmtChange(12.34), '+12.3%');
    assert.equal(fmtChange(-4), '−4.0%');
    assert.equal(fmtChange(0.04), '0.0%');
    assert.equal(fmtChange(-0.04), '0.0%');
    assert.equal(fmtChange(null), '—');
    assert.equal(fmtChange(NaN), '—');
    assert.equal(fmtYearEnd('2021-06-30'), 'Jun 30');
    assert.equal(fmtYearEnd('2023-12-31T00:00:00'), 'Dec 31');
    assert.equal(fmtYearEnd(null), '');
    assert.equal(fmtYearEnd('2023-13-01'), '');
    assert.equal(fmtYearEnd('soon'), '');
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

  // --- Closed and unconfirmed sponsors --------------------------------------

  const flags = await load('src/lib/sponsorFlags.ts', 'sponsorFlags');
  const { sponsorFlags, hasStatusData, hiddenByStatus, statusCounts, HIDEABLE_STATUSES, latestStatus } = flags;
  const st = (operating_status, vetted_status) => ({ operating_status, vetted_status });
  const kinds = (r) => sponsorFlags(r).map((x) => x.kind);

  check('a sponsor with no status has no flag: the page as it is before the data is loaded', () => {
    assert.deepEqual(sponsorFlags(st(null, null)), []);
    assert.deepEqual(sponsorFlags(st('', '  ')), []);
    assert.equal(hasStatusData([st(null, null), st('', null)]), false);
    assert.equal(hasStatusData([]), false);
  });

  check('an operating, confirmed sponsor has no flag, but the data is there', () => {
    const r = st('Assume Operating Sponsor', 'Yes, DAF Sponsor');
    assert.deepEqual(sponsorFlags(r), []);
    assert.equal(hasStatusData([st(null, null), r]), true);
  });

  check('a closed sponsor is flagged with its year', () => {
    for (const y of ['2020', '2021', '2022', '2023']) {
      const [f] = sponsorFlags(st(`Assume Sponsor Closed ${y}`, 'Yes, DAF Sponsor'));
      assert.equal(f.kind, 'closed');
      assert.equal(f.label, `Closed ${y}`);
      assert.match(f.detail, new RegExp(y));
    }
    assert.equal(sponsorFlags(st('Sponsor closed', null))[0].label, 'Closed');
  });

  check('a gap in the figures is a flag of its own, not a closure', () => {
    assert.deepEqual(kinds(st('Assume Operating Sponsor, No 2024 Data', 'Yes, DAF Sponsor')), ['gap']);
    assert.equal(sponsorFlags(st('Assume Operating Sponsor, No 2024 Data', null))[0].label, 'No 2024 data');
    assert.equal(sponsorFlags(st('Assume Operating Sponsor, Skipped a Year', null))[0].label, 'Skipped a year');
  });

  check('anything but a yes is unconfirmed', () => {
    assert.deepEqual(kinds(st('Assume Operating Sponsor', 'Included but Unsure (No Response)')), ['unconfirmed']);
    assert.deepEqual(kinds(st(null, 'Some new wording')), ['unconfirmed']);
    assert.deepEqual(kinds(st(null, 'yes, DAF sponsor')), []);
  });

  check('a sponsor can be both closed and unconfirmed', () => {
    assert.deepEqual(kinds(st('Assume Sponsor Closed 2022', 'Included but Unsure (No Response)')), ['closed', 'unconfirmed']);
  });

  check('only closed and unconfirmed can be left out, and only when asked', () => {
    assert.deepEqual(HIDEABLE_STATUSES.map((h) => h.id), ['closed', 'unconfirmed']);
    const closed = st('Assume Sponsor Closed 2022', 'Yes, DAF Sponsor');
    const unsure = st('Assume Operating Sponsor', 'Included but Unsure (No Response)');
    const gap = st('Assume Operating Sponsor, Skipped a Year', 'Yes, DAF Sponsor');
    assert.equal(hiddenByStatus(closed, []), false);
    assert.equal(hiddenByStatus(closed, ['closed']), true);
    assert.equal(hiddenByStatus(closed, ['unconfirmed']), false);
    assert.equal(hiddenByStatus(unsure, ['unconfirmed']), true);
    assert.equal(hiddenByStatus(gap, ['closed', 'unconfirmed']), false);
    assert.equal(hiddenByStatus(st(null, null), ['closed', 'unconfirmed']), false);
  });

  const withStatus = [
    row({ ein: '111111111', operating_status: 'Assume Sponsor Closed 2023', vetted_status: 'Yes, DAF Sponsor' }),
    row({ ein: '111111111', year: 2023, is_latest: false, operating_status: 'Assume Sponsor Closed 2023', vetted_status: 'Yes, DAF Sponsor' }),
    row({ ein: '222222222', operating_status: 'Assume Operating Sponsor', vetted_status: 'Included but Unsure (No Response)' }),
    row({ ein: '333333333', operating_status: 'Assume Operating Sponsor', vetted_status: 'Yes, DAF Sponsor' }),
  ];

  check('the chips count sponsors, not sponsor-years', () => {
    assert.deepEqual(statusCounts(withStatus), { closed: 1, gap: 0, unconfirmed: 1 });
  });

  check('the Leave out chips take those sponsors off the list, and nothing else', () => {
    assert.equal(applyMetricFilters(withStatus, DEFAULT_METRIC_FILTERS).length, 3);
    assert.deepEqual(eins(applyMetricFilters(withStatus, f({ hideStatus: ['closed'] }))), ['222222222/2024', '333333333/2024']);
    assert.deepEqual(eins(applyMetricFilters(withStatus, f({ hideStatus: ['closed', 'unconfirmed'] }))), ['333333333/2024']);
  });

  check('with no status in the data the chips, if they could be pressed, would hide nothing', () => {
    assert.equal(applyMetricFilters(all, f({ hideStatus: ['closed', 'unconfirmed'] })).length, 4);
  });

  check('the file has the two status columns only where the data has statuses', () => {
    const without = parseCsv(metricsCsv(withStatus, { categoryLabel: label }).slice(1));
    assert.ok(!without[0].includes('Operating status'));
    const withCols = parseCsv(metricsCsv(withStatus, { categoryLabel: label, status: true, inLedger: () => false }).slice(1));
    assert.deepEqual(withCols[0].slice(-3), ['Operating status', 'Vetted status', 'In ledger']);
    assert.deepEqual(withCols[1].slice(-3), ['Assume Sponsor Closed 2023', 'Yes, DAF Sponsor', 'no']);
    assert.deepEqual(withCols[3].slice(-3), ['Assume Operating Sponsor', '"Included but Unsure (No Response)"'.slice(1, -1), 'no']);
  });

  check("a sponsor's status on Search is its most recent year's, in whatever order the years come", () => {
    const y = (year, op) => ({ year, operating_status: op, vetted_status: null });
    assert.equal(latestStatus([y(2022, 'a'), y(2024, 'c'), y(2023, 'b')]).operating_status, 'c');
    assert.equal(latestStatus([y(2024, 'c'), y(2019, 'a')]).year, 2024);
    assert.equal(latestStatus([]), null);
    // A sponsor whose years carry no status has no flag, so the window draws nothing.
    assert.deepEqual(sponsorFlags(latestStatus([y(2023, null), y(2024, null)])), []);
    assert.deepEqual(kinds(latestStatus([y(2022, 'Assume Sponsor Closed 2023'), y(2023, 'Assume Sponsor Closed 2023')])), ['closed']);
  });

  // --- The loader for the statuses (scripts/load-daf-status.mjs) -----------

  const loader = await import(pathToFileURL(join(root, 'scripts/load-daf-status.mjs')).href);
  const { extractData, readStatuses, tally, buildSql, buildUndoSql } = loader;
  const header = ['ein', 'name', 'fiscal_year_end', 'end_of_tax_period', 'type', 'subtype', 'operating_status', 'vetted_status'];
  const src = (rows) => ({ header, rows });
  const srcRow = (ein, year, op, vet) => [ein, 'Made-up Fund', year, null, 'National', 'Standard', op, vet];
  const good = src([
    srcRow('111111111', 2023, 'Assume Sponsor Closed 2023', 'Yes, DAF Sponsor'),
    srcRow('111111111', 2022, 'Assume Sponsor Closed 2023', 'Yes, DAF Sponsor'),
    srcRow('222222222', 2024, 'Assume Operating Sponsor', 'Included but Unsure (No Response)'),
    srcRow('333333333', 2024, 'Assume Operating Sponsor', 'Yes, DAF Sponsor'),
    srcRow('444444444', 2024, null, null),
  ]);

  check('the loader finds the data inside the page, braces in names and all', () => {
    const tricky = { header: ['ein', 'name'], rows: [['111111111', 'Fund {with} "quotes" \\ and }']] };
    const page = `<script>\nconst OTHER = {};\nconst DATA = ${JSON.stringify(tricky)};\n\nconst colIndex = {};\n</script>`;
    assert.deepEqual(extractData(page), tricky);
    assert.deepEqual(extractData(JSON.stringify(tricky)), tricky);
    assert.throws(() => extractData('<html>no data here</html>'), /No `const DATA/);
    assert.throws(() => extractData('const DATA = {"header": ["ein"'), /never closes/);
  });

  check('it reads one status per sponsor and counts the years', () => {
    const { sponsors, sponsorYears } = readStatuses(good);
    assert.equal(sponsorYears, 5);
    assert.deepEqual(sponsors, [
      { ein: '111111111', operating: 'Assume Sponsor Closed 2023', vetted: 'Yes, DAF Sponsor', years: 2 },
      { ein: '222222222', operating: 'Assume Operating Sponsor', vetted: 'Included but Unsure (No Response)', years: 1 },
      { ein: '333333333', operating: 'Assume Operating Sponsor', vetted: 'Yes, DAF Sponsor', years: 1 },
      { ein: '444444444', operating: null, vetted: null, years: 1 },
    ]);
    assert.deepEqual(tally(sponsors).map((g) => [g.sponsors, g.sponsorYears]), [[1, 2], [1, 1], [1, 1], [1, 1]]);
  });

  check('it stops on a bad EIN, a bad year, a row twice, or a status that is not plain words', () => {
    assert.throws(() => readStatuses(src([srcRow('12345678', 2024, null, null)])), /EIN/);
    assert.throws(() => readStatuses(src([srcRow('123456789', '2024', null, null)])), /year/);
    assert.throws(() => readStatuses(src([srcRow('123456789', 2024, null, null), srcRow('123456789', 2024, null, null)])), /twice/);
    assert.throws(() => readStatuses(src([srcRow('123456789', 2024, "x'; drop table customers; --", null)])), /plain words/);
    assert.throws(() => readStatuses(src([srcRow('123456789', 2024, null, 'x'.repeat(81))])), /plain words/);
    assert.throws(() => readStatuses({ header: ['ein'], rows: [] }), /fiscal_year_end/);
  });

  check('it stops if a sponsor has two different statuses', () => {
    const two = src([srcRow('111111111', 2023, 'Assume Operating Sponsor', null), srcRow('111111111', 2024, 'Assume Sponsor Closed 2024', null)]);
    assert.throws(() => readStatuses(two), /different status in different years/);
  });

  const sql = buildSql(readStatuses(good), { source: 'made-up.html', madeAt: '2026-12-11 07:00 UTC', undoName: 'x.undo.sql' });

  check('the SQL writes two columns of one table, by EIN, and nothing else', () => {
    const code = sql.split('\n').filter((l) => !l.startsWith('--')).join('\n');
    // "on commit drop" is the scratch table tidying itself away, not a drop.
    const writes = code
      .replace(/\) on commit drop;/g, ');')
      .match(/\b(insert into|update|delete from|drop|alter|truncate|create)\b[^\n]*/gi);
    assert.deepEqual(writes, [
      'create temporary table daf_status_load (',
      'insert into daf_status_load (ein, o, v) values',
      'update public.daf_history h',
    ]);
    assert.match(code, /set operating_status = \(array\[.*\]::text\[\]\)\[s\.o\],\n\s+vetted_status\s+= \(array\[.*\]::text\[\]\)\[s\.v\]\n\s+from daf_status_load s\n where h\.ein = s\.ein;/);
    // No transaction of its own: the editor runs the file as one.
    const plain = code.replace(/do \$\$[\s\S]*?\$\$;/, '').replace(/on commit drop/g, '');
    assert.ok(!/\b(begin|commit|rollback)\b/i.test(plain));
  });

  check('it refuses to run over statuses that are already there', () => {
    assert.match(sql, /if exists \(select 1 from public\.daf_history\s+where operating_status is not null or vetted_status is not null\) then\s+raise exception/);
    assert.ok(sql.indexOf('raise exception') < sql.indexOf('update public.daf_history'));
  });

  check('one line per sponsor, each status by its place in the list, an empty one as null', () => {
    assert.ok(sql.includes("('111111111',1,1),\n('222222222',2,2),\n('333333333',2,1),\n('444444444',3,3);"));
    assert.ok(sql.includes("array['Assume Sponsor Closed 2023', 'Assume Operating Sponsor', null]::text[]"));
    assert.ok(sql.includes("array['Yes, DAF Sponsor', 'Included but Unsure (No Response)', null]::text[]"));
  });

  check('it ends by reading back, and the undo empties the two columns and reads back', () => {
    assert.match(sql.trimEnd(), /select operating_status, vetted_status,[\s\S]*order by 3 desc;$/);
    const undo = buildUndoSql({ madeAt: '2026-12-11 07:00 UTC' });
    const code = undo.split('\n').filter((l) => !l.startsWith('--')).join('\n');
    assert.match(code, /^\s*update public\.daf_history\s+set operating_status = null, vetted_status = null\s+where operating_status is not null or vetted_status is not null;\s+select count/);
    assert.equal((code.match(/\bupdate\b/g) ?? []).length, 1);
  });

  // --- The Charities tab's file ---------------------------------------------

  const orgs = await load('src/lib/orgsCsv.ts', 'orgsCsv');
  const { orgsCsv, orgsCsvName, gatherPages, yearMonth, ORGS_EXPORT_CAP, ORGS_EXPORT_PAGE } = orgs;

  // An organization as search_bmf returns it. Made up.
  const org = (over = {}) => ({
    ein: '012345678',
    name: 'Example Food Bank',
    city: 'Columbus',
    state: 'OH',
    zip: '43215',
    subsection: '03',
    foundation_code: '15',
    status: '01',
    ntee: 'K31',
    ntee_major: 'K',
    ruling: '199807',
    revenue: 2_000_000,
    assets: 3_000_000,
    income: 2_100_000,
    street: '1 Example Way',
    in_care_of: null,
    deductibility: '1',
    tax_period: '202312',
    is_daf_sponsor: false,
    org_type: 'public_charity',
    ...over,
  });

  check('the Charities file: a header row, then one line per organization with what its window shows', () => {
    const parsed = parseCsv(orgsCsv([org()]).slice(1));
    assert.deepEqual(parsed[0], [
      'Name', 'EIN', 'Street', 'City', 'State', 'ZIP', 'In care of', 'Category', 'NTEE code', 'Subsection',
      'Type', 'Foundation', 'IRS status', 'Revenue', 'Income', 'Assets', 'Assets ÷ revenue', 'Tax period',
      'IRS ruling', 'DAF sponsor',
    ]);
    assert.deepEqual(parsed[1], [
      'Example Food Bank', '01-2345678', '1 Example Way', 'Columbus', 'OH', '43215', '',
      'K · Food, Agriculture & Nutrition', 'K31', '501(c)(3) Charitable', 'Public charity',
      'Publicly supported 170(b)(1)(A)(vi)', 'Active (Unconditional Exemption)', '2000000', '2100000', '3000000',
      '1.5× · reserve-rich', '2023-12', '1998-07', 'no',
    ]);
  });

  check('an organization with gaps leaves empty cells, and a code with no words is written as the code', () => {
    const parsed = parseCsv(orgsCsv([org({
      city: null, state: null, zip: null, street: null, ntee: null, ntee_major: null, subsection: '99',
      foundation_code: null, status: null, revenue: null, assets: null, income: null, ruling: '000000',
      tax_period: null, org_type: null, is_daf_sponsor: true,
    })]).slice(1));
    assert.deepEqual(parsed[1], [
      'Example Food Bank', '01-2345678', '', '', '', '', '', '', '', '99', '', '', '', '', '', '', '', '', '', 'yes',
    ]);
    assert.equal(yearMonth('2023'), '2023');
  });

  check('a name, street or city that is a formula cannot run in the Charities file', () => {
    const parsed = parseCsv(orgsCsv([org({ name: '=1+2', street: '+SUM(A1)', city: '-3', in_care_of: '@x' })]).slice(1));
    for (const i of [0, 2, 3, 6]) assert.equal(parsed[1][i][0], "'", `column ${i}: ${parsed[1][i]}`);
  });

  check('with a charity chosen the Charities file has an In ledger column', () => {
    const parsed = parseCsv(orgsCsv([org({ ein: '111111111' }), org({ ein: '222222222' })], {
      inLedger: (ein) => ein === '111111111',
    }).slice(1));
    assert.equal(parsed[0].at(-1), 'In ledger');
    assert.deepEqual(parsed.slice(1).map((r) => r.at(-1)), ['yes', 'no']);
    assert.equal(orgsCsvName(new Date(2026, 11, 11)), 'charities-2026-12-11.csv');
  });

  // A made-up search of `n` organizations, sorted, served a page at a time
  // after a cursor, as search_bmf does. It records what it was asked.
  const fakeSearch = (n) => {
    const list = Array.from({ length: n }, (_, i) => org({ ein: String(100000000 + i), name: `Org ${i}` }));
    const asked = [];
    const fetchPage = async (after, limit) => {
      asked.push({ after, limit });
      const from = after == null ? 0 : list.findIndex((o) => o.ein === after) + 1;
      return { total: n, rows: list.slice(from, from + limit) };
    };
    return { list, asked, fetchPage };
  };
  const byEin = (o) => o.ein;

  await checkAsync('the Charities file gathers page after page, each after the last row of the one before', async () => {
    const s = fakeSearch(4500);
    const progress = [];
    const { rows, total } = await gatherPages(s.fetchPage, byEin, byEin, {
      pageSize: 2000, cap: 10000, onProgress: (got, of) => progress.push([got, of]),
    });
    assert.equal(total, 4500);
    assert.deepEqual(rows.map(byEin), s.list.map(byEin));
    assert.deepEqual(s.asked, [
      { after: null, limit: 2000 },
      { after: '100001999', limit: 2000 },
      { after: '100003999', limit: 2000 },
    ]);
    assert.deepEqual(progress, [[2000, 4500], [4000, 4500], [4500, 4500]]);
  });

  await checkAsync('it stops at the cap and never asks for more than the cap', async () => {
    const s = fakeSearch(12345);
    const { rows, total } = await gatherPages(s.fetchPage, byEin, byEin, { pageSize: 2000, cap: 5000 });
    assert.equal(total, 12345);
    assert.equal(rows.length, 5000);
    assert.deepEqual(s.asked.map((a) => a.limit), [2000, 2000, 1000]);
    assert.deepEqual(rows.map(byEin), s.list.slice(0, 5000).map(byEin));
  });

  await checkAsync('a list that ends exactly on a page asks once more, gets nothing, and stops', async () => {
    const s = fakeSearch(4000);
    const { rows } = await gatherPages(s.fetchPage, byEin, byEin, { pageSize: 2000, cap: 10000 });
    assert.equal(rows.length, 4000);
    assert.equal(s.asked.length, 3);
  });

  await checkAsync('a search that keeps handing back the same rows is stopped, with no row twice', async () => {
    let calls = 0;
    const same = Array.from({ length: 3 }, (_, i) => org({ ein: String(900000000 + i) }));
    const { rows } = await gatherPages(async () => { calls++; return { total: 99, rows: same }; }, byEin, byEin, {
      pageSize: 3, cap: 50,
    });
    assert.equal(rows.length, 3);
    assert.equal(calls, 2);
  });

  await checkAsync('a page that fails stops the gathering and the failure is passed on, not a short file', async () => {
    let calls = 0;
    const failing = async (after, limit) => {
      calls++;
      if (calls === 2) throw new Error('search did not answer');
      return { total: 5000, rows: Array.from({ length: limit }, (_, i) => org({ ein: String(calls * 1e6 + i) })) };
    };
    await assert.rejects(gatherPages(failing, byEin, byEin, { pageSize: 2000, cap: 10000 }), /did not answer/);
    assert.equal(calls, 2);
  });

  check('one file holds up to ten thousand, gathered two thousand at a time', () => {
    assert.equal(ORGS_EXPORT_CAP, 10000);
    assert.equal(ORGS_EXPORT_PAGE, 2000);
  });

  console.log(`\n${checks} checks passed.`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
