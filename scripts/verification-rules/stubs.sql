-- Stubs of what the charity_verifications migration leans on, shaped like the live
-- project. Made-up people and charities only. Loaded by ../verification-rules-check.sh
-- into a throwaway database; never run this on the live project.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema auth; create schema private;
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table public.profiles (id uuid primary key references auth.users(id) on delete cascade,
  full_name text, is_super_admin boolean not null default false);
create table public.charities (id uuid primary key default gen_random_uuid(), name text not null,
  is_sandbox boolean not null default false);
create table public.charity_members (charity_id uuid references public.charities(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade, role text not null, deactivated_at timestamptz,
  primary key (charity_id, user_id));
create function private.is_super_admin() returns boolean language sql stable security definer
  set search_path = public, pg_temp as $$
  select coalesce((select is_super_admin from public.profiles where id = auth.uid()), false); $$;
create function private.is_member_of(c uuid) returns boolean language sql stable security definer
  set search_path = public, pg_temp as $$
  select private.is_super_admin() or exists (select 1 from public.charity_members
    where user_id = auth.uid() and charity_id = c and deactivated_at is null); $$;
-- Made-up people and charities.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1','super@test.invalid'),
  ('00000000-0000-0000-0000-0000000000a2','admin-a@test.invalid'),
  ('00000000-0000-0000-0000-0000000000a3','rep-a@test.invalid'),
  ('00000000-0000-0000-0000-0000000000a4','admin-b@test.invalid'),
  ('00000000-0000-0000-0000-0000000000a5','off-a@test.invalid'),
  ('00000000-0000-0000-0000-0000000000a6','super-two@test.invalid');
insert into public.profiles (id, is_super_admin) select id, email like 'super%' from auth.users;
insert into public.charities (id, name) values
  ('00000000-0000-0000-0000-00000000c0a0','Charity A'), ('00000000-0000-0000-0000-00000000c0b0','Charity B');
insert into public.charity_members (charity_id, user_id, role, deactivated_at) values
  ('00000000-0000-0000-0000-00000000c0a0','00000000-0000-0000-0000-0000000000a2','admin',null),
  ('00000000-0000-0000-0000-00000000c0a0','00000000-0000-0000-0000-0000000000a3','rep',null),
  ('00000000-0000-0000-0000-00000000c0b0','00000000-0000-0000-0000-0000000000a4','admin',null),
  ('00000000-0000-0000-0000-00000000c0a0','00000000-0000-0000-0000-0000000000a5','rep',now());
