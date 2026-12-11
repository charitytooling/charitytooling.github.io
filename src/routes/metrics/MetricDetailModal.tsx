import { useMemo, useState } from 'react';
import { Modal } from '@/components/Modal';
import { AddToLedgerPanel } from '@/components/AddToLedgerPanel';
import { ResearchChips } from '@/components/ResearchChips';
import { SponsorStatusNote } from '@/components/SponsorFlags';
import { nteeMajorLabel } from '@/lib/bmfLookups';
import type { LedgerOrgInput } from '@/lib/customerHelpers';
import type { ResearchSubject } from '@/lib/researchLinks';
import { bmfOrgToLedgerInput, useBmfOrg, type DafMetricRow } from '@/state/orgs';
import {
  assetsChangeByYear,
  avgGrantClass,
  fmtChange,
  fmtInt,
  fmtMoney,
  fmtPct,
  fmtRatio,
  fmtYearEnd,
  netFlowClass,
  payoutClass,
  velocityClass,
} from './metricBands';

export function MetricDetailModal({
  ein,
  rows,
  charityId,
  inLedger,
  onClose,
}: {
  ein: string;
  rows: DafMetricRow[];
  charityId: string | null;
  inLedger: boolean;
  onClose: () => void;
}) {
  const series = useMemo(
    () => rows.filter((r) => r.ein === ein).sort((a, b) => a.year - b.year),
    [rows, ein],
  );
  const head = series[series.length - 1];
  const title = head?.name ?? ein;
  // Each year's assets against the year before, and, where the data has them,
  // the day each fiscal year ends. That column waits for the dates: the first
  // data load did not bring them.
  const change = useMemo(() => assetsChangeByYear(series), [series]);
  const hasYearEnds = series.some((r) => fmtYearEnd(r.end_of_tax_period) !== '');

  // The sponsor's row in the IRS list: its address, for the research links
  // and for the ledger. A couple of dozen sponsors are not in that list, and
  // those are added by name alone.
  const bmf = useBmfOrg(ein);
  const org = bmf.data ?? null;
  const lookedUp = !bmf.isLoading;
  const [typedName, setTypedName] = useState('');
  const knownName = org?.name ?? head?.name ?? null;
  const name = knownName ?? (typedName.trim() || null);

  const toAdd: LedgerOrgInput | null = !lookedUp
    ? null
    : org
      ? bmfOrgToLedgerInput(org)
      : name
        ? { ein, name, state: head?.state ?? null }
        : null;

  const researchSubject: ResearchSubject = {
    display_name: name,
    ein,
    address_line1: org?.street ?? null,
    city: org?.city ?? null,
    state: org?.state ?? head?.state ?? null,
    postal_code: org?.zip ?? null,
    customer_contacts: [],
  };

  return (
    <Modal title={title} onClose={onClose} wide>
      <div className="space-y-3 text-sm">
        <div className="flex flex-wrap gap-1.5 text-xs text-ink-500 dark:text-ink-400">
          <span>EIN {ein}</span>
          {head?.type && <span>· {head.type}</span>}
          {head?.subtype && <span>· {head.subtype}</span>}
          {head?.state && <span>· {head.state}</span>}
          {head?.ntee_major && (
            <span>
              · {head.ntee_major}
              {nteeMajorLabel(head.ntee_major) ? ` · ${nteeMajorLabel(head.ntee_major)}` : ''}
            </span>
          )}
        </div>
        {/* Closed, unconfirmed or a gap: nothing until the statuses are loaded. */}
        <SponsorStatusNote row={head} />
        {/* Eleven columns: each keeps its figure on one line with room
            between, and on a phone the table scrolls sideways. */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs tabular-nums [&_td:not(:first-child)]:pl-3 [&_td]:whitespace-nowrap [&_th:not(:first-child)]:pl-3 [&_th]:whitespace-nowrap">
            <thead className="text-ink-500 dark:text-ink-400">
              <tr className="text-right">
                <th className="py-1 text-left font-medium">Year</th>
                {hasYearEnds && <th className="text-left font-medium">Ends</th>}
                <th className="font-medium">Accts</th>
                <th className="font-medium">Contrib</th>
                <th className="font-medium">Grants</th>
                <th className="font-medium">Assets</th>
                <th className="font-medium" title="Change in year-end assets from the year before">
                  Change
                </th>
                <th className="font-medium">Payout</th>
                <th className="font-medium">Avg&nbsp;Grant</th>
                <th className="font-medium">Net&nbsp;Flow</th>
                <th className="font-medium">Vel.</th>
              </tr>
            </thead>
            <tbody>
              {series.map((r) => (
                <tr key={r.year} className="border-t border-ink-100 text-right dark:border-ink-800">
                  <td className="py-1 text-left">{r.year}</td>
                  {hasYearEnds && (
                    <td className="text-left text-ink-500 dark:text-ink-400">
                      {fmtYearEnd(r.end_of_tax_period) || '—'}
                    </td>
                  )}
                  <td>{fmtInt(r.accounts)}</td>
                  <td>{fmtMoney(r.contributions)}</td>
                  <td>{fmtMoney(r.grants)}</td>
                  <td>{fmtMoney(r.eoy_assets)}</td>
                  <td className="text-ink-600 dark:text-ink-300">
                    {fmtChange(change.get(r.year))}
                  </td>
                  <td className={payoutClass(r.payout_pct)}>
                    {fmtPct(r.payout_pct)}
                    {r.payout_approx ? '*' : ''}
                  </td>
                  <td className={avgGrantClass(r.avg_grant)}>{fmtMoney(r.avg_grant)}</td>
                  <td className={netFlowClass(r.net_flow)}>{fmtMoney(r.net_flow)}</td>
                  <td className={velocityClass(r.velocity)}>{fmtRatio(r.velocity)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-ink-400 dark:text-ink-500">
          Change: year-end assets against the year before; blank where that year is missing. * payout uses
          end-of-year assets only (prior-year assets unavailable).
        </p>

        <div>
          <h3 className="mb-1 text-sm font-semibold">Research</h3>
          <div className="flex flex-wrap gap-2 text-xs">
            <ResearchChips subject={researchSubject} />
          </div>
        </div>

        <AddToLedgerPanel org={toAdd} charityId={charityId} inLedger={inLedger}>
          {lookedUp && !org && (
            <div className="space-y-2">
              <p className="text-xs text-ink-500 dark:text-ink-400">
                {bmf.isError
                  ? 'The address could not be loaded, so this sponsor is added by name, with no address.'
                  : 'This sponsor is not in the IRS list held here, so it is added by name, with no address.'}
              </p>
              {!knownName && (
                <input
                  className="field"
                  placeholder="Sponsor name (needed to add it)"
                  aria-label="Sponsor name"
                  value={typedName}
                  onChange={(e) => setTypedName(e.target.value)}
                />
              )}
            </div>
          )}
        </AddToLedgerPanel>
      </div>
    </Modal>
  );
}
