-- Research backfill: two general phone numbers per sponsor, and a holding
-- area for facts found by the research scripts until a rep reviews them.
--
-- Applied to the shared project on 2026-12-04 as migration `research_findings`
-- (version 20261204203402). It was applied on its own; do NOT run
-- `supabase db push`: the repo's migration history does not match the shared
-- project.
--
-- What it adds
--   customers.filing_phone   the phone number on the sponsor's Form 990
--   customers.website_phone  the main number shown on the sponsor's own site
--   research_runs            one row per load of findings
--   research_findings        one suggested fact per row, waiting for review
--
-- Who can do what
--   Members of a charity read that charity's findings and set a finding's
--   status (accept, edit, reject). Only the service role inserts or deletes
--   findings, so nothing a script finds reaches a customer record without a
--   rep accepting it in the app.

-- -----------------------------------------------------------------------------
-- Two phone numbers on the sponsor
-- -----------------------------------------------------------------------------

alter table public.customers
  add column filing_phone  text,
  add column website_phone text;

comment on column public.customers.filing_phone is
  'General phone number stated on the organization''s latest Form 990.';
comment on column public.customers.website_phone is
  'Main phone number shown on the organization''s own website.';

-- Neither column counts toward completeness_score: the ten scored fields in
-- private.compute_completeness are unchanged.

-- -----------------------------------------------------------------------------
-- research_runs
-- -----------------------------------------------------------------------------

create table public.research_runs (
  id         uuid primary key default gen_random_uuid(),
  charity_id uuid not null references public.charities(id) on delete cascade,
  label      text not null,
  note       text,
  created_at timestamptz not null default now()
);

alter table public.research_runs enable row level security;

create index research_runs_charity_idx
  on public.research_runs (charity_id, created_at desc);

-- -----------------------------------------------------------------------------
-- research_findings
-- -----------------------------------------------------------------------------

create table public.research_findings (
  id             uuid primary key default gen_random_uuid(),
  run_id         uuid references public.research_runs(id) on delete set null,
  customer_id    uuid not null references public.customers(id) on delete cascade,
  -- Denormalized so RLS can gate on charity_id without joining to customers.
  -- Always copied from the customer by the trigger below.
  charity_id     uuid not null references public.charities(id) on delete cascade,
  -- Which part of the record the finding is about.
  --   website, filing_phone, website_phone: proposed_value is {"value": text}
  --   contact: {"name", "title", "email", "phone", "role", "background"}
  --   fit:     {"suggestion": keep|archive|unsure, "scope", "restriction", "note"}
  field          text not null
                 check (field in ('website', 'filing_phone', 'website_phone', 'contact', 'fit')),
  proposed_value jsonb not null,
  -- Lets the loader run twice without proposing the same value again, and
  -- keeps a value a rep already rejected from coming back.
  value_key      text generated always as (md5(proposed_value::text)) stored,
  -- Where it came from: the public Form 990, the sponsor's own site, or a
  -- web search.
  source_kind    text not null check (source_kind in ('filing', 'website', 'web_search')),
  source_url     text,
  evidence       text,
  confidence     text check (confidence in ('high', 'medium', 'low')),
  fetched_at     timestamptz,
  model          text,
  status         text not null default 'pending'
                 check (status in ('pending', 'accepted', 'edited', 'rejected', 'superseded')),
  reviewed_by    uuid references auth.users(id) on delete set null,
  reviewed_at    timestamptz,
  -- What was actually written to the record when the rep accepted or edited.
  applied_value  jsonb,
  created_at     timestamptz not null default now(),
  unique (customer_id, field, value_key)
);

alter table public.research_findings enable row level security;

create index research_findings_pending_idx
  on public.research_findings (customer_id)
  where status = 'pending';

create index research_findings_charity_status_idx
  on public.research_findings (charity_id, status);

-- charity_id always follows the customer, whatever the insert says.
create or replace function private.set_finding_charity_id()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select c.charity_id into new.charity_id
  from public.customers c
  where c.id = new.customer_id;
  return new;
end $$;

create trigger research_findings_set_charity
  before insert on public.research_findings
  for each row execute function private.set_finding_charity_id();

-- Record who reviewed a finding and when, on the server, so the app cannot
-- claim a review for someone else.
create or replace function private.stamp_finding_review()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'pending' then
      new.reviewed_by := null;
      new.reviewed_at := null;
      new.applied_value := null;
    else
      new.reviewed_by := coalesce(auth.uid(), new.reviewed_by);
      new.reviewed_at := now();
    end if;
  end if;
  return new;
end $$;

create trigger research_findings_stamp_review
  before update on public.research_findings
  for each row execute function private.stamp_finding_review();

-- -----------------------------------------------------------------------------
-- Privileges and RLS
-- -----------------------------------------------------------------------------

-- Supabase grants every privilege on new public tables to anon and
-- authenticated. Take those back and hand out only what the app needs, so a
-- signed-in member can change a finding's status and nothing else about it.
revoke all on public.research_runs     from anon, authenticated;
revoke all on public.research_findings from anon, authenticated;

grant select on public.research_runs     to authenticated;
grant select on public.research_findings to authenticated;
grant update (status, applied_value) on public.research_findings to authenticated;

create policy "members read research_runs"
  on public.research_runs for select
  using (private.is_member_of(charity_id));

create policy "members read research_findings"
  on public.research_findings for select
  using (private.is_member_of(charity_id));

create policy "members review research_findings"
  on public.research_findings for update
  using (private.is_member_of(charity_id))
  with check (
    private.is_member_of(charity_id)
    and status in ('pending', 'accepted', 'edited', 'rejected')
  );

-- No insert or delete policy: only the service role (the loader script)
-- writes findings.
