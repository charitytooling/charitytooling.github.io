-- #36. Read contacts and reviewed-source suggestions in place. A rejection,
-- change of address or deactivation must still take effect after breakfast.
begin;
set local lock_timeout = '5s';

-- Only use an address attributed to a person. Never construct one from a name,
-- treat an office phone as a personal number or copy a private note to a draft.
create view private.discovery_candidates with (security_invoker=true) as
with people as (
  select p.charity_id,p.customer_id,p.id as contact_id,null::uuid as finding_id,
    concat_ws(' ',nullif(trim(p.first_name),''),nullif(trim(p.last_name),'')) as full_name,
    nullif(trim(p.title),'') as title, null::text as category, nullif(trim(p.email),'') as address,
    nullif(trim(p.phone),'') as direct_number, 'saved' as source_kind, null::text as source_url,
    p.updated_at as observed_at, 'saved' as confidence
  from public.customer_contacts p
  union all
  select f.charity_id,f.customer_id,null::uuid,f.id,trim(f.proposed_value->>'name'),
    nullif(trim(f.proposed_value->>'title'),''),f.proposed_value->>'role',
    case when f.source_kind='website' then nullif(trim(f.proposed_value->>'email'),'') end,
    case when f.source_kind='website' then nullif(trim(f.proposed_value->>'phone'),'') end,
    f.source_kind,f.source_url,f.fetched_at,f.confidence
  from public.research_findings f
  where f.field='contact' and f.status='pending' and f.source_kind in ('website','filing')
    and f.confidence in ('high','medium') and f.fetched_at between now()-interval '180 days' and now()
    and f.source_url ~* '^https://[a-z0-9][a-z0-9.-]+[.][a-z]{2,}(/[^[:space:]]*)?$'
    and not exists (
      select from public.customer_contacts existing where existing.customer_id=f.customer_id
        and (lower(trim(existing.email))=lower(trim(f.proposed_value->>'email'))
          or lower(trim(concat_ws(' ',existing.first_name,existing.last_name)))=lower(trim(f.proposed_value->>'name'))))
), classified as (
  select p.*,case
    when p.title ~* '(donor.advis|donor (service|relation|engagement)|philanthropic (service|advisor))' then 'donor_services'
    when p.title ~* '(grant|program|community (impact|invest|partnership))' then 'grants'
    when p.category in ('grants','donor_services') then p.category
    when p.category in ('executive','chief') or p.title ~* '(president|executive director|CEO|chief executive)' then 'executive'
    when p.contact_id is not null then 'saved'
  end as focus,
  case when p.address ~* '^[a-z0-9._%+''-]+@[a-z0-9.-]+[.][a-z]{2,}$'
    and lower(split_part(p.address,'@',1)) !~ '^(info|admin|contact|hello|office|general|grants?|donors?|donorservices|support|mail|team|staff|giving|reception|foundation|inquiries|no-?reply)([._+-].*)?$'
    and (p.contact_id is not null or lower(split_part(p.address,'@',2)) =
      regexp_replace(lower(split_part(p.source_url,'/',3)),'^www[.]',''))
    and not exists (select from public.email_log l where l.charity_id=p.charity_id
      and lower(trim(l.to_email))=lower(p.address) and l.status in ('bounced','complained'))
    then p.address end as email
  from people p
  where p.full_name ~ '[[:alpha:]].*[[:space:]]+[[:alpha:]]' and p.full_name !~ '[[:cntrl:]@<>{}]'
    and p.full_name !~* '^(staff|general|donor services|grants? (team|department)|contact us|unknown|info)( |$)'
    and (p.contact_id is not null or p.title is not null)
    and coalesce(p.title,'') !~* '(former|retired|emeritus|assistant to|trustee|accountant|treasurer)'
), checked as (
  select x.*,
    case when x.direct_number ~ '^[0-9+ ().-]+( ?(ext[.]?|x) ?[0-9]+)?$' and length(regexp_replace(x.direct_number,'[^0-9]','','g')) between 10 and 15 then x.direct_number end as phone,
    count(*) over (partition by x.charity_id,lower(x.email)) as uses_of_email
  from classified x where x.focus is not null
), lines as (
  select distinct on (charity_id,customer_id) charity_id,customer_id,proposed_value->>'value' as line,source_url
  from public.research_findings
  where field in ('website_phone','filing_phone') and status='pending' and confidence in ('high','medium')
    and fetched_at between now()-interval '180 days' and now()
    and source_url ~* '^https://[a-z0-9][a-z0-9.-]+[.][a-z]{2,}(/[^[:space:]]*)?$'
    and length(regexp_replace(proposed_value->>'value','[^0-9]','','g')) between 10 and 15
  order by charity_id,customer_id,(field='website_phone') desc,fetched_at desc,id
), ranked as (
  select x.charity_id,x.customer_id,regexp_replace(c.ein,'[^0-9]','','g') as ein,
    x.contact_id,x.finding_id,x.full_name,x.title,x.focus,x.source_kind,x.source_url,x.observed_at,x.confidence,
    case when x.uses_of_email=1 then x.email end as email,
    case when regexp_replace(x.phone,'[^0-9]','','g') not in (
      regexp_replace(coalesce(c.website_phone,''),'[^0-9]','','g'),
      regexp_replace(coalesce(c.filing_phone,''),'[^0-9]','','g'),
      regexp_replace(coalesce(l.line,''),'[^0-9]','','g')) then x.phone end as phone,
    coalesce(nullif(trim(c.website_phone),''),nullif(trim(c.filing_phone),''),l.line) as office,
    case when coalesce(nullif(trim(c.website_phone),''),nullif(trim(c.filing_phone),'')) is null then l.source_url end as office_source,
    case when x.focus='donor_services' then 30 when x.focus='grants' then 26
      when x.focus='executive' then 12 else 6 end +
    case when x.source_kind='saved' then 8 when x.confidence='high' then 5 else 0 end as relevance
  from checked x join public.customers c on c.id=x.customer_id and c.charity_id=x.charity_id
  left join lines l on l.customer_id=c.id and l.charity_id=c.charity_id
  where c.archived_at is null and c.fit is distinct from 'not_fit'
    and coalesce(c.preferred_contact_method,'email')='email'
), scored as (
  select r.*,case when email is not null then 300 when phone is not null then 200 else 100 end + relevance as priority
  from ranked r where coalesce(email,phone,office) is not null
)
select distinct on (charity_id,customer_id) * from scored
order by charity_id,customer_id,priority desc,observed_at desc,contact_id,finding_id;

