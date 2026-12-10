-- The FAQ and the call script are changed by the charity's admins
-- (to-do card #14, step 4).
--
-- Since 20260528000000_call_script_and_faq.sql any member of a charity could
-- insert, update and delete in both tables, so any rep could reword or remove
-- the charity's finished answers. The screens stopped offering that to a rep
-- in pull request 126. This file makes the database hold to the same split,
-- so a rep cannot write around the screen. It is the split email templates
-- and the materials library already use.
--
--   faq_entries
--     read     members of the charity             (unchanged)
--     insert   members of the charity             (unchanged, see below)
--     update   admins of the charity              (was: members)
--     delete   admins of the charity              (was: members)
--
--   call_script_items
--     read     members of the charity             (unchanged)
--     insert   admins of the charity              (was: members)
--     update   admins of the charity              (was: members)
--     delete   admins of the charity              (was: members)
--
--   call_script_ticks
--     untouched. A tick belongs to a sponsor and every member ticks.
--
-- "Admin of the charity" is `private.is_admin_of`: the charity's admins who
-- have not been deactivated, and super admins.
--
-- A rep still adds an FAQ entry
--   The card asks whether a rep should still be able to add an entry, for a
--   question they were just asked. This file is written to the card's
--   recommended answer, yes, so the insert rule on `faq_entries` is left as
--   it is. If the owner's answer is no, that one rule is replaced the same
--   way the others are here, in a file of its own.
--
-- What changes for people
--   An admin: nothing. A rep: nothing on the screen, which already shows them
--   no Edit and no Delete. A rep who sends an update or a delete some other
--   way now changes no rows, and the API answers as if there were none to
--   change. A rep who sends a new script step is refused.
--
-- No row is changed by this file.
--
-- Run in the Supabase SQL editor, with the owner's OK. Not `supabase db push`.
-- Safe to run twice: every policy it makes is dropped first if it is there.
-- The editor asks before a file that drops anything. What this one drops is
-- five "members ..." policies, and it makes five "admins ..." policies in
-- their place. A second run drops and remakes those five.

-- All of it or none of it. The whole change is one statement, so however the
-- editor sends the file there is no moment with the old rules gone and the
-- new ones not yet there, and a stop at the check at the end undoes it all.

do $$
declare
  extra text;
begin
  perform set_config('lock_timeout', '5s', true);

  -- ---- faq_entries ----------------------------------------------------------

  drop policy if exists "members update faq_entries" on public.faq_entries;
  drop policy if exists "admins update faq_entries" on public.faq_entries;
  create policy "admins update faq_entries"
    on public.faq_entries for update
    using (private.is_admin_of(charity_id))
    with check (private.is_admin_of(charity_id));

  drop policy if exists "members delete faq_entries" on public.faq_entries;
  drop policy if exists "admins delete faq_entries" on public.faq_entries;
  create policy "admins delete faq_entries"
    on public.faq_entries for delete
    using (private.is_admin_of(charity_id));

  -- ---- call_script_items ----------------------------------------------------

  drop policy if exists "members insert call_script_items" on public.call_script_items;
  drop policy if exists "admins insert call_script_items" on public.call_script_items;
  create policy "admins insert call_script_items"
    on public.call_script_items for insert
    with check (private.is_admin_of(charity_id));

  drop policy if exists "members update call_script_items" on public.call_script_items;
  drop policy if exists "admins update call_script_items" on public.call_script_items;
  create policy "admins update call_script_items"
    on public.call_script_items for update
    using (private.is_admin_of(charity_id))
    with check (private.is_admin_of(charity_id));

  drop policy if exists "members delete call_script_items" on public.call_script_items;
  drop policy if exists "admins delete call_script_items" on public.call_script_items;
  create policy "admins delete call_script_items"
    on public.call_script_items for delete
    using (private.is_admin_of(charity_id));

  -- ---- nothing else may be letting a member write ---------------------------
  --
  -- Policies add up: a member may do whatever any one policy allows. The drops
  -- above go by name, the names in 20260528000000_call_script_and_faq.sql. If
  -- the live tables carry a write policy under some other name, the rules
  -- above would sit beside it and change nothing. So look, and if there is
  -- one, stop: the error names it and everything above is undone.

  select string_agg(format('"%s" on %s (%s)', policyname, tablename, lower(cmd)), ', ' order by tablename, policyname)
    into extra
  from pg_policies
  where schemaname = 'public'
    and (
      (tablename = 'faq_entries'
        and cmd in ('UPDATE', 'DELETE', 'ALL')
        and policyname not in ('admins update faq_entries', 'admins delete faq_entries'))
      or
      (tablename = 'call_script_items'
        and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
        and policyname not in ('admins insert call_script_items', 'admins update call_script_items', 'admins delete call_script_items'))
    );
  if extra is not null then
    raise exception 'Card 14, step 4: a policy this file does not know still allows writes: %. Nothing was changed.', extra;
  end if;
end $$;

-- What the editor shows when the file has run: the eight policies now on the
-- two tables. Each table reads "members read"; the writes read "admins",
-- apart from "members insert faq_entries".
select tablename, cmd, policyname
from pg_policies
where schemaname = 'public' and tablename in ('faq_entries', 'call_script_items')
order by tablename, cmd, policyname;
