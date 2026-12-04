import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Json } from '@/lib/database.types';
import {
  contactPatch,
  contactValue,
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
      return data ?? [];
    },
  });
}

// What the rep decided about one finding.
//   accept: write the suggested value to the record as found
//   edit:   write the rep's corrected value instead
//   reject: write nothing
// `value` is required for edit: a string for website and the two phones, a
// ContactPatch for a person.
export type ReviewDecision =
  | { finding: FindingRow; decision: 'accept' }
  | { finding: FindingRow; decision: 'edit'; value: string | ContactPatch }
  | { finding: FindingRow; decision: 'reject' };

// Review one finding. Accept and edit save through the same mutations the
// Update form uses (useUpdateCustomer, useCreateContact, useUpdateContact),
// so completeness, the audit log and cache invalidation behave exactly as
// they do for a value a rep typed. A fit suggestion never changes the record:
// accepting it only records that the rep agreed.
export function useReviewFinding(customer: CustomerRow) {
  const qc = useQueryClient();
  const updateCustomer = useUpdateCustomer(customer.id);
  const createContact = useCreateContact();
  const updateContact = useUpdateContact();

  return useMutation({
    mutationFn: async (input: ReviewDecision): Promise<void> => {
      const { finding } = input;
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
      qc.invalidateQueries({ queryKey: ['research-findings', customer.id] });
    },
  });
}
