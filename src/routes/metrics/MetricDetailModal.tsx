import { useMemo, useState } from 'react';
import { Modal } from '@/components/Modal';
import { AddToLedgerPanel } from '@/components/AddToLedgerPanel';
import { ResearchChips } from '@/components/ResearchChips';
import { nteeMajorLabel } from '@/lib/bmfLookups';
import type { LedgerOrgInput } from '@/lib/customerHelpers';
import type { ResearchSubject } from '@/lib/researchLinks';
import { sponsorFlags } from '@/lib/sponsorFlags';
import { bmfOrgToLedgerInput, useBmfOrg, type DafMetricRow } from '@/state/orgs';
import {
  avgGrantClass,
  fmtInt,
  fmtMoney,
  fmtPct,
  fmtRatio,
  netFlowClass,
  payoutClass,
  velocityClass,
} from './metricBands';
import { FLAG_TONE } from './SponsorFlagBadge';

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
  // What the data says about the sponsor besides its figures. Both are empty
  // until the status columns are loaded, and then nothing is drawn.
  const flags = head ? sponsorFlags(head) : [];
  const statusWords = [head?.operating_status, head?.vetted_status].filter(
    (v): v is string => !!v && v.trim() !== '',
  );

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
    <Modal title={title} onClose={onClose}>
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
        {flags.map((f) => (
          <p key={f.kind} className={`rounded-lg px-3 py-2 text-xs font-medium ${FLAG_TONE[f.kind]}`}>
            {f.detail}
          </p>
        ))}
        {statusWords.length > 0 && (
          <p className="text-xs text-ink-500 dark:text-ink-400">
            Status in the data: {statusWords.join(' · ')}
          </p>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-xs tabular-nums">
            <thead className="text-ink-500 dark:text-ink-400">
              <tr className="text-right">
                <th className="py-1 text-left font-medium">Year</th>
                <th className="font-medium">Accts</th>
                <th className="font-medium">Contrib</th>
                <th className="font-medium">Grants</th>
                <th className="font-medium">Assets</th>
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
                  <td>{fmtInt(r.accounts)}</td>
                  <td>{fmtMoney(r.contributions)}</td>
                  <td>{fmtMoney(r.grants)}</td>
                  <td>{fmtMoney(r.eoy_assets)}</td>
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
          * payout uses end-of-year assets only (prior-year assets unavailable).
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
