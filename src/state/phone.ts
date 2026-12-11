import { useSyncExternalStore } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { edgeFunctions } from '@/lib/edgeFunctions';
import { supabase } from '@/lib/supabase';
import {
  CALL_COLUMNS,
  CALL_IN_COLUMNS,
  LINE_COLUMNS,
  REP_PHONE_COLUMNS,
  isLive,
  type Call,
  type CallIn,
  type CallVia,
  type PhoneLine,
  type RepPhone,
  type TranscriptTurn,
} from '@/lib/phone';

const BUCKET = 'call-recordings';

// Whether the database has the phone tables (the phone_calls migration).
// Asking for the table is refused by the API while it does not exist, which is
// the answer. Until it is yes, every screen shows what it did before: Call
// opens the rep's own dialer.
export function usePhoneTables(): boolean {
  const q = useQuery({
    queryKey: ['phone_tables'],
    queryFn: async (): Promise<boolean> => {
      const { error } = await supabase.from('calls').select('id').limit(1);
      return !error;
    },
    // Once the tables exist they stay. While they do not, look again now and
    // then so an open tab picks the migration up without a reload.
    staleTime: (query) => (query.state.data ? Infinity : 5 * 60_000),
    retry: false,
  });
  return q.data === true;
}

// The charity's live line, or null when it has none.
export function usePhoneLine(charityId: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['phone_line', charityId],
    enabled: enabled && !!charityId,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<PhoneLine | null> => {
      const { data, error } = await supabase
        .from('phone_lines')
        .select(LINE_COLUMNS)
        .eq('charity_id', charityId!)
        .eq('active', true)
        .maybeSingle();
      if (error) throw error;
      return (data as unknown as PhoneLine | null) ?? null;
    },
  });
}

// The phone the signed-in rep answers on, proved or not, or null.
export function useMyRepPhone(userId: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['rep_phone', userId],
    enabled: enabled && !!userId,
    staleTime: 60_000,
    queryFn: async (): Promise<RepPhone | null> => {
      const { data, error } = await supabase
        .from('rep_phones')
        .select(REP_PHONE_COLUMNS)
        .eq('user_id', userId!)
        .maybeSingle();
      if (error) throw error;
      return (data as unknown as RepPhone | null) ?? null;
    },
  });
}

// Everything the Call button needs to know: whether this charity has a line
// and this rep has a proved phone. `ready` is false until the tables exist.
export function useAppCalling(charityId: string | null | undefined, userId: string | null | undefined) {
  const hasTables = usePhoneTables();
  const line = usePhoneLine(charityId, hasTables);
  const mine = useMyRepPhone(userId, hasTables && !!line.data);
  return {
    hasTables,
    line: line.data ?? null,
    myPhone: mine.data ?? null,
    ready: hasTables && !!line.data && !!mine.data?.verified_at,
  };
}

// Whether Talk here is switched on for a line (the phone_talk_here migration,
// and then the owner's switch on the line). Asked on its own, and not with
// the line's other columns, so that Call still works on a database where the
// column does not exist yet: there the question is refused, and nothing is
// known. The answer is null then, and while it is still being asked.
function useLineTalkAnswer(lineId: string | null | undefined): boolean | null {
  const q = useQuery({
    queryKey: ['phone_line_talks', lineId],
    enabled: !!lineId,
    // Read again when a page that shows the button is opened half a minute
    // on, and when the rep comes back to the app: a switch turned off by an
    // admin was kept for five minutes, button and all. The server refuses a
    // call on a line that is off either way.
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    retry: false,
    queryFn: async (): Promise<boolean | null> => {
      const { data, error } = await supabase.from('phone_lines').select('talk_enabled').eq('id', lineId!).maybeSingle();
      if (error) return null;
      const on = (data as unknown as { talk_enabled: boolean | null } | null)?.talk_enabled;
      return typeof on === 'boolean' ? on : null;
    },
  });
  return q.data ?? null;
}

// For the buttons: not known is a no.
export function useLineTalks(lineId: string | null | undefined) {
  return useLineTalkAnswer(lineId) === true;
}

// For the super admin's Phone line card, which says "off" only when the
// line's row says so, and says nothing where the switch cannot be read.
export function useLineTalkSwitch(lineId: string | null | undefined): { known: boolean; on: boolean } {
  const on = useLineTalkAnswer(lineId);
  return { known: on !== null, on: on === true };
}

