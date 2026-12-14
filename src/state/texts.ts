import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { edgeFunctions, type MeetingMessage } from '@/lib/edgeFunctions';
import { supabase } from '@/lib/supabase';
import { TEXT_COLUMNS, TEXT_NUMBER_COLUMNS, isOnItsWay, type TextMessage, type TextNumber } from '@/lib/texts';

// Text messages on a charity's line (to-do card #7, step 5).
//
// Every question here is asked on its own and answers "not known" where the
// text_messages migration has not run: the API refuses it, and then nothing
// about texts is shown anywhere.

// Whether texts are switched on for a line. Null where the column does not
// exist yet, and while it is still being asked.
function useLineTextsAnswer(lineId: string | null | undefined): boolean | null {
  const q = useQuery({
    queryKey: ['phone_line_texts', lineId],
    enabled: !!lineId,
    // Read again when a page that shows the button is opened half a minute
    // on, and when the rep comes back to the app: a switch turned off by an
    // admin was kept for five minutes, Text button and all. The server
    // refuses a send on a line that is off either way.
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    retry: false,
    queryFn: async (): Promise<boolean | null> => {
      const { data, error } = await supabase.from('phone_lines').select('texts_enabled').eq('id', lineId!).maybeSingle();
      if (error) return null;
      const on = (data as unknown as { texts_enabled: boolean | null } | null)?.texts_enabled;
      return typeof on === 'boolean' ? on : null;
    },
  });
  return q.data ?? null;
}

// For the Text button: not known is a no.
export function useLineTexts(lineId: string | null | undefined): boolean {
  return useLineTextsAnswer(lineId) === true;
}

// For the super admin's Phone line card, which shows the switch only where
// it can be read.
export function useLineTextsSwitch(lineId: string | null | undefined): { known: boolean; on: boolean } {
  const on = useLineTextsAnswer(lineId);
  return { known: on !== null, on: on === true };
}

// Turns texts on or off for a line. The database lets only a super admin.
export function useSetLineTexts() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { lineId: string; on: boolean }): Promise<boolean> => {
      const { data, error } = await supabase.rpc('set_line_texts', { p_line_id: vars.lineId, p_on: vars.on });
      if (error) throw error;
      return data === true;
    },
    onSuccess: (on, vars) => {
      qc.setQueryData(['phone_line_texts', vars.lineId], on);
    },
  });
}

// The name a line's public texting pages show: the organization as it is
// registered with the phone company. `known` is false where the text_terms
// migration has not run, and then the card shows no box for it.
export function useLineTextsBrand(lineId: string | null | undefined): { known: boolean; name: string | null } {
  const q = useQuery({
    queryKey: ['phone_line_texts_brand', lineId],
    enabled: !!lineId,
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: async (): Promise<{ known: boolean; name: string | null }> => {
      const { data, error } = await supabase.from('phone_lines').select('texts_brand_name').eq('id', lineId!).maybeSingle();
      if (error || !data) return { known: false, name: null };
      const name = (data as unknown as { texts_brand_name: string | null }).texts_brand_name;
      return { known: true, name: name ?? null };
    },
  });
  return q.data ?? { known: false, name: null };
}

// Sets or clears that name. The database lets only a super admin.
export function useSetLineTextsBrand() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { lineId: string; name: string }): Promise<string | null> => {
      const { data, error } = await supabase.rpc('set_line_texts_brand', { p_line_id: vars.lineId, p_name: vars.name });
      if (error) throw error;
      return typeof data === 'string' && data ? data : null;
    },
    onSuccess: (name, vars) => {
      qc.setQueryData(['phone_line_texts_brand', vars.lineId], { known: true, name });
      qc.invalidateQueries({ queryKey: ['text_terms', vars.lineId] });
    },
  });
}

// What a line's three public pages show: the name typed for them and the
// line's number. Read signed out. Null for an address that names no line, a
// line that is not active, a line with no name typed, and a database where
// the text_terms migration has not run: the pages say "not set up" for all
// four alike.
export type TextTerms = { brand_name: string; phone_number: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function useTextTerms(lineId: string | null | undefined) {
  const id = lineId && UUID.test(lineId) ? lineId : null;
  return useQuery({
    queryKey: ['text_terms', id],
    enabled: !!id,
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: async (): Promise<TextTerms | null> => {
      const { data, error } = await supabase.rpc('text_terms', { p_line_id: id! });
      if (error) return null;
      const row = (Array.isArray(data) ? data[0] : data) as Partial<TextTerms> | null | undefined;
      if (!row || typeof row.brand_name !== 'string' || !row.brand_name || typeof row.phone_number !== 'string') return null;
      return { brand_name: row.brand_name, phone_number: row.phone_number };
    },
  });
}

// A sponsor's texts, newest first, for History. Null where the table does
// not exist. Read again every few seconds while one is still on its way, and
// now and then while texts are on, so a reply shows without a reload.
export function useCustomerTexts(customerId: string | null | undefined, enabled: boolean, textsOn: boolean) {
  return useQuery({
    queryKey: ['texts', 'customer', customerId],
    enabled: enabled && !!customerId,
    retry: false,
    queryFn: async (): Promise<TextMessage[] | null> => {
      const { data, error } = await supabase
        .from('text_messages')
        .select(TEXT_COLUMNS)
        .eq('customer_id', customerId!)
        .order('created_at', { ascending: false })
        .limit(500);
      if (error) return null;
      return (data ?? []) as unknown as TextMessage[];
    },
    refetchInterval: (query) => {
      const rows = query.state.data;
      // Refused once, it is not asked again until the page is loaded again.
      if (rows === null) return false;
      const HOUR = 60 * 60_000;
      const waiting = (rows ?? []).some((t) => isOnItsWay(t) && Date.now() - new Date(t.created_at).getTime() < HOUR);
      return waiting ? 5_000 : textsOn ? 60_000 : false;
    },
  });
}

// What the app knows about one number for one charity: whether a rep has
// ticked that the person agreed, and whether they have said STOP. Null when
// nothing is known yet.
export function useTextNumber(charityId: string | null | undefined, number: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ['texts', 'number', charityId, number],
    enabled: enabled && !!charityId && !!number,
    staleTime: 15_000,
    // Let a visible STOP notice clear after the sponsor texts START.
    refetchInterval: query => query.state.data?.opted_out_at ? 60_000 : false,
    retry: false,
    queryFn: async (): Promise<TextNumber | null> => {
      const { data, error } = await supabase
        .from('text_numbers')
        .select(TEXT_NUMBER_COLUMNS)
        .eq('charity_id', charityId!)
        .eq('phone_number', number!)
        .maybeSingle();
      if (error) return null;
      return (data as unknown as TextNumber | null) ?? null;
    },
  });
}

