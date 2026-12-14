-- Keep the live address and its existing expiry in their original columns.
-- Each row belongs to a single rep and charity. The remaining inboxes have
-- independent expiries, no credentials and no message content. The existing
-- service-only grants and RLS on sponsor_mail_choices continue to apply.
begin;
set local lock_timeout = '5s';
alter table public.sponsor_mail_choices
  add column if not exists active_inbox_id uuid not null default gen_random_uuid(),
  add column if not exists inbox_revision uuid not null default gen_random_uuid(),
  add column if not exists other_inboxes jsonb not null default '[]'::jsonb
    check (jsonb_typeof(other_inboxes) = 'array' and
           (address is not null or other_inboxes = '[]'::jsonb));
comment on table public.sponsor_mail_choices is
  'Private Google inboxes per rep and charity. Sponsor mail combines eligible inboxes. Unfiled mail uses the selected address only.';
commit;
