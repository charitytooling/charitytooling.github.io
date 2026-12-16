-- Team contact supply. Only queue metadata and review suggestions are written.
begin;
set local lock_timeout = '5s';

create table private.research_supply (
  charity_id uuid primary key references public.charities on delete cascade,
  daily int not null, measured_at timestamptz not null
);
create table private.research_tasks (
  customer_id uuid primary key references public.customers on delete cascade,
  charity_id uuid not null references public.charities on delete cascade,
  domain text, priority int not null, ready boolean not null, eligible boolean not null,
  lease uuid unique, until_at timestamptz, claimed_by uuid references auth.users on delete set null,
  automated boolean not null default false, retry_at timestamptz, scan_after timestamptz,
  finding_id uuid references public.research_findings on delete set null,
  outcome text, finished_at timestamptz
);
create index research_tasks_team on private.research_tasks(charity_id,eligible,ready,priority desc);
-- Freeze the list of previously checked public staff pages. Neither agents nor
-- customer edits may supply a new destination to the unattended reader.
create table private.research_pages (
  finding_id uuid primary key references public.research_findings on delete cascade,
  customer_id uuid not null references public.customers on delete cascade,
  source_url text not null
);
create index research_pages_customer on private.research_pages(customer_id);
alter table private.research_supply enable row level security;
alter table private.research_tasks enable row level security;
alter table private.research_pages enable row level security;
revoke all on private.research_supply,private.research_tasks,private.research_pages from public,anon,authenticated,service_role;

create function private.research_domain(site text) returns text language sql immutable set search_path=''
as $$ select lower(substring(regexp_replace(lower(trim(site)),'^(https?://)?(www[.])?', '')
  from '^([a-z0-9][a-z0-9.-]*[.][a-z]{2,})(/|$)')) $$;
revoke all on function private.research_domain(text) from public,anon,authenticated;

insert into private.research_pages
select f.id,c.id,f.source_url from public.research_findings f join public.customers c
  on c.id=f.customer_id and c.charity_id=f.charity_id
where f.source_kind='website' and f.field='contact' and f.status='pending' and f.confidence in ('high','medium')
  and f.source_url ~ '^https://[a-zA-Z0-9.-]+/[a-zA-Z0-9_./~-]*$'
  and private.research_domain(f.source_url)=private.research_domain(c.website)
  and f.proposed_value->>'role' in ('grants','donor_services','chief','executive')
  and nullif(trim(f.proposed_value->>'email'),'') is null and f.proposed_value->>'title' is not null
  and f.fetched_at between now()-interval '180 days' and now();

-- Keep suppression checks together. The morning job checks again at selection.
create function private.research_allowed(team uuid, customer uuid) returns boolean
language sql stable security invoker set search_path='' as $$
  select exists (
    select from public.customers c join public.charities t on t.id=c.charity_id
    where c.id=customer and c.charity_id=team and not t.is_sandbox and c.archived_at is null
      and c.fit is distinct from 'not_fit' and coalesce(c.preferred_contact_method,'email')='email'
      and (c.last_contacted_at is null or c.last_contacted_at<now()-interval '60 days')
      and not exists(select from private.prepared_holds h where h.customer_id=c.id)
      and not exists(select from public.follow_ups f where f.customer_id=c.id and f.status in ('open','snoozed'))
      and not exists(select from public.email_log l where l.customer_id=c.id
        and (l.sent_at>=now()-interval '60 days' or l.status in ('bounced','complained')))
      and not exists(select from public.sponsor_mail_messages m where m.customer_id=c.id and m.sent_at>=now()-interval '60 days')
      and not exists(select from public.calls a where a.customer_id=c.id and a.started_at>=now()-interval '60 days')
      and not exists(select from public.text_messages m where m.customer_id=c.id and m.created_at>=now()-interval '60 days')
      and not exists(select from public.approaches a where a.charity_id=team
        and (a.customer_id=c.id or a.ein=private.norm_ein(c.ein)) and (a.closed_at is null or a.outcome='declined'))
      and not exists(select from public.prepared_opportunities q where q.charity_id=team
        and q.ein=private.norm_ein(c.ein) and q.for_day>(now() at time zone t.default_tz)::date-30)
  )
