import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { edgeFunctions, functionRefusal } from '@/lib/edgeFunctions';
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
  // Empty until the account's first sign-in, for a membership an invite made.
  acceptedAt: string | null;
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
        .select('charity_id, user_id, role, accepted_at, deactivated_at');
      if (error) throw error;
      const byUser = new Map<string, AccountMembership[]>();
      for (const m of data ?? []) {
        const list = byUser.get(m.user_id) ?? [];
        list.push({
          userId: m.user_id,
          charityId: m.charity_id,
          role: m.role,
          acceptedAt: m.accepted_at,
          deactivatedAt: m.deactivated_at,
        });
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

export interface AddUserResult {
  email: string;
  // The code that goes with the invite, for when the email does not arrive.
  code: string | null;
  // True when the address turned out to have an account already: it was added
  // at once and not emailed.
  existed: boolean;
  // Charities that could not be added after the invite went out.
  failed: string[];
}

// Adds a person by email address to one or more charities in one role.
//
// The invite function takes one charity, so it gets the first: it makes the
// account and sends the one invite email. The other charities are then written
// for the new account directly, as the sheet writes them, each with a line
// under that charity's Pending invitations so its own admin page shows the
// person as waiting too. Their joined date stays empty until the first
// sign-in stamps it.
//
// A second call to the invite function would not do: for an account that has
// not signed in yet it sends the email again and adds no membership.
export function useAddUser() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { email: string; charityIds: string[]; role: MemberRole }): Promise<AddUserResult> => {
      const email = args.email.trim().toLowerCase();
      const [first, ...rest] = args.charityIds;
      if (!email || !first) throw new Error('Give an email address and at least one charity.');

      let answer: Awaited<ReturnType<typeof edgeFunctions.inviteUser>>;
      try {
        answer = await edgeFunctions.inviteUser({ email, charity_id: first, role: args.role });
      } catch (err) {
        const refusal = await functionRefusal(err);
        throw new Error(refusal?.error ?? (err instanceof Error ? err.message : 'The invite did not go out.'));
      }
      if ('error' in answer) throw new Error(answer.error);

      const existed = answer.added ?? ('user' in answer && answer.user === null);
      const failed: string[] = [];
      if (rest.length > 0) {
        let accountId = answer.user?.id ?? null;
        if (!accountId) {
          const { data } = await supabase.from('profiles').select('id').eq('email', email).maybeSingle();
          accountId = data?.id ?? null;
        }
        const now = new Date().toISOString();
        for (const charityId of rest) {
          if (!accountId) {
            failed.push(charityId);
            continue;
          }
          const { error } = await supabase.from('charity_members').insert({
            charity_id: charityId,
            user_id: accountId,
            role: args.role,
            invited_by: user?.id ?? null,
            invited_at: now,
            accepted_at: existed ? now : null,
            deactivated_at: null,
          });
          // 23505: already a member there, which is what was asked for.
          if (error && error.code !== '23505') {
            failed.push(charityId);
            continue;
          }
          // The waiting line on that charity's page. The membership stands without it.
          if (!error && !existed) {
            await supabase.rpc('create_invite_code', { c_id: charityId, p_role: args.role, p_email: email });
          }
        }
      }
      return { email, code: answer.code ?? null, existed, failed };
    },
    onSettled: (_d, _e, args) => {
      qc.invalidateQueries({ queryKey: ['users-overview'] });
      qc.invalidateQueries({ queryKey: ['users-memberships'] });
      qc.invalidateQueries({ queryKey: ['users-flags'] });
      for (const charityId of args.charityIds) {
        qc.invalidateQueries({ queryKey: ['members', charityId] });
        qc.invalidateQueries({ queryKey: ['invitations', charityId] });
      }
    },
  });
}
