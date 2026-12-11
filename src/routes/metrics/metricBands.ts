import { compactMoney } from '@/lib/format';
import { hiddenByStatus } from '@/lib/sponsorFlags';
import type { DafMetricRow } from '@/state/orgs';

export const fmtPct = (v: number | null | undefined) => (v == null ? '—' : `${v.toFixed(1)}%`);
export const fmtRatio = (v: number | null | undefined) => (v == null ? '—' : v.toFixed(2));
export const fmtMoney = (v: number | null | undefined) => (v == null ? '—' : compactMoney(v));
export const fmtInt = (v: number | null | undefined) => (v == null ? '—' : v.toLocaleString());

// Color bands lifted from daftooling's metrics page (payoutClass etc.). The
// numbers live here once: the cells are coloured from them and the page's
// "How these are worked out" table is written from them, so the two agree.
const MUTED = 'text-ink-400 dark:text-ink-500';
const RED = 'text-red-600 dark:text-red-400';
const AMBER = 'text-amber-600 dark:text-amber-400';
const GREEN = 'text-emerald-600 dark:text-emerald-400';

// Under `low` is red, under `mid` amber, under `high` plain, the rest green.
export const PAYOUT_BANDS = { low: 5, mid: 10, high: 20 } as const;
export const AVG_GRANT_BANDS = { low: 1000, mid: 5000, high: 25000 } as const;
export const VELOCITY_BANDS = { low: 0.1, mid: 0.2, high: 0.6 } as const;
// A net flow smaller than this, either way, is drawn grey.
export const NET_FLOW_QUIET = 1e5;

type Bands = { low: number; mid: number; high: number };
function bandClass(v: number | null | undefined, b: Bands): string {
  if (v == null) return MUTED;
  if (v < b.low) return RED;
  if (v < b.mid) return AMBER;
  if (v < b.high) return '';
  return GREEN;
}

export const payoutClass = (v: number | null | undefined) => bandClass(v, PAYOUT_BANDS);
export const avgGrantClass = (v: number | null | undefined) => bandClass(v, AVG_GRANT_BANDS);
export const velocityClass = (v: number | null | undefined) => bandClass(v, VELOCITY_BANDS);
const ORANGE = 'text-orange-600 dark:text-orange-400';
const SKY = 'text-sky-600 dark:text-sky-400';
export function netFlowClass(v: number | null | undefined): string {
  if (v == null || Math.abs(v) < NET_FLOW_QUIET) return MUTED;
  return v > 0 ? ORANGE : SKY;
}

// A sponsor already in the ledger has the ledger's green across its row (see
// LEDGER_WASH in InLedgerSwitch.tsx), and these colours are too dim over it:
// green on green most of all. So on such a row each is drawn one step darker
// on the light page and one step lighter on the dark one, as Search does.
const ON_LEDGER_WASH: Record<string, string> = {
  [MUTED]: 'text-ink-600 dark:text-ink-300',
  [RED]: 'text-red-800 dark:text-red-300',
  [AMBER]: 'text-amber-800 dark:text-amber-300',
  [GREEN]: 'text-emerald-800 dark:text-emerald-300',
  [ORANGE]: 'text-orange-800 dark:text-orange-300',
  [SKY]: 'text-sky-800 dark:text-sky-300',
};
export const onLedgerWash = (tone: string): string => ON_LEDGER_WASH[tone] ?? tone;

// The rows of the page's colour table, written from the numbers above.
export const BAND_TONES = { red: RED, amber: AMBER, plain: '', green: GREEN } as const;
function bandRow(label: string, b: Bands, fmt: (n: number) => string) {
  return {
    label,
    red: `under ${fmt(b.low)}`,
    amber: `${fmt(b.low)} to ${fmt(b.mid)}`,
    plain: `${fmt(b.mid)} to ${fmt(b.high)}`,
    green: `${fmt(b.high)} and up`,
  };
}
export const BAND_ROWS = [
  bandRow('Payout', PAYOUT_BANDS, (n) => `${n}%`),
  bandRow('Avg grant', AVG_GRANT_BANDS, (n) => `$${(n / 1000).toLocaleString('en-US')}k`),
  bandRow('Velocity', VELOCITY_BANDS, (n) => n.toFixed(2)),
];

// Where the figures come from. The years and the counts beside it on the page
// are read from the loaded rows; this name changes only with a new dataset.
export const METRICS_SOURCE = 'National Philanthropic Trust 2025 DAF Report';

export interface DatasetSummary {
  sponsors: number;
  rows: number;
  minYear: number | null;
  maxYear: number | null;
}

