-- Synthetic day, including review under the normal member's permissions.
\set ON_ERROR_STOP on
begin;
do $$ begin if current_database() <> 'rehearsal' then raise exception 'Local rehearsal only'; end if; end $$;
grant usage on schema public,auth to authenticated;
grant select on public.profiles,public.charity_members,public.charities,public.customers,public.customer_contacts,
 public.email_log,public.approaches,public.follow_ups,public.sponsor_mail_messages to authenticated;
grant insert on public.customer_contacts to authenticated;
grant update on public.customers to authenticated;
insert into auth.users(id,email) values
 ('10000000-0000-4000-8000-000000000001','one@example.test'),
 ('10000000-0000-4000-8000-000000000002','two@example.test');
insert into public.charities(id,name,state,ein,default_tz) values
 ('20000000-0000-4000-8000-000000000001','Lake Fund','IL','100000001','UTC');
insert into public.charity_members(charity_id,user_id,role,accepted_at)
 select '20000000-0000-4000-8000-000000000001',id,'rep',now() from auth.users where email in ('one@example.test','two@example.test');
insert into public.bmf_orgs(ein,name,state,status,subsection,foundation_code,ntee_major)
 select (100000000+i)::text,'Foundation '||i,'IL','01','03','03','B' from generate_series(2,24) i;
insert into public.customers(charity_id,ein,display_name,website_phone)
 select '20000000-0000-4000-8000-000000000001',ein,name,'202-555-0101' from public.bmf_orgs where name like 'Foundation %';
insert into public.research_findings(customer_id,field,proposed_value,source_kind,source_url,confidence,fetched_at,status)
 select id,'contact',jsonb_build_object('name','Maya Lee','title','Director of Grants','email',
 case ein when '100000002' then 'info@example.test' when '100000003' then 'maya@unrelated.test'
 when '100000004' then 'shared@example.test' when '100000005' then 'shared@example.test'
 else 'maya'||ein||'@example.test' end),'website','https://example.test/staff','high',
 case when ein='100000006' then now()-interval '1 year' else now() end,
 case when ein='100000007' then 'rejected' else 'pending' end from public.customers;
insert into public.research_findings(customer_id,field,proposed_value,source_kind,source_url,confidence,fetched_at)
 select id,'fit','{"restriction":"By invitation only"}','website','https://example.test/apply','high',now()
 from public.customers where ein='100000008';
-- When the home state has no named email, a DAF sponsor with grants may
-- still qualify. Neither unrelated foundations nor DAFs without grants do.
update public.bmf_orgs set state='WI',is_daf_sponsor=ein<>'100000023' where ein>='100000009';
insert into public.daf_history(ein,year,grants)
 select ein,2024,4000 from public.bmf_orgs where ein between '100000009' and '100000022';
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
do $$ begin
 assert not has_table_privilege('anon','public.prepared_contacts','select');
 assert not exists(select from private.discovery_candidates where ein <= '100000005' and email is not null);
 assert not exists(select from private.discovery_candidates where ein in ('100000006','100000007'));
 assert private.prepare_mornings(((now() at time zone 'UTC')::date + time '12:00') at time zone 'UTC')=10;
 assert (select count(email)=10 and count(distinct ein)=10 and min(ein)>'100000008' and max(ein)<='100000022' from public.prepared_contacts);
 assert not exists(select from public.customer_contacts);
end $$;
set local role authenticated;
do $$
declare v record; person uuid;
begin
 assert (select count(*)=5 and bool_and(rep_id=auth.uid()) from public.prepared_contacts);
 select * into strict v from public.prepared_contacts where slot=1;
 begin
   perform public.accept_prepared_contact(v.charity_id,v.for_day,v.customer_id,v.finding_id,'wrong@example.test',v.full_name,v.title);
   raise exception 'Accepted changed address';
 exception when raise_exception then
   if sqlerrm <> 'Review the current contact before saving' then raise; end if;
 end;
 person := public.accept_prepared_contact(v.charity_id,v.for_day,v.customer_id,v.finding_id,v.email,v.full_name,v.title);
 assert exists(select from public.prepared_contacts where contact_id=person and source_kind='saved' and finding_id is null);
 assert exists(select from public.research_findings where id=v.finding_id and reviewed_by=auth.uid() and status='accepted');
 update public.research_findings set status='rejected' where id=(select finding_id from public.prepared_contacts where slot=2);
 assert not exists(select from public.prepared_contacts where slot=2);
 update public.prepared_opportunities set passed=true where slot=3;
 assert not exists(select from public.prepared_contacts where slot=3);
 assert not exists(select from public.email_log);
end $$;
rollback;
