-- Card #7, step 2: calls coming in to a charity's line.
--
-- Run it in the Supabase SQL editor, pasted whole. Never `supabase db push`.
-- It is safe to run twice. It adds six columns, one index and two functions,
-- and makes one check wider. It deletes no row and drops no column.
--
-- The SQL editor will say "Potential issue detected": the one statement that
-- drops anything swaps the check on `calls.status` for a wider one, in a
-- single statement, so the table is never without it. Every status a call
-- has today is still allowed.
--
-- Until a line's `inbound_enabled` is turned on, nothing here is used:
-- phone-webhook turns a call coming in away, and the site shows nothing new.
--
--   phone_lines.inbound_enabled   the switch, off to start. Turned on by hand,
--                                 for one line, as Call here was.
--   calls.status                  two more endings: 'missed' (nobody took it
--                                 and no message was left) and 'voicemail'
--                                 (a message was left).
--   calls.rang_user_ids           whose phones the call rang.
--   calls.filed_at, filed_by      a member said which sponsor an unmatched
--                                 call was from.
--   calls.set_aside_at, set_aside_by   a member said it was not a sponsor.
--   file_call(), set_call_aside() the two things a member may do to a call
--                                 nobody could match. Everything else on a
--                                 call is still written only by the functions.

set lock_timeout = '5s';

alter table public.phone_lines
  add column if not exists inbound_enabled boolean not null default false;

comment on column public.phone_lines.inbound_enabled is
  'Card #7. Calls coming in to this line are answered by the app. Off to start; while off, phone-webhook turns them away.';

alter table public.calls
  add column if not exists rang_user_ids uuid[] not null default '{}',
  add column if not exists filed_at timestamptz,
  add column if not exists filed_by uuid references auth.users(id) on delete set null,
  add column if not exists set_aside_at timestamptz,
  add column if not exists set_aside_by uuid references auth.users(id) on delete set null;

comment on column public.calls.rang_user_ids is
  'Card #7. For a call coming in: the members whose phones it rang. Written by phone-webhook.';
comment on column public.calls.filed_at is
  'Card #7. When a member filed a call coming in that the app could not match to one sponsor.';
comment on column public.calls.set_aside_at is
  'Card #7. When a member said a call coming in was not from a sponsor. It leaves "Calls to file" and stays on record.';

-- One statement, so there is no moment without the check.
alter table public.calls
  drop constraint if exists calls_status,
  add constraint calls_status check (status in (
    'starting', 'ringing_rep', 'rep_answered', 'dialing', 'answered',
    'completed', 'no_answer', 'busy', 'failed', 'rep_missed', 'canceled',
    'missed', 'voicemail'
  ));

create index if not exists calls_inbound_idx on public.calls (charity_id, started_at desc)
  where direction = 'inbound';

grant select (inbound_enabled) on public.phone_lines to authenticated;
grant select (rang_user_ids, filed_at, filed_by, set_aside_at, set_aside_by)
  on public.calls to authenticated;

-- Files a call coming in under a sponsor of the same charity, and optionally
-- under one of that sponsor's people. Any member of the charity may. Only a
-- call that came in and has no sponsor yet can be filed: once filed it is
-- that sponsor's, and moving it again is not offered.
create or replace function public.file_call(
  p_call_id uuid,
  p_customer_id uuid,
  p_contact_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  its_charity uuid;
  its_direction text;
  its_customer uuid;
  sponsor_charity uuid;
begin
  if auth.uid() is null or p_call_id is null or p_customer_id is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select c.charity_id, c.direction, c.customer_id
    into its_charity, its_direction, its_customer
    from public.calls c where c.id = p_call_id
    for update;
  if its_charity is null or not private.is_member_of(its_charity) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if its_direction <> 'inbound' or its_customer is not null then
    raise exception 'already-filed' using errcode = 'P0001';
  end if;
  select s.charity_id into sponsor_charity from public.customers s where s.id = p_customer_id;
  if sponsor_charity is null or sponsor_charity <> its_charity then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_contact_id is not null and not exists (
    select 1 from public.customer_contacts p where p.id = p_contact_id and p.customer_id = p_customer_id
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.calls
     set customer_id = p_customer_id,
         contact_id = p_contact_id,
         filed_at = now(),
         filed_by = auth.uid(),
         set_aside_at = null,
         set_aside_by = null
   where id = p_call_id;
  return p_customer_id;
end $$;

comment on function public.file_call(uuid, uuid, uuid) is
  'Card #7. Files a call coming in that matched no one sponsor under a sponsor of the same charity. For a member of the charity.';

-- Says a call coming in was not from a sponsor, or takes that back.
create or replace function public.set_call_aside(p_call_id uuid, p_aside boolean default true)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  its_charity uuid;
  its_direction text;
  its_customer uuid;
begin
  if auth.uid() is null or p_call_id is null or p_aside is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select c.charity_id, c.direction, c.customer_id
    into its_charity, its_direction, its_customer
    from public.calls c where c.id = p_call_id
    for update;
  if its_charity is null or not private.is_member_of(its_charity) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if its_direction <> 'inbound' or its_customer is not null then
    raise exception 'already-filed' using errcode = 'P0001';
  end if;
  update public.calls
     set set_aside_at = case when p_aside then now() else null end,
         set_aside_by = case when p_aside then auth.uid() else null end
   where id = p_call_id;
  return p_aside;
end $$;

comment on function public.set_call_aside(uuid, boolean) is
  'Card #7. Marks a call coming in as not from a sponsor, or unmarks it. For a member of the charity.';

revoke execute on function public.file_call(uuid, uuid, uuid) from public, anon;
grant execute on function public.file_call(uuid, uuid, uuid) to authenticated;
revoke execute on function public.set_call_aside(uuid, boolean) from public, anon;
grant execute on function public.set_call_aside(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
