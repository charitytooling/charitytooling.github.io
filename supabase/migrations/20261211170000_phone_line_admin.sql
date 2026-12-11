-- A charity's phone line, kept by a super admin from the app (card #7).
--
-- Until now a line was added, moved or retired by hand in the SQL editor, and
-- two of its switches (Call here, calls coming in) were turned there too.
-- This gives a super admin functions for each, so the Admin pages can do it.
--
-- What it adds:
--
--   phone_lines.added_by      who added the row
--   phone_lines.retired_at    when the row stopped being a live line
--   phone_lines.retired_by    who retired it
--   phone_lines.moved_from    the row this one took over from, when the number
--                             was moved from another charity
--
--   add_phone_line()      a charity with no live line gets one
--   move_phone_line()     the number goes to another charity
--   retire_phone_line()   the line stops being live; the row is kept
--   set_line_talk()       Call here on or off
--   set_line_inbound()    calls coming in on or off
--   list_phone_lines()    every line, live and retired, with its charity
--
-- Every one of them is for a super admin alone, and refuses anyone else with
-- the same word, "forbidden". A charity's own admin gets nothing here.
--
-- One number on two charities is already impossible: the unique index
-- phone_lines_live_number allows one live row for a number, and
-- phone_lines_one_live_per_charity one live line for a charity. Both stay.
-- The functions refuse first, in words a screen can show, and the indexes
-- remain the last word if two people press at once.
--
-- Moving does not change a row's charity. It retires the old row and makes a
-- new one on the other charity, in one transaction. So:
--   - every call and text already filed keeps its charity_id and its line_id,
--     and the charity that had the line still reads its own old row;
--   - a recording, transcript or delivery report that lands after the move
--     still finds the row it was made on, by id;
--   - the new row starts as a new line does: Call here, calls coming in and
--     texts all off, the recording notice on, with the built-in wording.
--     The number and Twilio's own ids for the account are carried over.
--   - text_numbers (who agreed to be texted, who said STOP) is kept for each
--     charity, so it stays with the old one.
--
-- Nothing is ever deleted here. No function is changed; the four phone
-- functions find a line by its charity or its number where active is true,
-- and go on doing so.
--
-- The new columns are not granted to anyone signed in: they are read through
-- list_phone_lines() alone. Adds columns and functions. Drops nothing. Safe to
-- run twice. The site is safe before this runs: it asks for list_phone_lines(),
-- is refused, and shows the Phone line card as it was.
--
-- Read-back, after running:
--   select (select count(*) from information_schema.columns
--            where table_schema = 'public' and table_name = 'phone_lines'
--              and column_name in ('added_by', 'retired_at', 'retired_by', 'moved_from')) as columns,
--          (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--            where n.nspname = 'public'
--              and p.proname in ('add_phone_line', 'move_phone_line', 'retire_phone_line',
--                                'set_line_talk', 'set_line_inbound', 'list_phone_lines')) as functions,
--          (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--            where n.nspname = 'public'
--              and p.proname in ('add_phone_line', 'move_phone_line', 'retire_phone_line',
--                                'set_line_talk', 'set_line_inbound', 'list_phone_lines')
--              and has_function_privilege('anon', p.oid, 'execute')) as open_to_anon,
--          (select count(*) from public.phone_lines where not active and retired_at is null) as retired_unstamped;
--   expected: 4, 6, 0, and the count of rows that were made inactive by hand
--   before this ran (0 if none was).

set lock_timeout = '5s';

alter table public.phone_lines
  add column if not exists added_by uuid references auth.users(id) on delete set null,
  add column if not exists retired_at timestamptz,
  add column if not exists retired_by uuid references auth.users(id) on delete set null,
  add column if not exists moved_from uuid references public.phone_lines(id) on delete set null;

comment on column public.phone_lines.added_by is
  'Card #7. The super admin who added this row. Null for a row made by hand before the Admin screen.';
comment on column public.phone_lines.retired_at is
  'Card #7. When this row stopped being a live line: retired, or its number moved to another charity.';
comment on column public.phone_lines.retired_by is
  'Card #7. The super admin who retired or moved it.';
comment on column public.phone_lines.moved_from is
  'Card #7. The row this one took over from, when the number was moved here from another charity.';

create index if not exists phone_lines_moved_from_idx on public.phone_lines (moved_from)
  where moved_from is not null;

