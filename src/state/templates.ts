import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/lib/database.types';
import { fillFields, type FieldValues } from '@/lib/fields';

export type TemplateRow = Database['public']['Tables']['email_templates']['Row'];
export type TemplateKind = TemplateRow['kind'];

export function useTemplates(charityId: string | null, kind?: TemplateKind) {
  return useQuery({
    queryKey: ['templates', charityId, kind ?? 'all'],
    enabled: !!charityId,
    queryFn: async (): Promise<TemplateRow[]> => {
      let q = supabase.from('email_templates').select('*').eq('charity_id', charityId!);
      if (kind) q = q.eq('kind', kind);
      const { data, error } = await q.order('name');
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useUpsertTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (
      input: Database['public']['Tables']['email_templates']['Insert'] & { id?: string },
    ) => {
      const { id, ...rest } = input;
      if (id) {
        const { error } = await supabase.from('email_templates').update(rest).eq('id', id);
        if (error) throw error;
        return { id, ...rest };
      } else {
        const { data, error } = await supabase
          .from('email_templates')
          .insert(rest)
          .select()
          .single();
        if (error) throw error;
        return data;
      }
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['templates', vars.charity_id] });
    },
  });
}

export function useDeleteTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('email_templates').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['templates'] });
    },
  });
}

/**
 * Fill the `{{fields}}` in a template for an email. A field that is empty, or
 * that is not a field, is left as a `[[...]]` marker and never as a blank:
 * see `fillFields` in `@/lib/fields` (to-do card #8).
 */
export function renderTemplate(body: string, vars: FieldValues): string {
  return fillFields(body, vars, 'email').text;
}
