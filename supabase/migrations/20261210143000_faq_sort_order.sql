-- An order for the FAQ that an admin sets (to-do card #14, step 3).
--
-- The FAQ has been one flat list, newest first, because the table had nothing
-- to order it by. The call script has had `sort_order` from the start.
--
--   faq_entries.sort_order   where the entry comes in the charity's list,
--                            lowest first. Entries with the same number come
--                            newest first, as the whole list did before.
--
-- Existing rows
--   Every entry starts at 0. All of them tie, so each charity's list reads
--   in exactly the order it reads today until an admin moves an entry. The
--   first move numbers that charity's whole list 10, 20, 30 and so on, from
--   the screen. No row's wording is touched, and no row is numbered here:
--   that is what lets this file run a second time, after an admin has set an
--   order, without undoing it.
--
-- New rows
--   An entry added later starts at 0 too, so it comes first, above the
--   ordered ones, until an admin moves it. Nothing that adds an entry has to
--   know about the column: the FAQ sheet, the starter set and a rep's
--   "+ Add FAQ" all go on working unchanged.
--
-- Who reads and writes
--   Unchanged by this file. The table's existing policies cover the new
--   column like every other: members of the charity read it, and whoever may
--   update an entry may move it. The screen offers the move to an admin of
--   the charity only. Step 4's migration, a file of its own, is what keeps a
--   rep from updating an entry at all.
--
-- Until this has run, the app shows what it did before: the list newest
-- first, and no Reorder for anyone.
--
-- Run in the Supabase SQL editor, with the owner's OK. Not `supabase db push`.
-- Safe to run twice.

set lock_timeout = '5s';

alter table public.faq_entries
  add column if not exists sort_order int not null default 0;

comment on column public.faq_entries.sort_order is
  'Card #14, step 3. Where the entry comes in the charity''s FAQ, lowest first; ties read newest first. 0 until an admin orders the list.';

-- The list is read by charity, in this order.
create index if not exists faq_entries_charity_order_idx
  on public.faq_entries (charity_id, sort_order, created_at desc);
