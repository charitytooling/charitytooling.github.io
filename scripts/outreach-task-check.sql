-- #35. Repeat with two reps. Test grants are limited to this rolled-back transaction.
\set ON_ERROR_STOP on
begin;
do $$ begin if current_database() <> 'rehearsal' then raise exception 'Local rehearsal only'; end if; end $$;
grant usage on schema public, auth, private to authenticated;
grant select on public.charities, public.customers, public.customer_contacts, public.charity_members to authenticated;
grant select,insert,update on public.follow_ups to authenticated;
insert into auth.users (id,email) values
 ('10000000-0000-4000-8000-000000000001','one@example.test'),
 ('10000000-0000-4000-8000-000000000002','two@example.test');
insert into public.charities (id,name) values
 ('20000000-0000-4000-8000-000000000001','First charity'),
 ('20000000-0000-4000-8000-000000000002','Second charity');
insert into public.charity_members (charity_id,user_id,role,accepted_at)
 select '20000000-0000-4000-8000-000000000001',id,'rep',now() from auth.users
 where email in ('one@example.test','two@example.test');
insert into public.customers (id,charity_id,display_name) values
 ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Fictional sponsor'),
 ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','Other sponsor');
insert into public.customer_contacts (id,customer_id,charity_id,first_name) values
 ('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Maya');
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
do $$
declare
  rep uuid := auth.uid();
  other uuid := '10000000-0000-4000-8000-000000000002';
  charity uuid := '20000000-0000-4000-8000-000000000001';
  sponsor uuid := '30000000-0000-4000-8000-000000000001';
  person uuid := '40000000-0000-4000-8000-000000000001';
  task uuid;
begin
  assert not has_function_privilege('anon','public.save_outreach_follow_up(uuid,uuid,uuid,uuid,uuid,date,time,text)','execute');
  assert public.save_outreach_follow_up(rep,charity,sponsor,person,null,current_date,'11:00',' Test ') = 'created';
  select id into strict task from public.follow_ups where reason='Test' and assigned_to=rep and due_time='11:00';
  assert public.save_outreach_follow_up(rep,charity,sponsor,person,null,current_date,null,null) = 'existing';
  assert public.save_outreach_follow_up(rep,charity,sponsor,null,null,current_date,null,null) = 'created';
  assert public.save_outreach_follow_up(rep,charity,sponsor,null,null,current_date,null,null) = 'existing';
  assert public.save_outreach_follow_up(rep,charity,'30000000-0000-4000-8000-000000000002',person,null,current_date,null,null) = 'changed';
  assert public.save_outreach_follow_up(rep,charity,sponsor,gen_random_uuid(),null,current_date,null,null) = 'changed';
  begin
    perform public.save_outreach_follow_up(other,charity,sponsor,person,null,current_date,null,null);
    raise exception 'Wrong account accepted';
  exception when insufficient_privilege then null; end;
  begin
    perform public.save_outreach_follow_up(rep,'20000000-0000-4000-8000-000000000002',sponsor,person,null,current_date,null,null);
    raise exception 'Wrong charity accepted';
  exception when insufficient_privilege then null; end;
  update public.follow_ups set status='snoozed' where id=task;
  perform set_config('request.jwt.claim.sub',other::text,true);
  assert public.save_outreach_follow_up(other,charity,sponsor,person,null,current_date+1,null,null) = 'existing';
  assert public.save_outreach_follow_up(other,charity,sponsor,person,task,null,null,null) = 'changed';
  assert (select count(*) = 2 from public.follow_ups);
  assert (select status='snoozed' and assigned_to=rep from public.follow_ups where id=task);
  perform set_config('request.jwt.claim.sub',rep::text,true);
  assert public.save_outreach_follow_up(rep,charity,sponsor,person,task,null,null,null) = 'completed';
  assert public.save_outreach_follow_up(rep,charity,sponsor,person,task,null,null,null) = 'changed';
  assert public.save_outreach_follow_up(rep,charity,sponsor,person,null,current_date+2,null,null) = 'created';
end $$;
rollback;
