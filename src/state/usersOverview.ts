import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { supabase } from '@/lib/supabase';
import { useIsSuperAdmin } from '@/state/profile';
import { rangeStartIso, type ActivityRange } from '@/state/myActivity';

export interface UserOverviewRow {
  userId: string;
  email: string | null;
  fullName: string | null;
  appSeconds: number;
  visitSeconds: number;
  activeDays: number;
  noteCount: number;
  callCount: number;
}

// Per-user activity rollup across all charities, for the super-admin Users
// table. Backed by the super_admin_user_overview() RPC, which returns no rows
// unless the caller is a super admin - so the query is also enabled-gated on
// useIsSuperAdmin() to avoid a pointless round trip for everyone else.
//
// `range` bounds the window. The boundary is computed in UTC to match the RPC's
// UTC active-days bucketing; 'all' passes no `since`, preserving all-time totals.
export function useUsersOverview(range: ActivityRange) {
  const isSuper = useIsSuperAdmin();
  const since = rangeStartIso(range, 'UTC');
  return useQuery({
    queryKey: ['users-overview', range],
    enabled: isSuper,
    queryFn: async (): Promise<UserOverviewRow[]> => {
      const { data, error } = await supabase.rpc('super_admin_user_overview', {
        since: since ?? undefined,
      });
      if (error) throw error;
      return (data ?? []).map((r) => ({
        userId: r.user_id,
        email: r.email,
        fullName: r.full_name,
        appSeconds: r.app_seconds ?? 0,
        visitSeconds: r.visit_seconds ?? 0,
        activeDays: r.active_days ?? 0,
        noteCount: r.note_count ?? 0,
        callCount: r.call_count ?? 0,
      }));
    },
  });
}

// ---------------------------------------------------------------------------
// Which charities each account is in (to-do card #11).
//
// A super admin's sign-in may read every charity_members row and every
// profile, and may write any membership: the rule on charity_members is "an
// admin of the charity, or a super admin" for every action. So the Users
// screen reads and writes the table directly, as the Members screen of one
// charity does, and needs no function of its own.
// ---------------------------------------------------------------------------

export type MemberRole = 'admin' | 'rep';

export interface AccountMembership {
  userId: string;
  charityId: string;
  role: MemberRole;
  deactivatedAt: string | null;
}

// Every membership on the project, grouped by account.
export function useAllMemberships() {
  const isSuper = useIsSuperAdmin();
  return useQuery({
    queryKey: ['users-memberships'],
    enabled: isSuper,
    queryFn: async (): Promise<Map<string, AccountMembership[]>> => {
      const { data, error } = await supabase
        .from('charity_members')
        .select('charity_id, user_id, role, deactivated_at');
      if (error) throw error;
      const byUser = new Map<string, AccountMembership[]>();
      for (const m of data ?? []) {
        const list = byUser.get(m.user_id) ?? [];
        list.push({ userId: m.user_id, charityId: m.charity_id, role: m.role, deactivatedAt: m.deactivated_at });
        byUser.set(m.user_id, list);
      }
      return byUser;
    },
  });
}

export interface AccountFlags {
  isSuperAdmin: boolean;
  suspended: boolean;
}

// What is true of an account whatever charity it is in.
export function useAccountFlags() {
  const isSuper = useIsSuperAdmin();
  return useQuery({
    queryKey: ['users-flags'],
    enabled: isSuper,
    queryFn: async (): Promise<Map<string, AccountFlags>> => {
      const { data, error } = await supabase.from('profiles').select('id, is_super_admin, suspended_at');
      if (error) throw error;
      return new Map(
        (data ?? []).map((p) => [p.id, { isSuperAdmin: p.is_super_admin === true, suspended: p.suspended_at !== null }]),
      );
    },
  });
}

function useMembershipWrite<A extends { userId: string; charityId: string }>(write: (args: A) => Promise<void>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: (_d, args) => {
      qc.invalidateQueries({ queryKey: ['users-memberships'] });
      // The same rows as that charity's own Members screen and pickers.
      qc.invalidateQueries({ queryKey: ['members', args.charityId] });
      qc.invalidateQueries({ queryKey: ['charity_members_named', args.charityId] });
    },
  });
}

// Puts an account into a charity it has no membership in. The person is in at
// once: the joined date is stamped now, as an approved sign-in request stamps
// it, because the Members screen leaves out a member with no joined date.
export function useAddToCharity() {
  const { user } = useAuth();
  return useMembershipWrite(async (args: { userId: string; charityId: string; role: MemberRole }) => {
    const now = new Date().toISOString();
    const { error } = await supabase.from('charity_members').insert({
      charity_id: args.charityId,
      user_id: args.userId,
      role: args.role,
      invited_by: user?.id ?? null,
      invited_at: now,
      accepted_at: now,
      deactivated_at: null,
    });
    if (error) throw error;
  });
}

export function useSetMembershipRole() {
  return useMembershipWrite(async (args: { userId: string; charityId: string; role: MemberRole }) => {
    const { error } = await supabase
      .from('charity_members')
      .update({ role: args.role })
      .eq('charity_id', args.charityId)
      .eq('user_id', args.userId);
    if (error) throw error;
  });
}

// Take out is the Members screen's Deactivate: the person loses the charity,
// and what they wrote there stays. Put back clears it.
export function useSetMembershipActive() {
  return useMembershipWrite(async (args: { userId: string; charityId: string; active: boolean }) => {
    const { error } = await supabase
      .from('charity_members')
      .update({ deactivated_at: args.active ? null : new Date().toISOString() })
      .eq('charity_id', args.charityId)
      .eq('user_id', args.userId);
    if (error) throw error;
  });
}
