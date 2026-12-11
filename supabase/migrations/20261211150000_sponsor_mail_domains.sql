-- A charity's own list of mail domains for "My email with this sponsor".
--
-- Until now the Workspace domains a rep's mailbox may be on lived only in a
-- function secret (SPONSOR_MAIL_DOMAINS), one list for every charity. This
-- table lets a super admin put a domain on one charity, on that charity's
-- admin page, with no secret to change. The sponsor-mail function reads the
-- secret's list and the charity's list together.
--
-- A domain here only says "ask Google about mailboxes on this domain". The
-- mailbox must still be in a Workspace that has granted the app's service
-- account the read, and the rep must have signed in with Google as that very
-- address: neither fence is loosened by a row here.
--
-- New table only; nothing existing is touched. The function answers as before
-- while this has not been run (the table missing reads as an empty list).
--
-- Read-back, after running:
--   select (select count(*) from public.sponsor_mail_domains) as domains,
--          (select count(*) from pg_policies where schemaname = 'public'
--             and tablename = 'sponsor_mail_domains') as policies;
--   expected: 0, 1

set lock_timeout = '5s';

create table if not exists public.sponsor_mail_domains (
  id uuid primary key default gen_random_uuid(),
  charity_id uuid not null references public.charities(id) on delete cascade,
  -- Lower case, no "@": what comes after it in a rep's address.
  domain text not null check (domain = lower(domain) and domain ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$'),
  added_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint sponsor_mail_domains_once unique (charity_id, domain)
);

comment on table public.sponsor_mail_domains is
  'Mail domains on which a charity''s reps may read their own Google Mail with a sponsor. Read by the charity''s members; written only by the sponsor-mail function, for a super admin.';

alter table public.sponsor_mail_domains enable row level security;

drop policy if exists sponsor_mail_domains_select on public.sponsor_mail_domains;
create policy sponsor_mail_domains_select on public.sponsor_mail_domains
  for select to authenticated
  using (private.is_member_of(charity_id));

revoke all on public.sponsor_mail_domains from public, anon, authenticated;
grant select on public.sponsor_mail_domains to authenticated;
grant all on public.sponsor_mail_domains to service_role;
