-- Locked in: a rep approaching a sponsor for one charity is tied to that
-- charity at that sponsor (card #6).
--
-- NOT APPLIED when this file was written. Apply it on its own, through the
-- SQL editor in the Supabase dashboard, with the owner's OK. Do NOT run
-- `supabase db push`: the repo's migration history does not match the shared
-- project. The app hides everything that needs this table until it exists,
-- so the front end can be live before this is applied.
--
-- What it adds
--   public.approaches            one row per approach: a sponsor, a charity,
--                                a rep, when it opened, and how it ended
--   two rules, as unique indexes over the open rows
--     one open approach per sponsor row    two reps never approach the same
--                                          sponsor for the same charity
--     one open approach per EIN per rep    a rep is tied to one charity at a
--                                          sponsor: the lock
--   notes_open_approach          a call, email or meeting note opens an
--                                approach when the sponsor has none open,
--                                and is refused when its author is locked in
--                                at that sponsor for another charity
--   follow_ups_lock              a follow-up is refused the same way
--   customers_approach_ein       an open approach takes its sponsor's EIN
--                                when the EIN is filled in later
--   public.close_approach        the holder or an admin records a decline or
--                                a withdrawal
--   public.hand_over_approach    the holder or an admin gives it to a teammate
--   public.approach_signals      the one window between charities (below)
--
-- What ends a lock
--   Only close_approach and hand_over_approach. Nothing here looks at the
--   clock: an approach stays open for years if nobody closes it (the owner's
--   rule, 2026-12-06). A gift does not close it.
--
-- Who can see what
--   A member reads their own charity's approaches, like its notes. Nobody
--   writes the table directly: rows come from the note trigger and the two
--   functions.
--   approach_signals is the only place one charity learns anything about
--   another. For an EIN it answers two things and nothing else:
--     - the caller's OWN open approach at that sponsor under another charity
--       (which charity, by name: one the caller works for), and
--     - whether anyone else has an approach open there for another charity,
--       as true or false. Not which charity, not which rep, not a note.
--
-- Existing rows
--   None are made. A sponsor already being worked gets its approach with the
--   next call, email or meeting note.
--
-- Known gap
--   The edge functions that send an email write their note after the email
--   has gone and do not read the note's error. For a locked-in rep the screen
--   hides those sends; the functions themselves do not check the lock.

-- There is no test database: this runs while people use the app. Give up
-- rather than queue behind a long lock, and run it again in a quieter moment.
set lock_timeout = '5s';

create table if not exists public.approaches (
  id uuid primary key default gen_random_uuid(),
  charity_id uuid not null references public.charities(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  -- The sponsor's EIN, digits only, as it was when the approach opened. Null
  -- for a sponsor added by hand: such an approach locks inside its charity
  -- only.
  ein text,
  -- Null only if the rep's account has been deleted.
  rep_id uuid references auth.users(id) on delete set null,
  opened_at timestamptz not null default now(),
  opened_by uuid references auth.users(id) on delete set null,
  closed_at timestamptz,
  closed_by uuid references auth.users(id) on delete set null,
  outcome text check (outcome in ('declined', 'withdrawn', 'handed_over')),
  outcome_note text,
  constraint approaches_closed_has_outcome check ((closed_at is null) = (outcome is null))
);

comment on table public.approaches is
  'Card #6. One rep approaching one sponsor for one charity. Open until closed_at is set; never closed by time.';

alter table public.approaches enable row level security;

-- Rule 1: one open approach per sponsor per charity (a sponsor row belongs
-- to one charity).
create unique index if not exists approaches_open_per_sponsor
  on public.approaches (customer_id)
  where closed_at is null;
-- Rule 2: one open approach per sponsor per rep, across charities.
create unique index if not exists approaches_open_per_rep
  on public.approaches (ein, rep_id)
  where closed_at is null and ein is not null and rep_id is not null;
create index if not exists approaches_open_ein_idx
  on public.approaches (ein)
  where closed_at is null and ein is not null;
create index if not exists approaches_charity_idx
  on public.approaches (charity_id, opened_at desc);
create index if not exists approaches_customer_idx
  on public.approaches (customer_id, opened_at desc);

drop policy if exists "members read approaches" on public.approaches;
create policy "members read approaches"
  on public.approaches for select
  using (private.is_member_of(charity_id));

-- Rows come from the trigger and the functions below, never from a client.
revoke all on public.approaches from anon, authenticated;
grant select on public.approaches to authenticated;

-- An EIN as digits only, or null when there are none.
create or replace function private.norm_ein(e text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(regexp_replace(coalesce(e, ''), '\D', '', 'g'), '');
$$;

-- The charity a person is locked in for at this sponsor, when that is not
-- the charity the sponsor row belongs to. Null when they are free here.
create or replace function private.locked_elsewhere(p_user uuid, p_customer uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.charity_id
  from public.customers c
  join public.approaches a
    on a.ein = private.norm_ein(c.ein)
   and a.closed_at is null
   and a.rep_id = p_user
   and a.charity_id <> c.charity_id
  where c.id = p_customer
  limit 1;
$$;

create or replace function private.raise_locked_elsewhere(p_charity uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  select name into v_name from public.charities where id = p_charity;
  raise exception 'You are locked in with this sponsor for %. Close that approach first.',
    coalesce(v_name, 'another charity');
end $$;

-- A call, email or meeting note:
--   is refused when its author is locked in at this sponsor for another
--   charity, and otherwise
--   opens an approach for its author when the sponsor has none open and the
--   author is a member of the charity.
-- Anything that goes wrong while checking or opening is swallowed: a note is
-- never lost to this table.
create or replace function private.note_opens_approach()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_other uuid;
begin
  if new.created_by is null or new.kind not in ('call', 'email', 'meeting') then
    return new;
  end if;

  -- If the check itself cannot run, the note saves: only a lock that was
  -- found refuses one.
  begin
    v_other := private.locked_elsewhere(new.created_by, new.customer_id);
  exception when others then
    v_other := null;
  end;
  if v_other is not null then
    perform private.raise_locked_elsewhere(v_other);
  end if;

  begin
    if exists (
         select 1
         from public.charity_members m
         where m.charity_id = new.charity_id
           and m.user_id = new.created_by
           and m.accepted_at is not null
           and m.deactivated_at is null
       )
       and not exists (
         select 1
         from public.approaches a
         where a.customer_id = new.customer_id
           and a.closed_at is null
       ) then
      insert into public.approaches (charity_id, customer_id, ein, rep_id, opened_by)
      select new.charity_id, c.id, private.norm_ein(c.ein), new.created_by, new.created_by
      from public.customers c
      where c.id = new.customer_id
        and c.charity_id = new.charity_id;
    end if;
  exception when others then
    null;
  end;

  return new;
end $$;

drop trigger if exists notes_open_approach on public.notes;
create trigger notes_open_approach
  after insert on public.notes
  for each row execute function private.note_opens_approach();

-- A follow-up is refused the same way. Runs before follow_ups_stamp (triggers
-- fire in name order), so created_by may not be stamped yet.
create or replace function private.follow_up_respects_lock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_who uuid := coalesce(new.created_by, auth.uid());
  v_other uuid;
begin
  if v_who is null then
    return new;
  end if;
  begin
    v_other := private.locked_elsewhere(v_who, new.customer_id);
  exception when others then
    v_other := null;
  end;
  if v_other is not null then
    perform private.raise_locked_elsewhere(v_other);
  end if;
  return new;
end $$;

drop trigger if exists follow_ups_lock on public.follow_ups;
create trigger follow_ups_lock
  before insert on public.follow_ups
  for each row execute function private.follow_up_respects_lock();

-- A sponsor's EIN can arrive after its approach opened (a sponsor added by
-- hand, matched later). The open approach takes the new EIN so the lock
-- reaches across charities from then on. If that would break rule 2 the
-- approach keeps its old EIN: the sponsor's own row is never refused.
create or replace function private.approach_follows_ein()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.norm_ein(new.ein) is distinct from private.norm_ein(old.ein) then
    begin
      update public.approaches
      set ein = private.norm_ein(new.ein)
      where customer_id = new.id and closed_at is null;
    exception when others then
      null;
    end;
  end if;
  return new;
end $$;

drop trigger if exists customers_approach_ein on public.customers;
create trigger customers_approach_ein
  after update of ein on public.customers
  for each row execute function private.approach_follows_ein();

-- The holder, or an admin of the charity, records how an approach ended.
create or replace function public.close_approach(p_id uuid, p_outcome text, p_note text default null)
returns public.approaches
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.approaches;
begin
  if auth.uid() is null then
    raise exception 'Sign in first.';
  end if;
  if p_outcome is null or p_outcome not in ('declined', 'withdrawn') then
    raise exception 'An approach ends as declined or withdrawn.';
  end if;
  select * into a from public.approaches where id = p_id for update;
  if not found then
    raise exception 'That approach does not exist.';
  end if;
  if not (
       private.is_admin_of(a.charity_id)
       or (a.rep_id is not distinct from auth.uid() and private.is_member_of(a.charity_id))
     ) then
    raise exception 'Only the rep who holds it, or an admin, can close an approach.';
  end if;
  if a.closed_at is not null then
    raise exception 'That approach is already closed.';
  end if;
  update public.approaches
  set closed_at = now(),
      closed_by = auth.uid(),
      outcome = p_outcome,
      outcome_note = nullif(btrim(coalesce(p_note, '')), '')
  where id = p_id
  returning * into a;
  return a;
end $$;

-- The holder, or an admin, gives an approach to a teammate. The old one
-- closes as handed over and a new one opens, so the history keeps both.
create or replace function public.hand_over_approach(p_id uuid, p_to uuid)
returns public.approaches
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.approaches;
  n public.approaches;
  v_ein text;
begin
  if auth.uid() is null then
    raise exception 'Sign in first.';
  end if;
  select * into a from public.approaches where id = p_id for update;
  if not found then
    raise exception 'That approach does not exist.';
  end if;
  if not (
       private.is_admin_of(a.charity_id)
       or (a.rep_id is not distinct from auth.uid() and private.is_member_of(a.charity_id))
     ) then
    raise exception 'Only the rep who holds it, or an admin, can hand an approach over.';
  end if;
  if a.closed_at is not null then
    raise exception 'That approach is already closed.';
  end if;
  if p_to is null or p_to is not distinct from a.rep_id then
    raise exception 'Pick a different teammate.';
  end if;
  if not exists (
       select 1
       from public.charity_members m
       where m.charity_id = a.charity_id
         and m.user_id = p_to
         and m.accepted_at is not null
         and m.deactivated_at is null
     ) then
    raise exception 'An approach can only go to a member of the same charity.';
  end if;

  select private.norm_ein(c.ein) into v_ein from public.customers c where c.id = a.customer_id;

  if v_ein is not null and exists (
       select 1
       from public.approaches o
       where o.closed_at is null
         and o.ein = v_ein
         and o.rep_id = p_to
         and o.id <> a.id
     ) then
    raise exception 'That teammate is locked in with this sponsor for another charity.';
  end if;

  update public.approaches
  set closed_at = now(), closed_by = auth.uid(), outcome = 'handed_over'
  where id = a.id;

  insert into public.approaches (charity_id, customer_id, ein, rep_id, opened_by)
  values (a.charity_id, a.customer_id, v_ein, p_to, auth.uid())
  returning * into n;
  return n;
end $$;

-- The window between charities. For the EINs asked about (or, with none
-- given, every sponsor the charity keeps), one row per EIN that has a signal:
--   mine_charity_id, mine_charity_name   the caller's own open approach at
--                                        that sponsor under ANOTHER charity
--   others_open                          someone else has an approach open
--                                        there for another charity
-- The caller must be able to open p_charity. Nothing else leaves: no rep, no
-- charity other than the caller's own, no note, no date.
create or replace function public.approach_signals(p_charity uuid, p_eins text[] default null)
returns table (ein text, mine_charity_id uuid, mine_charity_name text, others_open boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with asked as (
    select distinct private.norm_ein(e) as ein
    from unnest(
      case
        when p_eins is null then array(
          select c.ein from public.customers c
          where c.charity_id = p_charity and c.ein is not null
        )
        else p_eins[1:500]
      end
    ) as e
    where auth.uid() is not null
      and private.is_member_of(p_charity)
      and private.norm_ein(e) is not null
  )
  select q.ein, mine.charity_id, ch.name, coalesce(others.yes, false)
  from asked q
  left join lateral (
    select a.charity_id
    from public.approaches a
    where a.closed_at is null
      and a.ein = q.ein
      and a.rep_id = auth.uid()
      and a.charity_id <> p_charity
    limit 1
  ) mine on true
  left join public.charities ch on ch.id = mine.charity_id
  left join lateral (
    select true as yes
    from public.approaches o
    where o.closed_at is null
      and o.ein = q.ein
      and o.charity_id <> p_charity
      and o.rep_id is distinct from auth.uid()
    limit 1
  ) others on true
  where mine.charity_id is not null or others.yes;
$$;

revoke execute on function private.norm_ein(text) from anon, authenticated, public;
revoke execute on function private.locked_elsewhere(uuid, uuid) from anon, authenticated, public;
revoke execute on function private.raise_locked_elsewhere(uuid) from anon, authenticated, public;
revoke execute on function private.note_opens_approach() from anon, authenticated, public;
revoke execute on function private.follow_up_respects_lock() from anon, authenticated, public;
revoke execute on function private.approach_follows_ein() from anon, authenticated, public;

revoke execute on function public.close_approach(uuid, text, text) from anon, public;
revoke execute on function public.hand_over_approach(uuid, uuid) from anon, public;
revoke execute on function public.approach_signals(uuid, text[]) from anon, public;
grant execute on function public.close_approach(uuid, text, text) to authenticated;
grant execute on function public.hand_over_approach(uuid, uuid) to authenticated;
grant execute on function public.approach_signals(uuid, text[]) to authenticated;

-- Tell the API about the new table and functions now.
notify pgrst, 'reload schema';
