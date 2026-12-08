import { useMemo, useState } from 'react';
import { BULK_FIELDS, pickFields, planBulkAccept } from '@/lib/bulkAccept';
import { FIELD_LABEL, type ScalarField } from '@/lib/research';
import { usePendingScalars, useRunBulkAccept, type BulkAcceptResult } from '@/state/bulkAccept';

const n = (v: number) => v.toLocaleString('en-US');
const plural = (v: number, one: string, many: string) => `${n(v)} ${v === 1 ? one : many}`;

// Bulk-accept (card #2): an admin saves the suggested website and the two
// phones to every sponsor record that has none, in one go, instead of a rep
// pressing Accept on each. People and fit are never touched here: those stay
// in the Suggested panel on each sponsor's Update page.
//
// It works on the charity whose page this is, not on whichever charity is
// picked in the top bar.
export function BulkAcceptCard({ charityId }: { charityId: string }) {
  const pending = usePendingScalars(charityId);
  const run = useRunBulkAccept(charityId);
  const [highOnly, setHighOnly] = useState(true);
  const [picked, setPicked] = useState<Record<ScalarField, boolean>>({
    website: true,
    filing_phone: true,
    website_phone: true,
  });
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<BulkAcceptResult | null>(null);

  const plan = useMemo(
    () => (pending.data ? planBulkAccept(pending.data.findings, pending.data.records, { highOnly }) : null),
    [pending.data, highOnly],
  );
  const steps = useMemo(() => (plan ? pickFields(plan, picked) : []), [plan, picked]);
  const values = steps.reduce((sum, s) => sum + s.values.length, 0);

  // Nothing suggested for this charity, and nothing just saved: no card.
  const anything = (pending.data?.findings.length ?? 0) > 0;
  if (pending.isLoading || (!anything && !result && !pending.error)) return null;

  async function accept() {
    setResult(null);
    try {
      setResult(await run.mutateAsync(steps));
    } catch {
      // Shown below from the mutation's own error.
    } finally {
      setConfirming(false);
    }
  }

  const busy = run.isPending;
  const left = plan?.left;

  return (
    <section className="card space-y-3" aria-label="Suggested websites and phones">
      <div>
        <h2 className="font-semibold">Suggested websites and phones</h2>
        <p className="text-xs text-ink-500 dark:text-ink-400">
          Found in public sources for sponsors whose record has none. Accepting here saves them to those records in
          one go. Suggested people and fit are not touched: a rep reviews those one by one on each sponsor's Update
          page.
        </p>
      </div>

      {pending.error ? (
        <p className="text-sm text-red-600">{(pending.error as Error).message}</p>
      ) : (
        plan && (
          <>
            <div className="space-y-1.5">
              {BULK_FIELDS.map((field) => (
                <label key={field} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={picked[field]}
                    disabled={busy || plan.counts[field] === 0}
                    onChange={(e) => {
                      setConfirming(false);
                      setPicked((p) => ({ ...p, [field]: e.target.checked }));
                    }}
                  />
                  <span>{FIELD_LABEL[field]}</span>
                  <span className="text-ink-500 dark:text-ink-400">{n(plan.counts[field])}</span>
                </label>
              ))}
            </div>

            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4"
                checked={highOnly}
                disabled={busy}
                onChange={(e) => {
                  setConfirming(false);
                  setHighOnly(e.target.checked);
                }}
              />
              <span>
                Only the ones marked high confidence
                <span className="block text-xs text-ink-500 dark:text-ink-400">
                  A website phone seen on a single page of their site is marked medium.
                </span>
              </span>
            </label>

            {left && left.hasValue + left.several + left.lessSure > 0 && (
              <p className="text-xs text-ink-500 dark:text-ink-400">
                Left for a rep:{' '}
                {[
                  left.hasValue ? `${n(left.hasValue)} where the record already has a value` : null,
                  left.several ? `${n(left.several)} where more than one was suggested` : null,
                  left.lessSure ? `${n(left.lessSure)} of lower confidence` : null,
                ]
                  .filter(Boolean)
                  .join(', ')}
                .
              </p>
            )}

            {busy && run.progress ? (
              <p className="text-sm text-ink-600 dark:text-ink-300" role="status">
                Saving... {n(run.progress.done)} of {plural(run.progress.total, 'sponsor', 'sponsors')}. Keep this page
                open.
              </p>
            ) : confirming ? (
              <div className="space-y-2">
                <p className="text-sm">
                  This saves {plural(values, 'value', 'values')} to {plural(steps.length, 'sponsor record', 'sponsor records')}.
                  Each can still be changed on the sponsor's Update page.
                </p>
                <div className="flex gap-2">
                  <button type="button" className="btn-primary flex-1 py-2 text-sm" onClick={accept}>
                    Save {n(values)}
                  </button>
                  <button type="button" className="btn-ghost flex-1 py-2 text-sm" onClick={() => setConfirming(false)}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="btn-primary w-full py-2 text-sm"
                disabled={values === 0}
                onClick={() => {
                  run.reset();
                  setResult(null);
                  setConfirming(true);
                }}
              >
                {values === 0
                  ? 'Nothing to accept'
                  : `Accept ${n(values)} for ${plural(steps.length, 'sponsor', 'sponsors')}`}
              </button>
            )}
          </>
        )
      )}

      {result && !busy && (
        <p className="text-sm text-ink-700 dark:text-ink-200" role="status">
          Saved {plural(result.values, 'value', 'values')} on {plural(result.sponsors, 'sponsor', 'sponsors')}.
          {result.changedSince > 0 &&
            ` ${plural(result.changedSince, 'sponsor was', 'sponsors were')} skipped: the record changed while this ran.`}
        </p>
      )}
      {run.error && !busy && (
        <p className="text-sm text-red-600">
          Stopped: {(run.error as Error).message} What was saved before this stays saved. Press Accept again for the
          rest.
        </p>
      )}
    </section>
  );
}
