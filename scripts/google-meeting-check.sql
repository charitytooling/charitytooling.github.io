-- Run only on the disposable rehearsal database from local-schema.sh.
-- Fixtures and local stand-in grants are rolled back together.
\set ON_ERROR_STOP on
begin;
do $$ begin if current_database() <> 'rehearsal' then raise exception 'Local rehearsal only'; end if; end $$;
grant usage on schema public, auth, private to authenticated, service_role;
grant select,insert,update,delete on public.follow_ups to service_role, authenticated;
grant select on public.customers to service_role;
insert into auth.users (id,email) values
 ('10000000-0000-4000-8000-000000000001','rep@example.test'),
 ('10000000-0000-4000-8000-000000000002','other@example.test');
insert into public.charities (id,name) values ('20000000-0000-4000-8000-000000000001','Sample Charity');
insert into public.charity_members (charity_id,user_id,role)
 values ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','rep');
insert into public.customers (id,charity_id,display_name)
 values ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Sample Sponsor');
set local role service_role;
insert into public.meetings (id,charity_id,customer_id,rep_id,channel,calendar_owner,starts_at,time_zone,minutes)
 values ('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',
 '30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',
 'text','rep@example.test','2030-07-14 14:30Z','America/Chicago',30);
do $$ begin assert not exists (select from public.follow_ups); end $$;
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
do $$ begin
  assert not exists (select id from public.meetings);
  assert not has_column_privilege('public.meetings','guest_email','SELECT');
  assert not has_column_privilege('public.meetings','event_id','SELECT');
  assert not has_table_privilege('public.meetings','INSERT');
  assert not has_table_privilege('public.meetings','DELETE');
end $$;
set local role service_role;
update public.meetings set meet_url = 'https://meet.google.com/abc-defg-hij';
do $$ begin
  assert (select count(*)=1 from public.follow_ups);
  assert (select due_time='09:30' and due_date='2030-07-14' and assigned_to=created_by and
    created_by='10000000-0000-4000-8000-000000000001' from public.follow_ups);
end $$;
update public.meetings set minutes=45;
do $$ begin
  assert (select count(*)=1 from public.follow_ups);
  assert (select due_time='09:30' from public.follow_ups);
end $$;
update public.meetings set starts_at='2031-01-10 00:15Z';
do $$ begin
  assert (select count(*)=1 from public.follow_ups);
  assert (select due_time='18:15' and due_date='2031-01-09' from public.follow_ups);
end $$;
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
do $$ begin assert not exists (select id from public.meetings); end $$;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
do $$ begin
  assert (select count(id)=1 from public.meetings);
  assert not has_column_privilege('public.meetings','calendar_owner','SELECT');
  assert not has_table_privilege('public.meetings','UPDATE');
  begin
    update public.follow_ups set due_date = current_date;
    raise exception 'direct move allowed' using errcode = '23514';
  exception when raise_exception then assert sqlerrm = 'Move through Google Meet'; end;
  begin
    delete from public.follow_ups;
    raise exception 'direct delete allowed' using errcode = '23514';
  exception when raise_exception then assert sqlerrm = 'Cancel through Google Meet'; end;
  update public.follow_ups set status = 'done';
  assert (select status = 'done' from public.follow_ups);
  assert (select count(id)=1 from public.meetings);
end $$;
set local role service_role;
delete from public.meetings;
do $$ begin assert not exists (select from public.follow_ups); end $$;
rollback;