-- Respect explicit no-solicitation instructions and negative fit research.
-- A rep can resolve a fit suggestion in the existing Suggested panel.
create view private.prepared_holds with (security_invoker=true) as
select distinct f.charity_id,f.customer_id
from public.research_findings f join public.customers c on c.id=f.customer_id and c.charity_id=f.charity_id
where f.field='fit' and f.status in ('pending','accepted','edited') and
  ((f.status='pending' and c.fit is null and f.proposed_value->>'suggestion'='archive')
   or concat_ws(' ', f.proposed_value->>'restriction', f.proposed_value->>'note') ~*
      '(no unsolicited|does not accept unsolicited|invitation[- ]only|by invitation|applications? only|only (via|through) (the |an? )?(online )?(portal|application)|do not (email|contact))');

create view public.prepared_contacts with (security_invoker=true) as
select q.rep_id,q.for_day,q.slot,d.*
from public.prepared_opportunities q
join private.discovery_candidates d on d.charity_id=q.charity_id and d.ein=q.ein
where not q.passed and not exists (select from private.prepared_holds h where h.customer_id=d.customer_id);

revoke all on private.discovery_candidates,private.prepared_holds,public.prepared_contacts from public,anon,authenticated;
grant select on private.discovery_candidates,private.prepared_holds,public.prepared_contacts to authenticated;

