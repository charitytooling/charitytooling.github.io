-- Saved Google Mail conversations on a sponsor ("My email with this sponsor").
--
-- Run it in the Supabase SQL editor, pasted whole. Never `supabase db push`.
-- It is safe to run twice. It makes two new tables and nothing else: it
-- changes no table that exists, deletes no row and drops no column.
--
-- The SQL editor will say "Potential issue detected": the two statements that
-- drop anything are `drop policy if exists` on the two new tables, so a second
-- run can make the policies again.
--
-- A rep sees their own Google Mail with a sponsor through the sponsor-mail
-- function, read live from Google and kept nowhere. These tables hold only
-- what a rep chose to keep: a conversation they pressed Save on.
--
--   public.sponsor_mail_threads    one row per conversation a rep saved on a
--                                  sponsor: whose mailbox, the subject, how
--                                  many mails, when the newest was.
--   public.sponsor_mail_messages   one row per mail in it that the sponsor is
--                                  on: who, when, the subject, the plain
--                                  words, and the names of its attachments.
--                                  No file is kept, and no markup.
--
-- Who reads what
--   Every member of the charity, the same people who read the sponsor's
--   notes. A save is the rep's own choice to put a conversation on record.
--
-- Who writes
--   Only the sponsor-mail function, as the service role. Nobody signed in can
--   insert, change or delete a row here. Taking a conversation off goes
--   through the function too: the rep who saved it, or an admin of the charity.
--
-- What is kept, and for how long
--   Until it is taken off, which deletes the conversation's row and every
--   mail under it. Deleting the sponsor or the charity deletes them as well.
--   If the rep's account is deleted the conversation stays, with nobody named.

set lock_timeout = '5s';

create table if not exists public.sponsor_mail_threads (
  id uuid primary key default gen_random_uuid(),
  charity_id uuid not null references public.charities(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  -- The sponsor's person the conversation is with, when one address matched.
  contact_id uuid references public.customer_contacts(id) on delete set null,
  -- Whose mailbox it was read from, and who saved it: always the same person.
  user_id uuid references auth.users(id) on delete set null,
  -- Google's id for the conversation in that person's mailbox.
  gmail_thread_id text not null check (btrim(gmail_thread_id) <> ''),
  subject text,
  mail_count integer not null default 0,
  -- How many of them the sponsor sent.
  in_count integer not null default 0,
  first_mail_at timestamptz,
  last_mail_at timestamptz,
  last_direction text check (last_direction in ('in', 'out')),
  saved_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sponsor_mail_threads_once unique (user_id, customer_id, gmail_thread_id)
);

comment on table public.sponsor_mail_threads is
  'A Google Mail conversation a rep saved on a sponsor from their own mailbox. Read by the charity''s members; written only by the sponsor-mail function. Taking it off deletes it and its mail.';

create index if not exists sponsor_mail_threads_customer_idx
  on public.sponsor_mail_threads (customer_id, last_mail_at desc);
create index if not exists sponsor_mail_threads_charity_idx
  on public.sponsor_mail_threads (charity_id, last_mail_at desc);

create table if not exists public.sponsor_mail_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.sponsor_mail_threads(id) on delete cascade,
  charity_id uuid not null references public.charities(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  -- Google's id for the mail, and the mail's own Message-ID.
  gmail_message_id text not null check (btrim(gmail_message_id) <> ''),
  rfc_message_id text,
  sent_at timestamptz,
  -- 'out': the rep sent it. 'in': anyone else did.
  direction text not null check (direction in ('in', 'out')),
  -- True when one of the sponsor's own addresses sent it. A colleague's mail
  -- that the sponsor was copied on is 'in' and not from the sponsor.
  from_sponsor boolean not null default false,
  from_name text,
  from_email text,
  to_emails text[] not null default '{}',
  cc_emails text[] not null default '{}',
  subject text,
  snippet text,
  -- The mail as plain words. No markup is kept.
  body_text text,
  -- [{ "name": "...", "size": 123 }]: names only, no file.
  attachments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  constraint sponsor_mail_messages_once unique (thread_id, gmail_message_id)
);

comment on table public.sponsor_mail_messages is
  'One mail of a saved conversation (sponsor_mail_threads) that the sponsor is on: who, when, the subject and the plain words. Read by the charity''s members; written only by the sponsor-mail function.';

create index if not exists sponsor_mail_messages_thread_idx
  on public.sponsor_mail_messages (thread_id, sent_at);

alter table public.sponsor_mail_threads enable row level security;
alter table public.sponsor_mail_messages enable row level security;

drop policy if exists "members read saved mail conversations" on public.sponsor_mail_threads;
create policy "members read saved mail conversations"
  on public.sponsor_mail_threads for select
  using (private.is_member_of(charity_id));

drop policy if exists "members read saved mail" on public.sponsor_mail_messages;
create policy "members read saved mail"
  on public.sponsor_mail_messages for select
  using (private.is_member_of(charity_id));

-- A new table is handed to everyone signed in, whole. Take that back: members
-- read, nobody signed in writes, and someone not signed in gets nothing.
revoke all on public.sponsor_mail_threads from public, anon, authenticated;
revoke all on public.sponsor_mail_messages from public, anon, authenticated;
grant select on public.sponsor_mail_threads to authenticated;
grant select on public.sponsor_mail_messages to authenticated;
grant all on public.sponsor_mail_threads to service_role;
grant all on public.sponsor_mail_messages to service_role;

-- To check it ran (read only): both counts are 0 on a fresh run.
--   select (select count(*) from public.sponsor_mail_threads) as conversations,
--          (select count(*) from public.sponsor_mail_messages) as mail,
--          (select count(*) from pg_policies
--            where schemaname = 'public'
--              and tablename in ('sponsor_mail_threads', 'sponsor_mail_messages')) as policies;
-- `policies` is 2.
