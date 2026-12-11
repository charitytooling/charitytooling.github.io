-- Stubs of what the phone migrations lean on, shaped like the live project.
-- Made-up people and charities only. Loaded by ../phone-line-admin-check.sh
-- into a throwaway database; never run this on the live project.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema auth; create schema private; create schema storage;
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
-- As on Supabase: the functions' own role may read and write every table made here.
alter default privileges in schema public grant all on tables to service_role;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table public.profiles (id uuid primary key references auth.users(id) on delete cascade,
  full_name text, email text, is_super_admin boolean not null default false);
create table public.charities (id uuid primary key default gen_random_uuid(), name text not null,
  is_sandbox boolean not null default false);
create table public.charity_members (charity_id uuid references public.charities(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade, role text not null, deactivated_at timestamptz,
  primary key (charity_id, user_id));
create table public.customers (id uuid primary key default gen_random_uuid(),
  charity_id uuid not null references public.charities(id) on delete cascade, name text);
create table public.customer_contacts (id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade, name text);
create table public.notes (id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id) on delete cascade, body text);
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$
  select string_to_array(name, '/') $$;
create function private.is_super_admin() returns boolean language sql stable security definer
  set search_path = public, pg_temp as $$
  select coalesce((select is_super_admin from public.profiles where id = auth.uid()), false); $$;
create function private.is_member_of(c uuid) returns boolean language sql stable security definer
  set search_path = public, pg_temp as $$
  select private.is_super_admin() or exists (select 1 from public.charity_members
    where user_id = auth.uid() and charity_id = c and deactivated_at is null); $$;
create function private.is_admin_of(c uuid) returns boolean language sql stable security definer
  set search_path = public, pg_temp as $$
  select private.is_super_admin() or exists (select 1 from public.charity_members
    where user_id = auth.uid() and charity_id = c and role = 'admin' and deactivated_at is null); $$;
grant usage on schema private to authenticated;
-- Made-up people and charities.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1','super@test.invalid'),
  ('00000000-0000-0000-0000-0000000000a2','admin-a@test.invalid'),
  ('00000000-0000-0000-0000-0000000000a3','rep-a@test.invalid'),
  ('00000000-0000-0000-0000-0000000000a4','admin-b@test.invalid'),
  ('00000000-0000-0000-0000-0000000000a6','super-two@test.invalid');
-- The first super admin has no name on their account, only an address.
insert into public.profiles (id, full_name, email, is_super_admin)
  select id, case when email = 'super@test.invalid' then null else initcap(replace(split_part(email, '@', 1), '-', ' ')) end,
         email, email like 'super%' from auth.users;
insert into public.charities (id, name, is_sandbox) values
  ('00000000-0000-0000-0000-00000000c0a0','Sandbox A', true),
  ('00000000-0000-0000-0000-00000000c0b0','Charity B', false),
  ('00000000-0000-0000-0000-00000000c0c0','Charity C', false);
insert into public.charity_members (charity_id, user_id, role, deactivated_at) values
  ('00000000-0000-0000-0000-00000000c0a0','00000000-0000-0000-0000-0000000000a2','admin',null),
  ('00000000-0000-0000-0000-00000000c0a0','00000000-0000-0000-0000-0000000000a3','rep',null),
  ('00000000-0000-0000-0000-00000000c0b0','00000000-0000-0000-0000-0000000000a4','admin',null);
insert into public.customers (id, charity_id, name) values
  ('00000000-0000-0000-0000-0000000c0501','00000000-0000-0000-0000-00000000c0a0','Made-up sponsor');
