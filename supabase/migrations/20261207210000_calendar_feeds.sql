-- A rep's follow-ups in their phone's own calendar (to-do card #4, question 7).
--
-- A rep makes a secret address under Settings and subscribes Apple Calendar
-- or Google Calendar to it. The `calendar-feed` Edge Function answers that
-- address with the rep's open follow-ups in one charity: what the Calendar
-- shows under Mine.
--
--   public.calendar_feeds      one row per person per charity: the secret
--                              part of the address.
--   public.new_calendar_feed   makes the address, or replaces it with a new
--                              one so the old one stops working.
--
-- Who reads and writes
--   A person reads and removes their own rows and nobody else's. No teammate,
--   admin or signed-out visitor reaches a row. Nobody writes a row directly:
--   the address is made by the function below, so the secret always comes
--   from the database and is never one somebody chose.
--   The Edge Function looks a row up by its secret with the service role.
--
-- What the secret is
--   64 characters, 0-9 and a-f, from two random UUIDs: 244 random bits. It
--   cannot be guessed. It is kept as it is, not hashed, because the rep has to
--   be able to read their address again in Settings. Anyone holding the
--   address can read that rep's follow-ups in that charity until the rep
--   replaces it or turns it off.
--
-- Someone who is deactivated or removed from the charity keeps their row but
-- the Edge Function answers with an empty calendar. A deleted account or a
-- deleted charity takes its rows with it.
--
-- Until this has run, the app shows what it did before: Settings has no
-- "Phone calendar" box.
--
-- Run in the Supabase SQL editor, with the owner's OK. Not `supabase db push`.
-- Safe to run twice.

set lock_timeout = '5s';

create table if not exists public.calendar_feeds (
  user_id uuid not null references auth.users(id) on delete cascade,
  charity_id uuid not null references public.charities(id) on delete cascade,
  token text not null
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now(),
  primary key (user_id, charity_id),
  constraint calendar_feeds_token_key unique (token),
  constraint calendar_feeds_token_shape check (token ~ '^[0-9a-f]{64}$')
);

comment on table public.calendar_feeds is
  'Card #4, question 7. The secret part of the address a rep subscribes their phone''s calendar to, one per person per charity. Read and removed by that person only; made by public.new_calendar_feed.';

alter table public.calendar_feeds enable row level security;

drop policy if exists "a person reads their own calendar address" on public.calendar_feeds;
create policy "a person reads their own calendar address"
  on public.calendar_feeds for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "a person turns their own calendar address off" on public.calendar_feeds;
create policy "a person turns their own calendar address off"
  on public.calendar_feeds for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- No insert or update for anyone signed in: public.new_calendar_feed is the
-- only way a row is written. Signed-out visitors get nothing at all.
revoke all on public.calendar_feeds from anon, authenticated;
grant select, delete on public.calendar_feeds to authenticated;
grant select on public.calendar_feeds to service_role;

-- Makes the signed-in person's address for one charity and returns its
-- secret. Called again, it replaces the secret, so the old address stops
-- working at once. Only for someone who works at that charity today.
create or replace function public.new_calendar_feed(c_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  made text;
begin
  if me is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (
    select 1
    from public.charity_members m
    where m.charity_id = c_id
      and m.user_id = me
      and m.deactivated_at is null
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  insert into public.calendar_feeds as f (user_id, charity_id)
  values (me, c_id)
  on conflict (user_id, charity_id)
  do update set token = default, created_at = now()
  returning f.token into made;

  return made;
end $$;

revoke execute on function public.new_calendar_feed(uuid) from public, anon;
grant execute on function public.new_calendar_feed(uuid) to authenticated;

-- Have the API pick the new table and function up at once.
notify pgrst, 'reload schema';
