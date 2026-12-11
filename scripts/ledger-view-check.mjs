// Tries the Ledger's filters and its sort (src/lib/ledgerView.ts) without a
// browser and without a database.
//
//   node scripts/ledger-view-check.mjs
//
// With the stand-in backend running (LEDGER=3000 PORT=4391 node
// scripts/standin-backend.mjs), STANDIN_URL=http://localhost:4391 before the
// line above also asks the stand-in for its ledger, as the page does, and runs
// every filter and sort over what comes back.
//
// It bundles the file as it is and runs it over a made-up ledger of the same
// kind the stand-in backend serves (scripts/standin-backend.mjs): invented
// sponsors with revenue from nothing to billions. Every name, phone and figure
// in here is made up.
//
// It proves the rules: which sponsors a filter keeps, the order a sort gives,
// the words for a revenue range, the chips. It cannot prove how the page draws
// them: the slider's handles, the menu and the panel want a look in a browser.

import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = mkdtempSync(join(tmpdir(), 'ledger-view-check-'));
const file = join(out, 'ledgerView.mjs');
await build({
  stdin: {
    contents: "export * from '@/lib/ledgerView'; export { assetRevenueTier } from '@/lib/bmfLookups';",
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: file,
  logLevel: 'silent',
  alias: { '@': join(root, 'src') },
});
const lv = await import(pathToFileURL(file).href);
rmSync(out, { recursive: true, force: true });

// --- The stand-in backend's ledger, when it is running ---------------------------

if (process.env.STANDIN_URL) {
  const base = process.env.STANDIN_URL.replace(/\/$/, '');
  if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) throw new Error('STANDIN_URL is for the stand-in on this Mac only');
  const charity = '00000000-0000-4000-8000-0000000000c1';
  const res = await fetch(`${base}/rest/v1/customers?select=*%2Ccustomer_contacts(*)&charity_id=eq.${charity}&archived_at=is.null`);
  const list = await res.json();
  assert.ok(Array.isArray(list) && list.length > 0, 'the stand-in has a ledger: start it with LEDGER=3000');
  const standRows = lv.toLedgerRows(list);
  const base0 = { search: '', followUpDue: new Map(), matchesLock: null, nowMs: Date.now(), startOfTodayMs: new Date().setHours(0, 0, 0, 0) };
  const count = (filters) => lv.filterLedgerRows(standRows, { ...base0, filters: { ...lv.NO_FILTERS, ...filters } }).length;
  console.log(`the stand-in's ledger: ${list.length.toLocaleString()} sponsors`);
  const lines = [
    ['$1m to $50m', count({ revenueMin: 1_000_000, revenueMax: 50_000_000 })],
    ['Up to $10k', count({ revenueMax: 10_000 })],
    ['$1b and over', count({ revenueMin: 1_000_000_000 })],
    ...lv.RATIO_OPTIONS.map((o) => [o.label, count({ ratio: [o.value] })]),
    ...lv.CONTACT_OPTIONS.slice(1).map((o) => [o.chip, count({ contact: o.value })]),
    ...lv.REACH_OPTIONS.slice(1).map((o) => [o.chip, count({ reach: o.value })]),
    ...lv.stateCounts(list).slice(0, 3).map((s) => [`${s.state} (the panel says ${s.count})`, count({ states: [s.state] })]),
  ];
  for (const [label, n] of lines) {
    console.log(`  ${String(n).padStart(6)}  ${label}`);
    assert.ok(n > 0 && n < list.length, `${label}: some of the stand-in's ledger, not all or none`);
  }
  assert.equal(count({ contact: 'never' }) + count({ contact: 'contacted' }), list.length);
  for (const s of lv.LEDGER_SORTS) {
    const got = lv.sortLedgerRows(standRows, s.value);
    assert.equal(got.length, list.length);
    const first = got[0];
    const tier = lv.assetRevenueTier(first.customer.filing_revenue, first.customer.filing_assets);
    console.log(`  ${s.label}: first is ${first.customer.display_name}, ${first.revenue == null ? 'no revenue' : lv.revenueStopWords(first.revenue)}, ${tier?.caption ?? 'no ratio'}, ${first.customer.last_contacted_at?.slice(0, 10) ?? 'never contacted'}`);
  }
  assert.deepEqual(lv.sortLedgerRows(standRows, 'name').map((r) => r.customer.id), list.map((c) => c.id), 'Name, A to Z is the order the stand-in sends');
}

