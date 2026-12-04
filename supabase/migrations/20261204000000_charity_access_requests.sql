-- Sign-in requests for CharityTooling.
--
-- A person who signs in at charitytooling.com (with Google, a password or a
-- magic link) and has no charity membership is not let into the app. They get
-- a row here with status 'pending', and a super admin approves or rejects it
-- on the Sign-in requests page under Admin.
--
-- 'rejected' is only a status. Nobody is banned: the Auth ban and
-- profiles.suspended_at (block / suspend) are separate and are not touched.
-- A super admin can approve a rejected request at any time.
--
-- This Supabase project is shared with other apps. Everything here is
-- CharityTooling-only: one new table, three public functions and one trigger
-- on charity_members. No column is added to profiles or auth.users, and the
-- shared sign-up triggers (private.handle_new_user, private.handle_user_signed_in)
-- are not changed. Additive and idempotent. Apply this file on its own; do not
-- use `supabase db push` (see docs/multi-app-tenancy.md).

-- =============================================================================
-- 1. The table: one row per person
-- =============================================================================
create table if not exists public.charity_access_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  -- Copied from the account when the person asked, so the list still reads
  -- well if their profile changes.
  email text not null,
  full_name text,
  avatar_url text,
  provider text,
  -- The person's optional note to the admin.
  note text check (note is null or char_length(note) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users(id) on delete set null,
  -- 'admin': decided on the Sign-in requests page.
  -- 'membership': a membership arrived another way (email invitation, invite code, Members screen).
  decided_via text check (decided_via in ('admin', 'membership')),
  -- What approval granted.
  charity_id uuid references public.charities(id) on delete set null,
  role text check (role in ('admin', 'rep')),
  -- The admin's private note. The person never sees it.
  decision_note text check (decision_note is null or char_length(decision_note) <= 500),
  -- Set by the access-requests Edge Function so no email is sent twice.
  notified_at timestamptz,
  approval_emailed_at timestamptz
);

create index if not exists charity_access_requests_status_idx
  on public.charity_access_requests (status, requested_at desc);

alter table public.charity_access_requests enable row level security;

-- Only a super admin reads the table. The person reads their own state through
-- charity_access_state(), which leaves out the admin's private note.
drop policy if exists "super admin reads access requests" on public.charity_access_requests;
create policy "super admin reads access requests" on public.charity_access_requests
  for select using (private.is_super_admin());

-- No write policies: every write goes through the functions below (or the
-- service role in the access-requests Edge Function).
revoke insert, update, delete, truncate on public.charity_access_requests from anon, authenticated;
revoke select on public.charity_access_requests from anon;

-- =============================================================================
-- 2. charity_access_state(): where the signed-in person stands
-- =============================================================================
-- state:
--   'member'   super admin, or has an active charity membership -> the app
--   'off'      had a membership (or an approval) and it was turned off or removed
--   'none'     no membership and has never asked
--   'pending'  asked, waiting for a decision
--   'rejected' not approved
create or replace function public.charity_access_state()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  r public.charity_access_requests;
  has_request boolean;
  n_active int;
  n_any int;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if private.is_super_admin() then return jsonb_build_object('state', 'member'); end if;

  select count(*) filter (where deactivated_at is null), count(*)
    into n_active, n_any
    from public.charity_members where user_id = uid;
  if n_active > 0 then return jsonb_build_object('state', 'member'); end if;

  select * into r from public.charity_access_requests where user_id = uid;
  has_request := found;

  -- A member whose access a charity admin turned off does not become a request.
  if n_any > 0 or (has_request and r.status = 'approved') then
    return jsonb_build_object('state', 'off');
  end if;
  if not has_request then return jsonb_build_object('state', 'none'); end if;
  return jsonb_build_object('state', r.status, 'note', r.note, 'requested_at', r.requested_at);
end $$;