$$;
revoke all on function private.research_allowed(uuid,uuid) from public,anon,authenticated;

create function private.measure_research() returns void language plpgsql security invoker set search_path='' as $$
begin
  if not pg_try_advisory_xact_lock(360047616) then return; end if;
  delete from private.research_supply;
  insert into private.research_supply
    select m.charity_id,count(*)*5,now() from public.charity_members m
    join public.profiles p on p.id=m.user_id join public.charities t on t.id=m.charity_id
    where m.accepted_at is not null and m.deactivated_at is null and p.suspended_at is null
      and not p.is_test and not t.is_sandbox group by m.charity_id;
  update private.research_tasks set eligible=false where eligible;
  with saved as materialized (
    select c.id,c.charity_id,c.fit,private.research_domain(c.website) as domain,
      private.norm_ein(c.ein) as ein,count(*) over(partition by c.charity_id,private.norm_ein(c.ein)) as copies
    from public.customers c join private.research_supply s using(charity_id) where c.ein is not null
  ), routes as materialized (select * from private.discovery_candidates)
  insert into private.research_tasks(customer_id,charity_id,domain,priority,ready,eligible)
  select c.id,c.charity_id,c.domain,
    (case when c.fit='fit' then 100 else 0 end + case when b.state=t.state then 40 else 0 end
      + coalesce(d.relevance,0)), d.email is not null,true
  from saved c join public.charities t on t.id=c.charity_id join public.bmf_orgs b on b.ein=c.ein
  left join routes d on d.customer_id=c.id and d.charity_id=c.charity_id
  left join public.bmf_orgs own on own.ein=private.norm_ein(t.ein)
  where b.status='01' and trim(b.name)<>'' and b.ein is distinct from private.norm_ein(t.ein) and c.copies=1
    and (b.org_type='private_foundation' or b.is_daf_sponsor)
    and (c.fit='fit' or (b.is_daf_sponsor and 0<(select h.grants from public.daf_history h where h.ein=b.ein
      and h.year<=extract(year from now()) order by h.year desc limit 1))
      or exists(select from public.charity_members m join public.profiles p on p.id=m.user_id
        left join public.prepared_preferences pref on pref.rep_id=m.user_id and pref.charity_id=m.charity_id
        where m.charity_id=c.charity_id and m.accepted_at is not null and m.deactivated_at is null
          and p.suspended_at is null and not p.is_test and
          (b.state=coalesce(pref.region,nullif(upper(trim(t.state)),''),own.state)
          or b.ntee_major=coalesce(pref.category,nullif(own.ntee_major,'Z')))))
    and private.research_allowed(c.charity_id,c.id)
  on conflict(customer_id) do update set eligible=true,priority=excluded.priority,domain=excluded.domain,
    ready=excluded.ready where research_tasks.charity_id=excluded.charity_id;
end $$;
revoke all on function private.measure_research() from public,anon,authenticated,service_role;