// --- Calls coming in (step 2) ---------------------------------------------------

// The calls that came in to a charity's line and nobody took, newest first:
// the last thirty days of them. Asked with the columns the phone_calls_in
// migration adds, so on a database without them the question is refused, and
// then there is nothing to show and nothing is shown. No call can come in
// before that migration has run and the line's switch is on.
export function useCallsIn(charityId: string | null | undefined) {
  return useQuery({
    queryKey: ['calls', 'in', charityId],
    enabled: !!charityId,
    staleTime: 30_000,
    // Refused once, it is not asked again until the page is loaded again.
    refetchInterval: (query) => (query.state.data === null ? false : 2 * 60_000),
    retry: false,
    queryFn: async (): Promise<CallIn[] | null> => {
      const since = new Date(Date.now() - 30 * 24 * 60 * 60_000).toISOString();
      const { data, error } = await supabase
        .from('calls')
        .select(CALL_IN_COLUMNS)
        .eq('charity_id', charityId!)
        .eq('direction', 'inbound')
        .in('status', ['missed', 'voicemail'])
        .gte('started_at', since)
        .order('started_at', { ascending: false })
        .limit(200);
      if (error) return null;
      return (data ?? []) as unknown as CallIn[];
    },
  });
}

// Files a call that matched no one sponsor under a sponsor, and optionally
// under one of its people. The database lets any member of the charity.
export function useFileCall() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { callId: string; customerId: string; contactId: string | null }) => {
      const { error } = await supabase.rpc('file_call', {
        p_call_id: args.callId,
        p_customer_id: args.customerId,
        p_contact_id: args.contactId,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['calls'] }),
  });
}

// Says a call that came in was not from a sponsor. It leaves "Calls to file".
export function useSetCallAside() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { callId: string; aside: boolean }) => {
      const { error } = await supabase.rpc('set_call_aside', { p_call_id: args.callId, p_aside: args.aside });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['calls'] }),
  });
}

// Whether a line says its recording notice (the phone_notice_switch
// migration). Asked on its own, like the question above: on a database
// without the column it is refused, and then nothing is known and no switch
// is shown. `on` is true until the answer says otherwise, because that is
// what a line does when nobody has touched the switch.
export function useLineNotice(lineId: string | null | undefined): { known: boolean; on: boolean } {
  const q = useQuery({
    queryKey: ['phone_line_notice', lineId],
    enabled: !!lineId,
    staleTime: 60_000,
    retry: false,
    queryFn: async (): Promise<boolean | null> => {
      const { data, error } = await supabase.from('phone_lines').select('notice_enabled').eq('id', lineId!).maybeSingle();
      if (error) return null;
      const on = (data as unknown as { notice_enabled: boolean | null } | null)?.notice_enabled;
      return typeof on === 'boolean' ? on : null;
    },
  });
  return { known: typeof q.data === 'boolean', on: q.data !== false };
}

// Turns a line's recording notice on or off. The database lets only an
// admin of the line's charity do it.
export function useSetLineNotice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { lineId: string; on: boolean }): Promise<boolean> => {
      const { data, error } = await supabase.rpc('set_recording_notice', { p_line_id: vars.lineId, p_on: vars.on });
      if (error) throw error;
      return data === true;
    },
    onSuccess: (on, vars) => {
      qc.setQueryData(['phone_line_notice', vars.lineId], on);
    },
  });
}

// Whether a call was joined with the line's notice switched off. Asked only
// for a call with no notice on record, to tell "off" from "missed".
export function useCallNoticeOff(callId: string, enabled: boolean): boolean {
  const q = useQuery({
    queryKey: ['call_notice_off', callId],
    enabled,
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase.from('calls').select('notice_off').eq('id', callId).maybeSingle();
      if (error) return false;
      return (data as unknown as { notice_off: boolean | null } | null)?.notice_off === true;
    },
  });
  return q.data === true;
}

export function useVerifyStart() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { charityId: string; phone: string }) =>
      edgeFunctions.phoneVerifyStart({ charity_id: vars.charityId, phone: vars.phone }),
    onSettled: () => qc.invalidateQueries({ queryKey: ['rep_phone'] }),
  });
}

