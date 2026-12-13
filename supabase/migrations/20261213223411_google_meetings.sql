-- Card 25. A reservation (meet_url null) survives a lost Google response so
-- retrying the same request can recover the same event. Only the function
-- can read reservations and the calendar identity. No Google credentials here.
begin;
set local lock_timeout = '5s';

create table if not exists public.meetings (
  id uuid primary key,
  charity_id uuid not null references public.charities on delete cascade,
  customer_id uuid not null references public.customers on delete cascade,
  contact_id uuid references public.customer_contacts on delete set null,
  rep_id uuid not null references auth.users,
  channel text not null check (channel in ('email','text')),
  calendar_owner text not null,
  guest_email text,
  event_id text unique not null default replace(gen_random_uuid()::text, '-', ''),
  meet_url text check (meet_url ~ '^https://meet[.]google[.]com/[a-z]{3}-[a-z]{4}-[a-z]{3}$'),
  starts_at timestamptz not null,
  time_zone text not null,
  minutes integer not null check (minutes in (15,30,45,60,90,120)),
  created_at timestamptz not null default now(),
  check ((channel = 'email') = (guest_email is not null))
);
create index if not exists meetings_sponsor on public.meetings(charity_id, customer_id);
create index if not exists meetings_rep on public.meetings(rep_id, starts_at);
create index if not exists meetings_person on public.meetings(contact_id);
alter table public.meetings enable row level security;
revoke all on public.meetings from public, anon, authenticated;
grant select(id, charity_id, customer_id, contact_id, rep_id, channel, meet_url,
             starts_at, time_zone, minutes) on public.meetings to authenticated;
grant select, insert, update, delete on public.meetings to service_role;
drop policy if exists "members read confirmed meetings" on public.meetings;
create policy "members read confirmed meetings" on public.meetings
  for select to authenticated using (meet_url is not null and private.is_member_of(charity_id));

alter table public.follow_ups add column if not exists google_meeting_id uuid
  references public.meetings(id) on delete cascade;
create unique index if not exists follow_ups_one_per_meeting on public.follow_ups(google_meeting_id)
  where google_meeting_id is not null;

-- Save the link and its timed follow-up in the same transaction. Moving a
-- meeting leaves its follow-up id unchanged. Deleting it cascades to that row.
create or replace function private.sync_google_follow_up() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  wall timestamp := new.starts_at at time zone new.time_zone;
begin
  if new.meet_url is null then return new; end if;
  if not exists (select 1 from public.customers c
    where c.id = new.customer_id and c.charity_id = new.charity_id) then
    raise exception 'Wrong sponsor for meeting';
  end if;
  if tg_op = 'INSERT' or old.meet_url is null then
    insert into public.follow_ups(google_meeting_id, charity_id, customer_id, contact_id,
      assigned_to, created_by, due_date, due_time, reason)
    values(new.id, new.charity_id, new.customer_id, new.contact_id,
      new.rep_id, new.rep_id, wall::date, wall::time, 'Google Meet');
  else
    update public.follow_ups set due_date = wall::date, due_time = wall::time
      where google_meeting_id = new.id;
    if not found then raise exception 'Missing meeting follow-up'; end if;
  end if;
  return new;
end $$;
revoke execute on function private.sync_google_follow_up() from public, anon, authenticated;
drop trigger if exists sync_google_follow_up on public.meetings;
create trigger sync_google_follow_up after insert or update of meet_url, starts_at, minutes
  on public.meetings for each row execute function private.sync_google_follow_up();

-- A member can still mark a follow-up done or reopen it. Older versions of
-- the app must not silently change only the app's copy of a meeting.
create or replace function private.keep_google_follow_up() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if current_user in ('anon','authenticated') and pg_trigger_depth() = 1 then
    if tg_op = 'INSERT' and new.google_meeting_id is not null then
      raise exception 'Schedule through Google Meet';
    elsif tg_op = 'DELETE' and old.google_meeting_id is not null then
      raise exception 'Cancel through Google Meet';
    elsif tg_op = 'UPDATE' and (new.google_meeting_id is distinct from old.google_meeting_id
      or (old.google_meeting_id is not null and
          (new.id,new.charity_id,new.customer_id,new.contact_id,new.assigned_to,new.created_by,new.due_date,new.due_time)
          is distinct from
          (old.id,old.charity_id,old.customer_id,old.contact_id,old.assigned_to,old.created_by,old.due_date,old.due_time))) then
      raise exception 'Move through Google Meet';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
revoke execute on function private.keep_google_follow_up() from public, anon, authenticated;
drop trigger if exists keep_google_follow_up on public.follow_ups;
create trigger keep_google_follow_up before insert or update or delete on public.follow_ups
  for each row execute function private.keep_google_follow_up();
commit;
