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
update public.customers set website='https://www.example.test/';
update public.customers set archived_at=now() where ein='100000002';
insert into public.research_findings(customer_id,field,proposed_value,source_kind,source_url,confidence,fetched_at)
select id,'contact','{"name":"Alex Rae","title":"Grants Director","role":"grants"}','website','https://example.test/team','high',now()
from public.customers where ein='100000003';
insert into private.research_pages select id,customer_id,source_url from public.research_findings;
select private.measure_research();
do $$ begin
  assert not has_function_privilege('anon','public.claim_research(uuid)','execute');
  assert not has_table_privilege('authenticated','private.research_tasks','select');
  assert (select count(*)=22 from private.research_tasks where eligible);
end $$;
set local role service_role;
do $$ declare job jsonb; begin
  job:=public.claim_research(null);
  assert job->>'person'='Alex Rae';
  assert public.finish_research((job->>'ticket')::uuid,'{"outcome":"no_match"}')='no_match';
  assert public.claim_research(null) is null;
end $$;
reset role;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$
declare
  team uuid:='20000000-0000-4000-8000-000000000001';
  job jsonb;
  token uuid;
  payload jsonb:='{"outcome":"found","name":"Maya Lee","title":"Director of Grants","email":"maya@example.test","source_url":"https://example.test/team","evidence":"Maya Lee, Director of Grants, maya@example.test"}';
begin
  assert public.research_status(team)->>'target'='140';
  begin
    perform public.claim_research(gen_random_uuid());
    raise exception 'Foreign membership';
  exception when raise_exception then if sqlerrm<>'Membership required' then raise; end if; end;
  begin
    perform public.claim_research(null);
    raise exception 'Member took a scheduler assignment';
  exception when raise_exception then if sqlerrm<>'Membership required' then raise; end if; end;
  job:=public.claim_research(team);
  token:=(job->>'ticket')::uuid;
  assert token is not null;
  assert public.claim_research(team)->>'customer_id'<>job->>'customer_id';
  perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
  begin
    perform public.finish_research(token,payload);
    raise exception 'Teammate stole claim';
  exception when raise_exception then if sqlerrm<>'Assignment unavailable or expired' then raise; end if; end;
  perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
  begin
    perform public.finish_research(token,payload||'{"source_url":"https://other.test/fake"}');
    raise exception 'Bad source';
  exception when raise_exception then if sqlerrm not like 'Use a named professional%' then raise; end if; end;
  assert public.finish_research(token,payload)='found';
  assert public.research_status(team)->>'review'='1';
  assert public.research_status(team)->>'ready'='0';
  assert public.finish_research((public.claim_research(team)->>'ticket')::uuid,payload)='duplicate';
  begin
    perform public.finish_research(token,payload);
    raise exception 'Ticket replay';
  exception when raise_exception then if sqlerrm<>'Assignment unavailable or expired' then raise; end if; end;
end $$;
reset role;
do $$ begin
  assert (select count(*)=1 from public.research_findings where status='pending' and model='research-agent');
  assert not exists(select from public.customer_contacts);
  assert not exists(select from public.email_log);
end $$;
set local role authenticated;
do $$
declare f record;
begin
  select * into strict f from public.research_findings where model='research-agent';
  assert public.review_agent_contact(f.id,f.charity_id,f.customer_id,'accept',
    '{"first_name":"Maya","last_name":"Lee","email":"maya@example.test"}')='accepted';
  begin
    perform public.review_agent_contact(f.id,f.charity_id,f.customer_id,'reject','{}');
    raise exception 'Stale review';
  exception when raise_exception then if sqlerrm<>'This suggestion has already changed' then raise; end if; end;
  assert (select count(*)=1 and bool_and(title='Director of Grants') from public.customer_contacts);
end $$;
reset role;
select private.measure_research();
do $$ begin assert (select count(*)=1 from private.research_tasks where ready); end $$;
rollback;
