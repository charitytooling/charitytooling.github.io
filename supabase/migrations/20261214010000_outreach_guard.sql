-- Apply before deploying send-email and phone-text. No message or address here.
set lock_timeout = '5s';

create table if not exists public.outreach_claims (
  charity_id uuid not null references public.charities(id) on delete cascade,
  fingerprint text not null check (fingerprint ~ '^[0-9a-f]{64}$'),
  attempt_id uuid not null,
  claimed_at timestamptz not null default statement_timestamp(),
  primary key (charity_id, fingerprint)
);
create index if not exists outreach_claims_age on public.outreach_claims (claimed_at);
alter table public.outreach_claims enable row level security;
revoke all on public.outreach_claims from public, anon, authenticated;
grant select, insert, update, delete on public.outreach_claims to service_role;

-- The unique index arbitrates simultaneous attempts, including reuse after
-- expiry. The RPC commits before provider I/O. A replay never extends the wait.
create or replace function public.claim_outreach(p_charity_id uuid, p_fingerprint text, p_attempt_id uuid)
returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare
  cutoff timestamptz := statement_timestamp() - interval '60 seconds';
begin
  insert into public.outreach_claims as previous (charity_id, fingerprint, attempt_id)
  values (p_charity_id, p_fingerprint, p_attempt_id)
  on conflict (charity_id, fingerprint) do update
    set attempt_id = excluded.attempt_id, claimed_at = excluded.claimed_at
    where previous.claimed_at <= cutoff;
  if not found then return false; end if;

  -- Bound housekeeping per successful send. No scheduler or time buckets.
  delete from public.outreach_claims
  where (charity_id, fingerprint) in (
    select charity_id, fingerprint from public.outreach_claims
    where claimed_at <= cutoff order by claimed_at limit 32 for update skip locked
  );
  return true;
end;
$$;
revoke all on function public.claim_outreach(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.claim_outreach(uuid, text, uuid) to service_role;