-- =============================================================================
-- Add
-- =============================================================================

create or replace function public.add_phone_line(
  p_charity_id uuid,
  p_phone_number text,
  p_account_sid text,
  p_number_sid text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  the_number text := btrim(coalesce(p_phone_number, ''));
  the_account text := btrim(coalesce(p_account_sid, ''));
  the_number_sid text := nullif(btrim(coalesce(p_number_sid, '')), '');
  new_id uuid;
begin
  if auth.uid() is null or not private.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_charity_id is null or not exists (select 1 from public.charities c where c.id = p_charity_id) then
    raise exception 'no-charity' using errcode = 'P0001';
  end if;
  -- The shapes the table checks, asked first so each has a word of its own.
  if the_number !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'bad-number' using errcode = 'P0001';
  end if;
  if the_account !~ '^AC[0-9a-fA-F]{32}$' then
    raise exception 'bad-account' using errcode = 'P0001';
  end if;
  if the_number_sid is not null and the_number_sid !~ '^PN[0-9a-fA-F]{32}$' then
    raise exception 'bad-number-id' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.phone_lines l where l.charity_id = p_charity_id and l.active) then
    raise exception 'charity-has-line' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.phone_lines l where l.phone_number = the_number and l.active) then
    raise exception 'number-in-use' using errcode = 'P0001';
  end if;
  begin
    insert into public.phone_lines (charity_id, phone_number, twilio_account_sid, twilio_number_sid, added_by)
    values (p_charity_id, the_number, the_account, the_number_sid, auth.uid())
    returning id into new_id;
  exception when unique_violation then
    -- Two people pressed at once, and the index had the last word.
    if exists (select 1 from public.phone_lines l where l.phone_number = the_number and l.active) then
      raise exception 'number-in-use' using errcode = 'P0001';
    end if;
    raise exception 'charity-has-line' using errcode = 'P0001';
  end;
  return new_id;
end $$;

comment on function public.add_phone_line(uuid, text, text, text) is
  'Card #7. Gives a charity with no live line its phone line. Every switch starts off, the recording notice on. For a super admin.';

-- =============================================================================
-- Move
-- =============================================================================

create or replace function public.move_phone_line(p_line_id uuid, p_to_charity_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  was public.phone_lines%rowtype;
  new_id uuid;
begin
  if auth.uid() is null or not private.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into was from public.phone_lines l where l.id = p_line_id for update;
  if not found or not was.active then
    raise exception 'no-line' using errcode = 'P0001';
  end if;
  if p_to_charity_id is null or not exists (select 1 from public.charities c where c.id = p_to_charity_id) then
    raise exception 'no-charity' using errcode = 'P0001';
  end if;
  if p_to_charity_id = was.charity_id then
    raise exception 'same-charity' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.phone_lines l where l.charity_id = p_to_charity_id and l.active) then
    raise exception 'charity-has-line' using errcode = 'P0001';
  end if;

  -- The old row first, so the number is free for the new one.
  update public.phone_lines
     set active = false, retired_at = now(), retired_by = auth.uid()
   where id = was.id;

  -- Only the number and Twilio's ids for the account are named. Every switch
  -- and the notice's wording take the table's defaults: off, and the notice
  -- on with the built-in words.
  begin
    insert into public.phone_lines (
      charity_id, phone_number, twilio_account_sid, twilio_number_sid,
      twilio_transcription_config, twilio_app_sid, added_by, moved_from
    )
    values (
      p_to_charity_id, was.phone_number, was.twilio_account_sid, was.twilio_number_sid,
      was.twilio_transcription_config, was.twilio_app_sid, auth.uid(), was.id
    )
    returning id into new_id;
  exception when unique_violation then
    raise exception 'charity-has-line' using errcode = 'P0001';
  end;
  return new_id;
end $$;

comment on function public.move_phone_line(uuid, uuid) is
  'Card #7. Moves a live line''s number to another charity: the old row is retired and kept with its history, and a new row is made with every switch off. For a super admin.';

-- =============================================================================
-- Retire
-- =============================================================================

