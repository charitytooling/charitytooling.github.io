// The Charities tab's list, taken away as a file.
//
// Search holds several hundred thousand organizations on the server and shows
// them fifty at a time, so the file is gathered page by page from the same
// search, in the same order, up to ORGS_EXPORT_CAP rows. The file is built in
// the browser from what the search returns to a signed-in person; nothing is
// sent anywhere to make it. Kept free of React and of the database so it can
// be checked on its own:
//
//   node scripts/metrics-list-check.mjs

import {
  assetRevenueTier,
  FOUNDATION_LABELS,
  nteeMajorLabel,
  STATUS_LABELS,
  SUBSECTION_LABELS,
} from '@/lib/bmfLookups';
import { einDashed, toCsv, type CsvCell } from '@/lib/metricsCsv';
import type { BmfOrg } from '@/state/orgs';

// The most rows one file holds. A search wider than this gives the first ones
// in the order the list shows, and the page says so before it starts.
export const ORGS_EXPORT_CAP = 10_000;
// Rows asked for at a time while gathering.
export const ORGS_EXPORT_PAGE = 2_000;

// A code's words, or the code itself where the list has no words for it, or
// an empty cell where there is no code.
const label = (labels: Record<string, string>, code: string | null | undefined): string =>
  code ? (labels[code] ?? code) : '';

// "2023-12" from the IRS's "202312". Anything else is left as it came, and
// the IRS's "000000" (no date) is an empty cell.
export function yearMonth(v: string | null | undefined): string {
  if (!v || /^0+$/.test(v)) return '';
  const m = /^(\d{4})(\d{2})$/.exec(v);
  return m ? `${m[1]}-${m[2]}` : v;
}

export interface OrgsCsvOptions {
  // Whether an organization is in the charity's ledger. Left out when no
  // charity is chosen, and the file then has no "In ledger" column.
  inLedger?: (ein: string) => boolean;
}

// One line for each organization, in the order given. The columns are what
// the list and an organization's window show.
export function orgsCsv(rows: readonly BmfOrg[], opts: OrgsCsvOptions = {}): string {
  const header = [
    'Name',
    'EIN',
    'Street',
    'City',
    'State',
    'ZIP',
    'In care of',
    'Category',
    'NTEE code',
    'Subsection',
    'Type',
    'Foundation',
    'IRS status',
    'Revenue',
    'Income',
    'Assets',
    'Assets ÷ revenue',
    'Tax period',
    'IRS ruling',
    'DAF sponsor',
  ];
  if (opts.inLedger) header.push('In ledger');

  const body = rows.map((o) => {
    const major = o.ntee_major ? nteeMajorLabel(o.ntee_major) : '';
    const tier = assetRevenueTier(o.revenue, o.assets);
    const cells: CsvCell[] = [
      o.name ?? '',
      einDashed(o.ein),
      o.street ?? '',
      o.city ?? '',
      o.state ?? '',
      o.zip ?? '',
      o.in_care_of ?? '',
      o.ntee_major ? (major ? `${o.ntee_major} · ${major}` : o.ntee_major) : '',
      o.ntee ?? '',
      label(SUBSECTION_LABELS, o.subsection),
      o.org_type === 'public_charity' ? 'Public charity' : o.org_type === 'private_foundation' ? 'Private foundation' : '',
      label(FOUNDATION_LABELS, o.foundation_code),
      label(STATUS_LABELS, o.status),
      o.revenue,
      o.income,
      o.assets,
      tier ? tier.detail : '',
      yearMonth(o.tax_period),
      yearMonth(o.ruling),
      !!o.is_daf_sponsor,
    ];
    if (opts.inLedger) cells.push(opts.inLedger(o.ein));
    return cells;
  });
  return toCsv(header, body);
}

// "charities-2026-12-11.csv", by the day on the device.
export function orgsCsvName(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `charities-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.csv`;
}

// -----------------------------------------------------------------------------
// Gathering the pages
// -----------------------------------------------------------------------------

export interface GatherOptions {
  cap?: number;
  pageSize?: number;
  // Called after each page: rows gathered so far, and how many there will be.
  onProgress?: (got: number, of: number) => void;
}

// Asks for page after page, each starting after the last row of the one
// before, until a page comes back short, or the cap is reached, or a page
// brings nothing new. A page that fails stops it and the failure is passed on:
// a file that is quietly short is worse than none.
export async function gatherPages<T, C>(
  fetchPage: (after: C | null, limit: number) => Promise<{ total: number; rows: T[] }>,
  cursorOf: (row: T) => C,
  keyOf: (row: T) => string,
  opts: GatherOptions = {},
): Promise<{ rows: T[]; total: number }> {
  const cap = Math.max(0, Math.trunc(opts.cap ?? ORGS_EXPORT_CAP));
  const size = Math.max(1, Math.trunc(opts.pageSize ?? ORGS_EXPORT_PAGE));
  const rows: T[] = [];
  const seen = new Set<string>();
  let total = 0;
  let after: C | null = null;
  while (rows.length < cap) {
    const limit = Math.min(size, cap - rows.length);
    const page = await fetchPage(after, limit);
    total = page.total;
    let added = 0;
    for (const r of page.rows) {
      const k = keyOf(r);
      if (seen.has(k)) continue;
      seen.add(k);
      rows.push(r);
      added++;
      if (rows.length >= cap) break;
    }
    opts.onProgress?.(rows.length, Math.min(total, cap));
    if (page.rows.length < limit || added === 0) break;
    after = cursorOf(page.rows[page.rows.length - 1]);
  }
  return { rows, total };
}
