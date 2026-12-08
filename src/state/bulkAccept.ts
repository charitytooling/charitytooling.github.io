import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import {
  BULK_FIELDS,
  type BulkAcceptStep,
  type PendingScalar,
  type RecordFacts,
} from '@/lib/bulkAccept';
import type { ScalarField } from '@/lib/research';

// PostgREST / Postgres codes for "no such table": until the research_findings
// migration is applied there is nothing to accept (matches state/research.ts).
const NO_TABLE = new Set(['PGRST205', '42P01']);

const PAGE = 1000;
// Ids per request when reading the records: keeps the address well short.
const ID_CHUNK = 100;
// Sponsors saved at once. Small, so a long run does not crowd out the rep
// who is using the app at the same time.
const WORKERS = 4;

// Every pending suggestion for a website or a phone in one charity, with what
// each of those sponsors' records holds now.
export function usePendingScalars(charityId: string) {
  return useQuery({
    queryKey: ['bulk-accept', charityId],
    // Counts on an admin page go stale as reps work; read them again each visit.
    staleTime: 0,
    queryFn: async (): Promise<{ findings: PendingScalar[]; records: RecordFacts[] }> => {
      const findings: PendingScalar[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from('research_findings')
          .select('id, customer_id, field, proposed_value, confidence')
          .eq('charity_id', charityId)
          .eq('status', 'pending')
          .in('field', BULK_FIELDS)
          .order('id')
          .range(from, from + PAGE - 1);
        if (error) {
          if (NO_TABLE.has(error.code)) return { findings: [], records: [] };
          throw error;
        }
        findings.push(...((data ?? []) as PendingScalar[]));
        if (!data || data.length < PAGE) break;
      }

      const ids = [...new Set(findings.map((f) => f.customer_id))];
      const records: RecordFacts[] = [];
      for (let i = 0; i < ids.length; i += ID_CHUNK) {
        const { data, error } = await supabase
          .from('customers')
          .select('id, archived_at, website, filing_phone, website_phone')
          .in('id', ids.slice(i, i + ID_CHUNK));
        if (error) throw error;
        records.push(...(data ?? []));
      }
      return { findings, records };
    },
  });
}

export type BulkAcceptResult = {
  // Sponsors whose record took at least one value, and how many values.
  sponsors: number;
  values: number;
  // Sponsors skipped because someone filled the record after it was read.
  changedSince: number;
};

// Saves the plan, a few sponsors at a time. Each sponsor is one update to
// its record and then one update per suggestion, the same two writes the
// Suggested panel makes for a single Accept, so the audit log, the
// completeness score and who-reviewed-it all behave as they do there.
//
// The record update only lands while each field still holds what was read:
// a value a rep typed in the meantime is never overwritten, and that
// sponsor's suggestions are left pending.
//
// A run that fails part-way has saved whole sponsors only up to that point.
// Running it again picks up the rest, because what was saved is no longer
// pending.
export function useRunBulkAccept(charityId: string) {
  const qc = useQueryClient();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const mutation = useMutation({
    mutationFn: async (steps: BulkAcceptStep[]): Promise<BulkAcceptResult> => {
      const result: BulkAcceptResult = { sponsors: 0, values: 0, changedSince: 0 };
      let next = 0;
      let done = 0;
      let failed: unknown = null;
      setProgress({ done: 0, total: steps.length });

      async function saveOne(step: BulkAcceptStep) {
        const patch: Partial<Record<ScalarField, string>> = {};
        for (const v of step.values) patch[v.field] = v.value;
        let update = supabase.from('customers').update(patch).eq('id', step.customerId);
        for (const v of step.values) {
          update = v.was === null ? update.is(v.field, null) : update.eq(v.field, v.was);
        }
        const { data, error } = await update.select('id');
        if (error) throw error;
        if (!data || data.length === 0) {
          result.changedSince += 1;
          return;
        }
        result.sponsors += 1;
        for (const v of step.values) {
          const { error: findingError } = await supabase
            .from('research_findings')
            .update({ status: 'accepted', applied_value: { value: v.value } })
            .eq('id', v.findingId)
            .eq('status', 'pending');
          if (findingError) throw findingError;
          result.values += 1;
        }
      }

      async function worker() {
        while (!failed && next < steps.length) {
          const step = steps[next++];
          try {
            await saveOne(step);
          } catch (e) {
            failed = e;
            return;
          }
          done += 1;
          setProgress({ done, total: steps.length });
        }
      }

      await Promise.all(Array.from({ length: Math.min(WORKERS, steps.length) }, worker));
      if (failed) throw failed;
      return result;
    },
    onSettled: () => {
      // Whatever was saved shows everywhere a record or its suggestions do.
      qc.invalidateQueries({ queryKey: ['bulk-accept', charityId] });
      qc.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'customers' });
      qc.invalidateQueries({ queryKey: ['customer'] });
      qc.invalidateQueries({ queryKey: ['research-findings'] });
      qc.invalidateQueries({ queryKey: ['next-incomplete'] });
    },
  });

  return { ...mutation, progress };
}
