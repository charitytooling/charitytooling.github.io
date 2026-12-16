-- One-time owner-approved refresh for the original Dec 15 launch cohort.
-- Never run this from cron. The morning job remains the only generator.
begin;
set local lock_timeout = '5s';
do $$
declare
  launch_day date := date '2026-12-15';
  replaced int;
begin
  if not pg_try_advisory_xact_lock(360047615) then raise exception 'Preparation in progress'; end if;
  if (select count(*)<>35 or count(distinct charity_id)<>1 or count(distinct rep_id)<>7
      from public.prepared_opportunities where for_day=launch_day) then
    raise exception 'Unexpected launch cohort';
  end if;
  create temporary table refresh_slots on commit drop as
  select q.charity_id,q.rep_id,q.for_day,q.slot,q.ein
  from public.prepared_opportunities q join public.charities t on t.id=q.charity_id
  join public.customers c on c.charity_id=q.charity_id and private.norm_ein(c.ein)=q.ein
  cross join lateral (select q.for_day::timestamp at time zone t.default_tz as midnight) start
  where q.for_day=launch_day and (now() at time zone t.default_tz)::date=launch_day and not q.passed
    and c.updated_at<start.midnight and c.created_at<start.midnight and c.archived_at is null
    and (c.last_contacted_at is null or c.last_contacted_at<start.midnight)
    and not exists(select from public.prepared_contacts v where v.charity_id=q.charity_id and v.for_day=q.for_day and v.ein=q.ein and v.email is not null)
    and not exists(select from public.customer_visits v where v.customer_id=c.id and v.started_at>=start.midnight)
    and not exists(select from public.customer_contacts p where p.customer_id=c.id and p.updated_at>=start.midnight)
    and not exists(select from public.research_findings f where f.customer_id=c.id and f.reviewed_at>=start.midnight)
    and not exists(select from public.notes n where n.customer_id=c.id and n.created_at>=start.midnight)
    and not exists(select from public.approaches a where a.customer_id=c.id and (a.closed_at is null or a.closed_at>=start.midnight))
    and not exists(select from public.follow_ups f where f.customer_id=c.id and (f.status in ('open','snoozed') or f.created_at>=start.midnight))
    and not exists(select from public.email_log e where e.customer_id=c.id and e.sent_at>=start.midnight)
    and not exists(select from public.sponsor_mail_messages m where m.customer_id=c.id and m.sent_at>=start.midnight)
    and not exists(select from public.calls a where a.customer_id=c.id and a.started_at>=start.midnight)
    and not exists(select from public.text_messages a where a.customer_id=c.id and a.created_at>=start.midnight)
  for update of q,c;
  select count(*) into replaced from refresh_slots;
  if replaced=0 then return; end if;
  delete from public.prepared_opportunities q using refresh_slots s
    where (q.charity_id,q.rep_id,q.for_day,q.slot,q.ein)=(s.charity_id,s.rep_id,s.for_day,s.slot,s.ein) and not q.passed;
  delete from private.prepared_days d using refresh_slots s
    where (d.charity_id,d.rep_id,d.for_day)=(s.charity_id,s.rep_id,s.for_day);
  if private.prepare_mornings()<>replaced then raise exception 'Expected to refill % slots',replaced; end if;
  if (select count(*) from refresh_slots s join public.prepared_contacts v using(charity_id,rep_id,for_day,slot)
      where v.email is not null and v.full_name is not null)<>replaced then
    raise exception 'Insufficient named email matches';
  end if;
end $$;
select count(*) as refreshed from refresh_slots;
commit;
