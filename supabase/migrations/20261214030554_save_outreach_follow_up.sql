-- #35. Only the optional post-outreach prompt has a one-open-task rule.
-- Details can still schedule separate work, and Calendar owns Meet reminders.
create or replace function public.save_outreach_follow_up(
  p_rep uuid, p_charity uuid, p_sponsor uuid, p_person uuid,
  p_finish uuid, p_day date, p_time time, p_reason text
) returns text language plpgsql volatile security invoker set search_path = ''
as $$
begin
  if p_rep is null or auth.uid() is distinct from p_rep or not exists (
    select from public.charity_members m
    where m.charity_id = p_charity and m.user_id = p_rep
      and m.accepted_at is not null and m.deactivated_at is null
  ) then
    raise exception 'Active membership required' using errcode = '42501';
  end if;

  -- Serialize only this short operation. In READ COMMITTED the next statement
  -- sees the previous writer's commit, even when both clients saw an empty list.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    'outreach-task:' || p_charity::text || ':' || p_sponsor::text || ':' ||
    coalesce(p_person::text, 'sponsor'), 0));

  if not exists (select from public.customers c where c.id = p_sponsor
      and c.charity_id = p_charity and c.archived_at is null)
    or (p_person is not null and not exists (select from public.customer_contacts cc
      where cc.id = p_person and cc.customer_id = p_sponsor)) then
    return 'changed';
  end if;

  if p_finish is not null then
    update public.follow_ups set status = 'done'
      where id = p_finish and charity_id = p_charity and customer_id = p_sponsor
        and contact_id is not distinct from p_person and assigned_to = p_rep
        and status in ('open', 'snoozed') and google_meeting_id is null;
    if found then return 'completed'; end if;
    return 'changed';
  end if;

  if exists (select from public.follow_ups
      where charity_id = p_charity and customer_id = p_sponsor
        and contact_id is not distinct from p_person and status in ('open', 'snoozed')) then
    return 'existing';
  end if;
  if p_day is null then raise exception 'Choose a follow-up date'; end if;
  insert into public.follow_ups
    (charity_id, customer_id, contact_id, assigned_to, created_by, due_date, due_time, reason)
    values (p_charity, p_sponsor, p_person, p_rep, p_rep, p_day, p_time, nullif(btrim(p_reason), ''));
  return 'created';
end;
$$;
revoke all on function public.save_outreach_follow_up(uuid,uuid,uuid,uuid,uuid,date,time,text) from public, anon;
grant execute on function public.save_outreach_follow_up(uuid,uuid,uuid,uuid,uuid,date,time,text) to authenticated;
