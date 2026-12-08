import { Link } from 'react-router-dom';
import {
  CLEAR_FIT,
  FIT_LABEL,
  FIT_OPTIONS,
  FIT_SCOPES,
  FIT_SCOPE_LABEL,
  NOT_JUDGED_LABEL,
  fitDetail,
  fitSourceLine,
  hasFitColumns,
  isFitScope,
  verdictPatch,
  type Fit,
  type FitPatch,
} from '@/lib/fit';
import type { CustomerRow } from '@/state/customers';
import { askConfirm } from '@/components/ConfirmDialog';

// Fit on the sponsor record: whether the sponsor is worth a rep's time.
// FitEditor is the block on the Update page; FitSummary is the read-only
// entry on the Contact page. Neither archives anything, and fit is no part of
// the completeness score.

// The DOM id the Contact page's "Set it" link scrolls to, through the Update
// page's ?focus= handling.
export const FIT_DOM_ID = 'field-fit';

type FitShown = Pick<CustomerRow, 'fit' | 'fit_scope' | 'fit_note'>;

export function FitEditor({
  value,
  sourceLine,
  onChange,
}: {
  // What the form shows: the saved record with any unsaved change on top.
  value: FitShown;
  // Where the saved value came from and when; null while a change is on its
  // way to the server, so a stale line never sits beside a new verdict.
  sourceLine: string | null;
  onChange: (patch: FitPatch) => void;
}) {
  async function onClear() {
    const losing = fitDetail(value);
    if (losing && !(await askConfirm(`Clear the fit? This also removes: ${losing}`, { confirmLabel: 'Clear', danger: true }))) return;
    onChange(CLEAR_FIT);
  }

  return (
    <section id={FIT_DOM_ID} tabIndex={-1} className="card space-y-3 focus:outline-none" aria-label="Fit">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-semibold">Fit</h2>
        {value.fit ? (
          <button
            type="button"
            className="text-xs text-ink-500 dark:text-ink-400 hover:text-ink-700 dark:hover:text-ink-200"
            onClick={onClear}
          >
            Clear
          </button>
        ) : (
          <span className="text-xs text-ink-400 dark:text-ink-500">{NOT_JUDGED_LABEL}</span>
        )}
      </div>
      <p className="text-xs text-ink-500 dark:text-ink-400 !mt-1">
        Is this sponsor worth pursuing? Marking it does not archive it.
      </p>

      <div className="flex gap-2" role="group" aria-label="Fit">
        {FIT_OPTIONS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={value.fit === f}
            className={`${value.fit === f ? 'btn-primary' : 'btn-ghost'} flex-1 py-2 text-sm`}
            onClick={() => {
              if (value.fit !== f) onChange(verdictPatch(f));
            }}
          >
            {FIT_LABEL[f]}
          </button>
        ))}
      </div>

      {value.fit && (
        <>
          <div>
            <label className="label" htmlFor="field-fit_scope">Where its funds can go</label>
            <select
              id="field-fit_scope"
              className="field"
              value={value.fit_scope ?? ''}
              onChange={(e) => onChange({ fit_scope: isFitScope(e.target.value) ? e.target.value : null })}
            >
              <option value="">(not known)</option>
              {FIT_SCOPES.map((s) => (
                <option key={s} value={s}>{FIT_SCOPE_LABEL[s]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="field-fit_note">Why, in one line</label>
            <input
              id="field-fit_note"
              className="field"
              maxLength={200}
              placeholder="e.g. Local only: funds nonprofits in one county"
              value={value.fit_note ?? ''}
              onChange={(e) => onChange({ fit_note: e.target.value || null })}
            />
          </div>
        </>
      )}

      {sourceLine && <p className="text-xs text-ink-400 dark:text-ink-500">{sourceLine}</p>}
    </section>
  );
}

const PILL: Record<Fit, string> = {
  fit: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
  not_fit: 'bg-ink-200 text-ink-700 dark:bg-ink-700 dark:text-ink-100',
  unsure: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
};

export function FitPill({ fit }: { fit: Fit }) {
  return (
    <span className={`shrink-0 px-2 py-0.5 rounded-full text-xs font-medium ${PILL[fit]}`}>
      {FIT_LABEL[fit]}
    </span>
  );
}

// Read-only. Renders nothing until the record can hold a fit (the
// customer_fit migration). A record nobody has judged says so, in grey, so
// the gap is visible; fit is changed on the Update page.
export function FitSummary({ customer }: { customer: CustomerRow }) {
  if (!hasFitColumns(customer)) return null;
  const detail = fitDetail(customer);
  const source = fitSourceLine(customer);
  return (
    <div className="min-w-0 sm:col-span-2">
      <div className="text-xs text-ink-500 dark:text-ink-400">Fit</div>
      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-700 dark:text-ink-200">
        {customer.fit ? (
          <FitPill fit={customer.fit} />
        ) : (
          <span className="text-ink-400 dark:text-ink-500">{NOT_JUDGED_LABEL}</span>
        )}
        {detail && <span className="min-w-0 break-words">{detail}</span>}
        {!customer.fit && !customer.archived_at && (
          <Link
            to={`/update?id=${customer.id}&focus=${FIT_DOM_ID}`}
            className="text-xs text-accent hover:underline"
          >
            Set it
          </Link>
        )}
      </div>
      {source && <div className="text-xs text-ink-400 dark:text-ink-500">{source}</div>}
    </div>
  );
}