export function useSendText() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { meeting?: MeetingMessage; charityId: string; customerId: string; contactId?: string | null; body: string; agreed?: boolean }) =>
      edgeFunctions.textSend({
        ...vars.meeting,
        charity_id: vars.charityId,
        customer_id: vars.customerId,
        ...(vars.contactId ? { contact_id: vars.contactId } : {}),
        body: vars.body,
        ...(vars.agreed ? { agreed: true } : {}),
      }),
    // A refused send may have written a row too (the number said STOP, or
    // the phone service turned it down), so History is read again either way.
    // The line's switch too: a send refused because texts are off takes the
    // Text button away at once.
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['texts'] });
      void qc.invalidateQueries({ queryKey: ['phone_line_texts'] });
    },
  });
}

// --- Texts from a number no one sponsor has ----------------------------------------

// The texts that came in to a charity's line and could not be put on one
// sponsor, newest first: the last thirty days of them, those set aside left
// out. Null where the table does not exist; then nothing is shown.
export function useTextsToFile(charityId: string | null | undefined) {
  return useQuery({
    queryKey: ['texts', 'to-file', charityId],
    enabled: !!charityId,
    staleTime: 30_000,
    // Refused once, it is not asked again until the page is loaded again.
    refetchInterval: (query) => (query.state.data === null ? false : 2 * 60_000),
    retry: false,
    queryFn: async (): Promise<TextMessage[] | null> => {
      const since = new Date(Date.now() - 30 * 24 * 60 * 60_000).toISOString();
      const { data, error } = await supabase
        .from('text_messages')
        .select(TEXT_COLUMNS)
        .eq('charity_id', charityId!)
        .eq('direction', 'inbound')
        .is('customer_id', null)
        .is('set_aside_at', null)
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) return null;
      return (data ?? []) as unknown as TextMessage[];
    },
  });
}

// The texts of the last thirty days that a member said were not from a
// sponsor, newest first, so that a wrong press can be taken back. Asked only
// once the question above has been answered, so a database without the table
// is refused once and not twice. Null where the table does not exist.
export function useTextsSetAside(charityId: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['texts', 'set-aside', charityId],
    enabled: enabled && !!charityId,
    staleTime: 30_000,
    refetchInterval: (query) => (query.state.data === null ? false : 2 * 60_000),
    retry: false,
    queryFn: async (): Promise<TextMessage[] | null> => {
      const since = new Date(Date.now() - 30 * 24 * 60 * 60_000).toISOString();
      const { data, error } = await supabase
        .from('text_messages')
        .select(TEXT_COLUMNS)
        .eq('charity_id', charityId!)
        .eq('direction', 'inbound')
        .is('customer_id', null)
        .not('set_aside_at', 'is', null)
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) return null;
      return (data ?? []) as unknown as TextMessage[];
    },
  });
}

// Files a text that matched no one sponsor, and the others from its number,
// under a sponsor and optionally one of its people. The database lets any
// member of the charity.
export function useFileText() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { textId: string; customerId: string; contactId: string | null }) => {
      const { error } = await supabase.rpc('file_text', {
        p_text_id: args.textId,
        p_customer_id: args.customerId,
        p_contact_id: args.contactId,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['texts'] }),
  });
}

// Says a text that came in, and the others from its number, were not from a
// sponsor. They leave "Texts to file" and stay on record. With `aside` false
// it takes that back, and they return to "Texts to file".
export function useSetTextAside() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { textId: string; aside: boolean }) => {
      const { error } = await supabase.rpc('set_text_aside', { p_text_id: args.textId, p_aside: args.aside });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['texts'] }),
  });
}

// The charity's texts with its sponsors since a moment, newest first, for the
// charity-wide Activity page (card #23). A text that is filed on no sponsor
// yet is left out: every line of that page links to its sponsor. An empty
// list, never an error, while the table does not exist or cannot be read.
export const CHARITY_TEXTS_LIMIT = 1000;
export function useCharityTexts(charityId: string | null | undefined, since: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ['texts', 'charity', charityId, since],
    enabled: enabled && !!charityId && !!since,
    retry: false,
    staleTime: 60_000,
    queryFn: async (): Promise<TextMessage[]> => {
      const { data, error } = await supabase
        .from('text_messages')
        .select(TEXT_COLUMNS)
        .eq('charity_id', charityId!)
        .not('customer_id', 'is', null)
        .gte('created_at', since!)
        .order('created_at', { ascending: false })
        .limit(CHARITY_TEXTS_LIMIT);
      if (error) return [];
      return (data ?? []) as unknown as TextMessage[];
    },
  });
}