// --- A made-up ledger ----------------------------------------------------------

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const A = ['Maple', 'Cedar', 'Harbor', 'Prairie', 'Granite', 'Willow', 'Juniper', 'Copper'];
const B = ['Hollow', 'Ridge', 'Crossing', 'Valley', 'Point', 'Grove'];
const C = ['Community Fund', 'Foundation', 'Food Pantry', 'Arts Council', 'Housing Trust'];
const STATES = ['TX', 'TX', 'TX', 'CA', 'CA', 'NY', 'FL', 'IL', 'OH', 'WA', 'GA', 'CO', 'MN', 'PA', 'AZ', 'VT'];
const DAY = 86_400_000;
const NOW = Date.parse('2026-12-11T15:00:00Z');
const START_OF_TODAY = Date.parse('2026-12-11T06:00:00Z');

function madeUpLedger(n, seed = 18) {
  const rand = rng(seed);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const list = [];
  for (let i = 0; i < n; i++) {
    const id = `sponsor-${String(i).padStart(5, '0')}`;
    const contacted = rand() < 0.45 ? null : new Date(NOW - Math.floor(rand() * 700) * DAY).toISOString();
    list.push({
      id,
      display_name: `${pick(A)} ${pick(B)} ${pick(C)} ${String(i).padStart(5, '0')}`.toUpperCase(),
      website: null,
      city: 'FAIRVIEW',
      state: rand() < 0.03 ? null : pick(STATES),
      ein: String(100000000 + i * 7 + 3),
      tags: i % 5 === 0 ? ['made-up'] : i % 7 === 0 ? ['second tag'] : [],
      fit: i % 11 === 0 ? 'fit' : i % 13 === 0 ? 'not_fit' : null,
      fit_note: null,
      filing_revenue: rand() < 0.08 ? null : Math.floor(Math.pow(rand(), 6) * 4e9),
      filing_assets: rand() < 0.08 ? null : Math.floor(Math.pow(rand(), 5) * 9e9),
      filing_phone: i % 10 === 0 ? `(555) 01${String(i % 100).padStart(2, '0')}-7700` : null,
      website_phone: null,
      last_contacted_at: contacted,
      archived_at: null,
      created_at: new Date(Date.parse('2026-01-01T00:00:00Z') + i * 60_000).toISOString(),
      customer_contacts:
        i % 3 === 0
          ? [{ first_name: 'Made', last_name: `Up ${i}`, title: null, email: i % 6 === 0 ? `person${i}@standin.test` : null, phone: i % 9 === 0 ? `555-01${String(i % 100).padStart(2, '0')}` : null, note: null }]
          : [],
    });
  }
  // The Ledger asks for its sponsors by name.
  list.sort((a, b) => a.display_name.localeCompare(b.display_name));
  return list;
}

const customers = madeUpLedger(3000);
const rows = lv.toLedgerRows(customers);
// One sponsor in four has an open follow-up, some of them overdue.
const followUpDue = new Map();
for (const [i, c] of customers.entries()) {
  if (i % 4 === 0) followUpDue.set(c.id, START_OF_TODAY + ((i % 40) - 10) * DAY);
}

const ctx = (filters = {}, search = '', more = {}) => ({
  filters: { ...lv.NO_FILTERS, ...filters },
  search,
  followUpDue,
  matchesLock: null,
  nowMs: NOW,
  startOfTodayMs: START_OF_TODAY,
  ...more,
});
const keep = (filters, search, more) => lv.filterLedgerRows(rows, ctx(filters, search, more));
const ids = (list) => list.map((r) => r.customer.id);
let checks = 0;
const ok = (cond, msg) => {
  assert.ok(cond, msg);
  checks++;
};
const same = (a, b, msg) => {
  assert.deepEqual(a, b, msg);
  checks++;
};

// --- With nothing on, nothing is lost and nothing moves -------------------------

