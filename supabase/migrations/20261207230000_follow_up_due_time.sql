-- A time of day on a follow-up (to-do card #4, question 6).
--
-- A follow-up has held a day and no time. The owner asked on 2026-12-07 for a
-- time as well, so a call agreed for 2:30 can sit at 2:30.
--
--   follow_ups.due_time   the time of day, or null when the follow-up is for
--                         the day as a whole. Almost every follow-up is null.
--
-- The time is the one on the clock where the charity is: it is read in the
-- charity's `default_tz`, and it is stored without a zone so that it does not
-- move when the clocks change. The phone calendar feed (calendar-feed) already
-- looks for this column and puts a follow-up at its time once it is there.
--
-- Who reads and writes
--   Unchanged. The existing "members rw follow_ups" policy covers the new
--   column like every other.
--
-- Existing rows
--   Untouched: every follow-up made before this has no time.
--
-- Until this has run, the app shows what it did before: no "Add a time" on
-- any form, and no time on any row.
--
-- Run in the Supabase SQL editor, with the owner's OK. Not `supabase db push`.
-- Safe to run twice.

set lock_timeout = '5s';

alter table public.follow_ups
  add column if not exists due_time time;

comment on column public.follow_ups.due_time is
  'Card #4, question 6. The time of day the follow-up is for, on the clock where the charity is (charities.default_tz). Null: the day as a whole.';
