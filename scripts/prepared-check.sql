-- Two rep clocks, a teammate, and real row policies with only fictional records.
\set ON_ERROR_STOP on
begin;
do $$ begin if current_database() <> 'rehearsal' then raise exception 'Local rehearsal only'; end if; end $$;
grant usage on schema public,auth,private to authenticated;
grant select on public.profiles,public.charity_members to authenticated;
insert into auth.users(id,email) values
 ('10000000-0000-4000-8000-000000000001','one@example.test'),
 ('10000000-0000-4000-8000-000000000002','two@example.test'),
 ('10000000-0000-4000-8000-000000000003','off@example.test');
update public.profiles set full_name='Jordan' where email='one@example.test';
update public.profiles set suspended_at=now() where email='off@example.test';
insert into public.charities(id,name,state,ein,default_tz,fact_what_we_do) values
 ('20000000-0000-4000-8000-000000000001','Lake Fund','IL','100000001','America/Chicago','We run reading groups.'),
 ('20000000-0000-4000-8000-000000000002','Food Fund','WA','100000099','America/Los_Angeles',null);
insert into public.charity_members(charity_id,user_id,role,accepted_at)
 select '20000000-0000-4000-8000-000000000001',id,'rep',now() from auth.users where email in ('one@example.test','two@example.test','off@example.test');
insert into public.charity_members(charity_id,user_id,role,accepted_at) values
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','admin',now());
insert into public.bmf_orgs(ein,name,city,state,status,subsection,foundation_code,ntee_major,tax_period,is_daf_sponsor)
 select (100000000+i)::text,'Foundation '||i,'Chicago',case when i=18 then 'WA' else 'IL' end,
 case when i=2 then '02' else '01' end,'03','03',case when i=6 then 'B' else 'A' end,'202512',i=7
 from generate_series(1,18) i;
insert into public.daf_history(ein,year,grants) values ('100000007',2023,2400),('100000007',2024,3200);
insert into public.customers(charity_id,ein,display_name,archived_at,last_contacted_at,preferred_contact_method) select
 '20000000-0000-4000-8000-000000000001',(100000000+i)::text,'Saved '||i,case when i=3 then now() end,
 case when i=4 then timestamptz '2026-12-14 16:00Z' end,case when i=5 then 'phone' end from generate_series(3,5) i;
-- None of the following should win a slot, even with a strong match.
insert into public.bmf_orgs(ein,name,state,status,subsection,foundation_code,ntee_major)
 select (100000000+i)::text,'Held '||i,'IL','01','03','04','B' from generate_series(19,23) i;
insert into public.customers(charity_id,ein,display_name,fit)
 select '20000000-0000-4000-8000-000000000001',ein,name,case when ein='100000019' then 'not_fit' else 'fit' end
 from public.bmf_orgs where name like 'Held %';
insert into public.approaches(charity_id,customer_id,ein,closed_at,outcome)
 select charity_id,id,ein,now(),'declined' from public.customers where ein='100000020';
insert into public.follow_ups(charity_id,customer_id,due_date,status)
 select charity_id,id,current_date,'snoozed' from public.customers where ein='100000021';
insert into public.email_log(charity_id,customer_id,subject,body_html,to_email,status,sent_at)
 select charity_id,id,'Fixture','Fixture','test@example.test','complained','2024-12-01' from public.customers where ein='100000022';
insert into public.approaches(charity_id,customer_id,ein)
 select charity_id,id,ein from public.customers where ein='100000023';
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
insert into public.prepared_preferences(charity_id,rep_id,category,ask) values
 ('20000000-0000-4000-8000-000000000001',auth.uid(),'B','call');
reset role;
do $$
begin
 assert exists (select from cron.job where jobname='charity-prepared-for-you' and active);
 assert not has_function_privilege('authenticated','private.prepare_mornings(timestamptz)','execute');
 assert not has_table_privilege('anon','public.prepared_opportunities','select');
 assert not has_column_privilege('authenticated','public.prepared_opportunities','body','update');
 assert private.prepare_mornings('2026-12-15 11:59Z')=0;
 assert private.prepare_mornings('2026-12-15 12:00Z')=10;
 assert private.prepare_mornings('2026-12-15 12:15Z')=0;
 assert (select count(distinct ein)=10 and count(distinct rep_id)=2 from public.prepared_opportunities);
 assert not exists (select from public.prepared_opportunities where ein<'100000006' or ein>='100000018');
 assert exists (select from public.prepared_opportunities where ein='100000007' and grants=3200 and grant_year=2024 and body like '%2024%');
 assert private.prepare_mornings('2026-12-15 14:00Z')=1;
 assert (select count(*)=1 from public.email_log);
 assert (select count(*)=8 from public.customers);
end $$;
set local role authenticated;
do $$
begin
 assert (select count(*)=6 from public.prepared_opportunities);
 assert (select bool_and(body like '%Jordan%reading groups%15 minutes%') from public.prepared_opportunities where state='IL');
 update public.prepared_opportunities set passed=true where slot=1;
 assert (select count(*)=2 from public.prepared_opportunities where passed);
end $$;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
do $$
begin
 assert (select count(*)=5 from public.prepared_opportunities);
 assert not exists (select from public.prepared_opportunities where passed or body like '%Jordan%');
 assert not exists (select from public.prepared_preferences);
end $$;
reset role;
update public.charity_members set deactivated_at=now() where user_id='10000000-0000-4000-8000-000000000002';
set local role authenticated;
do $$ begin assert not exists(select from public.prepared_opportunities); end $$;
reset role;
do $$
begin
 assert private.prepare_mornings('2026-12-16 14:00Z')=2;
 assert not exists (select from public.prepared_opportunities group by charity_id,ein having count(*)>1);
end $$;
rollback;