same(ids(keep()), customers.map((c) => c.id), 'no filter keeps every sponsor in the order loaded');
same(ids(lv.sortLedgerRows(rows, 'name')), customers.map((c) => c.id), 'Name, A to Z is the order loaded');

// --- The revenue range ---------------------------------------------------------

same(lv.REVENUE_STOPS.length, 19);
same(lv.REVENUE_STOPS[0], 10_000);
same(lv.REVENUE_STOPS.at(-1), 10_000_000_000);
ok(lv.REVENUE_STOPS.every((v, i, a) => i === 0 || v > a[i - 1]), 'the stops climb');
ok(lv.REVENUE_STOPS.every((v) => Number.isInteger(v)), 'the stops are whole dollars');
same(lv.revenuePlace(null, 'min'), 0);
same(lv.revenuePlace(null, 'max'), lv.REVENUE_LAST_PLACE);
same(lv.revenueAtPlace(0), null);
same(lv.revenueAtPlace(lv.REVENUE_LAST_PLACE), null);
for (const [i, stop] of lv.REVENUE_STOPS.entries()) {
  same(lv.revenuePlace(stop, 'min'), i + 1, 'a stop has its own place');
  same(lv.revenueAtPlace(i + 1), stop, 'and the place gives the stop back');
}
same(lv.REVENUE_STOPS.map(lv.revenueStopWords).join(' '), '$10k $25k $50k $100k $250k $500k $1m $2.5m $5m $10m $25m $50m $100m $250m $500m $1b $2.5b $5b $10b');
same(lv.revenueRangeWords(null, null), 'Any revenue');
same(lv.revenueRangeWords(1_000_000, 50_000_000), '$1m to $50m');
same(lv.revenueRangeWords(2_500_000, null), '$2.5m and over');
same(lv.revenueRangeWords(null, 250_000), 'Up to $250k');
same(lv.revenueRangeWords(10_000, 10_000_000_000), '$10k to $10b');

{
  const got = keep({ revenueMin: 1_000_000, revenueMax: 50_000_000 });
  const want = customers.filter((c) => c.filing_revenue != null && c.filing_revenue >= 1_000_000 && c.filing_revenue <= 50_000_000);
  same(ids(got), want.map((c) => c.id), '$1m to $50m keeps the sponsors in it and no other');
  ok(got.length > 0 && got.length < customers.length, 'and it is some of the ledger, not all or none');
  const noFigure = customers.filter((c) => c.filing_revenue == null).length;
  ok(noFigure > 0, 'the made-up ledger has sponsors with no revenue on file');
  ok(got.every((r) => r.revenue != null), 'a sponsor with no revenue on file is left out of a range');
  const under = keep({ revenueMax: 10_000 });
  const over = keep({ revenueMin: 10_000 });
  const exactly = customers.filter((c) => c.filing_revenue === 10_000).length;
  same(under.length + over.length - exactly + noFigure, customers.length, 'up to $10k and $10k and over cover every sponsor with a figure');
}

// --- The ratio's class ---------------------------------------------------------

{
  let total = 0;
  for (const o of lv.RATIO_OPTIONS) {
    const got = keep({ ratio: [o.value] });
    total += got.length;
    ok(got.length > 0, `some sponsors are ${o.value}`);
    for (const r of got) {
      const tier = lv.assetRevenueTier(r.customer.filing_revenue, r.customer.filing_assets);
      ok(tier.caption.endsWith(o.value), `a sponsor kept as ${o.value} reads "${tier.caption}" on its row`);
    }
  }
  const classed = customers.filter((c) => {
    const t = lv.assetRevenueTier(c.filing_revenue, c.filing_assets);
    return t && t.kind !== 'assets-only';
  }).length;
  same(total, classed, 'the four classes share out every sponsor that has a class');
  const two = keep({ ratio: ['endowed', 'lean'] });
  same(two.length, keep({ ratio: ['endowed'] }).length + keep({ ratio: ['lean'] }).length, 'two classes are either one');
}

// --- Last contact --------------------------------------------------------------

