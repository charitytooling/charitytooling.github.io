-- #36. Daily research based on the same IRS and DAF records as Search.
-- Only pg_cron (running as the migration owner) writes recommendations.
begin;
set local lock_timeout = '5s';
create table public.prepared_preferences (
  charity_id uuid not null,
  rep_id uuid not null,
  region text check (region ~ '^[A-Z]{2}$'),
  category text check (category ~ '^[A-Y]$'),
  ask text not null default 'intro' check (ask in ('intro','call','summary')),
  primary key (charity_id, rep_id),
  foreign key (charity_id,rep_id) references public.charity_members(charity_id,user_id) on delete cascade
);

create table public.prepared_opportunities (
  charity_id uuid not null,
  rep_id uuid not null,
  for_day date not null,
  slot smallint not null check (slot between 1 and 5),
  ein text not null,
  name text not null,
  city text, state text, category text, tax_period text, assets bigint,
  is_daf boolean not null, grants numeric, grant_year integer,
  region_match boolean not null, category_match boolean not null, team_fit boolean not null,
  subject text not null, body text not null,
  passed boolean not null default false,
  primary key (charity_id,rep_id,for_day,slot),
  unique (charity_id,for_day,ein),
  foreign key (charity_id,rep_id) references public.charity_members(charity_id,user_id) on delete cascade
);
create index prepared_recent on public.prepared_opportunities(charity_id,ein,for_day);

-- Record even an empty morning so a small pool is never rescanned on every tick.
create table private.prepared_days (
  charity_id uuid not null, rep_id uuid not null, for_day date not null,
  primary key (charity_id,rep_id,for_day),
  foreign key (charity_id,rep_id) references public.charity_members(charity_id,user_id) on delete cascade
);
alter table private.prepared_days enable row level security;
alter table public.prepared_opportunities enable row level security;
alter table public.prepared_preferences enable row level security;
revoke all on private.prepared_days, public.prepared_opportunities, public.prepared_preferences from public, anon, authenticated;
grant select, update(passed) on public.prepared_opportunities to authenticated;
grant select, insert, update(region,category,ask,rep_id,charity_id) on public.prepared_preferences to authenticated;

create function private.prepared_member(team uuid, rep uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
  select rep = auth.uid() and exists (
    select from public.charity_members m join public.profiles p on p.id=m.user_id
    where m.charity_id=team and m.user_id=rep and m.accepted_at is not null
      and m.deactivated_at is null and p.suspended_at is null and not p.is_test
  );
$$;
revoke all on function private.prepared_member(uuid,uuid) from public, anon;
grant execute on function private.prepared_member(uuid,uuid) to authenticated;
create policy prepared_reader on public.prepared_opportunities for select to authenticated
  using (private.prepared_member(charity_id,rep_id));
create policy prepared_decision on public.prepared_opportunities for update to authenticated
  using (private.prepared_member(charity_id,rep_id)) with check (private.prepared_member(charity_id,rep_id));
create policy prepared_owner on public.prepared_preferences for all to authenticated
  using (private.prepared_member(charity_id,rep_id)) with check (private.prepared_member(charity_id,rep_id));

-- A fresh review is required after contact activity. Never use a private message,
-- contact note, free-form research excerpt or an unreviewed finding as draft copy.
create function private.prepare_mornings(as_of timestamptz default now())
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
        c.last_contacted_at, c.archived_at, count(*) over (partition by private.norm_ein(c.ein)) as copies
      from public.customers c
      where c.charity_id=r.team and c.ein is not null
    ), pool as (
      select b.ein,b.name,b.city,b.state,b.ntee_major,b.tax_period,b.assets,b.is_daf_sponsor,
        coalesce(b.state=r.region,false) as local_match, coalesce(b.ntee_major=r.category,false) as cause,
        coalesce(c.fit='fit',false) as good_fit, c.id as sponsor, c.created_by=r.rep as mine,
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
        (case when b.good_fit then 8 else 0 end + case when b.cause then 5 else 0 end
         + case when b.local_match then 4 else 0 end + case when h.grants > 0 then 2 else 0 end
         + case when b.mine then 3 else 0 end
         + case when exists (select from public.customer_contacts cc where cc.customer_id=b.sponsor
           and cc.charity_id=r.team and nullif(trim(cc.email),'') is not null) then 4 else 0 end) as points
      from pool b left join lateral (
        select d.year,d.grants from public.daf_history d where b.is_daf_sponsor and d.ein=b.ein
          and d.year <= extract(year from r.day) order by d.year desc limit 1
      ) h on true
      where b.good_fit or b.local_match or b.cause or h.grants>0
    ), picks as (
      select *, md5(ein || r.rep::text || to_char(r.day,'YYYYMMDD')) as tie
      from ranked order by points desc, tie limit 5
    )
    insert into public.prepared_opportunities
      (charity_id,rep_id,for_day,slot,ein,name,city,state,category,tax_period,assets,is_daf,grants,grant_year,
       region_match,category_match,team_fit,subject,body)
    select r.team,r.rep,r.day,row_number() over(order by points desc,tie),ein,name,city,state,ntee_major,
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
    from picks;
    get diagnostics added = row_count;
    total := total + added;
    insert into private.prepared_days values (r.team,r.rep,r.day);
  end loop;
  return total;
end $$;
revoke all on function private.prepare_mornings(timestamptz) from public,anon,authenticated,service_role;

select cron.schedule('charity-prepared-for-you','*/15 * * * *','select private.prepare_mornings()');
notify pgrst, 'reload schema';
commit;
