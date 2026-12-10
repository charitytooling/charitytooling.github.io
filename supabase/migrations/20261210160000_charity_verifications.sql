-- The verification record (to-do card #16).
--
-- The home page says every charity is checked against its Form 990 as
-- spending 95% or more on programs, that a charity too new to have filed
-- shows its books and signs an attestation, and that each is checked again
-- every year. Until now nothing recorded a check. This is the record.
--
--   public.charity_verifications   one row per check that was made.
--
-- What a row holds
--   The charity; the basis, a Form 990 or books with an attestation; the year
--   of the filing, or the year the books cover; program services expenses and
--   total functional expenses, as whole dollars the way the filing prints
--   them; the link the figures were read from; the day the attestation was
--   signed, for books; who made the check and on which day; a note; and the
--   day the next check is due.
--
--   The ratio is worked out from the two figures and is never typed:
--   `program_ratio`, and `meets_standard`, which is whole-number arithmetic so
--   that exactly 95% passes and a dollar under does not.
--
-- What the table itself refuses, whoever writes
--   - a total of zero or less, and program expenses above the total;
--   - a Form 990 check with no link, and a books check with no attestation day;
--   - a check dated in the future, a filing year after the check, and a next
--     check that is not after this one or is more than two years away;
--   - any change to a row once it is written. A check entered wrongly is
--     answered by a new check, which becomes the latest, with a note that
--     says so. The one change let through is the database's own: when the
--     account that made a check is deleted, the row forgets who it was.
--
-- Who reads and writes
--   Only a super admin adds a row, and the row is stamped with their account
--   and the time, whatever the request said. A charity's members read their
--   own charity's rows; a member who was turned off reads none. Nobody else
--   reads any: no member of another charity, no signed-out visitor. Nobody
--   changes or deletes a row through the app.
--
-- It records and flags. Nothing here turns a charity's access off.
--
-- Until this has run, the app shows what it did before: the charity's admin
-- page has no "Verification" card and Admin, Charities carries no mark.
--
-- Run in the Supabase SQL editor, with the owner's OK. Not `supabase db push`.
-- Safe to run twice.

set lock_timeout = '5s';

create table if not exists public.charity_verifications (
  id uuid primary key default gen_random_uuid(),
  charity_id uuid not null references public.charities(id) on delete cascade,
  basis text not null,
  filing_year integer not null,
  program_expenses bigint not null,
  total_expenses bigint not null,
  -- Worked out, never typed. The nullif leaves a zero total to the rule
  -- below, so the refusal names the rule and not a division.
  program_ratio numeric generated always as
    (program_expenses::numeric / nullif(total_expenses, 0)::numeric) stored,
  meets_standard boolean generated always as
    (program_expenses * 100 >= total_expenses * 95) stored,
  source_url text,
  attested_on date,
  note text,
  checked_by uuid references auth.users(id) on delete set null,
  checked_on date not null default current_date,
  next_due_on date not null,
  created_at timestamptz not null default now(),

  constraint charity_verifications_basis_known
    check (basis in ('form_990', 'books')),
  constraint charity_verifications_year_sane
    check (filing_year between 2000 and 2100
           and filing_year <= extract(year from checked_on)::integer),
  constraint charity_verifications_total_above_zero
    check (total_expenses > 0 and total_expenses <= 1000000000000000),
  constraint charity_verifications_program_within_total
    check (program_expenses >= 0 and program_expenses <= total_expenses),
  constraint charity_verifications_link_shape
    check (source_url is null
           or (source_url ~* '^https://[^[:space:]]+$' and length(source_url) <= 2000)),
  constraint charity_verifications_basis_complete
    check ((basis = 'form_990' and source_url is not null and attested_on is null)
           or (basis = 'books' and attested_on is not null and attested_on <= checked_on)),
  constraint charity_verifications_next_due_after
    check (next_due_on > checked_on and next_due_on <= checked_on + 731),
  constraint charity_verifications_note_length
    check (note is null or length(note) <= 2000)
);

comment on table public.charity_verifications is
  'Card #16. One row per check of a charity against the 95% standard, never edited afterwards. Written by a super admin; read by the charity''s own members.';

-- The latest check of a charity is the one with the latest day, and of two
-- made the same day, the one written last.
create index if not exists charity_verifications_latest_idx
  on public.charity_verifications (charity_id, checked_on desc, created_at desc);

-- A row is stamped as it is written -------------------------------------------

-- Not SECURITY DEFINER on purpose: current_user is then the role the write
-- came in on. A write through the app is stamped with the signed-in account
-- and the time, whatever it asked for. The SQL editor and the service role
-- may say who made a check and leave `checked_by` empty.
create or replace function private.stamp_charity_verification()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if current_user in ('anon', 'authenticated') then
    new.checked_by := auth.uid();
    new.created_at := now();
  end if;
  -- A day of grace, because the person's "today" can be a day ahead of the
  -- server's.
  if new.checked_on > (now() at time zone 'utc')::date + 1 then
    raise exception 'a check cannot be dated in the future';
  end if;
  return new;
end $$;

drop trigger if exists charity_verifications_stamp on public.charity_verifications;
create trigger charity_verifications_stamp
  before insert on public.charity_verifications
  for each row execute function private.stamp_charity_verification();

-- A row is never edited --------------------------------------------------------

-- For every role, the SQL editor included: a wrong check is answered by a new
-- one. Deleting a row is left to the SQL editor, and to the charity's own
-- deletion, which takes its checks with it.
create or replace function private.refuse_charity_verification_edit()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  -- The one change let through: the account that made the check was deleted,
  -- and the row forgets who it was. Nothing else may differ.
  if new.checked_by is null
     and (new.id, new.charity_id, new.basis, new.filing_year, new.program_expenses,
          new.total_expenses, new.source_url, new.attested_on, new.note,
          new.checked_on, new.next_due_on, new.created_at)
         is not distinct from
         (old.id, old.charity_id, old.basis, old.filing_year, old.program_expenses,
          old.total_expenses, old.source_url, old.attested_on, old.note,
          old.checked_on, old.next_due_on, old.created_at) then
    return new;
  end if;
  raise exception 'a check is never edited: enter a new one';
end $$;

drop trigger if exists charity_verifications_no_edit on public.charity_verifications;
create trigger charity_verifications_no_edit
  before update on public.charity_verifications
  for each row execute function private.refuse_charity_verification_edit();

-- Who reads and writes --------------------------------------------------------

alter table public.charity_verifications enable row level security;

-- private.is_member_of is true for a super admin, and false for a member who
-- was turned off.
drop policy if exists "members read the checks of their own charity" on public.charity_verifications;
create policy "members read the checks of their own charity"
  on public.charity_verifications for select
  to authenticated
  using (private.is_member_of(charity_id));

drop policy if exists "a super admin records a check" on public.charity_verifications;
create policy "a super admin records a check"
  on public.charity_verifications for insert
  to authenticated
  with check (private.is_super_admin());

-- No rule for update or delete, and no grant for them either: through the app
-- a row is written once and read. Signed-out visitors get nothing at all.
revoke all on public.charity_verifications from anon, authenticated;
grant select, insert on public.charity_verifications to authenticated;

-- Have the API pick the new table up at once.
notify pgrst, 'reload schema';
