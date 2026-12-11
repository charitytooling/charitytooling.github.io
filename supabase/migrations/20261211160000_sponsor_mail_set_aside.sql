-- Unfiled mail a rep set aside as "Not a sponsor" (the Calls page, "My mail to file").
--
-- Run it in the Supabase SQL editor, pasted whole. Never `supabase db push`.
-- It is safe to run twice. It makes one new table and nothing else: it
-- changes no table that exists, deletes no row and drops no column, and has
-- no `drop` in it at all.
--
-- A rep sees mail in their own Google Mail that the app cannot yet tie to a
-- sponsor, read live from Google through the sponsor-mail function and kept
-- nowhere. "Not a sponsor" has to be remembered, or the same conversation
-- would be offered again on the next look. This table is that memory, and it
-- holds as little as will do:
--
--   public.sponsor_mail_set_aside   one row per conversation a rep set aside
--                                   in a charity: who, which charity, and
--                                   Google's own id for the conversation in
--                                   that rep's mailbox. No address, no
--                                   subject, no word of any mail.
--
-- Who reads and writes
--   Only the sponsor-mail function, as the service role, and it only ever
--   asks for the rows of the person who is signed in. Nobody signed in can
--   read, insert, change or delete a row here: not the rep through the API,
--   not a teammate, not an admin of the charity. Row level security is on
--   and there is no policy, so the answer to everyone else is "nothing".
--
-- What is kept, and for how long
--   Until the rep presses "Put it back", which deletes the row. Deleting the
--   rep's account or the charity deletes their rows as well.
--
-- Until this has run the page still works: it lists and files mail, and
-- simply offers no "Not a sponsor".

set lock_timeout = '5s';

create table if not exists public.sponsor_mail_set_aside (
  id uuid primary key default gen_random_uuid(),
  -- Whose mailbox, and who set it aside: always the same person.
  user_id uuid not null references auth.users(id) on delete cascade,
  charity_id uuid not null references public.charities(id) on delete cascade,
  -- Google's id for the conversation in that person's mailbox.
  gmail_thread_id text not null check (btrim(gmail_thread_id) <> ''),
  set_aside_at timestamptz not null default now(),
  constraint sponsor_mail_set_aside_once unique (user_id, charity_id, gmail_thread_id)
);

comment on table public.sponsor_mail_set_aside is
  'A conversation in a rep''s own Google Mail that they said was not a sponsor''s: the rep, the charity and Google''s id for it, nothing else. Read and written only by the sponsor-mail function, for the rep themself. "Put it back" deletes the row.';

alter table public.sponsor_mail_set_aside enable row level security;

-- A new table is handed to everyone signed in, whole. Take that back: with no
-- grant and no policy, nobody signed in reads or writes it.
revoke all on public.sponsor_mail_set_aside from public, anon, authenticated;
grant all on public.sponsor_mail_set_aside to service_role;

-- To check it ran (read only):
--   select (select count(*) from public.sponsor_mail_set_aside) as set_aside,
--          (select relrowsecurity from pg_class
--            where oid = 'public.sponsor_mail_set_aside'::regclass) as rls_on,
--          (select count(*) from pg_policies
--            where schemaname = 'public' and tablename = 'sponsor_mail_set_aside') as policies,
--          has_table_privilege('authenticated', 'public.sponsor_mail_set_aside', 'select') as members_can_read;
-- On a fresh run: set_aside 0, rls_on true, policies 0, members_can_read false.