-- Accept only the named suggestion the rep actually reviewed. Lock it before
-- checking the match. Never overwrite a saved person or promote a shared line.
create function public.accept_prepared_contact(
  p_charity uuid, p_day date, p_customer uuid, p_finding uuid,
  p_email text, p_name text, p_title text
) returns uuid language plpgsql security invoker set search_path='' as $$
declare
  candidate record;
  person_id uuid;
  patch jsonb;
begin
  perform 1 from public.research_findings where id=p_finding and charity_id=p_charity
    and customer_id=p_customer and field='contact' and status='pending' for update;
  if not found then raise exception 'This suggestion has already changed'; end if;

  select v.* into candidate from public.prepared_contacts v
    join public.charities t on t.id=v.charity_id
    join public.customers c on c.id=v.customer_id and c.charity_id=v.charity_id
    where v.rep_id=auth.uid() and v.charity_id=p_charity and v.for_day=p_day
      and p_day=(now() at time zone t.default_tz)::date
      and v.customer_id=p_customer and v.finding_id=p_finding and v.email=p_email
      and v.full_name=p_name and v.title=p_title
      and (c.last_contacted_at is null or c.last_contacted_at < now()-interval '60 days')
      and not exists (select from public.approaches a where a.customer_id=c.id and (a.closed_at is null or a.outcome='declined'))
      and not exists (select from public.follow_ups u where u.customer_id=c.id and u.status in ('open','snoozed'))
      and not exists (select from public.email_log e where e.customer_id=c.id
        and (e.sent_at>=now()-interval '60 days' or e.status in ('bounced','complained')))
      and not exists (select from public.sponsor_mail_messages m where m.customer_id=c.id and m.sent_at>=now()-interval '60 days');
  if not found then raise exception 'Review the current contact before saving'; end if;

  insert into public.customer_contacts(customer_id,charity_id,first_name,last_name,title,email,phone,note,is_primary,created_by)
    values(p_customer,p_charity,split_part(p_name,' ',1),trim(substr(p_name,strpos(p_name,' ')+1)),p_title,
      candidate.email,candidate.phone,'Source: '||candidate.source_url,
      not exists (select from public.customer_contacts where customer_id=p_customer and is_primary),auth.uid())
    returning id,jsonb_build_object('first_name',first_name,'last_name',last_name,'title',title,'email',email,'phone',phone,'note',note)
    into person_id,patch;
  update public.research_findings set status='accepted',applied_value=patch
    where id=p_finding and status='pending' and customer_id=p_customer and charity_id=p_charity;
  if not found then raise exception 'This suggestion has already changed'; end if;
  return person_id;
end $$;
revoke execute on function public.accept_prepared_contact(uuid,date,uuid,uuid,text,text,text) from public,anon;
grant execute on function public.accept_prepared_contact(uuid,date,uuid,uuid,text,text,text) to authenticated;

-- Keep the original schedule, preferences and history. Fill only vacant slots.
create or replace function private.prepare_mornings(as_of timestamptz default now())
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  r record;
  total integer := 0;
  added integer;
