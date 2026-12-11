-- Phone lines: say who added or retired a line when their account has no name.
--
-- list_phone_lines() gave the person's full name, and nothing where the
-- account has none, so the Phone line card said "Added on 11 Dec 2026" with
-- no "by". The row itself always had who (added_by, retired_by). Now the
-- list falls back to the account's email address. It is read by super admins
-- alone, as before.
--
-- Replaces one function, with the same columns. Changes no table and no
-- grant. Safe to run twice. The site needs no change and is safe before this
-- runs: it shows the name where there is one, as it does now.
--
-- Read-back, after running (as the SQL editor, which is no super admin, the
-- function itself refuses; so read its text):
--   select position('email' in pg_get_functiondef('public.list_phone_lines()'::regprocedure)) > 0 as falls_back_to_email,
--          has_function_privilege('anon', 'public.list_phone_lines()'::regprocedure, 'execute') as open_to_anon;
--   expected: true, false

set lock_timeout = '5s';

create or replace function public.list_phone_lines()
returns table (
  id uuid,
  charity_id uuid,
  charity_name text,
  charity_is_sandbox boolean,
  phone_number text,
  active boolean,
  talk_enabled boolean,
  inbound_enabled boolean,
  texts_enabled boolean,
  notice_enabled boolean,
  account_tail text,
  has_number_id boolean,
  created_at timestamptz,
  added_by_name text,
  retired_at timestamptz,
  retired_by_name text,
  moved_from uuid,
  moved_to_charity_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not private.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select
    l.id,
    l.charity_id,
    c.name::text,
    coalesce((to_jsonb(c) ->> 'is_sandbox')::boolean, false),
    l.phone_number,
    l.active,
    (to_jsonb(l) ->> 'talk_enabled')::boolean,
    (to_jsonb(l) ->> 'inbound_enabled')::boolean,
    (to_jsonb(l) ->> 'texts_enabled')::boolean,
    (to_jsonb(l) ->> 'notice_enabled')::boolean,
    right(l.twilio_account_sid, 4),
    l.twilio_number_sid is not null,
    l.created_at,
    coalesce(nullif(btrim(pa.full_name), ''), nullif(btrim(to_jsonb(pa) ->> 'email'), ''))::text,
    l.retired_at,
    coalesce(nullif(btrim(pr.full_name), ''), nullif(btrim(to_jsonb(pr) ->> 'email'), ''))::text,
    l.moved_from,
    (select c2.name::text
       from public.phone_lines n
       join public.charities c2 on c2.id = n.charity_id
      where n.moved_from = l.id
      order by n.created_at
      limit 1)
  from public.phone_lines l
  join public.charities c on c.id = l.charity_id
  left join public.profiles pa on pa.id = l.added_by
  left join public.profiles pr on pr.id = l.retired_by
  order by l.active desc, c.name, l.created_at desc;
end $$;

comment on function public.list_phone_lines() is
  'Card #7. Every phone line, live and retired, with the charity that holds it and who added or retired it (their name, or their email address where the account has no name). For a super admin.';

revoke execute on function public.list_phone_lines() from public, anon;
grant execute on function public.list_phone_lines() to authenticated;

notify pgrst, 'reload schema';
