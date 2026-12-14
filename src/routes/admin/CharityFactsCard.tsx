import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { supabase } from '@/lib/supabase';
import { isGateOpen } from '@/lib/donationGate';
import {
  FACTS_COUNTED,
  FACT_SECTIONS,
  STANDARD_TAX_RECEIPT_ANSWER,
  factsMissing,
  grantAddressLine,
  type FactColumn,
} from '@/lib/fields';
import { useCharityFactsColumns } from '@/state/fields';
import type { Database } from '@/lib/database.types';

type CharityRow = Database['public']['Tables']['charities']['Row'];
type FactValues = Record<FactColumn, string>;

const BOXES = FACT_SECTIONS.flatMap((s) => s.boxes);

function valuesOf(charity: CharityRow): FactValues {
  const out = {} as FactValues;
  for (const b of BOXES) out[b.column] = charity[b.column] ?? '';
  return out;
}

// Charity facts (to-do card #8): the charity's facts in one form, saved once.
// The FAQ, the call script and emails fill them in wherever the wording names
// one. The facts kept elsewhere already (name, EIN, payee, address, ACH) are
// shown here and edited where they live, so nothing is stored twice.
//
// Any member reads the facts; only an admin of the charity saves them, and
// the database holds that rule. Hidden until the fact columns exist.
export function CharityFactsCard({ charity, canEdit }: { charity: CharityRow; canEdit: boolean }) {
  const hasColumns = useCharityFactsColumns();
  const qc = useQueryClient();
  const missing = factsMissing(charity);
  // Open while there is something to fill in.
  const [open, setOpen] = useState(missing.length > 0);
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { isDirty, isSubmitting },
  } = useForm<FactValues>({ defaultValues: valuesOf(charity) });

  // What was saved, or what another admin saved, replaces the boxes, except a
  // box this person has typed in and not saved: that one is kept. Saving
  // Settings or Donation instructions reads the charity again too, and must
  // not empty what is being typed here.
  useEffect(() => {
    reset(valuesOf(charity), { keepDirtyValues: true, keepDirty: true });
  }, [charity, reset]);

  const save = useMutation({
    mutationFn: async (values: FactValues) => {
      const patch: Partial<CharityRow> = { facts_updated_at: new Date().toISOString() };
      for (const b of BOXES) patch[b.column] = values[b.column].trim() || null;
      const { error } = await supabase.from('charities').update(patch).eq('id', charity.id);
      if (error) throw error;
    },
    onSuccess: (_data, values) => {
      // Nothing here is unsaved now, so the charity read again below fills
      // every box with what the database holds.
      reset(values);
      qc.invalidateQueries({ queryKey: ['charity', charity.id] });
      qc.invalidateQueries({ queryKey: ['charities_facts'] });
    },
  });

  if (!hasColumns) return null;

  const headerId = `facts-header-${charity.id}`;
  const panelId = `facts-panel-${charity.id}`;
  const address = grantAddressLine(charity);

  return (
    <form data-update-dirty={isDirty} className="card space-y-4" onSubmit={handleSubmit((v) => save.mutateAsync(v))}>
      <button
        type="button"
        id={headerId}
        aria-controls={panelId}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="-m-2 flex w-[calc(100%+1rem)] items-center justify-between gap-2 rounded-lg p-2 text-left hover:bg-ink-50 dark:hover:bg-ink-900 focus:outline-none focus:ring-2 focus:ring-accent/40"
      >
        <h2 className="font-semibold">
          Charity facts
          {isDirty && <span className="ml-2 text-xs text-amber-600">unsaved</span>}
        </h2>
        <span
          className={`shrink-0 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
            missing.length === 0
              ? 'border-green-600/40 bg-green-600/10 text-green-700 dark:text-green-400'
              : 'border-amber-600/40 bg-amber-500/10 text-amber-700 dark:text-amber-400'
          }`}
        >
          {missing.length === 0
            ? `All ${FACTS_COUNTED} filled`
            : `${FACTS_COUNTED - missing.length} of ${FACTS_COUNTED} filled`}
        </span>
      </button>

      {open && (
        <div id={panelId} role="region" aria-labelledby={headerId} className="space-y-4">
          <p className="text-sm text-ink-500 dark:text-ink-400">
            Saved once. The FAQ, the call script and emails fill these in wherever the wording names one. Type each
            the way you would say it to a sponsor.
            {!canEdit && ' Only an admin of this charity can change them.'}
          </p>

          <div className="space-y-2">
            <Kept
              label="Name and EIN"
              value={[charity.name, charity.ein?.trim()].filter(Boolean).join(' · ')}
              warn={charity.ein?.trim() ? undefined : 'No EIN yet'}
              where="Charity details"
            />
            {canEdit && <EinLookup charity={charity} onUse={(column, value) => setValue(column, value, { shouldDirty: true })} />}
          </div>

          {FACT_SECTIONS.map((section) => (
            <fieldset key={section.title} className="space-y-3" disabled={!canEdit}>
              <legend className="text-xs font-bold uppercase tracking-wide text-ink-500 dark:text-ink-400">
                {section.title}
              </legend>
              {section.boxes.map((b) => (
                <div key={b.column}>
                  <label className="label" htmlFor={`${b.column}-${charity.id}`}>
                    {b.label}
                    {b.optional && <span className="font-normal"> (optional)</span>}
                  </label>
                  {b.lines ? (
                    <textarea id={`${b.column}-${charity.id}`} className="field" rows={b.lines} {...register(b.column)} />
                  ) : (
                    <input id={`${b.column}-${charity.id}`} className="field" {...register(b.column)} />
                  )}
                  {b.hint && <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">{b.hint}</p>}
                  {b.column === 'fact_tax_receipt_answer' && canEdit && (
                    <button
                      type="button"
                      className="mt-1 text-xs font-medium text-accent"
                      onClick={() => setValue('fact_tax_receipt_answer', STANDARD_TAX_RECEIPT_ANSWER, { shouldDirty: true })}
                    >
                      Use the standard answer
                    </button>
                  )}
                </div>
              ))}
            </fieldset>
          ))}

          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wide text-ink-500 dark:text-ink-400">
              Receiving a grant
            </div>
            <Kept
              label="Checks payable to"
              value={charity.check_payable_to?.trim() ?? ''}
              warn={charity.check_payable_to?.trim() ? undefined : 'Not filled in yet'}
              where="Receipts & donations"
            />
            <Kept
              label="Mailing address for grants"
              value={address}
              warn={address ? undefined : 'Not filled in yet'}
              where="Receipts & donations"
            />
            <Kept
              label="ACH"
              value={isGateOpen('ach', charity) ? 'Yes: bank details are saved' : 'No: no bank details saved'}
              where="Receipts & donations"
            />
          </div>

          {save.error && <p className="text-red-600 text-sm">{(save.error as Error).message}</p>}
          {canEdit && (
            <button type="submit" className="btn-primary w-full" disabled={!isDirty || isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save'}
            </button>
          )}
        </div>
      )}
    </form>
  );
}

// A fact kept somewhere else on this page: shown, with where to change it.
function Kept({ label, value, warn, where }: { label: string; value: string; warn?: string; where: string }) {
  return (
    <div>
      <div className="label">{label}</div>
      <div className="rounded-lg border border-dashed border-ink-200 px-3 py-2 text-sm dark:border-ink-700">
        <span>
          {value}
          {value && warn ? ' · ' : ''}
          {warn && <span className="font-semibold text-amber-700 dark:text-amber-400">{warn}</span>}
        </span>
        <div className="text-xs text-ink-500 dark:text-ink-400">Kept under {where}.</div>
      </div>
    </div>
  );
}

type IrsRow = Pick<
  Database['public']['Tables']['bmf_orgs']['Row'],
  'ein' | 'name' | 'street' | 'city' | 'state' | 'zip' | 'revenue' | 'tax_period'
>;

// Reads the charity's EIN in the IRS list of exempt organizations the app
// already holds for Search, and offers what it finds. Each offer fills one
// box; nothing is saved until the admin presses Save.
function EinLookup({ charity, onUse }: { charity: CharityRow; onUse: (column: FactColumn, value: string) => void }) {
  const digits = (charity.ein ?? '').replace(/\D/g, '');
  const [state, setState] = useState<'idle' | 'loading' | 'none' | 'error' | IrsRow>('idle');

  async function look() {
    setState('loading');
    const dashed = `${digits.slice(0, 2)}-${digits.slice(2)}`;
    const { data, error } = await supabase
      .from('bmf_orgs')
      .select('ein, name, street, city, state, zip, revenue, tax_period')
      .in('ein', [digits, dashed])
      .limit(1);
    if (error) setState('error');
    else setState(data?.[0] ?? 'none');
  }

  if (digits.length !== 9) return null;

  const row = typeof state === 'object' ? state : null;
  const year = row?.tax_period?.slice(0, 4) ?? '';
  const revenue = row?.revenue != null && row.revenue > 0 ? `$${row.revenue.toLocaleString('en-US')}` : '';
  const irsAddress = row ? [row.street, row.city, [row.state, row.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ') : '';
  const sameName = row ? row.name.trim().toLowerCase() === charity.name.trim().toLowerCase() : true;

  return (
    <div className="space-y-2">
      <button type="button" className="btn-ghost w-full py-2 text-sm" onClick={() => void look()} disabled={state === 'loading'}>
        {state === 'loading' ? 'Looking...' : 'Look up this EIN in the IRS list'}
      </button>
      {state === 'none' && (
        <p className="text-xs text-ink-500 dark:text-ink-400">The IRS list the app holds has no organization with this EIN.</p>
      )}
      {state === 'error' && <p className="text-xs text-red-600">The IRS list could not be read. Try again.</p>}
      {row && (
        <div className="rounded-lg border border-ink-200 p-3 text-sm dark:border-ink-700 space-y-2">
          <div className="text-xs text-ink-500 dark:text-ink-400">
            What the IRS list says. Use fills the box below; nothing is saved until you press Save.
          </div>
          <Offer label="Registered name" value={row.name} note={sameName ? 'Same as the name above.' : undefined} onUse={sameName ? undefined : () => onUse('fact_legal_name', row.name)} />
          <Offer label="Latest filing year" value={year} onUse={year ? () => onUse('fact_form_990_year', year) : undefined} />
          <Offer label="Revenue" value={revenue} note={revenue ? undefined : 'Not in the IRS list for this organization.'} onUse={revenue ? () => onUse('fact_revenue', revenue) : undefined} />
          <Offer label="Address" value={irsAddress} note="For reference. The address is changed in Charity details or Receipts & donations." />
        </div>
      )}
    </div>
  );
}

function Offer({ label, value, note, onUse }: { label: string; value: string; note?: string; onUse?: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="text-xs text-ink-500 dark:text-ink-400">{label}</div>
        {value && <div className="break-words">{value}</div>}
        {note && <div className="text-xs text-ink-500 dark:text-ink-400">{note}</div>}
      </div>
      {onUse && (
        <button
          type="button"
          className="shrink-0 rounded-md border border-ink-200 bg-white px-2 py-1 text-xs dark:border-ink-700 dark:bg-ink-900"
          onClick={onUse}
        >
          Use
        </button>
      )}
    </div>
  );
}
