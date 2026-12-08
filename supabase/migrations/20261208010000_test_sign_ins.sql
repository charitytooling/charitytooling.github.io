-- Test sign-in (to-do card #12): a device asks, a super admin approves on the
-- Admin page, and the device is signed in as a test account. No password, code
-- or link is typed or carried by anyone.
--
-- Three things, and nothing happens until rows are marked by hand:
--   1. profiles.is_test     an account that may be signed in this way
--   2. charities.is_sandbox a charity a test account may belong to
--   3. test_sign_ins        the devices that are waiting, for a few minutes each
--
-- Both marks are set in the SQL editor only. The app's roles cannot set them,
-- and the database refuses the combinations that would let a test account
-- near real work:
--   - a test account cannot be a super admin;
--   - a test account cannot be a member of a charity that is not a sandbox;
--   - a charity with a test account in it cannot stop being a sandbox.
--
-- To switch a pair on, in this order (sandbox first):
--   update public.charities set is_sandbox = true where id = '<charity id>';
--   update public.profiles  set is_test    = true where id = '<account id>';
--
-- Safe to run twice.

alter table public.profiles add column if not exists is_test boolean not null default false;
alter table public.charities add column if not exists is_sandbox boolean not null default false;

-- The marks -------------------------------------------------------------------

-- Not SECURITY DEFINER on purpose: current_user is then the role the write
-- came in on. The app's two roles are refused; the SQL editor and the service
-- role are not.
create or replace function private.guard_profile_is_test()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' then
    if new.is_test and current_user in ('anon', 'authenticated') then
      raise exception 'is_test is set in the SQL editor only';
    end if;
  elsif new.is_test is distinct from old.is_test and current_user in ('anon', 'authenticated') then
    raise exception 'is_test is set in the SQL editor only';
  end if;

  if new.is_test then
    if new.is_super_admin then
      raise exception 'a test account cannot be a super admin';
    end if;
    if exists (
      select 1 from public.charity_members m
      join public.charities c on c.id = m.charity_id
      where m.user_id = new.id and not c.is_sandbox
    ) then
      raise exception 'a test account can only belong to sandbox charities: mark the charity first, or take the account out of it';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists profiles_guard_is_test on public.profiles;
create trigger profiles_guard_is_test
  before insert or update on public.profiles
  for each row execute function private.guard_profile_is_test();

create or replace function private.guard_charity_is_sandbox()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' then
    if new.is_sandbox and current_user in ('anon', 'authenticated') then
      raise exception 'is_sandbox is set in the SQL editor only';
    end if;
    return new;
  end if;

  if new.is_sandbox is distinct from old.is_sandbox then
    if current_user in ('anon', 'authenticated') then
      raise exception 'is_sandbox is set in the SQL editor only';
    end if;
    if not new.is_sandbox and exists (
      select 1 from public.charity_members m
      join public.profiles p on p.id = m.user_id
      where m.charity_id = new.id and p.is_test
    ) then
      raise exception 'this charity has a test account in it: take the account out first';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists charities_guard_is_sandbox on public.charities;
create trigger charities_guard_is_sandbox
  before insert or update on public.charities
  for each row execute function private.guard_charity_is_sandbox();

-- Whoever adds the member (an admin, an invite, a join code, the service
-- role), a test account goes into a sandbox charity or nowhere.
create or replace function private.guard_test_membership()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from public.profiles p where p.id = new.user_id and p.is_test)
     and not exists (select 1 from public.charities c where c.id = new.charity_id and c.is_sandbox) then
    raise exception 'a test account can only belong to a sandbox charity';
  end if;
  return new;
end $$;

drop trigger if exists charity_members_guard_test on public.charity_members;
create trigger charity_members_guard_test
  before insert or update of charity_id, user_id on public.charity_members
  for each row execute function private.guard_test_membership();

-- The waiting devices ---------------------------------------------------------

-- One row per ask. The device keeps a secret and sends only its hash; the
-- sign-in the server makes on approval is handed to whoever shows the secret,
-- once, and then wiped. Rows are short-lived: an ask lasts five minutes.
create table if not exists public.test_sign_ins (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  secret_hash text not null,
  device text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '5 minutes',
  approved_at timestamptz,
  approved_by uuid references auth.users(id) on delete set null,
  user_id uuid references auth.users(id) on delete cascade,
  token_hash text,
  collected_at timestamptz
);

create index if not exists test_sign_ins_expires_idx on public.test_sign_ins (expires_at);

-- Only the test-sign-in function reads or writes this, with the service role.
-- No rule is written, so the app's roles reach no row; the grants go as well.
alter table public.test_sign_ins enable row level security;
revoke all on public.test_sign_ins from anon, authenticated;
