-- The recording notice can be switched off for a line (to-do card #7).
--
-- When the other side picks up, the charity's line says "This call from
-- <charity> is recorded" before the two sides are joined. The owner asked
-- for a way to turn that off from the app (2026-12-11). Whether a charity
-- may record without saying so depends on where the people it calls are:
-- that is the charity's own decision, so the switch is its admins' and it
-- starts on.
--
--   public.phone_lines.notice_enabled   the switch. True: the notice is
--                                       spoken, as before. False: the other
--                                       side is joined with nothing said.
--                                       The call is recorded either way.
--   public.calls.notice_off             true on a call that was joined with
--                                       the switch off, so History can say
--                                       "recorded without a notice" and not
--                                       "no record that the notice played".
--   public.set_recording_notice(line, on)
--                                       turns the switch. For an admin of
--                                       the line's charity, or a super admin.
--
-- Until this has run the app shows no switch and every call plays the
-- notice, as before. The phone-webhook function reads the switch on its
-- own, apart from the line's other columns, so it can be deployed before or
-- after this: where the column is missing, the notice is played.
--
-- Adds two columns and one function. Drops nothing. Safe to run twice.

set lock_timeout = '5s';

alter table public.phone_lines
  add column if not exists notice_enabled boolean not null default true;

alter table public.calls
  add column if not exists notice_off boolean not null default false;

comment on column public.phone_lines.notice_enabled is
  'Card #7. The line says its recording notice to the other side before a call is joined. Turned by the charity''s admins with set_recording_notice.';
comment on column public.calls.notice_off is
  'Card #7. This call was joined with the line''s recording notice switched off. Written by phone-webhook.';

-- A member reads both. Neither is written from the app except through the
-- function below.
grant select (notice_enabled) on public.phone_lines to authenticated;
grant select (notice_off) on public.calls to authenticated;

create or replace function public.set_recording_notice(p_line_id uuid, p_on boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  its_charity uuid;
begin
  if auth.uid() is null or p_line_id is null or p_on is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select l.charity_id into its_charity from public.phone_lines l where l.id = p_line_id;
  -- An unknown line is refused in the same words, so nothing is learned from it.
  if its_charity is null or not private.is_admin_of(its_charity) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.phone_lines set notice_enabled = p_on where id = p_line_id;
  return p_on;
end $$;

comment on function public.set_recording_notice(uuid, boolean) is
  'Card #7. Turns a phone line''s recording notice on or off. For an admin of the line''s charity.';

revoke execute on function public.set_recording_notice(uuid, boolean) from public, anon;
grant execute on function public.set_recording_notice(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
