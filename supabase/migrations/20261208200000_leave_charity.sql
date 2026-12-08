-- A member leaves a charity by themself (found by to-do card #4's live check).
--
-- Until now only an admin of the charity, or a super admin, could change a
-- membership. Someone who was in a charity by mistake, or who had finished
-- there, had to ask to be taken out. Settings gets "Your charities" with a
-- Leave button, and these two functions are what it calls.
--
--   public.can_leave_charity   says whether the signed-in person may leave a
--                              charity: null for yes, or the reason for no.
--                              Reads only.
--   public.leave_charity       turns their own membership off.
--
-- What leaving does
--   It sets `deactivated_at` on the person's own row, which is exactly what
--   Deactivate on the Members screen does. They lose access at once; their
--   notes, donations and follow-ups stay; the row stays in the Members list
--   as deactivated, and an admin of the charity can press Reactivate. Nothing
--   is deleted.
--
-- Who may not leave
--   The charity's only admin, because nobody would be left to run it. "Only"
--   counts admins who have joined, are not deactivated, and whose account is
--   not suspended. A super admin may leave regardless: they can still open
--   and manage the charity without a membership.
--
-- Who reads and writes
--   No access rule changes. A member still cannot write `charity_members`
--   directly; `leave_charity` runs as its owner and touches the caller's own
--   row only, and only to turn it off. It cannot change a role, bring a
--   membership back, or reach anyone else's row.
--
-- Until this has run, the app shows what it did before: Settings has no
-- "Your charities" box.
--
-- Run in the Supabase SQL editor, with the owner's OK. Not `supabase db push`.
-- Safe to run twice.

set lock_timeout = '5s';

create or replace function public.can_leave_charity(c_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  my_role text;
begin
  if me is null then
    return 'not-a-member';
  end if;

  select m.role into my_role
    from public.charity_members m
   where m.charity_id = c_id
     and m.user_id = me
     and m.deactivated_at is null;
  if not found then
    return 'not-a-member';
  end if;

  if my_role = 'admin'
     and not coalesce((select p.is_super_admin from public.profiles p where p.id = me), false)
     and not exists (
       select 1
         from public.charity_members o
         join public.profiles op on op.id = o.user_id
        where o.charity_id = c_id
          and o.user_id <> me
          and o.role = 'admin'
          and o.deactivated_at is null
          and o.accepted_at is not null
          and op.suspended_at is null
     ) then
    return 'only-admin';
  end if;

  return null;
end $$;

create or replace function public.leave_charity(c_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  why text;
begin
  -- Hold the charity's admin rows, so two admins leaving at the same moment
  -- cannot each see the other as the one who stays.
  perform 1
     from public.charity_members o
    where o.charity_id = c_id and o.role = 'admin'
      for update;

  why := public.can_leave_charity(c_id);
  if why is not null then
    raise exception '%', why using errcode = '42501';
  end if;

  update public.charity_members m
     set deactivated_at = now()
   where m.charity_id = c_id
     and m.user_id = auth.uid()
     and m.deactivated_at is null;
end $$;

revoke execute on function public.can_leave_charity(uuid) from public, anon;
grant execute on function public.can_leave_charity(uuid) to authenticated;
revoke execute on function public.leave_charity(uuid) from public, anon;
grant execute on function public.leave_charity(uuid) to authenticated;

-- Have the API pick the new functions up at once.
notify pgrst, 'reload schema';
