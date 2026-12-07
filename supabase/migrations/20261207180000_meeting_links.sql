-- A rep's meeting link (to-do card #7, step 4).
--
-- Each rep saves one video call link of their own, once, in Settings. "Add a
-- meeting link" in the email composer puts it in the message. The link is the
-- rep's, not the charity's: it is the same under every charity they work for.
--
--   public.meeting_links   one row per person: their link.
--
-- Who reads and writes
--   A person reads, saves, changes and removes their own row and nobody
--   else's. No teammate, admin or signed-out visitor reaches it. That is why
--   it is a table of its own and not a column on `profiles`: a profile is
--   read by a person's teammates, and it is shared with CostTooling.
--
-- A link must start with https and carry no space, the same rule a link in
-- the materials library keeps.
--
-- Until this has run, the app shows what it did before: Settings has no
-- "Meeting link" box and the composer has no "Add a meeting link".
--
-- Run in the Supabase SQL editor, with the owner's OK. Not `supabase db push`.
-- Safe to run twice.

set lock_timeout = '5s';

create table if not exists public.meeting_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  url text not null,
  updated_at timestamptz not null default now(),
  constraint meeting_links_url_shape
    check (url ~* '^https://[^[:space:]]+$' and length(url) <= 2000)
);

comment on table public.meeting_links is
  'Card #7, step 4. The video call link a rep puts in an email. One row per person, read and written by that person only.';

drop trigger if exists meeting_links_updated_at on public.meeting_links;
create trigger meeting_links_updated_at
  before update on public.meeting_links
  for each row execute function private.set_updated_at();

alter table public.meeting_links enable row level security;

drop policy if exists "a person reads their own meeting link" on public.meeting_links;
create policy "a person reads their own meeting link"
  on public.meeting_links for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "a person saves their own meeting link" on public.meeting_links;
create policy "a person saves their own meeting link"
  on public.meeting_links for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "a person changes their own meeting link" on public.meeting_links;
create policy "a person changes their own meeting link"
  on public.meeting_links for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "a person removes their own meeting link" on public.meeting_links;
create policy "a person removes their own meeting link"
  on public.meeting_links for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- The rules above are what keep a row to its owner. Signed-out visitors get
-- nothing at all.
revoke all on public.meeting_links from anon, authenticated;
grant select, insert, update, delete on public.meeting_links to authenticated;

-- Have the API pick the new table up at once.
notify pgrst, 'reload schema';
