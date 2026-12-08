// Verbs that let people in and change what they may do. Each does what the
// Members panel and the Sign-in requests page do, as the signed-in person:
// the database and the account functions decide whether that person may.
//
// What is left out on purpose: sign-in links, temporary passwords and join
// codes. Those are ways into an account, and a way in is handed over by a
// person in the app, never carried through an agent.

import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { dbError, fail, NOTHING_CHANGED, ok, type Caller } from '../context';
import { memberStatus } from './find';

const role = z.enum(['admin', 'rep']).describe('admin runs the charity in the app; rep works its sponsors.');
const MEMBER_COLUMNS = 'charity_id, user_id, role, accepted_at, deactivated_at';

// A person acting through an agent should not be able to lock themselves out
// of a charity, or ban their own account, by a slip of the agent's.
const NOT_YOURSELF = 'That is your own account. Change your own access in the app, not through an agent.';

interface MemberRecord {
  charity_id: string;
  user_id: string;
  role: 'admin' | 'rep';
  accepted_at: string | null;
  deactivated_at: string | null;
}

function view(m: MemberRecord) {
  return { charity_id: m.charity_id, user_id: m.user_id, ...memberStatus({ ...m, suspended_at: null }) };
}

export function registerUserVerbs(server: McpServer, caller: Caller): void {
  server.registerTool(
    'invite_user',
    {
      title: 'Invite a person to a charity',
      description:
        'Invites a person to one charity by email, as an admin or a rep. A new address is sent a real email at once; an account that already signs in is put in the charity at once, with no email. The answer says which happened. Confirm the address and the charity with your person before calling it. Takes an admin of the charity or a super admin.',
      inputSchema: z.object({
        charity_id: z.string().uuid(),
        email: z.string().email().max(254),
        role,
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async ({ charity_id, email, role }) => {
      const address = email.trim().toLowerCase();
      const res = await caller.callFunction('invite-user', { email: address, charity_id, role });
      if (!res.ok) return fail(functionRefusal('The invitation was not sent', res.status, res.body));
      // The function also answers with a join code and the new account. Neither
      // is passed on: the code is a way in, and it is on the admin page.
      // The function says which of three things it did. An older copy of it
      // says neither, and always emailed a new address.
      const added = res.body.added === true;
      const emailed = added ? false : res.body.emailed !== false;
      return ok({
        invited: address,
        charity_id,
        role,
        added,
        emailed,
        note: added
          ? 'This address already signs in, so the account was put in the charity at once. No email was sent.'
          : emailed
            ? 'The invitation email is on its way. If it does not arrive, the join code is on the charity\'s admin page in the app.'
            : 'No email was sent: the sign-in service already knows this address, but it has no account here yet. An invitation is waiting, and its join code is on the charity\'s admin page in the app.',
      });
    },
  );

  server.registerTool(
    'revoke_invitation',
    {
      title: 'Take back an invitation',
      description:
        'Deletes an invitation nobody has accepted yet, so its email link and code stop working. Get the id from list_invitations. This cannot be undone; invite the person again if it was a mistake. Takes an admin of the charity or a super admin.',
      inputSchema: z.object({ charity_id: z.string().uuid(), invitation_id: z.string().uuid() }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    async ({ charity_id, invitation_id }) => {
      const { data, error } = await caller.db
        .from('invitations')
        .delete()
        .eq('id', invitation_id)
        .eq('charity_id', charity_id)
        .is('accepted_at', null)
        .select('id, email, role');
      if (error) return dbError(error);
      if (!data || data.length === 0) return fail(NOTHING_CHANGED + ' An invitation that was already accepted cannot be taken back; remove the member instead.');
      return ok({ revoked: data[0] });
    },
  );

  server.registerTool(
    'change_member_role',
    {
      title: 'Make a member an admin or a rep',
      description:
        'Changes one member\'s role in one charity. An admin can invite and remove people and change the charity\'s settings; a rep cannot. Get the user_id from list_members or find_user. Takes an admin of the charity or a super admin.',
      inputSchema: z.object({ charity_id: z.string().uuid(), user_id: z.string().uuid(), role }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ charity_id, user_id, role }) => {
      if (user_id === caller.userId) return fail(NOT_YOURSELF);
      const { data, error } = await caller.db
        .from('charity_members')
        .update({ role })
        .eq('charity_id', charity_id)
        .eq('user_id', user_id)
        .select(MEMBER_COLUMNS);
      if (error) return dbError(error);
      const row = (data ?? [])[0] as MemberRecord | undefined;
      if (!row) return fail(NOTHING_CHANGED);
      return ok({ member: view(row) });
    },
  );

  server.registerTool(
    'set_member_active',
    {
      title: 'Turn a member\'s access to a charity off or on',
      description:
        'Deactivates a member in one charity (active: false) or lets them back in (active: true). A deactivated member keeps their account and their history but can no longer open that charity. This is the gentle choice; prefer it to remove_member. Takes an admin of the charity or a super admin.',
      inputSchema: z.object({ charity_id: z.string().uuid(), user_id: z.string().uuid(), active: z.boolean() }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ charity_id, user_id, active }) => {
      if (user_id === caller.userId) return fail(NOT_YOURSELF);
      const { data, error } = await caller.db
        .from('charity_members')
        .update({ deactivated_at: active ? null : new Date().toISOString() })
        .eq('charity_id', charity_id)
        .eq('user_id', user_id)
        .select(MEMBER_COLUMNS);
      if (error) return dbError(error);
      const row = (data ?? [])[0] as MemberRecord | undefined;
      if (!row) return fail(NOTHING_CHANGED);
      return ok({ member: view(row) });
    },
  );

  server.registerTool(
    'remove_member',
    {
      title: 'Remove a member from a charity',
      description:
        'Deletes a person\'s membership of one charity. Their account, and their membership of any other charity, is untouched, and the notes they wrote stay. To let them back in they must be invited again. Confirm with your person first; set_member_active is the reversible choice. Takes an admin of the charity or a super admin.',
      inputSchema: z.object({ charity_id: z.string().uuid(), user_id: z.string().uuid() }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    async ({ charity_id, user_id }) => {
      if (user_id === caller.userId) return fail(NOT_YOURSELF);
      const { data, error } = await caller.db
        .from('charity_members')
        .delete()
        .eq('charity_id', charity_id)
        .eq('user_id', user_id)
        .select(MEMBER_COLUMNS);
      if (error) return dbError(error);
      const row = (data ?? [])[0] as MemberRecord | undefined;
      if (!row) return fail(NOTHING_CHANGED);
      return ok({ removed: { charity_id: row.charity_id, user_id: row.user_id, role: row.role } });
    },
  );

  server.registerTool(
    'decide_access_request',
    {
      title: 'Approve or reject a sign-in request',
      description:
        'Decides a pending sign-in request from list_access_requests. Approving needs the charity to put the person in and their role, and emails them that they are in. Rejecting sends no email. Takes a super admin.',
      inputSchema: z.object({
        request_id: z.string().uuid(),
        decision: z.enum(['approve', 'reject']),
        charity_id: z.string().uuid().optional().describe('Needed to approve: the charity the person joins.'),
        role: role.optional().describe('Needed to approve. rep unless said.'),
        note: z.string().max(1000).optional().describe('A note kept with the decision. The person does not see it.'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    async ({ request_id, decision, charity_id, role, note }) => {
      if (decision === 'approve' && !charity_id) return fail('To approve, say which charity the person joins (charity_id).');
      const { data, error } = await caller.db.rpc('decide_charity_access', {
        p_request: request_id,
        p_decision: decision,
        p_charity: charity_id ?? null,
        p_role: role ?? 'rep',
        p_note: note ?? null,
      });
      if (error) return dbError(error);
      const request = data as { id: string; email: string; status: string; charity_id: string | null; role: string | null } | null;
      if (!request) return fail(NOTHING_CHANGED);
      // The decision stands whether or not the email goes; say which.
      let emailed = false;
      if (decision === 'approve') {
        const res = await caller.callFunction('access-requests', { action: 'notify-approved', request_id });
        emailed = res.ok && (res.body.sent === true || res.body.reason === 'already-sent');
      }
      return ok({
        request: { id: request.id, email: request.email, status: request.status, charity_id: request.charity_id, role: request.role },
        ...(decision === 'approve' ? { emailed, ...(emailed ? {} : { note: 'The person is let in, but the email telling them so did not go. Tell them another way.' }) } : {}),
      });
    },
  );

  server.registerTool(
    'set_account_suspended',
    {
      title: 'Suspend or reinstate an account',
      description:
        'Suspends a person\'s whole account (suspended: true) or reinstates it (suspended: false). A suspended account cannot sign in to any charity, or to CostTooling, which shares the same accounts. To stop someone using one charity only, use set_member_active instead. Confirm with your person first. Takes a super admin.',
      inputSchema: z.object({ user_id: z.string().uuid(), suspended: z.boolean() }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    async ({ user_id, suspended }) => {
      if (user_id === caller.userId) return fail(NOT_YOURSELF);
      const res = await caller.callFunction('admin-reset', { user_id, method: suspended ? 'suspend' : 'unsuspend' });
      if (!res.ok) return fail(functionRefusal(suspended ? 'The account was not suspended' : 'The account was not reinstated', res.status, res.body));
      return ok({ user_id, suspended });
    },
  );
}

/** Why an account function said no, in plain words where the reason is known. */
export function functionRefusal(what: string, status: number, body: Record<string, unknown>): string {
  const reason = typeof body.error === 'string' ? body.error : typeof body.message === 'string' ? body.message : '';
  if (status === 401) return `${what}: the sign-in has expired. Connect again.`;
  if (status === 403 || reason === 'Forbidden') return `${what}: your account is not allowed to do this.`;
  const known: Record<string, string> = {
    'user-not-found': 'no such account.',
    'cannot-target-self': 'that is your own account.',
    'missing-fields': 'something the function needs was not sent.',
    'invalid-role': 'that is not a role this app has.',
    'not-a-member': 'that person is not a member of the charity.',
  };
  return `${what}: ${known[reason] ?? (reason || `the function answered ${status}.`)}`;
}
