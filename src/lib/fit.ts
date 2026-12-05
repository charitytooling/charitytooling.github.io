// Fit on the sponsor record: whether a sponsor is worth a rep's time. Labels
// and small pure helpers for the stored value, free of React and Supabase.
//
// Fit never archives a record and never counts toward completeness_score.
import type { Database } from '@/lib/database.types';

type CustomerBase = Database['public']['Tables']['customers']['Row'];

export type Fit = NonNullable<CustomerBase['fit']>;
export type FitScope = NonNullable<CustomerBase['fit_scope']>;

// The fit columns as the app writes them. fit_set_by and fit_set_at are
// stamped by the database and never sent.
export type FitPatch = Partial<
  Pick<CustomerBase, 'fit' | 'fit_scope' | 'fit_note' | 'fit_source' | 'fit_finding_id'>
>;

export const FIT_OPTIONS: Fit[] = ['fit', 'not_fit', 'unsure'];

export const FIT_LABEL: Record<Fit, string> = {
  fit: 'Fit',
  not_fit: 'Not a fit',
  unsure: 'Unsure',
};

export const NOT_JUDGED_LABEL = 'Not judged yet';

export const FIT_SCOPES: FitScope[] = ['local', 'regional', 'statewide', 'national', 'international'];

export const FIT_SCOPE_LABEL: Record<FitScope, string> = {
  local: 'Local',
  regional: 'Regional',
  statewide: 'Statewide',
  national: 'National',
  international: 'International',
};

export function isFit(v: unknown): v is Fit {
  return v === 'fit' || v === 'not_fit' || v === 'unsure';
}

export function isFitScope(v: unknown): v is FitScope {
  return typeof v === 'string' && (FIT_SCOPES as string[]).includes(v);
}

// The fit columns arrive with the customer row once the customer_fit
// migration is applied. Before that the API returns rows without them, and
// the app shows and writes nothing about fit.
export function hasFitColumns(customer: object): boolean {
  return 'fit' in customer;
}

// What a rep's tap on a verdict writes. It is the rep's own judgment, so any
// link to a suggestion is dropped; scope and note are left as they are.
export function verdictPatch(fit: Fit): FitPatch {
  return { fit, fit_source: 'rep', fit_finding_id: null };
}

// Back to "not judged". The database clears the stamps with it.
export const CLEAR_FIT: FitPatch = {
  fit: null,
  fit_scope: null,
  fit_note: null,
  fit_source: null,
  fit_finding_id: null,
};

// The keys a fit change can touch, for callers that hold a draft of the row.
export const FIT_PATCH_KEYS = Object.keys(CLEAR_FIT) as (keyof typeof CLEAR_FIT)[];

// "From a suggestion a rep agreed with · 12/5/2026", or null when not judged.
export function fitSourceLine(
  c: Pick<CustomerBase, 'fit' | 'fit_source' | 'fit_set_at'>,
): string | null {
  if (!c.fit) return null;
  const from = c.fit_source === 'suggestion' ? 'From a suggestion a rep agreed with' : 'Set by a rep';
  if (!c.fit_set_at) return from;
  return `${from} · ${new Date(c.fit_set_at).toLocaleDateString()}`;
}

// "National · Accepts grant recommendations to any US charity"
export function fitDetail(c: Pick<CustomerBase, 'fit_scope' | 'fit_note'>): string | null {
  const parts = [c.fit_scope ? FIT_SCOPE_LABEL[c.fit_scope] : null, c.fit_note?.trim() || null].filter(
    (x): x is string => !!x,
  );
  return parts.length ? parts.join(' · ') : null;
}
