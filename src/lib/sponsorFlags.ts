// What the DAF data says about a sponsor besides its figures: whether it is
// thought to have closed, whether a year is missing, and whether it was ever
// confirmed as a DAF sponsor. A rep should see that before putting a sponsor
// on the ledger and calling it.
//
// The two columns behind this (`operating_status` and `vetted_status` on
// `daf_history`, passed through by the `daf_metrics` view) were left empty by
// the first data load. So everything here answers "nothing to say" for a row
// with no status, and the page shows its badges, its filter and its lines
// only once `hasStatusData` finds a status in what it loaded.
//
// The values are read by their words, not matched whole, so a new year
// ("Closed 2025") or a reworded line still lands in the right place. Seen in
// the data on 2026-12-11:
//   operating: "Assume Operating Sponsor", "Assume Sponsor Closed 2020" to
//              "... 2023", "Assume Operating Sponsor, No 2024 Data",
//              "Assume Operating Sponsor, Skipped a Year"
//   vetted:    "Yes, DAF Sponsor", "Included but Unsure (No Response)"
//
// Kept free of React so it can be checked on its own:
//
//   node scripts/metrics-list-check.mjs

export interface StatusRow {
  operating_status: string | null;
  vetted_status: string | null;
}

export type SponsorFlagKind = 'closed' | 'gap' | 'unconfirmed';

export interface SponsorFlag {
  kind: SponsorFlagKind;
  // A few words, for the badge beside the sponsor's name.
  label: string;
  // A sentence, for the sponsor's window.
  detail: string;
}

const clean = (v: string | null | undefined): string => (v ?? '').trim();

export function sponsorFlags(r: StatusRow): SponsorFlag[] {
  const flags: SponsorFlag[] = [];
  const operating = clean(r.operating_status);
  const vetted = clean(r.vetted_status);

  if (/\bclosed\b/i.test(operating)) {
    const year = operating.match(/\b(?:19|20)\d{2}\b/)?.[0];
    flags.push({
      kind: 'closed',
      label: year ? `Closed ${year}` : 'Closed',
      detail: year ? `Thought to have closed in ${year}.` : 'Thought to have closed.',
    });
  } else {
    const noData = operating.match(/\bno\s+((?:19|20)\d{2})\s+data\b/i);
    if (noData) {
      flags.push({
        kind: 'gap',
        label: `No ${noData[1]} data`,
        detail: `Thought to be operating, but it has no ${noData[1]} figures in the data.`,
      });
    } else if (/\bskipped\b/i.test(operating)) {
      flags.push({
        kind: 'gap',
        label: 'Skipped a year',
        detail: 'Thought to be operating, but a year is missing from its figures.',
      });
    }
  }

  // Anything other than a yes is not a confirmation.
  if (vetted && !/^yes\b/i.test(vetted)) {
    flags.push({
      kind: 'unconfirmed',
      label: 'Unconfirmed',
      detail: /no response/i.test(vetted)
        ? 'Not confirmed as a DAF sponsor: it is in the report, but gave no answer when asked.'
        : 'Not confirmed as a DAF sponsor.',
    });
  }
  return flags;
}

// A sponsor's status, from its years: the most recent year's, whatever order
// the years come in. Null for a sponsor with no years.
export function latestStatus<T extends StatusRow & { year: number }>(years: readonly T[]): T | null {
  let latest: T | null = null;
  for (const y of years) if (!latest || y.year > latest.year) latest = y;
  return latest;
}

// Whether any loaded row carries a status at all. False on a database whose
// status columns were never filled: the page then shows nothing about status.
export function hasStatusData(rows: readonly StatusRow[]): boolean {
  return rows.some((r) => clean(r.operating_status) !== '' || clean(r.vetted_status) !== '');
}

// The two kinds a person can leave out of the list.
export const HIDEABLE_STATUSES: { id: SponsorFlagKind; label: string }[] = [
  { id: 'closed', label: 'Closed sponsors' },
  { id: 'unconfirmed', label: 'Unconfirmed sponsors' },
];

export function hiddenByStatus(r: StatusRow, hide: readonly string[]): boolean {
  if (hide.length === 0) return false;
  return sponsorFlags(r).some((f) => hide.includes(f.kind));
}

// How many sponsors (not sponsor-years) carry each kind, for the filter chips.
export function statusCounts(
  rows: readonly (StatusRow & { ein: string })[],
): Record<SponsorFlagKind, number> {
  const seen: Record<SponsorFlagKind, Set<string>> = {
    closed: new Set(),
    gap: new Set(),
    unconfirmed: new Set(),
  };
  for (const r of rows) for (const f of sponsorFlags(r)) seen[f.kind].add(r.ein);
  return { closed: seen.closed.size, gap: seen.gap.size, unconfirmed: seen.unconfirmed.size };
}
