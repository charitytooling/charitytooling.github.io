-- Private Google mailbox preferences. No OAuth credentials or message content.
-- Run before deploying sponsor-mail. Safe to reapply.
set lock_timeout = '5s';

create table if not exists public.sponsor_mail_choices (
  user_id uuid not null references auth.users(id) on delete cascade,
  charity_id uuid not null references public.charities(id) on delete cascade,
  address text,
  verified_until timestamptz,
  challenge uuid,
  challenge_until timestamptz,
  primary key (user_id, charity_id),
  check ((address is null) = (verified_until is null)),
  check ((challenge is null) = (challenge_until is null)),
  check (address is null or (address = lower(address) and length(address) between 3 and 320))
);
alter table public.sponsor_mail_choices enable row level security;
revoke all on public.sponsor_mail_choices from public, anon, authenticated;
grant select, insert, update, delete on public.sponsor_mail_choices to service_role;
comment on table public.sponsor_mail_choices is
  'One private Google-verified mailbox per rep and charity. A pending verification leaves the current selection intact. Expiry stops access until renewed or explicitly reset.';