export function useVerifyCheck() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { code: string }) => edgeFunctions.phoneVerifyCheck({ code: vars.code }),
    onSettled: () => qc.invalidateQueries({ queryKey: ['rep_phone'] }),
  });
}

export function useForgetPhone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => edgeFunctions.phoneForget(),
    onSettled: () => qc.invalidateQueries({ queryKey: ['rep_phone'] }),
  });
}

// --- The call that is going on ------------------------------------------------
//
// One at a time, for the whole app, so the bar that follows it stays on
// screen when the rep moves from the Calendar to the sponsor's page.

// `over` is set once the call has ended: the bar still says how it ended, and
// Call is free again.
// `via` is 'browser' for a call the rep talks on through this tab (Talk here).
export type ActiveCall = {
  callId: string;
  customerId: string;
  who: string;
  charityId?: string;
  via?: CallVia;
  over?: boolean;
};

let active: ActiveCall | null = null;
const listeners = new Set<() => void>();

function setActive(next: ActiveCall | null) {
  active = next;
  for (const l of listeners) l();
}

export function useActiveCall(): ActiveCall | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => active,
  );
}

export function dismissActiveCall() {
  setActive(null);
}

// The call the bar follows has ended.
export function endActiveCall(callId: string) {
  if (active && active.callId === callId && !active.over) setActive({ ...active, over: true });
}

// Picks up a call that is already going, for example after a reload.
export function followCall(call: ActiveCall) {
  setActive(call);
}

export function useStartCall() {
  return useMutation({
    mutationFn: async (vars: { charityId: string; customerId: string; contactId?: string | null; who: string }) => {
      const res = await edgeFunctions.phoneStart({
        charity_id: vars.charityId,
        customer_id: vars.customerId,
        ...(vars.contactId ? { contact_id: vars.contactId } : {}),
      });
      setActive({ callId: res.call_id, customerId: vars.customerId, who: vars.who, charityId: vars.charityId });
      return res;
    },
  });
}

// One call, read again every few seconds while it is going on.
export function useCall(callId: string | null | undefined) {
  return useQuery({
    queryKey: ['call', callId],
    enabled: !!callId,
    queryFn: async (): Promise<Call | null> => {
      const { data, error } = await supabase.from('calls').select(CALL_COLUMNS).eq('id', callId!).maybeSingle();
      if (error) throw error;
      return (data as unknown as Call | null) ?? null;
    },
    refetchInterval: (query) => {
      const c = query.state.data;
      return !c || isLive(c.status) ? 2500 : false;
    },
  });
}

// A sponsor's calls, to hang on their notes in History. Read again now and
// then while a recording or a transcript is still on its way.
export function useCustomerCalls(customerId: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['calls', 'customer', customerId],
    enabled: enabled && !!customerId,
    queryFn: async (): Promise<Call[]> => {
      const { data, error } = await supabase
        .from('calls')
        .select(CALL_COLUMNS)
        .eq('customer_id', customerId!)
        .order('started_at', { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as unknown as Call[];
    },
    refetchInterval: (query) => {
      const HOUR = 60 * 60_000;
      const waiting = (query.state.data ?? []).some(
        (c) =>
          Date.now() - new Date(c.started_at).getTime() < 3 * HOUR &&
          (isLive(c.status) || c.recording_status === 'pending' || c.transcript_status === 'pending'),
      );
      return waiting ? 10_000 : false;
    },
  });
}

// A call's transcript, read when its fold is opened.
export function useCallTranscript(callId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['call_transcript', callId],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<TranscriptTurn[]> => {
      const { data, error } = await supabase.from('calls').select('transcript').eq('id', callId).maybeSingle();
      if (error) throw error;
      const t = (data as unknown as { transcript: unknown } | null)?.transcript;
      if (!Array.isArray(t)) return [];
      return t.filter(
        (x): x is TranscriptTurn =>
          !!x && typeof x.text === 'string' && typeof x.at === 'number' && (x.who === 'rep' || x.who === 'other'),
      );
    },
  });
}

// A link to a call's audio that works for an hour, made when its fold is
// opened. Only a member of the charity can make one.
export function useRecordingUrl(path: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ['call_recording_url', path],
    enabled: enabled && !!path,
    staleTime: 50 * 60_000,
    gcTime: 50 * 60_000,
    queryFn: async (): Promise<string> => {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path!, 60 * 60);
      if (error) throw error;
      return data.signedUrl;
    },
  });
}