{
  const never = keep({ contact: 'never' });
  const contacted = keep({ contact: 'contacted' });
  same(never.length + contacted.length, customers.length, 'never and contacted are the whole ledger');
  ok(never.every((r) => r.customer.last_contacted_at == null));
  const recent = keep({ contact: 'recent30' });
  const over90 = keep({ contact: 'over90' });
  const over180 = keep({ contact: 'over180' });
  const over365 = keep({ contact: 'over365' });
  ok(recent.length > 0 && over90.length > 0 && over365.length > 0, 'each age has sponsors');
  ok(recent.every((r) => NOW - r.contactedMs <= 30 * DAY));
  ok(over90.every((r) => r.contactedMs != null && NOW - r.contactedMs > 90 * DAY), 'over 90 days ago is contacted, and long ago');
  ok(over365.length < over180.length && over180.length < over90.length && over90.length < contacted.length, 'the longer ago, the fewer');
  const recentIds = new Set(ids(recent));
  ok(over90.every((r) => !recentIds.has(r.customer.id)), 'nobody is both recent and long ago');
}

// --- Follow-up -----------------------------------------------------------------

{
  const open = keep({ followUp: 'open' });
  const none = keep({ followUp: 'none' });
  const overdue = keep({ followUp: 'overdue' });
  same(open.length, followUpDue.size);
  same(open.length + none.length, customers.length);
  ok(overdue.length > 0 && overdue.length < open.length, 'some open follow-ups are overdue, not all');
  ok(overdue.every((r) => followUpDue.get(r.customer.id) < START_OF_TODAY));
  // What the old "Contacted, no next date" chip showed is now two filters.
  const quiet = keep({ contact: 'contacted', followUp: 'none' });
  same(
    ids(quiet),
    customers.filter((c) => c.last_contacted_at != null && !followUpDue.has(c.id)).map((c) => c.id),
    'contacted with none open is the old "Contacted, no next date"',
  );
  // While the follow-ups are still loading nobody is known to have one.
  same(keep({ followUp: 'open' }, '', { followUpDue: undefined }).length, 0);
}

// --- Phone and email -----------------------------------------------------------

{
  const phone = keep({ reach: 'phone' });
  const email = keep({ reach: 'email' });
  const neither = keep({ reach: 'neither' });
  ok(phone.length > 0 && email.length > 0 && neither.length > 0);
  ok(phone.every((r) => r.customer.filing_phone || r.customer.customer_contacts.some((p) => p.phone)), 'a phone on the filing or on a person counts');
  ok(email.every((r) => r.customer.customer_contacts.some((p) => p.email)));
  ok(neither.every((r) => !r.hasPhone && !r.hasEmail));
  const both = new Set([...ids(phone), ...ids(email)]);
  same(both.size + neither.length, customers.length);
}

// --- Tags, state, fit, and filters together ------------------------------------

{
  same(keep({ tags: ['made-up'] }).length, customers.filter((c) => c.tags.includes('made-up')).length);
  same(keep({ tags: ['made-up', 'second tag'] }).length, customers.filter((c) => c.tags.length > 0).length, 'two tags are either one');
  same(keep({ states: ['TX'] }).length, customers.filter((c) => c.state === 'TX').length);
  same(keep({ fit: ['none'] }).length, customers.filter((c) => c.fit == null).length);
  const got = keep({ states: ['TX', 'CA'], revenueMin: 100_000, ratio: ['endowed'], contact: 'never' });
  const want = customers.filter((c) => {
    const t = lv.assetRevenueTier(c.filing_revenue, c.filing_assets);
    return (c.state === 'TX' || c.state === 'CA') && c.filing_revenue >= 100_000 && t?.kind === 'endowed' && c.last_contacted_at == null;
  });
  same(ids(got), want.map((c) => c.id), 'filters of different kinds must all hold');
  ok(got.length > 0);

  // The Account man filter is asked of the page, and left out without it.
  const mine = new Set(customers.slice(0, 25).map((c) => c.id));
  const matchesLock = (c, lock) => (lock === 'mine' ? mine.has(c.id) : !mine.has(c.id));
  same(keep({ lock: 'mine' }, '', { matchesLock }).length, 25);
  same(keep({ lock: 'mine' }).length, customers.length, 'with no approaches in the database the filter does nothing');
}

