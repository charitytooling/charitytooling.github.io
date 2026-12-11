import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { compactMoney } from '@/lib/format';
import { nteeMajorLabel } from '@/lib/bmfLookups';
import { downloadText } from '@/lib/downloadText';
import { metricsCsv, metricsCsvName, pageOf } from '@/lib/metricsCsv';
import { ledgerView } from '@/lib/searchLedgerView';
import { hasStatusData, HIDEABLE_STATUSES, sponsorFlags, statusCounts } from '@/lib/sponsorFlags';
import { InLedgerSwitch, LEDGER_WASH } from '@/components/InLedgerSwitch';
import { SponsorFlagBadge } from '@/components/SponsorFlags';
import { useActiveCharity } from '@/state/activeCharity';
import { useDafMetrics, useLedgerEinSet } from '@/state/orgs';
import { BubbleChart, HistogramStrip } from './metrics/charts';
import { MetricDetailModal } from './metrics/MetricDetailModal';
import {
  ASSET_TIERS,
  applyMetricFilters,
  avgGrantClass,
  BAND_ROWS,
  BAND_TONES,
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
  velocityClass,
  type MetricFilters,
} from './metrics/metricBands';

type SortKey = 'name' | 'year' | 'eoy_assets' | 'accounts' | 'grants' | 'payout_pct' | 'avg_grant' | 'net_flow' | 'velocity';
const NO_EINS: ReadonlySet<string> = new Set();

export function MetricsPage() {
  const { data: all, isLoading, isError, error } = useDafMetrics();
  const [filters, setFilters] = useState<MetricFilters>(DEFAULT_METRIC_FILTERS);
  const [sortKey, setSortKey] = useState<SortKey>('eoy_assets');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [showFilters, setShowFilters] = useState(false);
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
    const types = new Set<string>();
    const states = new Set<string>();
    const majors = new Set<string>();
    for (const r of rows) {
      if (r.type) types.add(r.type);
      if (r.state) states.add(r.state);
      if (r.ntee_major) majors.add(r.ntee_major);
    }
    return {
      types: [...types].sort(),
      states: [...states].sort(),
      majors: [...majors].sort(),
    };
  }, [rows]);

  const matched = useMemo(() => applyMetricFilters(rows, filters), [rows, filters]);
  // The In ledger switch, off, takes the sponsors already in the ledger out
  // of everything below: the cards, the charts, the table and the file.
  const ledger = useMemo(() => {
    const inIt = (ein: string) => !!ledgerEins?.has(ein);
    const view = ledgerView(matched, inIt, showInLedger || !activeCharityId, NO_EINS);
    const sponsors = new Set<string>();
    for (const r of matched) if (inIt(r.ein)) sponsors.add(r.ein);
    return { ...view, sponsors: sponsors.size };
  }, [matched, ledgerEins, showInLedger, activeCharityId]);
  const filtered = ledger.visible;
  const stats = useMemo(() => computeMetricStats(filtered), [filtered]);

  const sorted = useMemo(() => {
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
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
      setSortDir(k === 'name' ? 'asc' : 'desc');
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
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className="btn shrink-0 bg-ink-100 px-3 py-3 text-sm text-ink-700 dark:bg-ink-800 dark:text-ink-200"
          >
            Filters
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
            <ChipRow label="Type" values={options.types} selected={filters.types} onToggle={(v) => setFilters((f) => ({ ...f, types: toggle(f.types, v) }))} />
            <ChipRow label="State" values={options.states} selected={filters.states} onToggle={(v) => setFilters((f) => ({ ...f, states: toggle(f.states, v) }))} scroll />
            <ChipRow
              label="Category"
              values={options.majors}
              selected={filters.nteeMajors}
              onToggle={(v) => setFilters((f) => ({ ...f, nteeMajors: toggle(f.nteeMajors, v) }))}
              labelFor={(m) => `${m} · ${nteeMajorLabel(m)}`}
            />
            <ChipRow
              label="Asset tier"
              values={ASSET_TIERS.map((t) => t.id)}
              selected={filters.assetTiers}
              onToggle={(v) => setFilters((f) => ({ ...f, assetTiers: toggle(f.assetTiers, v) }))}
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
              {/* Stat cards */}
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                <Stat label="Sponsors" value={stats.sponsors.toLocaleString()} how="distinct EINs" />
                <Stat label="EOY assets" value={compactMoney(stats.totalAssets)} how="sum of year-end assets" />
                <Stat label="Wtd payout" value={fmtPct(stats.weightedPayout)} how="Σ grants ÷ Σ average assets" />
                <Stat label="Wtd avg grant" value={fmtMoney(stats.weightedAvgGrant)} how="Σ grants ÷ Σ accounts" />
                <Stat label="Net flow" value={fmtMoney(stats.totalNetFlow)} how="Σ contributions − Σ grants" />
                <Stat label="Wtd velocity" value={fmtRatio(stats.weightedVelocity)} how="Σ (contrib. + grants) ÷ Σ assets" />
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
                <table className="w-full min-w-[760px] text-xs tabular-nums">
                  <thead className="text-ink-500 dark:text-ink-400">
                    <tr>
                      <Th onClick={() => toggleSort('name')} active={sortKey === 'name'} dir={sortDir} align="left">Sponsor</Th>
                      <Th onClick={() => toggleSort('year')} active={sortKey === 'year'} dir={sortDir}>Yr</Th>
                      <th className="px-1 py-1 text-left font-medium">St</th>
                      <Th onClick={() => toggleSort('eoy_assets')} active={sortKey === 'eoy_assets'} dir={sortDir}>EOY Assets</Th>
                      <Th onClick={() => toggleSort('accounts')} active={sortKey === 'accounts'} dir={sortDir}>Accts</Th>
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
                        <td className="px-1 text-right">{fmtMoney(r.eoy_assets)}</td>
                        <td className="px-1 text-right">{fmtInt(r.accounts)}</td>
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
    </div>
  );
}

function toggle(arr: string[], v: string): string[] {
  return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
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
            Each adds up every row the search and filters leave. &ldquo;Wtd&rdquo; (weighted) means the totals
            are divided, as written under the card, so a large sponsor counts for more than a small one; it is
            not the average of the sponsors&apos; own figures.
          </HowRow>
          <HowRow term="Latest yr">
            Ticked, each sponsor has one row: its most recent year in the data. Unticked, every year of every
            sponsor is listed, and the cards add across the years.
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
  labelFor,
  scroll,
}: {
  label: string;
  values: string[];
  selected: string[];
  onToggle: (v: string) => void;
  labelFor?: (v: string) => string;
  scroll?: boolean;
}) {
  return (
    <div>
      <div className="mb-1 text-xs font-medium text-ink-500 dark:text-ink-400">{label}</div>
      <div className={['flex flex-wrap gap-1', scroll ? 'max-h-24 overflow-y-auto' : ''].join(' ')}>
        {values.map((v) => (
          <button
            key={v}
            type="button"
            // Colour alone says which are on; this says it to a screen reader.
            aria-pressed={selected.includes(v)}
            onClick={() => onToggle(v)}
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
    </div>
  );
}