create or replace function public.retire_phone_line(p_line_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not private.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.phone_lines
     set active = false, retired_at = now(), retired_by = auth.uid()
   where id = p_line_id and active;
  if not found then
    raise exception 'no-line' using errcode = 'P0001';
  end if;
  return true;
end $$;

comment on function public.retire_phone_line(uuid) is
  'Card #7. Makes a live line inactive and stamps who and when. The row and everything filed on it are kept. For a super admin.';

-- =============================================================================
-- The two switches that had no function
-- =============================================================================

create or replace function public.set_line_talk(p_line_id uuid, p_on boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or p_line_id is null or p_on is null or not private.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.phone_lines set talk_enabled = p_on where id = p_line_id and active;
  if not found then
    raise exception 'no-line' using errcode = 'P0001';
  end if;
  return p_on;
end $$;

comment on function public.set_line_talk(uuid, boolean) is
  'Card #7. Turns Call here on or off for a live line. For a super admin.';

create or replace function public.set_line_inbound(p_line_id uuid, p_on boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or p_line_id is null or p_on is null or not private.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.phone_lines set inbound_enabled = p_on where id = p_line_id and active;
  if not found then
    raise exception 'no-line' using errcode = 'P0001';
  end if;
  return p_on;
end $$;

comment on function public.set_line_inbound(uuid, boolean) is
  'Card #7. Turns calls coming in on or off for a live line. For a super admin.';

-- =============================================================================
-- Every line, for the Admin list
-- =============================================================================

-- The switches are read through the row as JSON, so this answers on a
-- database where one of the switch migrations has not run: that switch is
-- null there. Twilio's ids are not handed out whole: the last four characters
-- of the account's id are enough to tell two accounts apart or catch a slip.
create or replace function public.list_phone_lines()
returns table (
  id uuid,
  charity_id uuid,
  charity_name text,
  charity_is_sandbox boolean,
  phone_number text,
  active boolean,
  talk_enabled boolean,
  inbound_enabled boolean,
  texts_enabled boolean,
  notice_enabled boolean,
  account_tail text,
  has_number_id boolean,
  created_at timestamptz,
  added_by_name text,
  retired_at timestamptz,
  retired_by_name text,
  moved_from uuid,
  moved_to_charity_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not private.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select
    l.id,
    l.charity_id,
    c.name::text,
    coalesce((to_jsonb(c) ->> 'is_sandbox')::boolean, false),
    l.phone_number,
    l.active,
    (to_jsonb(l) ->> 'talk_enabled')::boolean,
    (to_jsonb(l) ->> 'inbound_enabled')::boolean,
    (to_jsonb(l) ->> 'texts_enabled')::boolean,
    (to_jsonb(l) ->> 'notice_enabled')::boolean,
    right(l.twilio_account_sid, 4),
    l.twilio_number_sid is not null,
    l.created_at,
    nullif(btrim(coalesce(pa.full_name, '')), '')::text,
    l.retired_at,
    nullif(btrim(coalesce(pr.full_name, '')), '')::text,
    l.moved_from,
    (select c2.name::text
       from public.phone_lines n
       join public.charities c2 on c2.id = n.charity_id
      where n.moved_from = l.id
      order by n.created_at
      limit 1)
  from public.phone_lines l
  join public.charities c on c.id = l.charity_id
  left join public.profiles pa on pa.id = l.added_by
  left join public.profiles pr on pr.id = l.retired_by
  order by l.active desc, c.name, l.created_at desc;
end $$;

comment on function public.list_phone_lines() is
  'Card #7. Every phone line, live and retired, with the charity that holds it and who added or retired it. For a super admin.';

-- =============================================================================
-- Who may call them: someone signed in. Each one then asks for a super admin.
-- =============================================================================

revoke execute on function public.add_phone_line(uuid, text, text, text) from public, anon;
grant execute on function public.add_phone_line(uuid, text, text, text) to authenticated;
revoke execute on function public.move_phone_line(uuid, uuid) from public, anon;
grant execute on function public.move_phone_line(uuid, uuid) to authenticated;
revoke execute on function public.retire_phone_line(uuid) from public, anon;
grant execute on function public.retire_phone_line(uuid) to authenticated;
revoke execute on function public.set_line_talk(uuid, boolean) from public, anon;
grant execute on function public.set_line_talk(uuid, boolean) to authenticated;
revoke execute on function public.set_line_inbound(uuid, boolean) from public, anon;
grant execute on function public.set_line_inbound(uuid, boolean) to authenticated;
revoke execute on function public.list_phone_lines() from public, anon;
grant execute on function public.list_phone_lines() to authenticated;

notify pgrst, 'reload schema';
