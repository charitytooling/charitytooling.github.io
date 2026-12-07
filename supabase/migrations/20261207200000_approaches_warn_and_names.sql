-- Locked in (card #6): two answers the owner changed on 2026-12-07.
--
-- NOT APPLIED when this file was written. Apply it on its own, through the
-- SQL editor in the Supabase dashboard, with the owner's OK. Do NOT run
-- `supabase db push`: the repo's migration history does not match the shared
-- project. It needs 20261206180000_approaches.sql, which is applied. It is
-- safe to run twice.
--
-- 1. Warn, do not block.
--    A rep who holds an open approach at a sponsor for one charity was
--    refused a call, email or meeting note, and a follow-up, on the same
--    sponsor under another of their charities. Now the screen warns and the
--    database refuses nothing:
--      notes_open_approach   no longer refuses a note. For a rep locked in
--                            elsewhere the note saves and opens no approach:
--                            the lock stays where it is, and the sponsor
--                            stays open for a teammate in this charity.
--      follow_ups_lock       dropped, with its function.
--    Rule 2 (one open approach per EIN per rep) stands. A rep is still tied
--    to one charity at a sponsor; they are told so, not stopped.
--
-- 2. Name the charity and the rep.
--    approach_signals said only "someone else has an approach open here for
--    another charity", as true or false. It now also says who: for each such
--    approach, the charity's name and the rep's name, in a new column
--    `others`. Nothing else crosses: no id, no date, no note, no email
--    address. The four columns it had are unchanged, so a browser tab or a
--    function from before this migration reads it as it did.
--
-- Order
--    The site can be live before or after this. Before it, the new screens
--    warn and the old triggers still refuse, with their own message. The four
--    functions that refused a locked-in rep (send-email, phone-call,
--    send-payment-instructions, send-card-instructions) stop refusing when
--    they are next deployed from main.

-- There is no test database: this runs while people use the app. Give up
-- rather than queue behind a long lock, and run it again in a quieter moment.
set lock_timeout = '5s';

begin;

-- A call, email or meeting note opens an approach for its author when the
-- sponsor has none open, the author is a member of the charity, and the
-- author is not already locked in at this sponsor for another charity.
-- It never refuses a note, and anything that goes wrong while checking or
-- opening is swallowed: a note is never lost to this table.
create or replace function private.note_opens_approach()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.created_by is null or new.kind not in ('call', 'email', 'meeting') then
    return new;
  end if;

  begin
    if private.locked_elsewhere(new.created_by, new.customer_id) is null
       and exists (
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

-- A follow-up is no longer refused.
drop trigger if exists follow_ups_lock on public.follow_ups;
drop function if exists private.follow_up_respects_lock();
drop function if exists private.raise_locked_elsewhere(uuid);

-- The window between charities. For the EINs asked about (or, with none
-- given, every sponsor the charity keeps), one row per EIN that has a signal:
--   mine_charity_id, mine_charity_name   the caller's own open approach at
--                                        that sponsor under ANOTHER charity
--   others_open                          someone else has an approach open
--                                        there for another charity
--   others                               who: [{"charity": ..., "rep": ...}],
--                                        oldest approach first, ten at most
-- The caller must be a member of p_charity. A rep is named by the name on
-- their profile, or by the part of their email address before the @ when the
-- profile has none, the way a teammate is named inside a charity.
-- The return type changes, so the function is dropped and made again.
drop function if exists public.approach_signals(uuid, text[]);

create function public.approach_signals(p_charity uuid, p_eins text[] default null)
returns table (
  ein text,
  mine_charity_id uuid,
  mine_charity_name text,
  others_open boolean,
  others jsonb
)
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
  select q.ein, mine.charity_id, ch.name, others.them is not null, coalesce(others.them, '[]'::jsonb)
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
    select jsonb_agg(jsonb_build_object('charity', t.charity, 'rep', t.rep) order by t.opened_at) as them
    from (
      select
        oc.name as charity,
        coalesce(
          nullif(btrim(p.full_name), ''),
          nullif(split_part(coalesce(p.email, ''), '@', 1), '')
        ) as rep,
        o.opened_at
      from public.approaches o
      join public.charities oc on oc.id = o.charity_id
      left join public.profiles p on p.id = o.rep_id
      where o.closed_at is null
        and o.ein = q.ein
        and o.charity_id <> p_charity
        and o.rep_id is distinct from auth.uid()
      order by o.opened_at
      limit 10
    ) t
  ) others on true
  where mine.charity_id is not null or others.them is not null;
$$;

revoke execute on function public.approach_signals(uuid, text[]) from anon, public;
grant execute on function public.approach_signals(uuid, text[]) to authenticated;

commit;

-- Tell the API about the changed function now.
notify pgrst, 'reload schema';
