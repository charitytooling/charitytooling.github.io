-- A rep's own switch for mail reading: "the app reads none of my mailboxes".
--
-- Run it in the Supabase SQL editor, pasted whole. Never `supabase db push`.
-- It is safe to run twice. It makes one new table and nothing else: it
-- changes no table that exists, deletes no row and drops no column, and has
-- no `drop` in it at all.
--
-- On a sponsor's page a rep can see their own Google Mail with that sponsor,
-- read live through the sponsor-mail function. A rep who does not want that
-- turns it off in Settings, under Google mailboxes. From then on the function
-- asks Google nothing for them, in any charity: no fold on a sponsor's page,
-- no "My mail to file" on the Calls page. This table is that choice, and it
-- holds as little as will do:
--
--   public.sponsor_mail_off   one row per person who turned reading off:
--                             who, and when. No address, no charity.
--
-- A row means off. No row means on, which is how it was before this table.
--
-- Who reads and writes
--   Only the sponsor-mail function, as the service role, and it only ever
--   asks for the row of the person who is signed in. Nobody signed in can
--   read, insert, change or delete a row here: not the rep through the API,
--   not a teammate, not an admin of the charity, not an agent connected for
--   the rep. Row level security is on and there is no policy, so the answer
--   to everyone else is "nothing". Nobody but the rep learns whether a rep
--   has it on or off.
--
-- What it does not touch
--   Conversations already saved on sponsors stay in History for the charity.
--
-- What is kept, and for how long
--   Until the rep turns reading back on, which deletes the row. Deleting the
--   rep's account deletes the row as well.
--
-- Until this has run the app works as before: reading is on for everyone it
-- was on for, and Settings shows no switch.

set lock_timeout = '5s';

create table if not exists public.sponsor_mail_off (
  -- Whose mailboxes are not read: the person who turned it off.
  user_id uuid primary key references auth.users(id) on delete cascade,
  turned_off_at timestamptz not null default now()
);

comment on table public.sponsor_mail_off is
  'A person who turned "My email with a sponsor" off for themself: the sponsor-mail function reads none of their mailboxes while their row is here. Read and written only by that function, for the person themself. Turning it back on deletes the row.';

alter table public.sponsor_mail_off enable row level security;

-- A new table is handed to everyone signed in, whole. Take that back: with no
-- grant and no policy, nobody signed in reads or writes it.
revoke all on public.sponsor_mail_off from public, anon, authenticated;
grant all on public.sponsor_mail_off to service_role;

-- To check it ran (read only):
--   select (select count(*) from public.sponsor_mail_off) as turned_off,
--          (select relrowsecurity from pg_class
--            where oid = 'public.sponsor_mail_off'::regclass) as rls_on,
--          (select count(*) from pg_policies
--            where schemaname = 'public' and tablename = 'sponsor_mail_off') as policies,
--          has_table_privilege('authenticated', 'public.sponsor_mail_off', 'select') as members_can_read;
-- On a fresh run: turned_off 0, rls_on true, policies 0, members_can_read false.
