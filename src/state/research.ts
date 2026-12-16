import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Json } from '@/lib/database.types';
import { hasFitColumns, isFit, verdictPatch } from '@/lib/fit';
import {
  contactPatch,
  contactValue,
  fitPatchFromSuggestion,
  fitValue,
  isBlankContact,
  isScalarField,
  scalarValue,
  type ContactPatch,
  type FindingRow,
} from '@/lib/research';
import { primaryContact, sortedContacts, useUpdateCustomer, type CustomerRow } from './customers';
import { useCreateContact, useUpdateContact } from './contacts';

// PostgREST / Postgres codes for "no such table". Until the research_findings
// migration is applied the app should behave exactly as before, so a missing
// table reads as "no suggestions" instead of an error.
const NO_TABLE = new Set(['PGRST205', '42P01']);

export function usePendingFindings(customerId: string | undefined) {
  return useQuery({
    queryKey: ['research-findings', customerId],
    enabled: !!customerId,
    queryFn: async (): Promise<FindingRow[]> => {
      const { data, error } = await supabase
        .from('research_findings')
        .select('*')
        .eq('customer_id', customerId!)
        .eq('status', 'pending')
        .order('created_at', { ascending: true });
      if (error) {
        if (NO_TABLE.has(error.code)) return [];
        throw error;
      }
      const agent = (row: FindingRow) => row.model === 'research-agent' || row.model === 'staff-page-reader';
      return (data ?? []).sort((a,b) => Number(agent(b)) - Number(agent(a)));
    },
  });
}

// What the rep decided about one finding.
//   accept: write the suggested value to the record as found
//   edit:   write the rep's corrected value instead
//   reject: write nothing
// `value` is required for edit: a string for website and the two phones, a
// ContactPatch for a person, and the rep's own verdict (fit, not_fit or
// unsure) for a fit suggestion they disagreed with.
export type ReviewDecision =
  | { finding: FindingRow; decision: 'accept' }
  | { finding: FindingRow; decision: 'edit'; value: string | ContactPatch }
  | { finding: FindingRow; decision: 'reject' };

// Review one finding. Accept and edit save through the same mutations the
// Update form uses (useUpdateCustomer, useCreateContact, useUpdateContact),
// so completeness, the audit log and cache invalidation behave exactly as
// they do for a value a rep typed.
//
// Fit: agreeing saves the suggestion's verdict, scope and note to the record
// as its fit. Disagreeing and picking another verdict saves that verdict as
// the rep's own judgment. Neither archives anything, and fit is no part of
// completeness. Until the customer_fit migration is applied the record has
// nowhere to hold fit, and a review only records whether the rep agreed.
export function useReviewFinding(customer: CustomerRow) {
  const qc = useQueryClient();
  const updateCustomer = useUpdateCustomer(customer.id);
  const createContact = useCreateContact();
  const updateContact = useUpdateContact();

  return useMutation({
    mutationFn: async (input: ReviewDecision): Promise<void> => {
      const { finding } = input;
      if (finding.model === 'research-agent' || finding.model === 'staff-page-reader') {
        const patch = input.decision === 'reject' ? {} : input.decision === 'edit'
          ? input.value : contactPatch(contactValue(finding.proposed_value), finding.source_url);
        const { error } = await supabase.rpc('review_agent_contact', {
          finding: finding.id, team: customer.charity_id, sponsor: customer.id, decision: input.decision, patch,
        });
        if (error) throw error;
        for (const key of ['customer','customers','contacts','prepared-contacts']) {
          void qc.invalidateQueries({ queryKey: [key] });
        }
        return;
      }
      let applied: Json | null = null;

      if (input.decision !== 'reject') {
        if (isScalarField(finding.field)) {
          const value =
            input.decision === 'edit' ? String(input.value).trim() : scalarValue(finding.proposed_value);
          if (!value) throw new Error('Nothing to save: the value is empty.');
          await updateCustomer.mutateAsync({ [finding.field]: value });
          applied = { value };
        } else if (finding.field === 'contact') {
          const patch: ContactPatch =
            input.decision === 'edit'
              ? (input.value as ContactPatch)
              : contactPatch(contactValue(finding.proposed_value), finding.source_url);
          // Opening a record creates an empty primary contact. Fill that row
          // instead of leaving it blank beside the new person.
          const primary = primaryContact(customer);
          if (primary && isBlankContact(primary)) {
            await updateContact.mutateAsync({ id: primary.id, customer_id: customer.id, patch });
          } else {
            const existing = sortedContacts(customer);
            await createContact.mutateAsync({
              customer_id: customer.id,
              charity_id: customer.charity_id,
              is_primary: existing.length === 0,
              sort_order: existing.length,
              ...patch,
            });
          }
          applied = patch;
        } else if (finding.field === 'fit' && hasFitColumns(customer)) {
          if (input.decision === 'edit') {
            if (!isFit(input.value)) throw new Error('Pick fit, not a fit or unsure.');
            await updateCustomer.mutateAsync(verdictPatch(input.value));
            applied = { fit: input.value };
          } else {
            const patch = fitPatchFromSuggestion(fitValue(finding.proposed_value), finding.id);
            await updateCustomer.mutateAsync(patch);
            applied = { fit: patch.fit, fit_scope: patch.fit_scope, fit_note: patch.fit_note };
          }
        }
      }

      const status =
        input.decision === 'reject' ? 'rejected' : input.decision === 'edit' ? 'edited' : 'accepted';
      // reviewed_by and reviewed_at are stamped by a database trigger.
      const { error } = await supabase
        .from('research_findings')
        .update({ status, applied_value: applied })
        .eq('id', finding.id);
      if (error) throw error;
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['research-supply', customer.charity_id] });
      qc.invalidateQueries({ queryKey: ['research-findings', customer.id] });
    },
  });
}
