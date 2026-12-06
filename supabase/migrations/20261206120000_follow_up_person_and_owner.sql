-- Relationships: a follow-up with a named person, owned by a rep (card #4).
--
-- NOT APPLIED when this file was written. Apply it on its own, through the
-- SQL editor in the Supabase dashboard, with the owner's OK. Do NOT run
-- `supabase db push`: the repo's migration history does not match the shared
-- project. The app hides everything that needs these columns until they
-- exist, so the front end can be live before this is applied.
--
-- What it adds
--   follow_ups.contact_id        the person to follow up with; null when there
--                                is no person yet
--   follow_ups.assigned_to       the rep whose follow-up it is; null means it
--                                belongs to nobody
--   customer_contacts.title      the person's job at the sponsor, one line
--   notes.contact_id             the person a call, email or meeting was with
--   private.stamp_follow_up      fills created_by and assigned_to on insert,
--                                and keeps the person on the same sponsor
--   private.check_note_contact   keeps a note's person on the same sponsor
--
-- What it does not do
--   It does not change private.compute_completeness: none of these columns
--   count toward completeness_score. It adds no repeating rule: a follow-up
--   only exists because a person made it.
--
-- Who can do what
--   Unchanged. The existing "members rw follow_ups" policy lets any member of
--   the charity make, move, hand over or finish any follow-up. A note's
--   person is set when the note is written; the existing rules on who can
--   edit a note still hold.
--
-- Existing rows
--   A follow-up made before this migration gets assigned_to from created_by.
--   The app never sent created_by, so most old follow-ups have none. One
--   still open and still unowned after that goes to the charity's admin. A
--   finished one stays unassigned.

alter table public.follow_ups
  add column if not exists contact_id  uuid references public.customer_contacts(id) on delete set null,
  add column if not exists assigned_to uuid references auth.users(id) on delete set null;

alter table public.customer_contacts
  add column if not exists title text;

alter table public.notes
  add column if not exists contact_id uuid references public.customer_contacts(id) on delete set null;

comment on column public.follow_ups.contact_id is
  'The person at the sponsor to follow up with. Null when there is no person yet. Cleared when that person is deleted; the follow-up stays.';
comment on column public.follow_ups.assigned_to is
  'The rep whose follow-up this is. Set to the person who made it unless the form names a teammate. Null means it belongs to nobody.';
comment on column public.customer_contacts.title is
  'The person''s job at the sponsor, one line. Never counts toward completeness_score.';
comment on column public.notes.contact_id is
  'The person a call, email or meeting was with. Null for research and for a note about nobody. Cleared when that person is deleted; the note stays.';

create index if not exists follow_ups_assigned_due_idx
  on public.follow_ups (assigned_to, due_date)
  where status <> 'done';
create index if not exists follow_ups_contact_idx
  on public.follow_ups (contact_id)
  where contact_id is not null;
create index if not exists notes_contact_idx
  on public.notes (contact_id, created_at desc)
  where contact_id is not null;

-- On insert: record who made the follow-up, and give it to them unless the
-- form named a teammate. A follow-up made with no signed-in person (the SQL
-- editor, the service role) keeps both empty.
-- On insert and update: the person must be on the same sponsor, and the owner
-- must be a member of the same charity.
create or replace function private.stamp_follow_up()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.created_by is null then
      new.created_by := auth.uid();
    end if;
    if new.assigned_to is null then
      new.assigned_to := new.created_by;
    end if;
  end if;

  if new.contact_id is not null
     and (tg_op = 'INSERT'
          or new.contact_id is distinct from old.contact_id
          or new.customer_id is distinct from old.customer_id) then
    if not exists (
      select 1
      from public.customer_contacts cc
      where cc.id = new.contact_id
        and cc.customer_id = new.customer_id
    ) then
      raise exception 'follow_ups.contact_id must be a person on the same sponsor';
    end if;
  end if;

  if new.assigned_to is not null
     and (tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to) then
    if not exists (
      select 1
      from public.charity_members m
      where m.charity_id = new.charity_id
        and m.user_id = new.assigned_to
    ) then
      -- The person who made it may be a super admin who is not a member.
      -- Their own follow-up is left unassigned rather than refused.
      if tg_op = 'INSERT' and new.assigned_to = new.created_by then
        new.assigned_to := null;
      else
        raise exception 'follow_ups.assigned_to must be a member of the same charity';
      end if;
    end if;
  end if;

  return new;
end $$;

revoke execute on function private.stamp_follow_up() from anon, authenticated, public;

drop trigger if exists follow_ups_stamp on public.follow_ups;
create trigger follow_ups_stamp
  before insert or update on public.follow_ups
  for each row execute function private.stamp_follow_up();

create or replace function private.check_note_contact()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.contact_id is not null
     and (tg_op = 'INSERT' or new.contact_id is distinct from old.contact_id) then
    if not exists (
      select 1
      from public.customer_contacts cc
      where cc.id = new.contact_id
        and cc.customer_id = new.customer_id
    ) then
      raise exception 'notes.contact_id must be a person on the same sponsor';
    end if;
  end if;
  return new;
end $$;

revoke execute on function private.check_note_contact() from anon, authenticated, public;

drop trigger if exists notes_check_contact on public.notes;
create trigger notes_check_contact
  before insert or update on public.notes
  for each row execute function private.check_note_contact();

-- Existing follow-ups: whoever made one owns it. Only where that person is
-- still a member, so the trigger above does not refuse the row.
update public.follow_ups f
set assigned_to = f.created_by
where f.assigned_to is null
  and f.created_by is not null
  and exists (
    select 1
    from public.charity_members m
    where m.charity_id = f.charity_id
      and m.user_id = f.created_by
  );

-- Every follow-up still open and still belonging to nobody goes to the
-- charity's admin, so no calendar starts with work nobody owns (the owner's
-- answer, 2026-12-06). The app never sent created_by before this migration,
-- so this is nearly all of them. With more than one admin it is the one who
-- joined first. A charity with no active admin keeps its follow-ups unowned.
-- A finished follow-up is left as it is.
update public.follow_ups f
set assigned_to = a.user_id
from (
  select distinct on (m.charity_id) m.charity_id, m.user_id
  from public.charity_members m
  where m.role = 'admin'
    and m.accepted_at is not null
    and m.deactivated_at is null
  order by m.charity_id, m.accepted_at asc, m.user_id
) a
where a.charity_id = f.charity_id
  and f.assigned_to is null
  and f.status <> 'done';