-- Private helpers expose only aggregate counts and a short list of review links.
create function private.research_status(team uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s private.research_supply; summary jsonb;
begin
  if not private.prepared_member(team,auth.uid()) or auth.uid() is null then raise exception 'Membership required'; end if;
  select * into s from private.research_supply where charity_id=team;
  if not found then return null; end if;
  select jsonb_build_object('daily',s.daily,'target',14*s.daily,'measured_at',s.measured_at,
    'ready',count(*) filter(where q.ready),
    'working',count(*) filter(where q.until_at>now() and not q.ready),
    'queued',count(*) filter(where not q.ready and f.status is distinct from 'pending'
      and coalesce(q.retry_at,'-infinity')<=now() and coalesce(q.until_at,'-infinity')<=now() and q.domain is not null),
    'review',count(*) filter(where f.status='pending'),
    'checked',count(*) filter(where q.finished_at>now()-interval '24 hours'),
    'retry',count(*) filter(where q.retry_at>now() or q.outcome='unavailable'),
    'suggestions',coalesce((jsonb_agg(jsonb_build_object('id',q.customer_id,'name',c.display_name,
      'person',f.proposed_value->>'name','title',f.proposed_value->>'title') order by q.finished_at)
      filter(where f.status='pending')),'[]'::jsonb))
    into summary from private.research_tasks q join public.customers c on c.id=q.customer_id and c.charity_id=team
    left join public.research_findings f on f.id=q.finding_id
    where q.charity_id=team and q.eligible and c.archived_at is null;
  return summary;
end $$;

-- A caller receives just one assignment and an expiring receipt. A worker
-- gets an immutable previously observed URL, never one supplied by an agent.
create function private.claim_research(team uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  robot boolean := current_setting('role')='service_role';
  job record;
  ticket uuid := gen_random_uuid();
begin
  if not robot and (auth.uid() is null or not private.prepared_member(team,auth.uid())) then raise exception 'Membership required'; end if;
  select q.customer_id,q.charity_id,c.display_name,c.ein,q.domain,p.source_url,p.person,p.title
  into job from private.research_tasks q
  join private.research_supply s on s.charity_id=q.charity_id
  join public.customers c on c.id=q.customer_id and c.charity_id=q.charity_id
  left join public.research_findings f on f.id=q.finding_id
  left join lateral (
    select a.source_url,r.proposed_value->>'name' person,r.proposed_value->>'title' title
    from private.research_pages a join public.research_findings r on r.id=a.finding_id
    where a.customer_id=c.id and r.status='pending' and r.charity_id=c.charity_id
      and private.research_domain(a.source_url)=q.domain and r.fetched_at>now()-interval '180 days'
    order by r.fetched_at desc,r.id limit 1
  ) p on true
  where (q.charity_id=team or (robot and team is null)) and q.eligible and not q.ready
    and q.domain is not null and q.domain=private.research_domain(c.website)
    and coalesce(q.until_at,'-infinity')<=now() and coalesce(q.retry_at,'-infinity')<=now()
    and f.status is distinct from 'pending'
    and (not robot or (p.source_url is not null and coalesce(q.scan_after,'-infinity')<=now()))
    and s.daily*14>(select count(*) from private.research_tasks t where t.charity_id=q.charity_id and t.eligible and t.ready)
    and private.research_allowed(q.charity_id,c.id)
  order by q.finished_at nulls first,q.priority desc,q.customer_id
  limit 1 for update of q skip locked;
  if not found then return null; end if;
  update private.research_tasks set claimed_by=auth.uid(),automated=robot,lease=ticket,until_at=now()+interval '30 minutes'
    where customer_id=job.customer_id;
  return to_jsonb(job)||jsonb_build_object('ticket',ticket,'until_at',now()+interval '30 minutes');
end $$;

create function private.finish_research(ticket uuid,result jsonb) returns text language plpgsql security definer set search_path='' as $$
declare
  robot boolean := current_setting('role')='service_role';
  q private.research_tasks;
  decision text := result->>'outcome';
  person text := trim(result->>'name');
  title text := trim(result->>'title');
  address text := lower(trim(result->>'email'));
  source text := trim(result->>'source_url');
  quote text := trim(result->>'evidence');
  finding uuid;
begin
  select * into q from private.research_tasks t where t.lease=ticket and t.until_at>now() and t.automated=robot
    and (robot or (auth.uid() is not null and t.claimed_by=auth.uid() and private.prepared_member(t.charity_id,auth.uid())))
    for update;
  if not found then raise exception 'Assignment unavailable or expired'; end if;
  if not q.eligible or q.ready or not private.research_allowed(q.charity_id,q.customer_id)
    or not exists(select from public.customers c where c.id=q.customer_id and private.research_domain(c.website)=q.domain)
    then raise exception 'Sponsor eligibility changed'; end if;
  if decision='found' then
    if (length(person) between 3 and 90 and person ~ '[[:alpha:]].*[[:space:]]+[[:alpha:]]'
        and person !~* '^(general|staff|contact|unknown|donor services|grants? team)( |$)'
        and length(title) between 2 and 120 and title ~* '(donor|philanthrop|grant|program|president|executive|CEO|community|partnership|development)'
        and title !~* '(former|retired|emeritus|assistant to|trustee|accountant|treasurer)'
        and length(source)<=480 and source ~ '^https://[a-zA-Z0-9.-]+/[a-zA-Z0-9_./~-]*$'
        and private.research_domain(source)=q.domain and length(address)<=254
        and address ~ '^[a-z0-9._%+''-]+@[a-z0-9.-]+[.][a-z]{2,}$' and split_part(address,'@',2)=q.domain
        and split_part(address,'@',1) !~ '^(info|admin|contact|hello|office|general|grants?|donors?|donorservices|support|mail|team|staff|giving|reception|foundation|inquiries|no-?reply)([._+-].*)?$'
        and length(quote) between 15 and 480 and strpos(lower(quote),lower(person))>0
        and strpos(lower(quote),lower(title))>0 and strpos(lower(quote),address)>0
        and concat(person,title,address,quote) !~ '[[:cntrl:]<>{}]') is not true then
      raise exception 'Use a named professional with a matching website, role, address and short supporting excerpt';
    end if;
    if robot and not exists(select from private.research_pages a join public.research_findings r on r.id=a.finding_id
      where a.customer_id=q.customer_id and a.source_url=source and r.status='pending'
        and r.proposed_value->>'name'=person and r.proposed_value->>'title'=title) then raise exception 'Source changed'; end if;
    perform pg_advisory_xact_lock(hashtextextended(q.charity_id::text||address,0));
    if exists(select from public.customer_contacts p where p.charity_id=q.charity_id and lower(trim(p.email))=address)
      or exists(select from public.email_log e where e.charity_id=q.charity_id and lower(trim(e.to_email))=address
        and e.status in ('bounced','complained'))
      or exists(select from public.research_findings r where r.charity_id=q.charity_id and r.field='contact'
        and (lower(trim(r.proposed_value->>'email'))=address or (r.customer_id=q.customer_id
          and r.status='rejected' and lower(trim(r.proposed_value->>'name'))=lower(person)))) then
      decision := 'duplicate';
    else
      -- Low confidence keeps unreviewed agent suggestions out of discovery_candidates.
      insert into public.research_findings(customer_id,field,proposed_value,source_kind,source_url,evidence,confidence,fetched_at,model)
      values(q.customer_id,'contact',jsonb_build_object('name',person,'title',title,'email',address,
        'role',case when title ~* '(donor|philanthrop)' then 'donor_services' when title ~* '(grant|program|community)' then 'grants'
          else 'executive' end),'website',source,quote,'low',now(),case when robot then 'staff-page-reader' else 'research-agent' end)
      returning id into finding;
    end if;
  elsif decision is null or decision not in ('no_match','unavailable') then raise exception 'Unknown outcome'; end if;
  update private.research_tasks set lease=null,until_at=null,finding_id=coalesce(finding,q.finding_id),
    finished_at=now(),outcome=decision,
    retry_at=case when not robot then now()+case when decision='unavailable' then interval '1 day' else interval '14 days' end end,
    scan_after=case when robot then now()+case when decision='unavailable' then interval '2 days' else interval '30 days' end else q.scan_after end
    where customer_id=q.customer_id;
  return decision;
end $$;

-- SQL bodies bind private helper references at creation. No private schema
-- access or service privileges are granted to the browser or MCP server.
create function public.research_status(team uuid) returns jsonb language sql stable security invoker set search_path=''
  return private.research_status(team);
create function public.claim_research(team uuid) returns jsonb language sql security invoker set search_path=''
  return private.claim_research(team);
create function public.finish_research(ticket uuid,result jsonb) returns text language sql security invoker set search_path=''
  return private.finish_research(ticket,result);
revoke all on function private.research_status(uuid),private.claim_research(uuid),private.finish_research(uuid,jsonb),
  public.research_status(uuid),public.claim_research(uuid),public.finish_research(uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.research_status(uuid),public.research_status(uuid) to authenticated;
grant execute on function private.claim_research(uuid),private.finish_research(uuid,jsonb),
  public.claim_research(uuid),public.finish_research(uuid,jsonb) to authenticated,service_role;

-- The browser confirms one suggestion. Row locks and the existing member
-- policies keep a second reviewer from saving the same person twice.
create function public.review_agent_contact(finding uuid, team uuid, sponsor uuid, decision text, patch jsonb)
returns text language plpgsql security invoker set search_path='' as $$
declare
  f public.research_findings;
  verdict text;
  saved jsonb;
begin
  if auth.uid() is null or auth.jwt()->>'client_id' is not null or decision is null or decision not in ('accept','edit','reject')
    then raise exception 'Review in Charity Tooling'; end if;
  select * into f from public.research_findings where id=finding and charity_id=team and customer_id=sponsor
    and model in ('staff-page-reader','research-agent') and status='pending' and field='contact' for update;
  if not found then raise exception 'This suggestion has already changed'; end if;
  verdict:=case decision when 'reject' then 'rejected' when 'edit' then 'edited' else 'accepted' end;
  if decision<>'reject' then
    perform 1 from public.customers where id=sponsor and charity_id=team and archived_at is null for update;
    if not found then raise exception 'Check the current sponsor'; end if;
    if nullif(trim(patch->>'first_name'),'') is null or nullif(trim(patch->>'email'),'') is null
       or (decision='accept' and (patch->>'email') is distinct from (f.proposed_value->>'email'))
       or exists(select from public.customer_contacts p where p.charity_id=team
         and lower(trim(p.email))=lower(trim(patch->>'email'))) then raise exception 'Check the saved address'; end if;
    insert into public.customer_contacts(customer_id,charity_id,first_name,last_name,email,phone,note,title,is_primary,created_by)
      values(sponsor,team,patch->>'first_name',patch->>'last_name',trim(patch->>'email'),patch->>'phone',patch->>'note',
        case when decision='accept' then f.proposed_value->>'title' end,
        not exists(select from public.customer_contacts where customer_id=sponsor and is_primary),auth.uid())
    returning jsonb_build_object('first_name',first_name,'last_name',last_name,'email',email,'phone',phone,'title',title,'note',note) into saved;
  end if;
  update public.research_findings set status=verdict,applied_value=saved where id=finding and status='pending';
  if not found then raise exception 'The review could not be completed'; end if;
  return verdict;
end $$;
revoke all on function public.review_agent_contact(uuid,uuid,uuid,text,jsonb) from public,anon;
grant execute on function public.review_agent_contact(uuid,uuid,uuid,text,jsonb) to authenticated;

-- Use the project's existing server-only cron channel, with no key in cron.job.
create function private.start_staff_reader() returns void language plpgsql security invoker set search_path='' as $$
begin
  if not exists(select from private.research_tasks q join private.research_pages p using(customer_id)
    where q.eligible and not q.ready and coalesce(q.scan_after,'-infinity')<=now()
      and coalesce(q.until_at,'-infinity')<=now()) then return; end if;
  perform net.http_post(
    url:='https://cjwybuhogxyayjnuxpem.supabase.co/functions/v1/staff-reader',
    headers:=jsonb_build_object('Authorization','Bearer '||s.decrypted_secret,'Content-Type','application/json'),
    body:='{}'::jsonb,timeout_milliseconds:=45000)
  from vault.decrypted_secrets s where s.name='cron_service_role_key' limit 1;
end $$;
revoke all on function private.start_staff_reader() from public,anon,authenticated,service_role;
select cron.schedule('charity-research-supply','7 * * * *','select private.measure_research()');
select cron.schedule('charity-staff-reader','12,42 * * * *','select private.start_staff_reader()');
notify pgrst,'reload schema';
commit;
