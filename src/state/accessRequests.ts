// Sign-in requests: a signed-in person with no charity membership waits for a
// super admin to approve them. The database side is
// supabase/migrations/20261204000000_charity_access_requests.sql.

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { edgeFunctions } from '@/lib/edgeFunctions';
import { supabase } from '@/lib/supabase';
import type { Database, Json } from '@/lib/database.types';
import { useIsSuperAdmin } from './profile';
import { markTutorialDue } from './tutorial';

// 'member'   super admin or active charity member: the app
// 'off'      a charity admin turned their access off
// 'none'     no membership, has not asked yet
// 'pending'  asked, waiting
// 'rejected' not approved (a status only; the account is not blocked)
export type AccessState = 'member' | 'off' | 'none' | 'pending' | 'rejected';

export interface AccessInfo {
  state: AccessState;
  note: string | null;
  requested_at: string | null;
  created?: boolean;
}

export type AccessRequest = Database['public']['Tables']['charity_access_requests']['Row'];

const STATES: AccessState[] = ['member', 'off', 'none', 'pending', 'rejected'];

function parseInfo(raw: Json | null): AccessInfo {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const state = STATES.find((s) => s === o.state);
  if (!state) throw new Error('Unexpected answer from charity_access_state');
  return {
    state,
    note: typeof o.note === 'string' ? o.note : null,
    requested_at: typeof o.requested_at === 'string' ? o.requested_at : null,
    created: o.created === true,
  };
}

// The last state seen for this account on this device. RequireAuth uses it so
// a returning member is not held on a loading screen while the check runs.
const hintKey = (userId: string) => `ct.access.${userId}`;
export function readAccessHint(userId: string | undefined): AccessState | null {
  if (!userId) return null;
  try {
    const v = window.localStorage.getItem(hintKey(userId));
    return STATES.find((s) => s === v) ?? null;
  } catch {
    return null;
  }
}
function writeAccessHint(userId: string, state: AccessState) {
  // The first time this device sees the account let in (approved while it
  // waited, an invite, a code, or a first sign-in here), check for a first visit.
  // A member this device already knew is left alone.
  if (state === 'member' && readAccessHint(userId) !== 'member') markTutorialDue(userId);
  try {
    window.localStorage.setItem(hintKey(userId), state);
  } catch {
    /* private mode: no hint, the check still runs */
  }
}

export const accessStateKey = (userId: string | undefined) => ['access-state', userId] as const;

export function useAccessState(opts: { poll?: boolean } = {}) {
  const { user } = useAuth();
  return useQuery({
    queryKey: accessStateKey(user?.id),
    enabled: !!user,
    queryFn: async (): Promise<AccessInfo> => {
      const { data, error } = await supabase.rpc('charity_access_state');
      if (error) throw error;
      const info = parseInfo(data);
      writeAccessHint(user!.id, info.state);
      return info;
    },
    // If the check itself fails (offline, or the database function is not
    // there yet), RequireAuth lets the person through as before: row security
    // still hides every charity's data from a non-member.
    retry: 1,
    staleTime: 30_000,
    refetchInterval: opts.poll ? 60_000 : false,
    refetchOnWindowFocus: opts.poll ? 'always' : true,
  });
}

// Creates the request when the person has none, or changes their note while it
// is pending. The waiting screen then asks the access-requests function to
// email the super admin (see Access.tsx).
export async function requestCharityAccess(note?: string): Promise<AccessInfo> {
  const { data, error } = await supabase.rpc('request_charity_access', note === undefined ? {} : { p_note: note });
  if (error) throw error;
  return parseInfo(data);
}

export function storeAccessInfo(qc: QueryClient, userId: string, info: AccessInfo) {
  writeAccessHint(userId, info.state);
  qc.setQueryData(accessStateKey(userId), info);
}

// The note form on the waiting screen.
export function useSaveAccessNote() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (note: string) => requestCharityAccess(note),
    onSuccess: (info) => {
      if (user) storeAccessInfo(qc, user.id, info);
    },
  });
}

// ---- Super admin: the Sign-in requests page ---------------------------------

export function useAccessRequests() {
  const isSuper = useIsSuperAdmin();
  return useQuery({
    queryKey: ['access-requests'],
    enabled: isSuper,
    queryFn: async (): Promise<AccessRequest[]> => {
      const { data, error } = await supabase
        .from('charity_access_requests')
        .select('*')
        .order('requested_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    refetchInterval: 60_000,
  });
}

// The number waiting, for Settings, its Admin link and the Admin page card.
// Zero for anyone who is not a super admin (the query does not run).
export function usePendingAccessCount(): number {
  const isSuper = useIsSuperAdmin();
  const { data } = useQuery({
    queryKey: ['access-requests', 'pending-count'],
    enabled: isSuper,
    queryFn: async (): Promise<number> => {
      const { count, error } = await supabase
        .from('charity_access_requests')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending');
      if (error) throw error;
      return count ?? 0;
    },
    retry: false,
    refetchInterval: 120_000,
  });
  // A disabled query can still have a cached count from a previous role.
  return isSuper ? data ?? 0 : 0;
}

export interface DecideArgs {
  request_id: string;
  decision: 'approve' | 'reject';
  charity_id?: string;
  role?: 'admin' | 'rep';
  note?: string;
}

export function useDecideAccess() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: DecideArgs): Promise<{ request: AccessRequest; emailed: boolean }> => {
      const { data, error } = await supabase.rpc('decide_charity_access', {
        p_request: args.request_id,
        p_decision: args.decision,
        p_charity: args.charity_id ?? null,
        p_role: args.role ?? 'rep',
        p_note: args.note ?? null,
      });
      if (error) throw error;
      // The person is emailed on approval and never on rejection. The decision
      // stands whether or not the email goes out; the page says which.
      let emailed = false;
      if (args.decision === 'approve') {
        try {
          const r = await edgeFunctions.accessNotifyApproved({ request_id: args.request_id });
          emailed = r.sent === true || r.reason === 'already-sent';
        } catch {
          emailed = false;
        }
      }
      return { request: data, emailed };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['access-requests'] });
      qc.invalidateQueries({ queryKey: ['access-request-history'] });
      qc.invalidateQueries({ queryKey: ['charity_members_named'] });
    },
  });
}

export interface AccessEvent {
  id: number;
  at: string;
  actor_id: string | null;
  event: string;
  previous_status: string | null;
  charity_id: string | null;
  role: string | null;
  note: string | null;
}

// One person's history, read from the audit_log rows the database functions write.
export function useAccessHistory(requestId: string | null) {
  return useQuery({
    queryKey: ['access-request-history', requestId],
    enabled: !!requestId,
    queryFn: async (): Promise<AccessEvent[]> => {
      const { data, error } = await supabase
        .from('audit_log')
        .select('id, actor_id, diff, created_at')
        .eq('entity_type', 'access_request')
        .eq('entity_id', requestId!)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []).map((row) => {
        const d = row.diff && typeof row.diff === 'object' && !Array.isArray(row.diff) ? row.diff : {};
        const str = (v: Json | undefined) => (typeof v === 'string' ? v : null);
        return {
          id: row.id,
          at: row.created_at,
          actor_id: row.actor_id,
          event: str(d.event) ?? 'changed',
          previous_status: str(d.previous_status),
          charity_id: str(d.charity_id),
          role: str(d.role),
          note: str(d.note),
        };
      });
    },
  });
}
