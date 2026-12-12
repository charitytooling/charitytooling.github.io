-- Live words: what is said on a call, shown on the call screen as it is said
-- (to-do card #7, live transcription).
--
-- A call going out from the app is recorded, and its transcript is filed in
-- History some minutes after it ends. This adds the words during the call.
-- Twilio listens to both sides and sends each finished phrase to the
-- phone-webhook function, which keeps it here; the call screen reads the rows.
-- The transcript in History stays the record: once it is filed, the call's
-- rows here are deleted. They are kept only where no transcript comes.
--
-- What it adds:
--
--   phone_lines.live_enabled   the switch, off to start, and off on a line
--                              that is added or moved (neither copies it).
--                              While it is off nothing here is used and a
--                              call is exactly as it was. A super admin turns
--                              it with set_line_live().
--   call_live_words            one row for each finished phrase: the call,
--                              Twilio's number for the phrase, whose side,
--                              the words, when. No sound and no confidence.
--   set_line_live()            turns the switch, for a super admin alone.
--
-- Who reads the rows: the members of the call's charity, the rule `calls`
-- has. Nobody signed in can write one; the function writes with the service
-- role. A row goes when its call goes.
--
-- Turning the switch on is the owner's own act, for a line whose Twilio
-- account has accepted Twilio's AI/ML addendum: using the feature is agreeing
-- to it. It costs by the minute on top of the transcript. See the card.
--
-- The order is free. Before this runs, the function reads the missing switch
-- as off and the site hides everything about it. After it runs and before
-- the function is deployed, the switch exists, is off, and is read by nothing.
--
-- Adds a column, a table and a function. Drops one policy by name, to make it
-- again, so this is safe to run twice. Deletes nothing.
--
-- Read-back, after running:
--   select (select count(*) from information_schema.columns
--            where table_schema = 'public' and table_name = 'phone_lines'
--              and column_name = 'live_enabled') as switch_column,
--          (select count(*) from information_schema.columns
--            where table_schema = 'public' and table_name = 'call_live_words') as table_columns,
--          (select count(*) from pg_policies
--            where schemaname = 'public' and tablename = 'call_live_words') as policies,
--          (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--            where n.nspname = 'public' and p.proname = 'set_line_live'
--              and not has_function_privilege('anon', p.oid, 'execute')) as function_closed_to_anon,
--          (select count(*) from public.phone_lines where live_enabled) as lines_switched_on,
--          (select count(*) from public.call_live_words) as live_rows;
--   expected: 1, 8, 1, 1, 0, 0.

set lock_timeout = '5s';

-- =============================================================================
-- The switch
-- =============================================================================

alter table public.phone_lines
  add column if not exists live_enabled boolean not null default false;

comment on column public.phone_lines.live_enabled is
  'Card #7. Calls going out on this line are transcribed as they happen, for the call screen. Off to start; turned by a super admin with set_line_live.';

-- A member reads the plain switch, as they read the others.
grant select (live_enabled) on public.phone_lines to authenticated;

-- =============================================================================
-- The words
-- =============================================================================

create table if not exists public.call_live_words (
  id bigint generated always as identity primary key,
  call_id uuid not null references public.calls(id) on delete cascade,
  charity_id uuid not null references public.charities(id) on delete cascade,
  -- Twilio's own number for the phrase. A phrase sent twice is kept once.
  seq integer not null,
  side text not null,
  words text not null,
  said_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint call_live_words_side check (side in ('rep', 'other')),
  constraint call_live_words_words check (length(words) between 1 and 2000),
  constraint call_live_words_seq check (seq >= 0),
  constraint call_live_words_once unique (call_id, side, seq)
);

comment on table public.call_live_words is
  'Card #7. The phrases of a call as Twilio heard them during it, for the call screen. Deleted when the call''s transcript is filed.';
comment on column public.call_live_words.side is
  'rep: the person who placed the call. other: the sponsor''s side.';

create index if not exists call_live_words_call on public.call_live_words (call_id, id);

alter table public.call_live_words enable row level security;

drop policy if exists "members read live words" on public.call_live_words;
create policy "members read live words"
  on public.call_live_words for select
  using (private.is_member_of(charity_id));

revoke all on public.call_live_words from anon, authenticated;
grant select (id, call_id, charity_id, seq, side, words, said_at)
  on public.call_live_words to authenticated;

-- =============================================================================
-- Turning the switch
-- =============================================================================

create or replace function public.set_line_live(p_line_id uuid, p_on boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or p_line_id is null or p_on is null or not private.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.phone_lines set live_enabled = p_on where id = p_line_id and active;
  if not found then
    raise exception 'no-line' using errcode = 'P0001';
  end if;
  return p_on;
end $$;

comment on function public.set_line_live(uuid, boolean) is
  'Card #7. Turns live words on or off for a live line. For a super admin.';

revoke execute on function public.set_line_live(uuid, boolean) from public, anon;
grant execute on function public.set_line_live(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