-- =============================================================================
-- 3. request_charity_access(note): the person asks, or changes their note
-- =============================================================================
-- Audit rows for what the person does carry the person in diff.user_id and
-- leave audit_log.actor_id empty. actor_id is a foreign key to auth.users with
-- no cascade, so a row naming the person there would stop a super admin from
-- ever deleting an account that only asked to join.
-- Safe to call on every visit: it creates the request only when the person has
-- no membership and has never asked. Pass a note (or '' to clear it) to change
-- the note while the request is pending. Returns the state, plus created = true
-- when this call made the request.
create or replace function public.request_charity_access(p_note text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  st text;
  u record;
  r public.charity_access_requests;
  v_note text := nullif(btrim(left(coalesce(p_note, ''), 500)), '');
  v_provider text;
  v_created boolean := false;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  st := public.charity_access_state() ->> 'state';

  if st = 'none' then
    select email, raw_user_meta_data as meta, raw_app_meta_data as app_meta into u from auth.users where id = uid;
    select case when exists (select 1 from auth.identities where user_id = uid and provider = 'google')
                then 'google' else nullif(u.app_meta ->> 'provider', '') end
      into v_provider;

    insert into public.charity_access_requests (user_id, email, full_name, avatar_url, provider, note)
    values (
      uid,
      coalesce(lower(u.email), ''),
      nullif(btrim(left(coalesce(u.meta ->> 'full_name', u.meta ->> 'name', ''), 200)), ''),
      nullif(left(coalesce(u.meta ->> 'avatar_url', u.meta ->> 'picture', ''), 1000), ''),
      v_provider,
      v_note
    )
    on conflict (user_id) do nothing
    returning * into r;

    if r.id is not null then
      v_created := true;
      insert into public.audit_log (actor_id, charity_id, entity_type, entity_id, action, diff)
      values (null, null, 'access_request', r.id, 'insert',
              jsonb_build_object('event', 'requested', 'user_id', uid, 'email', r.email,
                                 'full_name', r.full_name, 'provider', r.provider, 'note', r.note));
    end if;

  elsif st = 'pending' and p_note is not null then
    update public.charity_access_requests
       set note = v_note
     where user_id = uid and status = 'pending' and note is distinct from v_note
    returning * into r;
    if r.id is not null then
      insert into public.audit_log (actor_id, charity_id, entity_type, entity_id, action, diff)
      values (null, null, 'access_request', r.id, 'update',
              jsonb_build_object('event', 'note', 'user_id', uid, 'note', r.note));
    end if;
  end if;

  return public.charity_access_state() || jsonb_build_object('created', v_created);
end $$;

-- =============================================================================
-- 4. decide_charity_access(...): a super admin approves or rejects
-- =============================================================================
-- Runs under the admin's own sign-in, so the existing audit trigger on
-- charity_members records the admin as the actor for the membership row.
-- approve: from any status. Adds (or turns back on) the membership in one
--          charity and one role, in the same transaction.
-- reject:  only while the person has no active membership. Use the Members
--          screen to turn off a member.
create or replace function public.decide_charity_access(
  p_request uuid,
  p_decision text,
  p_charity uuid default null,
  p_role text default 'rep',
  p_note text default null
)
returns public.charity_access_requests
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r public.charity_access_requests;
  prev text;
  v_note text := nullif(btrim(left(coalesce(p_note, ''), 500)), '');
begin
  if not private.is_super_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_decision is null or p_decision not in ('approve', 'reject') then raise exception 'invalid decision'; end if;

  select * into r from public.charity_access_requests where id = p_request for update;
  if not found then raise exception 'request not found' using errcode = 'P0002'; end if;
  prev := r.status;

  if p_decision = 'approve' then
    if p_charity is null or not exists (select 1 from public.charities where id = p_charity) then
      raise exception 'choose a charity';
    end if;
    if p_role is null or p_role not in ('admin', 'rep') then raise exception 'invalid role'; end if;

    -- The request first, so the membership trigger below finds nothing left to do.
    update public.charity_access_requests
       set status = 'approved', decided_at = now(), decided_by = auth.uid(), decided_via = 'admin',
           charity_id = p_charity, role = p_role, decision_note = v_note
     where id = r.id
    returning * into r;

    insert into public.charity_members (charity_id, user_id, role, invited_by, invited_at, accepted_at, deactivated_at)
    values (p_charity, r.user_id, p_role, auth.uid(), now(), now(), null)
    on conflict (charity_id, user_id) do update
      set role = excluded.role,
          deactivated_at = null,
          accepted_at = coalesce(public.charity_members.accepted_at, excluded.accepted_at);

    insert into public.audit_log (actor_id, charity_id, entity_type, entity_id, action, diff)
    values (auth.uid(), null, 'access_request', r.id, 'update',
            jsonb_build_object('event', 'approved', 'previous_status', prev, 'user_id', r.user_id, 'email', r.email,
                               'charity_id', p_charity, 'role', p_role, 'note', v_note));
  else
    if exists (select 1 from public.charity_members where user_id = r.user_id and deactivated_at is null) then
      raise exception 'This person is already in a charity. Turn off their access on the Members screen instead.';
    end if;

    update public.charity_access_requests
       set status = 'rejected', decided_at = now(), decided_by = auth.uid(), decided_via = 'admin',
           charity_id = null, role = null, decision_note = v_note,
           approval_emailed_at = null  -- a later approval emails the person again
     where id = r.id
    returning * into r;

    insert into public.audit_log (actor_id, charity_id, entity_type, entity_id, action, diff)
    values (auth.uid(), null, 'access_request', r.id, 'update',
            jsonb_build_object('event', 'rejected', 'previous_status', prev, 'user_id', r.user_id, 'email', r.email,
                               'note', v_note));
  end if;

  return r;
end $$;

-- =============================================================================
-- 5. A membership that arrives another way settles the request
-- =============================================================================
-- An email invitation, an invite code, a team join code or the Members screen
-- can all give a pending or rejected person a membership. When that happens the
-- request is marked approved "by membership", so it leaves the Pending tab.
--
-- charity_members is written inside the shared sign-up path
-- (auth.users -> private.handle_new_user). Nothing here may ever fail that
-- insert, so the whole body is guarded.
create or replace function private.charity_access_on_membership()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r public.charity_access_requests;
  prev text;
begin
  if new.deactivated_at is not null then return new; end if;
  if tg_op = 'UPDATE' and old.deactivated_at is null then return new; end if;

  begin
    select * into r from public.charity_access_requests
     where user_id = new.user_id and status in ('pending', 'rejected')
       for update;
    if found then
      prev := r.status;
      update public.charity_access_requests
         set status = 'approved', decided_at = now(), decided_by = coalesce(auth.uid(), new.invited_by),
             decided_via = 'membership', charity_id = new.charity_id, role = new.role
       where id = r.id;
      insert into public.audit_log (actor_id, charity_id, entity_type, entity_id, action, diff)
      -- actor: the charity admin when they added the person on the Members
      -- screen; empty when the person used an invitation or a code (the
      -- service role wrote the membership), see the note in section 3.
      values (auth.uid(), null, 'access_request', r.id, 'update',
              jsonb_build_object('event', 'approved-by-membership', 'previous_status', prev, 'user_id', new.user_id,
                                 'email', r.email, 'charity_id', new.charity_id, 'role', new.role,
                                 'invited_by', new.invited_by));
    end if;
  exception when others then
    raise warning 'charity_access_on_membership: %', sqlerrm;
  end;

  return new;
end $$;

drop trigger if exists charity_access_on_membership on public.charity_members;
create trigger charity_access_on_membership
  after insert or update of deactivated_at on public.charity_members
  for each row execute function private.charity_access_on_membership();

-- =============================================================================
-- 6. Who may call what
-- =============================================================================
revoke execute on function public.charity_access_state() from public, anon;
revoke execute on function public.request_charity_access(text) from public, anon;
revoke execute on function public.decide_charity_access(uuid, text, uuid, text, text) from public, anon;
revoke execute on function private.charity_access_on_membership() from public, anon, authenticated;
grant execute on function public.charity_access_state() to authenticated;
grant execute on function public.request_charity_access(text) to authenticated;
grant execute on function public.decide_charity_access(uuid, text, uuid, text, text) to authenticated;