// --- The search box ------------------------------------------------------------

{
  const one = customers[1234];
  same(ids(keep({}, one.display_name.toLowerCase())), [one.id], 'a whole name finds its sponsor');
  same(ids(keep({}, `  ${one.ein} `)), [one.id], 'so does its EIN, with spaces round it');
  const withPhone = customers.find((c) => c.filing_phone);
  const digits = withPhone.filing_phone.replace(/\D/g, '');
  ok(ids(keep({}, digits)).includes(withPhone.id), 'a phone typed as digits finds "(555) 0100-7700"');
  ok(ids(keep({}, `${digits.slice(0, 3)}-${digits.slice(3, 7)}`)).includes(withPhone.id), 'and typed with a dash');
  ok(ids(keep({}, withPhone.filing_phone)).includes(withPhone.id), 'and typed as written');
  same(keep({}, 'no sponsor is called this').length, 0);
  const narrowed = keep({ states: ['TX'] }, 'foundation');
  ok(narrowed.length > 0 && narrowed.every((r) => r.customer.state === 'TX' && r.customer.display_name.includes('FOUNDATION')), 'the search and the filters hold together');
}

// --- The sorts -----------------------------------------------------------------

const sorted = (sort) => lv.sortLedgerRows(rows, sort, followUpDue);
for (const s of lv.LEDGER_SORTS) {
  const got = sorted(s.value);
  same(got.length, rows.length, `${s.label} loses nobody`);
  same(new Set(ids(got)).size, rows.length, `${s.label} repeats nobody`);
  ok(lv.isLedgerSort(s.value));
  ok(s.short.length <= 8, `"${s.short}" fits on the button at phone width`);
}
ok(!lv.isLedgerSort('made up') && !lv.isLedgerSort(null), 'a sort the page does not know is not one');
same(lv.sortLabel('revenue_high').label, 'Revenue, highest first');

// With figures first, in order, then the ones without, by name.
function checkNumberSort(sort, value, dir) {
  const got = sorted(sort);
  const firstBlank = got.findIndex((r) => value(r) == null);
  const withValue = firstBlank < 0 ? got : got.slice(0, firstBlank);
  const blank = firstBlank < 0 ? [] : got.slice(firstBlank);
  ok(withValue.length > 0, `${sort}: some sponsors have the figure`);
  ok(blank.every((r) => value(r) == null), `${sort}: sponsors without the figure come last, together`);
  ok(blank.every((r, i) => i === 0 || r.place > blank[i - 1].place), `${sort}: and they stay in name order`);
  for (let i = 1; i < withValue.length; i++) {
    const a = value(withValue[i - 1]);
    const b = value(withValue[i]);
    assert.ok(dir > 0 ? a <= b : a >= b, `${sort}: out of order at ${i}`);
    if (a === b) assert.ok(withValue[i - 1].place < withValue[i].place, `${sort}: a tie is not in name order at ${i}`);
  }
  checks++;
  return { withValue, blank };
}
checkNumberSort('revenue_high', (r) => r.revenue, -1);
checkNumberSort('revenue_low', (r) => r.revenue, 1);
checkNumberSort('ratio_high', (r) => r.ratio, -1);
checkNumberSort('contact_oldest', (r) => r.contactedMs, 1);
checkNumberSort('contact_newest', (r) => r.contactedMs, -1);
{
  const { withValue } = checkNumberSort('due_soonest', (r) => followUpDue.get(r.customer.id) ?? null, 1);
  same(withValue.length, followUpDue.size);
  ok(followUpDue.get(withValue[0].customer.id) < START_OF_TODAY, 'the most overdue follow-up is first');
}
{
  const got = sorted('never_first');
  const firstContacted = got.findIndex((r) => r.contactedMs != null);
  ok(firstContacted > 0, 'never contacted come first');
  ok(got.slice(firstContacted).every((r) => r.contactedMs != null), 'and nobody never contacted is after them');
  ok(got.slice(0, firstContacted).every((r, i, a) => i === 0 || r.place > a[i - 1].place), 'never contacted are in name order');
  ok(got.slice(firstContacted).every((r, i, a) => i === 0 || r.contactedMs >= a[i - 1].contactedMs), 'then the longest since contact');
}
{
  const got = sorted('newest_added');
  ok(got.every((r, i) => i === 0 || r.addedMs <= got[i - 1].addedMs), 'newest added first');
}
{
  // A sort over a filtered list is the same sponsors, and does not change the
  // list it was given.
  const some = keep({ states: ['TX'] });
  const before = ids(some);
  const got = lv.sortLedgerRows(some, 'revenue_high', followUpDue);
  same(ids(some), before, 'the list handed to the sort is left as it was');
  same([...ids(got)].sort(), [...before].sort());
}

