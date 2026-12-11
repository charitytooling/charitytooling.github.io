// The DAF Metrics page's list, taken away as a file or read a page at a time.
//
// The file is built here, in the browser, from the rows the page has already
// loaded and filtered: it holds what the page shows a signed-in person and
// nothing else, and nothing is sent anywhere to make it. Kept free of React
// so it can be checked on its own:
//
//   node scripts/metrics-list-check.mjs

import type { DafMetricRow } from '@/state/orgs';

export type CsvCell = string | number | boolean | null | undefined;

// A spreadsheet runs a cell that starts with =, +, - or @ as a formula, and a
// sponsor's name is text from outside. So text that starts with one of those
// (or with a tab or a line break, which some spreadsheets strip before they
// look) gets a leading apostrophe, which a spreadsheet reads as "this is
// text". Numbers are written as numbers: a negative net flow has to stay one.
const RUNS_AS_FORMULA = /^[\s]*[=+\-@]|^[\t\r\n]/;

export function csvCell(v: CsvCell): string {
  if (v == null) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  let s = v;
  if (RUNS_AS_FORMULA.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

// One header row, then the rows. Lines end the way spreadsheets expect, and
// the file opens with the mark that tells Excel it is UTF-8, so an accented
// name is not garbled.
export function toCsv(header: readonly string[], rows: readonly (readonly CsvCell[])[]): string {
  const lines = [header, ...rows].map((r) => r.map(csvCell).join(','));
  return `﻿${lines.join('\r\n')}\r\n`;
}

// "12-3456789". A bare nine-digit number loses its leading zero in a
// spreadsheet; with the IRS's dash it stays text.
export function einDashed(ein: string): string {
  const d = ein.replace(/\D/g, '');
  if (!d) return ein;
  const nine = d.padStart(9, '0').slice(-9);
  return `${nine.slice(0, 2)}-${nine.slice(2)}`;
}

const round = (v: number | null | undefined, places: number): number | null => {
  if (v == null || !Number.isFinite(v)) return null;
  const f = 10 ** places;
  return Math.round(v * f) / f;
};

export interface MetricsCsvOptions {
  // The category letter's name, e.g. T -> "Philanthropy, Voluntarism…".
  categoryLabel: (major: string) => string;
  // Whether a sponsor is in the charity's ledger. Left out when no charity is
  // chosen, and the file then has no "In ledger" column.
  inLedger?: (ein: string) => boolean;
  // Whether the data carries the sponsors' statuses. Where it does, the page
  // shows them and the file has the two columns; where it does not, neither.
  status?: boolean;
}

// Every filtered row, in the order the table has them, not only the page on
// screen. The columns are the ones the table and the sponsor's window show.
export function metricsCsv(rows: readonly DafMetricRow[], opts: MetricsCsvOptions): string {
  const header = [
    'Sponsor',
    'EIN',
    'Year',
    'State',
    'Type',
    'Subtype',
    'Category',
    'EOY assets',
    'Accounts',
    'Contributions',
    'Grants',
    'Payout %',
    'Payout uses EOY assets only',
    'Avg grant',
    'Net flow',
    'Velocity',
  ];
  if (opts.status) header.push('Operating status', 'Vetted status');
  if (opts.inLedger) header.push('In ledger');

  const body = rows.map((r) => {
    const label = r.ntee_major ? opts.categoryLabel(r.ntee_major) : '';
    const cells: CsvCell[] = [
      r.name ?? '',
      einDashed(r.ein),
      r.year,
      r.state ?? '',
      r.type ?? '',
      r.subtype ?? '',
      r.ntee_major ? (label ? `${r.ntee_major} · ${label}` : r.ntee_major) : '',
      round(r.eoy_assets, 2),
      r.accounts,
      round(r.contributions, 2),
      round(r.grants, 2),
      round(r.payout_pct, 2),
      r.payout_pct == null ? '' : !!r.payout_approx,
      round(r.avg_grant, 2),
      round(r.net_flow, 2),
      round(r.velocity, 4),
    ];
    if (opts.status) cells.push(r.operating_status ?? '', r.vetted_status ?? '');
    if (opts.inLedger) cells.push(opts.inLedger(r.ein));
    return cells;
  });
  return toCsv(header, body);
}

// "daf-metrics-2026-12-11.csv", by the day on the device.
export function metricsCsvName(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `daf-metrics-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.csv`;
}

// -----------------------------------------------------------------------------
// The pager
// -----------------------------------------------------------------------------

export const METRICS_PAGE_SIZE = 100;

export interface Page<T> {
  rows: T[];
  // The page drawn, from 0. A page past the end is pulled back to the last.
  page: number;
  pages: number;
  // "Rows first to last of total", counted from 1; 0 and 0 when there are none.
  first: number;
  last: number;
  total: number;
}

export function pageOf<T>(rows: readonly T[], page: number, size: number = METRICS_PAGE_SIZE): Page<T> {
  const per = Math.max(1, Math.trunc(size) || 1);
  const pages = Math.max(1, Math.ceil(rows.length / per));
  const p = Math.min(Math.max(0, Math.trunc(page) || 0), pages - 1);
  const from = p * per;
  const slice = rows.slice(from, from + per);
  return {
    rows: slice,
    page: p,
    pages,
    first: slice.length ? from + 1 : 0,
    last: from + slice.length,
    total: rows.length,
  };
}