// What is in the whole dataset, whatever the filters say.
export function datasetSummary(rows: readonly DafMetricRow[]): DatasetSummary {
  const eins = new Set<string>();
  let minYear: number | null = null;
  let maxYear: number | null = null;
  for (const r of rows) {
    eins.add(r.ein);
    if (minYear == null || r.year < minYear) minYear = r.year;
    if (maxYear == null || r.year > maxYear) maxYear = r.year;
  }
  return { sponsors: eins.size, rows: rows.length, minYear, maxYear };
}

export const ASSET_TIERS = [
  { id: 't0', label: '< $10M', min: 0, max: 1e7 },
  { id: 't1', label: '$10M–$100M', min: 1e7, max: 1e8 },
  { id: 't2', label: '$100M–$1B', min: 1e8, max: 1e9 },
  { id: 't3', label: '$1B+', min: 1e9, max: Infinity },
];

export type MetricFilters = {
  q: string;
  // Ticked: one row for each sponsor, its most recent year among `years`.
  latestOnly: boolean;
  // Fiscal years to keep; none chosen keeps every year.
  years: number[];
  types: string[];
  subtypes: string[];
  states: string[];
  nteeMajors: string[];
  assetTiers: string[];
  // Kinds of sponsor to leave out: 'closed', 'unconfirmed' (sponsorFlags.ts).
  hideStatus: string[];
};

export const DEFAULT_METRIC_FILTERS: MetricFilters = {
  q: '',
  latestOnly: true,
  years: [],
  types: [],
  subtypes: [],
  states: [],
  nteeMajors: [],
  assetTiers: [],
  hideStatus: [],
};

// The chip groups in the Filters panel. The search box and the Latest yr tick
// sit above the list, in plain sight, and are not counted among them.
const CHIP_GROUPS = ['years', 'types', 'subtypes', 'states', 'nteeMajors', 'assetTiers', 'hideStatus'] as const;

// How many chip groups have a chip on, for the Filters button: "Filters (2)".
export function activeChipGroups(f: MetricFilters): number {
  return CHIP_GROUPS.filter((k) => f[k].length > 0).length;
}

// Every chip off. What is typed in the box and the Latest yr tick stay as they
// are, as Search's "Clear all filters" keeps the box.
export function clearChipFilters(f: MetricFilters): MetricFilters {
  return { ...DEFAULT_METRIC_FILTERS, q: f.q, latestOnly: f.latestOnly };
}

