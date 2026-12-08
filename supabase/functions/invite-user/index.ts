// invite-user
//
// Body: { app?: 'charity' | 'ct', email: string, charity_id | company_id: string, role: string }
//   charity roles: 'admin' | 'rep'   ct roles: 'admin' | 'member'
//
// Auth: caller must be super_admin OR an active admin of the tenant.
// Action: one of three, and the answer says which.
//   - A new address: an invitations row (with a short code the admin can read
//     out if the email never arrives) and the Supabase Auth invite email.
//     handle_new_user turns the row into a membership as the account is made.
//     Answer: added false, emailed true.
//   - An account that was invited before and has not signed in yet: the same
//     row and the same email again. handle_new_user does not run a second
//     time, so the membership is written here, to show at the first sign-in.
//     Answer: added false, emailed true.
//   - An account that already signs in: it is put in the tenant at once. No
//     email goes out, and no line is left under Pending invitations.
//     Answer: added true, emailed false.

import { handleOptions, json, refusal } from '../_shared/cors.ts';
import { APPS, appOf, inviteMetadata, redirectBase, requireTenantAdmin, serviceClient, userClient } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  const pre = handleOptions(req);
  if (pre) return pre;
  const origin = req.headers.get('origin');

  if (req.method !== 'POST') {
    return json({ error: 'method-not-allowed' }, { status: 405 }, origin);
  }

  try {
    const body = (await req.json()) as { email?: string; charity_id?: string; company_id?: string; role?: string; app?: string };
    const app = appOf(body.app);
    const cfg = APPS[app];
    const tenantId = app === 'ct' ? body.company_id : body.charity_id;
    if (!body.email || !tenantId || !body.role) {
      return json({ error: 'missing-fields' }, { status: 400 }, origin);
    }
    if (!(cfg.roles as readonly string[]).includes(body.role)) {
      return json({ error: 'invalid-role' }, { status: 400 }, origin);
    }

    const user = userClient(req);
    const caller = await requireTenantAdmin(user, app, tenantId);

    const service = serviceClient();

    const email = body.email.trim().toLowerCase();
    const token = crypto.randomUUID();
    // Every emailed invite also carries a short code the admin can read out if
    // the email never arrives; the invitee can redeem it on the app's join screen.
    const { data: newCode } = await service.rpc(cfg.newCode, { c_id: tenantId });
    const code = typeof newCode === 'string' ? newCode : null;

    // The row goes in before the invite: handle_new_user reads it at the
    // moment the account is made.
    const { error: invErr } = await service.from(cfg.invitations).insert({
      email,
      [cfg.tenantKey]: tenantId,
      role: body.role,
      token,
      invited_by: caller.id,
      code,
    });
    if (invErr) return json({ error: invErr.message }, { status: 500 }, origin);

    // Puts an account that already exists in the tenant. A membership that is
    // there keeps the date it was accepted; one that was taken out is put back.
    const attach = async (userId: string, acceptNow: boolean): Promise<string | null> => {
      const now = new Date().toISOString();
      const { data: there, error: readErr } = await service
        .from(cfg.members)
        .select('accepted_at')
        .eq(cfg.tenantKey, tenantId)
        .eq('user_id', userId)
        .maybeSingle();
      if (readErr) return readErr.message;
      if (there) {
        const { error } = await service
          .from(cfg.members)
          .update({ role: body.role, deactivated_at: null, ...(acceptNow && !there.accepted_at ? { accepted_at: now } : {}) })
          .eq(cfg.tenantKey, tenantId)
          .eq('user_id', userId);
        return error?.message ?? null;
      }
      const { error } = await service.from(cfg.members).insert({
        [cfg.tenantKey]: tenantId,
        user_id: userId,
        role: body.role,
        invited_by: caller.id,
        accepted_at: acceptNow ? now : null,
        deactivated_at: null,
      });
      return error?.message ?? null;
    };

    // Trigger the Supabase Auth invite email, landing on the app's welcome
    // screen so the invitee sets a password before continuing.
    const redirectTo = redirectBase(app, origin).toString();
    const { data: inviteData, error: inviteErr } = await service.auth.admin.inviteUserByEmail(
      body.email,
      { redirectTo, data: await inviteMetadata(service, app, tenantId, caller.id) },
    );

    if (inviteErr && !/already.*registered/i.test(inviteErr.message)) {
      // Nothing was sent, so the row made above would wait for ever.
      await service.from(cfg.invitations).delete().eq('token', token);
      return json({ error: inviteErr.message }, { status: 500 }, origin);
    }

    if (inviteErr) {
      // The address already signs in. Put the account in at once.
      const { data: existing } = await service.from('profiles').select('id').eq('email', email).maybeSingle();
      if (!existing) {
        // The sign-in service knows the address and profiles does not. The
        // row stays so the code can still be redeemed on the join screen.
        return json({ ok: true, code, user: null, added: false, emailed: false }, {}, origin);
      }
      const failed = await attach(existing.id as string, true);
      if (failed) {
        await service.from(cfg.invitations).delete().eq('token', token);
        return json({ error: failed }, { status: 500 }, origin);
      }
      // Settle every waiting invite to this address for this tenant, the one
      // made above included: the person is in, so none is pending any more.
      await service
        .from(cfg.invitations)
        .update({ accepted_at: new Date().toISOString() })
        .eq(cfg.tenantKey, tenantId)
        .eq('email', email)
        .is('accepted_at', null);
      return json({ ok: true, code: null, user: null, added: true, emailed: false }, {}, origin);
    }

    // The email went. For a new account handle_new_user has written the
    // membership already and this changes nothing. For an account that was
    // invited before and never signed in, this is what writes it.
    const invited = inviteData?.user ?? null;
    if (invited) {
      const failed = await attach(invited.id, false);
      if (failed) return json({ error: failed }, { status: 500 }, origin);
    }

    return json({ ok: true, code, user: invited, added: false, emailed: true }, {}, origin);
  } catch (err) {
    if (err instanceof Response) return refusal(err, origin);
    return json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 }, origin);
  }
});
