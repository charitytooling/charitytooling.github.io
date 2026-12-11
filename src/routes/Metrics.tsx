import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { compactMoney } from '@/lib/format';
import { NTEE_MAJOR_LABELS, nteeMajorLabel } from '@/lib/bmfLookups';
import { downloadText } from '@/lib/downloadText';
import { metricsCsv, metricsCsvName, pageOf } from '@/lib/metricsCsv';
import { ledgerView } from '@/lib/searchLedgerView';
import { hasStatusData, HIDEABLE_STATUSES, sponsorFlags, statusCounts } from '@/lib/sponsorFlags';
import { InLedgerSwitch, LEDGER_WASH } from '@/components/InLedgerSwitch';
import { Modal } from '@/components/Modal';
import { SponsorFlagBadge } from '@/components/SponsorFlags';
import { useActiveCharity } from '@/state/activeCharity';
import { useDafMetrics, useLedgerEinSet, type DafMetricRow } from '@/state/orgs';
import { BubbleChart, HistogramStrip } from './metrics/charts';
import { MetricDetailModal } from './metrics/MetricDetailModal';
import {
  activeChipGroups,
  ASSET_TIERS,
  applyMetricFilters,
  avgGrantClass,
  BAND_ROWS,
  BAND_TONES,
  categoryCounts,
  clearChipFilters,
  computeMetricStats,
  datasetSummary,
  DEFAULT_METRIC_FILTERS,
  fmtInt,
  fmtMoney,
  fmtPct,
  fmtRatio,
  METRICS_SOURCE,
  NET_FLOW_QUIET,
  netFlowClass,
  onLedgerWash,
  payoutClass,
  typeLabel,
  velocityClass,
  type MetricFilters,
} from './metrics/metricBands';

type SortKey =
  | 'name'
  | 'year'
  | 'type'
  | 'eoy_assets'
  | 'accounts'
  | 'contributions'
  | 'grants'
  | 'payout_pct'
  | 'avg_grant'
  | 'net_flow'
  | 'velocity';
const NO_EINS: ReadonlySet<string> = new Set();

// What a row is sorted by: its own figure, or for Type the type and subtype
// together, so the subtypes of one type sit side by side.
function sortValue(r: DafMetricRow, k: SortKey): string | number | null {
  if (k === 'type') return typeLabel(r);
  return r[k];
}