export function applyMetricFilters(rows: readonly DafMetricRow[], f: MetricFilters): DafMetricRow[] {
  const q = f.q.trim().toLowerCase();
  const tiers = ASSET_TIERS.filter((t) => f.assetTiers.includes(t.id));
  const inYears = (r: DafMetricRow) => f.years.length === 0 || f.years.includes(r.year);

  // Latest yr: each sponsor's most recent year among the years chosen. Worked
  // out here, not read from the view's `is_latest`, which knows only the
  // sponsor's latest year of all: with 2019 to 2021 chosen, a sponsor's row is
  // its 2021, not nothing. The other filters then judge that one row, so an
  // asset tier is the sponsor's size in that year.
  let latest: Map<string, number> | null = null;
  if (f.latestOnly) {
    latest = new Map();
    for (const r of rows) {
      if (!inYears(r)) continue;
      const y = latest.get(r.ein);
      if (y == null || r.year > y) latest.set(r.ein, r.year);
    }
  }

  return rows.filter((r) => {
    if (!inYears(r)) return false;
    if (latest && latest.get(r.ein) !== r.year) return false;
    if (f.types.length && (!r.type || !f.types.includes(r.type))) return false;
    if (f.subtypes.length && (!r.subtype || !f.subtypes.includes(r.subtype))) return false;
    if (f.states.length && (!r.state || !f.states.includes(r.state))) return false;
    if (f.nteeMajors.length && (!r.ntee_major || !f.nteeMajors.includes(r.ntee_major))) return false;
    if (hiddenByStatus(r, f.hideStatus)) return false;
    if (tiers.length) {
      const a = r.eoy_assets ?? 0;
      if (!tiers.some((t) => a >= t.min && a < t.max)) return false;
    }
    if (q && !`${r.name ?? ''} ${r.ein}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

// How many sponsors each category letter holds in the given rows, counting a
// sponsor once however many of its years are there. For the category sheet,
// which is handed the list as every filter but the category leaves it.
export function categoryCounts(rows: readonly DafMetricRow[]): Map<string, number> {
  const seen = new Map<string, Set<string>>();
  for (const r of rows) {
    if (!r.ntee_major) continue;
    let s = seen.get(r.ntee_major);
    if (!s) seen.set(r.ntee_major, (s = new Set()));
    s.add(r.ein);
  }
  return new Map([...seen].map(([k, s]) => [k, s.size]));
}

// The type and subtype in one, for the table's Type column and its sort:
// "National · Donation Processor". Null when the data has neither.
export function typeLabel(r: Pick<DafMetricRow, 'type' | 'subtype'>): string | null {
  const parts = [r.type, r.subtype].filter((p): p is string => !!p && p.trim() !== '');
  return parts.length ? parts.join(' · ') : null;
}

// Each year's change in year-end assets from the year just before, in percent:
// (this year − the year before) ÷ the year before. Null where the year before
// is not in the data or held nothing: a change across a missing year is not a
// year's change, and is left blank rather than passed off as one.
export function assetsChangeByYear(
  series: readonly Pick<DafMetricRow, 'year' | 'eoy_assets'>[],
): Map<number, number | null> {
  const byYear = new Map<number, number | null>();
  for (const r of series) byYear.set(r.year, r.eoy_assets);
  const out = new Map<number, number | null>();
  for (const r of series) {
    const before = byYear.get(r.year - 1);
    out.set(
      r.year,
      before != null && before > 0 && r.eoy_assets != null ? (100 * (r.eoy_assets - before)) / before : null,
    );
  }
  return out;
}

// "+12.3%", "−4.0%" (with a true minus sign), "0.0%", or "—".
export function fmtChange(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—';
  const s = Math.abs(v).toFixed(1);
  if (s === '0.0') return '0.0%';
  return `${v > 0 ? '+' : '−'}${s}%`;
}

// "Jun 30" from "2021-06-30": when a sponsor's fiscal year ends. Empty for a
// date the data does not have or that is not a date.
export function fmtYearEnd(date: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? '');
  if (!m) return '';
  const month = Number(m[2]);
  const day = Number(m[3]);
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (month < 1 || month > 12 || day < 1 || day > 31) return '';
  return `${names[month - 1]} ${day}`;
}

export type MetricStats = {
  sponsors: number;
  totalAccounts: number;
  totalAssets: number;
  totalContributions: number;
  totalGrants: number;
  weightedPayout: number | null;
  weightedAvgGrant: number | null;
  totalNetFlow: number;
  weightedVelocity: number | null;
};

// Asset-weighted aggregates: sum numerators / sum denominators, matching the
// metrics page's renderStats (missing prior assets fall back to EOY).
export function computeMetricStats(rows: readonly DafMetricRow[]): MetricStats {
  let sumGrantsP = 0;
  let sumAvgA = 0;
  let sumGrantsAG = 0;
  let sumAccts = 0;
  let totalNetFlow = 0;
  let totalAssets = 0;
  let totalAccounts = 0;
  let totalContributions = 0;
  let totalGrants = 0;
  let sumThroughput = 0;
  let sumAssetsVel = 0;
  const eins = new Set<string>();

  for (const r of rows) {
    eins.add(r.ein);
    if (r.eoy_assets != null) totalAssets += r.eoy_assets;
    if (r.accounts != null) totalAccounts += r.accounts;
    if (r.contributions != null) totalContributions += r.contributions;
    if (r.grants != null) totalGrants += r.grants;
    if (r.net_flow != null) totalNetFlow += r.net_flow;
    if (r.grants != null && r.eoy_assets != null) {
      const prior = r.prior_assets ?? r.eoy_assets;
      sumGrantsP += r.grants;
      sumAvgA += (prior + r.eoy_assets) / 2;
    }
    if (r.grants != null && r.accounts != null && r.accounts > 0) {
      sumGrantsAG += r.grants;
      sumAccts += r.accounts;
    }
    if (r.eoy_assets != null && r.eoy_assets > 0 && (r.contributions != null || r.grants != null)) {
      sumThroughput += (r.contributions ?? 0) + (r.grants ?? 0);
      sumAssetsVel += r.eoy_assets;
    }
  }

  return {
    sponsors: eins.size,
    totalAccounts,
    totalAssets,
    totalContributions,
    totalGrants,
    weightedPayout: sumAvgA > 0 ? (100 * sumGrantsP) / sumAvgA : null,
    weightedAvgGrant: sumAccts > 0 ? sumGrantsAG / sumAccts : null,
    totalNetFlow,
    weightedVelocity: sumAssetsVel > 0 ? sumThroughput / sumAssetsVel : null,
  };
}