begin
  if not pg_try_advisory_xact_lock(360047615) then return 0; end if;
  delete from public.prepared_opportunities where for_day < (as_of at time zone 'UTC')::date - 91;
  delete from private.prepared_days where for_day < (as_of at time zone 'UTC')::date - 2;
  for r in
    with eligible as (
      select c.id team, m.user_id rep, c.name charity, private.norm_ein(c.ein) own_ein,
        coalesce(pref.region, nullif(upper(trim(c.state)),''), own.state) region,
        coalesce(pref.category, nullif(own.ntee_major,'Z')) category, pref.ask,
        nullif(trim(p.full_name),'') rep_name, nullif(trim(c.fact_what_we_do),'') mission,
        as_of at time zone z.name local_time
      from public.charity_members m
      join public.charities c on c.id=m.charity_id
      join pg_catalog.pg_timezone_names z on z.name=c.default_tz
      join public.profiles p on p.id=m.user_id
      left join public.prepared_preferences pref on pref.charity_id=m.charity_id and pref.rep_id=m.user_id
      left join public.bmf_orgs own on own.ein=private.norm_ein(c.ein)
      where m.accepted_at is not null and m.deactivated_at is null and p.suspended_at is null
        and not p.is_test and not c.is_sandbox
    )
    select e.*,e.local_time::date as day from eligible e
    where e.local_time::time >= time '06:00' and not exists (
      select from private.prepared_days d where (d.charity_id,d.rep_id,d.for_day)=(e.team,e.rep,e.local_time::date))
    -- Rotate who picks first when two reps prefer the same candidates.
    order by e.team, md5(e.rep::text || to_char(e.local_time,'YYYYMMDD'))
  loop
    with saved as materialized (
      select private.norm_ein(c.ein) as tax_id, c.id, c.fit, c.created_by, c.preferred_contact_method,
        d.priority as contact_priority, c.last_contacted_at, c.archived_at, count(*) over (partition by private.norm_ein(c.ein)) as copies
      from public.customers c
      left join private.discovery_candidates d on d.customer_id=c.id and d.charity_id=c.charity_id
      where c.charity_id=r.team and c.ein is not null
    ), pool as (
      select b.ein,b.name,b.city,b.state,b.ntee_major,b.tax_period,b.assets,b.is_daf_sponsor,
        coalesce(b.state=r.region,false) as local_match, coalesce(b.ntee_major=r.category,false) as cause,
        coalesce(c.fit='fit',false) as good_fit, c.contact_priority, c.id as sponsor, c.created_by=r.rep as mine,
        case b.ntee_major
          when 'A' then 'arts and culture' when 'B' then 'education' when 'C' then 'the environment'
          when 'D' then 'animal welfare' when 'E' then 'health care' when 'F' then 'mental health'
          when 'G' then 'health and disease prevention' when 'H' then 'medical research'
          when 'I' then 'public safety' when 'J' then 'employment' when 'K' then 'food and nutrition'
          when 'L' then 'housing' when 'M' then 'disaster preparedness' when 'N' then 'recreation and sports'
          when 'O' then 'youth development' when 'P' then 'human services' when 'Q' then 'international work'
          when 'R' then 'civil rights' when 'S' then 'community development' when 'U' then 'science and technology'
          when 'V' then 'social science' when 'W' then 'public benefit' when 'X' then 'faith-based work'
        end as focus_area
      from public.bmf_orgs b left join saved c on c.tax_id=b.ein
      where b.status='01' and b.ein ~ '^[0-9]{9}$' and b.ein is distinct from r.own_ein
        and trim(b.name)<>'' and (b.org_type='private_foundation' or b.is_daf_sponsor)
        and (b.state=r.region or b.ntee_major=r.category or c.fit='fit'
          or (r.region is null and r.category is null and b.is_daf_sponsor))
        and (c.id is null or (c.copies=1 and c.archived_at is null and c.fit is distinct from 'not_fit'
          and not exists (select from private.prepared_holds h where h.customer_id=c.id and h.charity_id=r.team)
          and coalesce(c.preferred_contact_method,'email')='email'
          and (c.last_contacted_at is null or c.last_contacted_at < as_of-interval '60 days')
          and not exists (select from public.follow_ups f where f.customer_id=c.id and f.status in ('open','snoozed'))
          and not exists (select from public.email_log l where l.customer_id=c.id
            and (l.sent_at >= as_of-interval '60 days' or l.status in ('bounced','complained')))
          and not exists (select from public.sponsor_mail_messages mail
            where mail.customer_id=c.id and mail.charity_id=r.team and mail.sent_at >= as_of-interval '60 days')
          and not exists (select from public.approaches a where a.customer_id=c.id
            and (a.closed_at is null or a.outcome='declined'))
          and not exists (select from public.text_messages t where t.customer_id=c.id and t.created_at >= as_of-interval '60 days')
          and not exists (select from public.calls a where a.customer_id=c.id and a.started_at >= as_of-interval '60 days')))
        and not exists (select from public.approaches a where a.ein=b.ein and
          ((a.closed_at is null and (a.charity_id=r.team or a.rep_id=r.rep)) or
           (a.charity_id=r.team and a.outcome='declined')))
        and not exists (select from public.prepared_opportunities q where q.charity_id=r.team
          and q.ein=b.ein and (q.for_day > r.day - 30 or (q.rep_id=r.rep and q.passed)))
    ), ranked as (
      select b.*,h.year,h.grants,
        (coalesce(b.contact_priority,0) + case when b.good_fit then 8 else 0 end + case when b.cause then 5 else 0 end
         + case when b.local_match then 4 else 0 end + case when h.grants > 0 then 2 else 0 end
         + case when b.mine then 3 else 0 end
         + case when exists (select from public.customer_contacts cc where cc.customer_id=b.sponsor
           and cc.charity_id=r.team and nullif(trim(cc.email),'') is not null) then 4 else 0 end) as points
      from pool b left join lateral (
        select d.year,d.grants from public.daf_history d where b.is_daf_sponsor and d.ein=b.ein
          and d.year <= extract(year from r.day) order by d.year desc limit 1
      ) h on true
      where b.good_fit or b.local_match or b.cause or h.grants>0
    ), free as (
      select slot_no, row_number() over(order by slot_no) as position
      from generate_series(1,5) slot_no
      where not exists (select from public.prepared_opportunities q
        where (q.charity_id,q.rep_id,q.for_day,q.slot)=(r.team,r.rep,r.day,slot_no))
    ), picks as (
      select *, md5(ein || r.rep::text || to_char(r.day,'YYYYMMDD')) as tie
      from ranked order by points desc, tie limit 5
    )
    insert into public.prepared_opportunities
      (charity_id,rep_id,for_day,slot,ein,name,city,state,category,tax_period,assets,is_daf,grants,grant_year,
       region_match,category_match,team_fit,subject,body)
    select r.team,r.rep,r.day,slot_no,ein,name,city,state,ntee_major,
      tax_period,assets,is_daf_sponsor,grants,year,local_match,cause,good_fit,
      regexp_replace(r.charity || ' and ' || name,'[[:cntrl:]]',' ','g'),
      case when r.rep_name is null then 'I’m writing on behalf of ' || r.charity
           else 'I’m ' || r.rep_name || ' with ' || r.charity end || '.' ||
      case when r.mission is not null then ' ' || r.mission else '' end || E'\n\n' ||
      case when is_daf_sponsor and grants>0 then
        'I saw that ' || name || ' reported grants through its donor-advised funds in ' || year ||
        '. How do you introduce local nonprofits to interested donors?'
      when is_daf_sponsor then
        'I’m reaching out to ' || name || ' to learn how a nonprofit can share its work with your donor-advised fund team.'
      when cause and focus_area is not null then
        'I found ' || name || ' while researching foundations focused on ' || focus_area ||
        case when local_match then ' in ' || concat_ws(', ',nullif(city,''),state) else '' end ||
        '. Which projects are you most interested in hearing about this year?'
      when local_match then
        'I came across ' || name || ' while looking for foundations in ' || concat_ws(', ',nullif(city,''),state) ||
        '. Could you tell me which community projects you’re considering this year?'
      else 'I’m interested in learning how ' || name || ' evaluates potential nonprofit partners. What are your current priorities?' end ||
      E'\n\n' || case r.ask when 'call' then 'Would you have 15 minutes for a conversation next week?'
        when 'summary' then 'May I send a short overview of our work?'
        else 'If someone else handles these inquiries, would you point me their way?' end
    from (select picks.*,row_number() over(order by points desc,tie) as position from picks) chosen
    join free using(position);
    get diagnostics added = row_count;
    total := total + added;
    insert into private.prepared_days values (r.team,r.rep,r.day);
  end loop;
  return total;
end $$;
revoke all on function private.prepare_mornings(timestamptz) from public,anon,authenticated,service_role;

notify pgrst, 'reload schema';
commit;