// --- The chips -----------------------------------------------------------------

{
  same(lv.activeFilterChips(lv.NO_FILTERS, { hasApproaches: true }), []);
  const f = {
    ...lv.NO_FILTERS,
    tags: ['made-up'],
    states: ['TX', 'CA'],
    fit: ['none'],
    revenueMin: 1_000_000,
    revenueMax: 50_000_000,
    ratio: ['endowed'],
    contact: 'over90',
    followUp: 'overdue',
    reach: 'phone',
    lock: 'mine',
  };
  const chips = lv.activeFilterChips(f, { hasApproaches: true });
  same(chips.map((c) => c.label), [
    'made-up',
    'TX',
    'CA',
    '$1m to $50m',
    'Endowed',
    'Not judged',
    'Last contact over 90 days ago',
    'Overdue follow-up',
    'Has a phone',
    'Account man: me',
  ]);
  same(new Set(chips.map((c) => c.key)).size, chips.length, 'each chip has its own key');
  same(lv.activeFilterChips(f, { hasApproaches: false }).length, chips.length - 1, 'no Account man chip without approaches');
  // Taking one chip off leaves the others, and taking them all off leaves none.
  const less = chips[1].remove(f);
  same(less.states, ['CA']);
  same(lv.activeFilterChips(less, { hasApproaches: true }).length, chips.length - 1);
  same(chips.reduce((x, c) => c.remove(x), f), lv.NO_FILTERS, 'every chip taken off is no filters');
  same(f.states, ['TX', 'CA'], 'taking a chip off does not change the filters it was given');
}

// --- The states, most sponsors first --------------------------------------------

{
  const counts = lv.stateCounts(customers);
  same(counts[0].state, 'TX');
  ok(counts.every((s, i) => i === 0 || s.count <= counts[i - 1].count));
  same(counts.reduce((n, s) => n + s.count, 0), customers.filter((c) => c.state).length);
}

// --- Fast enough for a big ledger -----------------------------------------------

{
  const big = madeUpLedger(10_000, 7);
  let t = performance.now();
  const bigRows = lv.toLedgerRows(big);
  const prep = performance.now() - t;
  t = performance.now();
  let n = 0;
  for (const s of lv.LEDGER_SORTS) {
    const kept = lv.filterLedgerRows(bigRows, ctx({ revenueMin: 100_000, contact: 'contacted' }, 'fund'));
    n += lv.sortLedgerRows(kept, s.value, followUpDue).length;
  }
  const each = (performance.now() - t) / lv.LEDGER_SORTS.length;
  ok(n > 0);
  ok(each < 250, `a filter, a search and a sort over 10,000 sponsors took ${each.toFixed(1)} ms`);
  console.log(`10,000 sponsors: ${prep.toFixed(1)} ms to read them once, ${each.toFixed(1)} ms for a filter, a search and a sort`);
}

// --- The panel, the chips and the Sort button, as the page would write them ------