export function MetricsPage() {
  const { data: all, isLoading, isError, error } = useDafMetrics();
  const [filters, setFilters] = useState<MetricFilters>(DEFAULT_METRIC_FILTERS);
  const [sortKey, setSortKey] = useState<SortKey>('eoy_assets');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [showFilters, setShowFilters] = useState(false);
  const [showCategories, setShowCategories] = useState(false);
  const [drill, setDrill] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const tableRef = useRef<HTMLDivElement>(null);
  const howRef = useRef<HTMLDetailsElement>(null);

  // The charity's ledger, for the green rows, the In ledger switch and the
  // sponsor window's Add to ledger: the same pieces as on Search.
  const { activeCharityId } = useActiveCharity();
  const { data: ledgerEins } = useLedgerEinSet(activeCharityId);
  const isInLedger = (ein: string) => !!ledgerEins?.has(ein);
  const [showInLedger, setShowInLedger] = useState(true);

  const rows = all ?? [];
  const dataset = useMemo(() => datasetSummary(rows), [rows]);
  // Closed and unconfirmed sponsors. The data behind them may not be loaded
  // yet: the badges, the Leave out chips, the fold-out's paragraph and the
  // file's two columns all wait for `hasStatus`.
  const hasStatus = useMemo(() => hasStatusData(rows), [rows]);
  const flagged = useMemo(() => statusCounts(rows), [rows]);
  const options = useMemo(() => {
    const years = new Set<number>();
    const types = new Set<string>();
    const subtypes = new Set<string>();
    const states = new Set<string>();
    const majors = new Set<string>();
    for (const r of rows) {
      years.add(r.year);
      if (r.type) types.add(r.type);
      if (r.subtype) subtypes.add(r.subtype);
      if (r.state) states.add(r.state);
      if (r.ntee_major) majors.add(r.ntee_major);
    }
    return {
      years: [...years].sort((a, b) => a - b).map(String),
      types: [...types].sort(),
      subtypes: [...subtypes].sort(),
      states: [...states].sort(),
      majors: [...majors].sort(),
    };
  }, [rows]);
  const activeCount = activeChipGroups(filters);

  // The In ledger switch, off, takes the sponsors already in the ledger out
  // of everything below: the cards, the charts, the table and the file.
  const hideLedger = !showInLedger && !!activeCharityId;
  const matched = useMemo(() => applyMetricFilters(rows, filters), [rows, filters]);
  const ledger = useMemo(() => {
    const inIt = (ein: string) => !!ledgerEins?.has(ein);
    const view = ledgerView(matched, inIt, !hideLedger, NO_EINS);
    const sponsors = new Set<string>();
    for (const r of matched) if (inIt(r.ein)) sponsors.add(r.ein);
    return { ...view, sponsors: sponsors.size };
  }, [matched, ledgerEins, hideLedger]);
  const filtered = ledger.visible;
  const stats = useMemo(() => computeMetricStats(filtered), [filtered]);

  // The category sheet's counts: the list as every filter but the category
  // leaves it, so each letter says what choosing it alone would show. Only
  // worked out while the sheet is open.
  const sheetCounts = useMemo(() => {
    if (!showCategories) return new Map<string, number>();
    const others = applyMetricFilters(rows, { ...filters, nteeMajors: [] });
    const left = hideLedger ? others.filter((r) => !ledgerEins?.has(r.ein)) : others;
    return categoryCounts(left);
  }, [showCategories, rows, filters, hideLedger, ledgerEins]);

  const sorted = useMemo(() => {
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const av = sortValue(a, sortKey);
      const bv = sortValue(b, sortKey);
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === 'string') return dir * av.localeCompare(String(bv));
      return dir * ((av as number) - (bv as number));
    });
  }, [filtered, sortKey, sortDir]);

  // A page of the table at a time; the cards, the charts and the file take
  // every filtered row. A new filter or sort starts again at the first page.
  useEffect(() => setPage(0), [filters, sortKey, sortDir, showInLedger]);
  const paged = pageOf(sorted, page);
  const visible = paged.rows;

  function goToPage(p: number) {
    setPage(p);
    tableRef.current?.scrollIntoView({ block: 'start' });
  }

  function exportCsv() {
    const csv = metricsCsv(sorted, {
      categoryLabel: nteeMajorLabel,
      // No column until the ledger has loaded: a "no" it cannot stand behind
      // is worse than none.
      inLedger: activeCharityId && ledgerEins ? isInLedger : undefined,
      status: hasStatus,
    });
    void downloadText(metricsCsvName(), csv);
  }

  function showHow() {
    const el = howRef.current;
    if (!el) return;
    el.open = true;
    el.scrollIntoView({ block: 'start' });
  }

  const unit = filters.latestOnly ? 'sponsors' : 'sponsor-years';

  function toggleSort(k: SortKey) {
    if (k === sortKey) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(k);
      // Words read A to Z first; figures and years largest first.
      setSortDir(k === 'name' || k === 'type' ? 'asc' : 'desc');
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="mx-auto flex w-full max-w-5xl items-center gap-4 px-4 pt-3 text-sm">
        <Link to="/search" className="text-ink-500 hover:text-ink-800 dark:text-ink-400 dark:hover:text-ink-100">
          Charities
        </Link>
        <span className="font-semibold text-accent">DAF Metrics</span>
      </div>

      <div className="sticky top-0 z-10 border-b border-ink-100 bg-ink-50/90 px-4 pb-2 pt-2 backdrop-blur dark:border-ink-800 dark:bg-ink-950/90">
        <div className="mx-auto flex max-w-5xl items-center gap-2">
          <input
            type="search"
            placeholder="Search sponsor name or EIN…"
            className="field flex-1"
            value={filters.q}
            onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
          />
          <label className="flex shrink-0 items-center gap-1.5 text-xs text-ink-600 dark:text-ink-300">
            <input
              type="checkbox"
              checked={filters.latestOnly}
              onChange={(e) => setFilters((f) => ({ ...f, latestOnly: e.target.checked }))}
            />
            Latest yr
          </label>
          {/* As on Search: tinted, with a count, while any chip is on, so a
              list cut down by a closed panel says so. */}
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            aria-expanded={showFilters}
            className={[
              'btn shrink-0 px-3 py-3 text-sm',
              activeCount > 0 || showFilters
                ? 'bg-accent/10 text-accent'
                : 'bg-ink-100 text-ink-700 dark:bg-ink-800 dark:text-ink-200',
            ].join(' ')}
          >
            Filters{activeCount > 0 ? ` (${activeCount})` : ''}
          </button>
        </div>

        {/* The count, the In ledger switch and the export. On a phone the
            count takes the first line and the other two share the second,
            as on Search. */}
        <div className="mx-auto mt-2 flex max-w-5xl flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-xs text-ink-500 dark:text-ink-400">
          <span className={activeCharityId ? 'w-full sm:w-auto' : ''}>
            {isLoading
              ? 'Loading…'
              : isError
                ? 'Nothing loaded'
                : `${filtered.length.toLocaleString()} ${unit}${
                    ledger.hidden > 0 ? ` · ${ledger.hidden.toLocaleString()} in ledger hidden` : ''
                  }`}
          </span>
          {activeCharityId && (
            <InLedgerSwitch
              on={showInLedger}
              count={isLoading || !ledgerEins ? null : ledger.sponsors}
              onToggle={() => setShowInLedger((v) => !v)}
              noun="sponsors"
              countNote="in this list"
            />
          )}
          <button
            type="button"
            onClick={exportCsv}
            disabled={isLoading || isError || sorted.length === 0}
            title={`Download all ${sorted.length.toLocaleString()} filtered rows as a spreadsheet file`}
            className="shrink-0 text-sm font-medium text-accent hover:underline disabled:cursor-not-allowed disabled:text-ink-400 disabled:no-underline dark:disabled:text-ink-600"
          >
            Export CSV
          </button>
        </div>
        {showFilters && (
          <div className="mx-auto mt-2 max-w-5xl space-y-2 rounded-xl border border-ink-100 bg-white p-3 dark:border-ink-800 dark:bg-ink-900">
            <ChipRow
              label="Year"
              values={options.years}
              selected={filters.years.map(String)}
              onToggle={(v) => setFilters((f) => ({ ...f, years: toggleNum(f.years, Number(v)) }))}
              onSolo={(v) => setFilters((f) => ({ ...f, years: [Number(v)] }))}
              note={filters.latestOnly ? 'With Latest yr ticked, each sponsor shows its latest year of those chosen.' : undefined}
            />
            <ChipRow
              label="Type"
              values={options.types}
              selected={filters.types}
              onToggle={(v) => setFilters((f) => ({ ...f, types: toggle(f.types, v) }))}
              onSolo={(v) => setFilters((f) => ({ ...f, types: [v] }))}
            />
            <ChipRow
              label="Subtype"
              values={options.subtypes}
              selected={filters.subtypes}
              onToggle={(v) => setFilters((f) => ({ ...f, subtypes: toggle(f.subtypes, v) }))}
              onSolo={(v) => setFilters((f) => ({ ...f, subtypes: [v] }))}
            />
            <ChipRow
              label="State"
              values={options.states}
              selected={filters.states}
              onToggle={(v) => setFilters((f) => ({ ...f, states: toggle(f.states, v) }))}
              onSolo={(v) => setFilters((f) => ({ ...f, states: [v] }))}
              scroll
            />
            <ChipRow
              label="Category"
              values={options.majors}
              selected={filters.nteeMajors}
              onToggle={(v) => setFilters((f) => ({ ...f, nteeMajors: toggle(f.nteeMajors, v) }))}
              onSolo={(v) => setFilters((f) => ({ ...f, nteeMajors: [v] }))}
              labelFor={(m) => `${m} · ${nteeMajorLabel(m)}`}
              action={{ label: 'All 26, with counts', onClick: () => setShowCategories(true) }}
            />
            <ChipRow
              label="Asset tier"
              values={ASSET_TIERS.map((t) => t.id)}
              selected={filters.assetTiers}
              onToggle={(v) => setFilters((f) => ({ ...f, assetTiers: toggle(f.assetTiers, v) }))}
              onSolo={(v) => setFilters((f) => ({ ...f, assetTiers: [v] }))}
              labelFor={(id) => ASSET_TIERS.find((t) => t.id === id)?.label ?? id}
            />
            {hasStatus && (
              <ChipRow
                label="Leave out"
                values={HIDEABLE_STATUSES.map((h) => h.id)}
                selected={filters.hideStatus}
                onToggle={(v) => setFilters((f) => ({ ...f, hideStatus: toggle(f.hideStatus, v) }))}
                labelFor={(id) => {
                  const h = HIDEABLE_STATUSES.find((x) => x.id === id);
                  return h ? `${h.label} (${flagged[h.id].toLocaleString()})` : id;
                }}
              />
            )}
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1">
              {/* A mouse can pick one chip alone; a finger presses the others off. */}
              <span className="hidden text-[11px] text-ink-400 dark:text-ink-500 [@media(hover:hover)_and_(pointer:fine)]:inline">
                Shift-click a chip to pick it alone.
              </span>
              {activeCount > 0 && (
                <button
                  type="button"
                  className="text-xs font-medium text-accent hover:underline"
                  onClick={() => setFilters(clearChipFilters)}
                >
                  Clear all filters
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3">
        <div className="mx-auto max-w-5xl space-y-4">
          {isError ? (
            <p className="text-sm text-red-600">{(error as Error)?.message ?? 'Failed to load metrics.'}</p>
          ) : isLoading ? (
            <p className="text-sm text-ink-500 dark:text-ink-400">Loading DAF metrics…</p>
          ) : (
            <>
              {/* Stat cards: the totals, then under them the weighted rates
                  worked out from those totals. */}
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  <Stat label="Sponsors" value={stats.sponsors.toLocaleString()} how="distinct EINs" />
                  <Stat label="DAF accounts" value={stats.totalAccounts.toLocaleString()} how="sum of accounts" />
                  <Stat label="EOY assets" value={compactMoney(stats.totalAssets)} how="sum of year-end assets" />
                  <Stat
                    label="Contributions"
                    value={compactMoney(stats.totalContributions)}
                    how="sum of money put in"
                  />
                  <Stat label="Grants" value={compactMoney(stats.totalGrants)} how="sum of grants paid" />
                  <Stat label="Net flow" value={fmtMoney(stats.totalNetFlow)} how="Σ contributions − Σ grants" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <Stat label="Wtd payout" value={fmtPct(stats.weightedPayout)} how="Σ grants ÷ Σ average assets" />
                  <Stat label="Wtd avg grant" value={fmtMoney(stats.weightedAvgGrant)} how="Σ grants ÷ Σ accounts" />
                  <Stat
                    label="Wtd velocity"
                    value={fmtRatio(stats.weightedVelocity)}
                    how="Σ (contrib. + grants) ÷ Σ assets"
                  />
                </div>
              </div>

              {/* How old the numbers are, and the way to what they mean. */}
              <p className="text-[11px] leading-relaxed text-ink-500 dark:text-ink-400">
                Data: {METRICS_SOURCE}
                {dataset.minYear != null && `, fiscal years ${dataset.minYear} to ${dataset.maxYear}`}
                {' · '}
                {dataset.sponsors.toLocaleString()} sponsors, {dataset.rows.toLocaleString()} sponsor-years
                {' · '}a fixed set, not live.{' '}
                <button type="button" onClick={showHow} className="font-medium text-accent hover:underline">
                  How these are worked out
                </button>
              </p>

              {/* Charts */}
              <div className="card">
                <div className="mb-1 text-sm font-semibold">Payout % vs. Velocity</div>
                <p className="mb-2 text-xs text-ink-500 dark:text-ink-400">
                  Each bubble is a sponsor. Area = EOY assets; color = net-flow sign (orange accumulating, blue drawing
                  down). Tap a bubble for detail.
                </p>
                <BubbleChart rows={filtered} onSelect={setDrill} />
              </div>
              <div className="card">
                <div className="mb-2 text-sm font-semibold">Distributions</div>
                <HistogramStrip rows={filtered} />
              </div>

              {/* Table. A page turn scrolls to its top: the headings stop
                  under the top bar, not behind it. */}
              <div ref={tableRef} className="card scroll-under-top-bar">
                {/* Only the table scrolls sideways on a phone; the pager under
                    it stays put. */}
                <div className="overflow-x-auto">
                <table className="w-full min-w-[940px] text-xs tabular-nums">
                  <thead className="text-ink-500 dark:text-ink-400">
                    <tr>
                      <Th onClick={() => toggleSort('name')} active={sortKey === 'name'} dir={sortDir} align="left">Sponsor</Th>
                      <Th onClick={() => toggleSort('year')} active={sortKey === 'year'} dir={sortDir}>Yr</Th>
                      <th className="px-1 py-1 text-left font-medium">St</th>
                      <Th onClick={() => toggleSort('type')} active={sortKey === 'type'} dir={sortDir} align="left">Type</Th>
                      <Th onClick={() => toggleSort('eoy_assets')} active={sortKey === 'eoy_assets'} dir={sortDir}>EOY Assets</Th>
                      <Th onClick={() => toggleSort('accounts')} active={sortKey === 'accounts'} dir={sortDir}>Accts</Th>
                      <Th onClick={() => toggleSort('contributions')} active={sortKey === 'contributions'} dir={sortDir}>Contrib</Th>
                      <Th onClick={() => toggleSort('grants')} active={sortKey === 'grants'} dir={sortDir}>Grants</Th>
                      <Th onClick={() => toggleSort('payout_pct')} active={sortKey === 'payout_pct'} dir={sortDir}>Payout</Th>
                      <Th onClick={() => toggleSort('avg_grant')} active={sortKey === 'avg_grant'} dir={sortDir}>Avg Grant</Th>
                      <Th onClick={() => toggleSort('net_flow')} active={sortKey === 'net_flow'} dir={sortDir}>Net Flow</Th>
                      <Th onClick={() => toggleSort('velocity')} active={sortKey === 'velocity'} dir={sortDir}>Vel.</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((r) => {
                      const inLedger = !!activeCharityId && isInLedger(r.ein);
                      // Over the green the band colours go one step stronger.
                      const tone = inLedger ? onLedgerWash : (c: string) => c;
                      return (
                      <tr
                        key={`${r.ein}-${r.year}`}
                        onClick={() => setDrill(r.ein)}
                        data-in-ledger={inLedger ? '' : undefined}
                        className={[
                          'cursor-pointer border-t border-ink-100 dark:border-ink-800',
                          // In the ledger: the same soft green across the row
                          // as on Search, with a tick before the name.
                          inLedger ? LEDGER_WASH : 'hover:bg-ink-50 dark:hover:bg-ink-800/40',
                        ].join(' ')}
                      >
                        <td className="max-w-[260px] py-1 pr-2 font-medium" title={r.name ?? r.ein}>
                          {/* The name gives way; a badge never does. */}
                          <div className="flex items-center gap-1">
                            <span className="min-w-0 truncate">
                              {inLedger && (
                                <span aria-hidden="true" className="mr-1 text-emerald-800 dark:text-emerald-200">
                                  ✓
                                </span>
                              )}
                              {r.name ?? r.ein}
                              {inLedger && <span className="sr-only">, in your ledger</span>}
                            </span>
                            {hasStatus && sponsorFlags(r).map((f) => <SponsorFlagBadge key={f.kind} flag={f} />)}
                          </div>
                        </td>
                        <td className="px-1 text-right">{r.year}</td>
                        <td className="px-1">{r.state ?? ''}</td>
                        <td className="max-w-[170px] truncate px-1" title={typeLabel(r) ?? undefined}>
                          {typeLabel(r) ?? ''}
                        </td>
                        <td className="px-1 text-right">{fmtMoney(r.eoy_assets)}</td>
                        <td className="px-1 text-right">{fmtInt(r.accounts)}</td>
                        <td className="px-1 text-right">{fmtMoney(r.contributions)}</td>
                        <td className="px-1 text-right">{fmtMoney(r.grants)}</td>
                        <td className={`px-1 text-right ${tone(payoutClass(r.payout_pct))}`}>
                          {fmtPct(r.payout_pct)}
                          {r.payout_approx ? '*' : ''}
                        </td>
                        <td className={`px-1 text-right ${tone(avgGrantClass(r.avg_grant))}`}>{fmtMoney(r.avg_grant)}</td>
                        <td className={`px-1 text-right ${tone(netFlowClass(r.net_flow))}`}>{fmtMoney(r.net_flow)}</td>
                        <td className={`px-1 text-right ${tone(velocityClass(r.velocity))}`}>{fmtRatio(r.velocity)}</td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-500 dark:text-ink-400">
                  <span>
                    {paged.total === 0
                      ? 'No rows match.'
                      : `Rows ${paged.first.toLocaleString()} to ${paged.last.toLocaleString()} of ${paged.total.toLocaleString()}`}
                  </span>
                  {paged.pages > 1 && (
                    <div className="flex items-center gap-1">
                      <PageBtn label="First page" disabled={paged.page === 0} onClick={() => goToPage(0)}>
                        «
                      </PageBtn>
                      <PageBtn label="Previous page" disabled={paged.page === 0} onClick={() => goToPage(paged.page - 1)}>
                        ‹ Prev
                      </PageBtn>
                      <span className="px-1 tabular-nums">
                        Page {(paged.page + 1).toLocaleString()} of {paged.pages.toLocaleString()}
                      </span>
                      <PageBtn
                        label="Next page"
                        disabled={paged.page >= paged.pages - 1}
                        onClick={() => goToPage(paged.page + 1)}
                      >
                        Next ›
                      </PageBtn>
                      <PageBtn
                        label="Last page"
                        disabled={paged.page >= paged.pages - 1}
                        onClick={() => goToPage(paged.pages - 1)}
                      >
                        »
                      </PageBtn>
                    </div>
                  )}
                </div>
                <p className="mt-2 text-[11px] text-ink-400 dark:text-ink-500">
                  Stat cards, charts and Export CSV take all {filtered.length.toLocaleString()} filtered rows. *
                  payout uses EOY assets only.
                </p>
              </div>

              <HowItIsWorkedOut detailsRef={howRef} hasStatus={hasStatus} />
            </>
          )}
        </div>
      </div>

      {drill && (
        <MetricDetailModal
          key={drill}
          ein={drill}
          rows={rows}
          charityId={activeCharityId}
          inLedger={isInLedger(drill)}
          onClose={() => setDrill(null)}
        />
      )}

      {showCategories && (
        <CategorySheet
          counts={sheetCounts}
          selected={filters.nteeMajors}
          onPick={(m) => {
            setFilters((f) => ({ ...f, nteeMajors: [m] }));
            setShowCategories(false);
          }}
          onShowAll={() => {
            setFilters((f) => ({ ...f, nteeMajors: [] }));
            setShowCategories(false);
          }}
          onClose={() => setShowCategories(false)}
        />
      )}
    </div>
  );
}

function toggle(arr: string[], v: string): string[] {
  return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
}

function toggleNum(arr: number[], v: number): number[] {
  return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v].sort((a, b) => a - b);
}

// Every category letter, its name, and how many sponsors it would show as the
// other filters stand. Pressing one shows that category alone.
function CategorySheet({
  counts,
  selected,
  onPick,
  onShowAll,
  onClose,
}: {
  counts: Map<string, number>;
  selected: string[];
  onPick: (major: string) => void;
  onShowAll: () => void;
  onClose: () => void;
}) {
  const letters = Object.keys(NTEE_MAJOR_LABELS).sort();
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  return (
    <Modal title="Categories (NTEE)" onClose={onClose}>
      <div className="space-y-3 text-sm">
        <p className="text-xs text-ink-500 dark:text-ink-400">
          How many sponsors each category holds, as your other filters and search leave the list. Press one to
          show only that category.
        </p>
        <ul className="divide-y divide-ink-100 dark:divide-ink-800">
          {letters.map((m) => {
            const n = counts.get(m) ?? 0;
            const on = selected.includes(m);
            return (
              <li key={m}>
                <button
                  type="button"
                  disabled={n === 0}
                  aria-pressed={on}
                  onClick={() => onPick(m)}
                  className={[
                    'flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left',
                    on ? 'bg-accent/10' : 'hover:bg-ink-50 dark:hover:bg-ink-800/60',
                    'disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent',
                  ].join(' ')}
                >
                  <span className="w-5 shrink-0 text-center font-mono font-semibold text-accent">{m}</span>
                  <span className="min-w-0 flex-1">{NTEE_MAJOR_LABELS[m]}</span>
                  <span className="shrink-0 text-xs tabular-nums text-ink-500 dark:text-ink-400">
                    {n === 0 ? 'none here' : `${n.toLocaleString()} ${n === 1 ? 'sponsor' : 'sponsors'}`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="text-[11px] text-ink-400 dark:text-ink-500">
          {total.toLocaleString()} sponsors with a category in all. A sponsor with no category in the data is
          in none of these.
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          {selected.length > 0 && (
            <button type="button" className="btn-ghost px-3 py-2 text-sm" onClick={onShowAll}>
              Show every category
            </button>
          )}
          <button type="button" className="btn-ghost px-3 py-2 text-sm" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}

// `how` is the sum behind the figure, in a few words, under it.
function Stat({ label, value, how }: { label: string; value: string; how: string }) {
  return (
    <div className="rounded-xl border border-ink-100 bg-white p-2 text-center dark:border-ink-800 dark:bg-ink-900">
      <div className="text-[10px] uppercase tracking-wide text-ink-400 dark:text-ink-500">{label}</div>
      <div className="truncate text-sm font-semibold tabular-nums" title={value}>
        {value}
      </div>
      <div className="mt-0.5 text-[10px] leading-tight text-ink-400 dark:text-ink-500">{how}</div>
    </div>
  );
}

function PageBtn({
  children,
  label,
  disabled,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="rounded-lg border border-ink-200 px-2.5 py-2 font-medium text-ink-700 hover:bg-ink-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent dark:border-ink-700 dark:text-ink-200 dark:hover:bg-ink-800"
    >
      {children}
    </button>
  );
}

// What the figures, the colours and the marks mean, closed until asked for.
// The colour table is written from the same numbers that colour the cells.
function HowItIsWorkedOut({
  detailsRef,
  hasStatus,
}: {
  detailsRef: React.RefObject<HTMLDetailsElement>;
  // Whether the data carries the sponsors' statuses; without them the page
  // has no badges to explain.
  hasStatus: boolean;
}) {
  const quiet = `$${(NET_FLOW_QUIET / 1000).toLocaleString('en-US')}k`;
  return (
    <details ref={detailsRef} className="card scroll-under-top-bar text-sm">
      <summary className="cursor-pointer select-none font-semibold">How these are worked out</summary>
      <div className="mt-3 space-y-3 text-xs leading-relaxed text-ink-600 dark:text-ink-300">
        <dl className="space-y-2">
          <HowRow term="Payout %">
            Grants paid in the year, divided by the average of the sponsor&apos;s DAF assets at the start and at
            the end of that year. The start figure is its year-end assets from the year before, or from the
            nearest of the three years before where a year is missing. Where there is no earlier year, the
            year-end figure is used alone and the cell is marked *.
          </HowRow>
          <HowRow term="Avg grant">
            Grants paid in the year divided by the number of DAF accounts: grant dollars for each account, not
            the size of one grant.
          </HowRow>
          <HowRow term="Net flow">
            Contributions in, less grants out. <span className="text-orange-600 dark:text-orange-400">Orange</span>{' '}
            is more in than out (the sponsor is building up);{' '}
            <span className="text-sky-600 dark:text-sky-400">blue</span> is more out than in (drawing down); grey is
            within {quiet} either way.
          </HowRow>
          <HowRow term="Velocity">
            Contributions plus grants, divided by year-end assets: how much money moved through in the year
            against how much sits there. 1.00 means as much moved as is held.
          </HowRow>
          <HowRow term="The cards">
            The top row adds up every row the search and filters leave. The row under it is weighted
            (&ldquo;Wtd&rdquo;): those totals are divided, as written under each card, so a large sponsor
            counts for more than a small one; it is not the average of the sponsors&apos; own figures.
          </HowRow>
          <HowRow term="Latest yr and Year">
            Ticked, each sponsor has one row: its most recent year among the years chosen under Filters, Year,
            or in the whole set when no year is chosen. So with 2019 to 2021 chosen, a sponsor shows its 2021,
            and the asset tier and the cards go by that year. Unticked, every chosen year of every sponsor is
            listed, and the cards add across the years.
          </HowRow>
          <HowRow term="Type">
            The report&apos;s own grouping of the sponsor, then its subtype: for example a national sponsor
            that is a donation processor. Filters has a row for each.
          </HowRow>
          <HowRow term="A green row with a tick">
            A sponsor already in your charity&apos;s ledger, in the same green as on Search. The In ledger switch
            above the list, turned off, leaves those sponsors out of the cards, the charts, the table and the
            file.
          </HowRow>
          {hasStatus && (
            <HowRow term="Closed, Unconfirmed and the other badges">
              The report&apos;s own notes on a sponsor, beside its name. <em>Closed</em> with a year: thought to
              have shut down then, so its last figures are old. <em>Unconfirmed</em>: listed as a DAF sponsor
              without that being confirmed. <em>No data</em> for a year or <em>Skipped a year</em>: thought to be
              operating, with a gap in its figures. These are the report&apos;s readings, not checked here; open
              the sponsor to see its exact words. Filters, Leave out, takes closed or unconfirmed sponsors off
              the list.
            </HowRow>
          )}
          <HowRow term="Export CSV">
            Every row the search and filters leave, in the table&apos;s order, not only the page on screen. The
            file is made on this device.
          </HowRow>
        </dl>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] text-left tabular-nums">
            <caption className="mb-1 text-left font-medium text-ink-700 dark:text-ink-200">
              What the colours mean
            </caption>
            <thead className="text-ink-500 dark:text-ink-400">
              <tr>
                <th className="py-1 pr-2 font-medium">Column</th>
                <th className={`px-2 font-medium ${BAND_TONES.red}`}>Red</th>
                <th className={`px-2 font-medium ${BAND_TONES.amber}`}>Amber</th>
                <th className="px-2 font-medium">Plain</th>
                <th className={`px-2 font-medium ${BAND_TONES.green}`}>Green</th>
              </tr>
            </thead>
            <tbody>
              {BAND_ROWS.map((b) => (
                <tr key={b.label} className="border-t border-ink-100 dark:border-ink-800">
                  <td className="py-1 pr-2 font-medium">{b.label}</td>
                  <td className={`px-2 ${BAND_TONES.red}`}>{b.red}</td>
                  <td className={`px-2 ${BAND_TONES.amber}`}>{b.amber}</td>
                  <td className="px-2">{b.plain}</td>
                  <td className={`px-2 ${BAND_TONES.green}`}>{b.green}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p>
          The figures come from the {METRICS_SOURCE}. They are a fixed set and change only when a newer set
          is loaded, so a sponsor&apos;s latest year here can be a year or two behind today.
        </p>
      </div>
    </details>
  );
}

function HowRow({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="font-medium text-ink-800 dark:text-ink-100">{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Th({
  children,
  onClick,
  active,
  dir,
  align = 'right',
}: {
  children: React.ReactNode;
  onClick: () => void;
  active: boolean;
  dir: 'asc' | 'desc';
  align?: 'left' | 'right';
}) {
  return (
    <th
      onClick={onClick}
      className={[
        'cursor-pointer select-none px-1 py-1 font-medium',
        align === 'left' ? 'text-left' : 'text-right',
        active ? 'text-accent' : '',
      ].join(' ')}
    >
      {children}
      {active ? (dir === 'asc' ? ' ▲' : ' ▼') : ''}
    </th>
  );
}

function ChipRow({
  label,
  values,
  selected,
  onToggle,
  onSolo,
  labelFor,
  scroll,
  note,
  action,
}: {
  label: string;
  values: string[];
  selected: string[];
  onToggle: (v: string) => void;
  // Shift-click: this chip alone, the others in the row off.
  onSolo?: (v: string) => void;
  labelFor?: (v: string) => string;
  scroll?: boolean;
  // A line under the chips, while it applies.
  note?: string;
  // A small link beside the row's name.
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div>
      <div className="mb-1 flex items-baseline gap-2 text-xs">
        <span className="font-medium text-ink-500 dark:text-ink-400">{label}</span>
        {action && (
          <button type="button" className="font-medium text-accent hover:underline" onClick={action.onClick}>
            {action.label}
          </button>
        )}
      </div>
      <div className={['flex flex-wrap gap-1', scroll ? 'max-h-24 overflow-y-auto' : ''].join(' ')}>
        {values.map((v) => (
          <button
            key={v}
            type="button"
            // Colour alone says which are on; this says it to a screen reader.
            aria-pressed={selected.includes(v)}
            onClick={(e) => (e.shiftKey && onSolo ? onSolo(v) : onToggle(v))}
            className={[
              'rounded-full px-2.5 py-1 text-xs',
              selected.includes(v)
                ? 'bg-accent text-white'
                : 'bg-ink-100 text-ink-700 hover:bg-ink-200 dark:bg-ink-800 dark:text-ink-200 dark:hover:bg-ink-700',
            ].join(' ')}
          >
            {labelFor ? labelFor(v) : v}
          </button>
        ))}
      </div>
      {note && selected.length > 0 && (
        <p className="mt-1 text-[11px] text-ink-400 dark:text-ink-500">{note}</p>
      )}
    </div>
  );
}
