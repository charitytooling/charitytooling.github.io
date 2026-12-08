// Bulk-accept (card #2): which suggested websites and phones can be saved to
// many sponsor records in one go. Only the three plain facts are ever taken
// (website, the phone on the Form 990, the phone on their website), only
// where the record has none, and only when there is exactly one suggestion
// to take. People and fit stay with a rep, one by one, in the Suggested
// panel. Kept free of React and Supabase so the rule can be read on its own.
import type { Json } from '@/lib/database.types';
import { scalarValue, type ScalarField } from '@/lib/research';

export const BULK_FIELDS: ScalarField[] = ['website', 'filing_phone', 'website_phone'];

// A pending suggestion for one of the three facts.
export type PendingScalar = {
  id: string;
  customer_id: string;
  field: ScalarField;
  proposed_value: Json;
  confidence: string | null;
};

// What the sponsor's record holds now.
export type RecordFacts = { id: string; archived_at: string | null } & Record<ScalarField, string | null>;

// One value to save. `was` is what the record held when it was read (null or
// an empty string), so the save can refuse a record someone has filled since.
export type BulkAcceptValue = { field: ScalarField; findingId: string; value: string; was: string | null };
export type BulkAcceptStep = { customerId: string; values: BulkAcceptValue[] };

export type BulkAcceptPlan = {
  steps: BulkAcceptStep[];
  // Values that would be saved, by fact.
  counts: Record<ScalarField, number>;
  // Suggestions left for a rep, by reason.
  left: { hasValue: number; several: number; lessSure: number; archived: number };
};

const isBlank = (v: string | null | undefined) => !v || !v.trim();

export function planBulkAccept(
  findings: PendingScalar[],
  records: RecordFacts[],
  opts: { highOnly: boolean },
): BulkAcceptPlan {
  const byId = new Map(records.map((r) => [r.id, r]));
  const counts: Record<ScalarField, number> = { website: 0, filing_phone: 0, website_phone: 0 };
  const left = { hasValue: 0, several: 0, lessSure: 0, archived: 0 };

  // Suggestions for the same fact on the same sponsor, together.
  const groups = new Map<string, PendingScalar[]>();
  for (const f of findings) {
    const key = `${f.customer_id}:${f.field}`;
    const g = groups.get(key);
    if (g) g.push(f);
    else groups.set(key, [f]);
  }

  const steps = new Map<string, BulkAcceptStep>();
  for (const group of groups.values()) {
    const first = group[0];
    const record = byId.get(first.customer_id);
    // A record this member cannot read is left alone.
    if (!record) continue;
    if (record.archived_at) {
      left.archived += group.length;
      continue;
    }
    const was = record[first.field];
    if (!isBlank(was)) {
      left.hasValue += group.length;
      continue;
    }
    // Two sources that disagree are a rep's call, not a bulk one.
    const values = new Set(group.map((f) => scalarValue(f.proposed_value)).filter(Boolean));
    if (values.size !== 1 || group.length !== 1) {
      left.several += group.length;
      continue;
    }
    if (opts.highOnly && first.confidence !== 'high') {
      left.lessSure += 1;
      continue;
    }
    const step = steps.get(first.customer_id) ?? { customerId: first.customer_id, values: [] };
    step.values.push({ field: first.field, findingId: first.id, value: [...values][0], was: was ?? null });
    steps.set(first.customer_id, step);
    counts[first.field] += 1;
  }
  return { steps: [...steps.values()], counts, left };
}

// The plan cut down to the facts the admin ticked.
export function pickFields(plan: BulkAcceptPlan, picked: Record<ScalarField, boolean>): BulkAcceptStep[] {
  return plan.steps
    .map((s) => ({ customerId: s.customerId, values: s.values.filter((v) => picked[v.field]) }))
    .filter((s) => s.values.length > 0);
}