// Drawn to text, not to a screen: this shows the pieces draw without an error
// and say the right words. It does not show where anything lands.
{
  const out2 = mkdtempSync(join(tmpdir(), 'ledger-view-check-'));
  const file2 = join(out2, 'draw.mjs');
  await build({
    stdin: {
      contents: `
        import { createElement } from 'react';
        import { renderToStaticMarkup } from 'react-dom/server';
        import { FilterPanel, ActiveFilterChips } from '@/routes/ledger/FilterPanel';
        import { SortMenu } from '@/routes/ledger/SortMenu';
        export const draw = (which, props) =>
          renderToStaticMarkup(createElement({ FilterPanel, ActiveFilterChips, SortMenu }[which], props));
      `,
      resolveDir: root,
      loader: 'ts',
    },
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: file2,
    logLevel: 'silent',
    jsx: 'automatic',
    alias: { '@': join(root, 'src') },
    banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  });
  const { draw } = await import(pathToFileURL(file2).href);
  rmSync(out2, { recursive: true, force: true });
  const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const nothing = () => {};

  const states = lv.stateCounts(customers);
  // The state with the fewest sponsors: it has no chip until it is chosen.
  const last = states.at(-1).state;
  const second = states[1].state;
  const filters = { ...lv.NO_FILTERS, states: ['TX', last], revenueMin: 1_000_000, revenueMax: 50_000_000, contact: 'never' };
  const chips = lv.activeFilterChips(filters, { hasApproaches: false });
  const panel = draw('FilterPanel', {
    filters,
    onChange: nothing,
    tagOptions: ['made-up', 'second tag'],
    states,
    canFilterFit: true,
    hasApproaches: true,
    activeCount: chips.length,
    shownCount: 39,
    onClear: nothing,
    onDone: nothing,
  });
  const words = text(panel);
  for (const w of ['Tags', 'State, most sponsors first', 'Revenue $1m to $50m', 'Any revenue', 'Assets to revenue', 'Endowed', 'Lean', 'Fit', 'Not judged', 'Last contact', 'Over 90 days ago', 'Follow-up', 'Overdue', 'Phone and email', 'No phone or email', 'Account man', 'Clear all filters', 'Show 39']) {
    ok(words.includes(w), `the panel says "${w}"`);
  }
  same((panel.match(/type="range"/g) ?? []).length, 2, 'the revenue range has two handles');
  ok(panel.includes('aria-label="Lowest revenue"') && panel.includes('aria-valuetext="$1m"'), 'the lower handle says its value in dollars');
  ok(panel.includes('aria-label="Highest revenue"') && panel.includes('aria-valuetext="$50m"'));
  ok(panel.includes(`max="${lv.REVENUE_LAST_PLACE}"`));
  // Eight states have a chip, the rest are in the picker, and a state chosen
  // from the picker has a chip of its own.
  same((panel.match(/<option /g) ?? []).length, states.length - 8 - 1 + 1, 'the picker holds the other states and its own first line');
  ok(new RegExp(`aria-pressed="true"[^>]*>${last} `).test(panel), 'a state chosen from the picker shows as a chip that is on');
  ok(!new RegExp(`<option[^>]*value="${last}"`).test(panel), 'and is no longer in the picker');
  ok(/aria-pressed="true"[^>]*>TX /.test(panel) && new RegExp(`aria-pressed="false"[^>]*>${second} `).test(panel));

  const few = draw('FilterPanel', {
    filters: lv.NO_FILTERS,
    onChange: nothing,
    tagOptions: [],
    states: states.slice(0, 5),
    canFilterFit: false,
    hasApproaches: false,
    activeCount: 0,
    shownCount: 3000,
    onClear: nothing,
    onDone: nothing,
  });
  ok(!few.includes('<select'), 'a ledger in five states has five chips and no picker');
  ok(text(few).includes('Revenue any') && text(few).includes('Show 3,000'));
  ok(!text(few).includes('Tags') && !text(few).includes('Account man') && !text(few).includes('Clear all filters'));

  const row = draw('ActiveFilterChips', { chips, onRemove: nothing, onClear: nothing });
  for (const c of chips) ok(row.includes(`aria-label="Remove filter: ${c.label}"`), `a chip to take "${c.label}" off`);
  ok(text(row).includes('Clear all'));
  same(draw('ActiveFilterChips', { chips: [], onRemove: nothing, onClear: nothing }), '', 'no filters, no row');

  const button = draw('SortMenu', { value: 'revenue_high', onChange: nothing });
  ok(button.includes('aria-label="Sort: Revenue, highest first"') && text(button).includes('Rev high'), 'the Sort button says which sort is on');
  ok(button.includes('aria-expanded="false"') && !button.includes('role="menu"'), 'and its menu starts closed');
}

console.log(`ledger-view-check: ${checks} checks passed`);
