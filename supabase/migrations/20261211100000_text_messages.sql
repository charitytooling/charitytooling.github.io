-- Card #7, step 5: text messages on a charity's line.
--
-- Run it in the Supabase SQL editor, pasted whole. Never `supabase db push`.
-- It is safe to run twice. It adds one column, two tables and three
-- functions. It deletes no row and drops no column or table.
--
-- The SQL editor will say "Potential issue detected": the two
-- `drop policy if exists` lines, each followed at once by the policy it
-- makes again. That is what makes the file safe to run twice.
--
-- Until a line's `texts_enabled` is turned on, nothing here is used: the
-- phone-text function refuses every send and the site shows no Text button.
--
--   phone_lines.texts_enabled   the switch, off to start. A super admin turns
--                               it with set_line_texts(), from the Phone line
--                               card, once Twilio lets the number text.
--   public.text_messages        one row per text, sent or received. Each
--                               delivery report from Twilio fills in more of
--                               the same row.
--   public.text_numbers         one row per charity and phone number: that
--                               the person agreed to be texted (ticked by a
--                               rep), and whether they have since said STOP.
--   file_text(), set_text_aside()   the two things a member may do to a text
--                               that came in from a number no sponsor has.
--
-- Who reads what
--   A member reads their own charity's texts and numbers, the same people
--   who read the sponsor's notes and calls. Twilio's own ids and its raw
--   refusal are not granted to anyone signed in: only the functions read
--   them.
--
-- Who writes
--   Only the functions phone-text and text-webhook, as the service role, and
--   the three functions below. Nobody signed in can insert, change or delete
--   a row here.
--
-- What is kept, and for how long
--   A text's words stay on its row for as long as the sponsor's record does,
--   as a call's transcript does. A picture sent to the line is counted and
--   not kept.

set lock_timeout = '5s';

-- =============================================================================
-- The switch
-- =============================================================================

alter table public.phone_lines
  add column if not exists texts_enabled boolean not null default false;

comment on column public.phone_lines.texts_enabled is
  'Card #7. This line may send text messages from the app. Off to start; turned by a super admin with set_line_texts.';

grant select (texts_enabled) on public.phone_lines to authenticated;

-- =============================================================================
-- text_messages
-- =============================================================================

create table if not exists public.text_messages (
  id uuid primary key default gen_random_uuid(),
  charity_id uuid not null references public.charities(id) on delete cascade,
  line_id uuid references public.phone_lines(id) on delete set null,
  -- Null only for a text that came in from a number no one sponsor has, until
  -- a member files it.
  customer_id uuid references public.customers(id) on delete cascade,
  contact_id uuid references public.customer_contacts(id) on delete set null,
  -- Who sent it. Null for a text that came in, or if the account is deleted.
  rep_id uuid references auth.users(id) on delete set null,
  direction text not null,
  -- starting     the row is made and Twilio is being asked
  -- queued       Twilio took it
  -- sending      Twilio is handing it to the carrier
  -- sent         the carrier took it
  -- delivered    the carrier says it reached the phone
  -- undelivered  the carrier says it did not
  -- failed       Twilio or the carrier refused it
  -- refused      the app refused it before asking Twilio (see refused_for)
  -- received     a text that came in
  status text not null default 'starting',
  -- The other party's number: a plus, the country code, the digits.
  other_number text,
  body text not null default '',
  -- How many texts the carrier counts it as.
  segments integer,
  -- Pictures and files that came with a text coming in. Counted, not kept.
  media_count integer not null default 0,
  -- For a text coming in that was one of the words the carriers reserve.
  keyword text,
  -- Twilio's error number for a text that failed or was not delivered.
  error_code integer,
  -- Why the app refused a send: 'opted-out'.
  refused_for text,
  sent_at timestamptz,
  delivered_at timestamptz,
  -- When the status last moved.
  status_at timestamptz not null default now(),
  -- A member said which sponsor an unmatched text was from, or that it was
  -- not from a sponsor.
  filed_at timestamptz,
  filed_by uuid references auth.users(id) on delete set null,
  set_aside_at timestamptz,
  set_aside_by uuid references auth.users(id) on delete set null,
  -- Twilio's own ids and its raw refusal. Not granted to anyone signed in.
  twilio_account_sid text,
  twilio_message_sid text,
  last_error text,
  created_at timestamptz not null default now(),
  constraint text_messages_direction check (direction in ('outbound', 'inbound')),
  constraint text_messages_status check (status in (
    'starting', 'queued', 'sending', 'sent', 'delivered', 'undelivered',
    'failed', 'refused', 'received'
  )),
  constraint text_messages_keyword check (keyword is null or keyword in ('stop', 'start', 'help')),
  constraint text_messages_body_len check (length(body) <= 1600)
);

comment on table public.text_messages is
  'Card #7. One text message sent or received through a charity''s line. Written only by the phone functions.';

create index if not exists text_messages_customer_idx on public.text_messages (customer_id, created_at desc);
create index if not exists text_messages_charity_idx on public.text_messages (charity_id, created_at desc);
create index if not exists text_messages_number_idx on public.text_messages (charity_id, other_number, created_at desc);
create unique index if not exists text_messages_twilio_sid on public.text_messages (twilio_message_sid)
  where twilio_message_sid is not null;
create index if not exists text_messages_unfiled_idx on public.text_messages (charity_id, created_at desc)
  where customer_id is null;

alter table public.text_messages enable row level security;

drop policy if exists "members read text messages" on public.text_messages;
create policy "members read text messages"
  on public.text_messages for select
  using (private.is_member_of(charity_id));

revoke all on public.text_messages from anon, authenticated;
grant select (
    id, charity_id, line_id, customer_id, contact_id, rep_id, direction, status,
    other_number, body, segments, media_count, keyword, error_code, refused_for,
    sent_at, delivered_at, status_at, filed_at, filed_by, set_aside_at,
    set_aside_by, created_at
  )
  on public.text_messages to authenticated;

-- =============================================================================
-- text_numbers
-- =============================================================================

create table if not exists public.text_numbers (
  charity_id uuid not null references public.charities(id) on delete cascade,
  phone_number text not null,
  -- A rep ticked "this person agreed to get texts from us".
  agreed_at timestamptz,
  agreed_by uuid references auth.users(id) on delete set null,
  -- The person texted STOP (or Twilio said they had). Emptied by START.
  opted_out_at timestamptz,
  opted_in_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (charity_id, phone_number),
  constraint text_numbers_number_shape check (phone_number ~ '^\+[1-9][0-9]{7,14}$')
);

comment on table public.text_numbers is
  'Card #7. For one charity and one phone number: that the person agreed to be texted, and whether they have said STOP. Written only by the phone functions.';

alter table public.text_numbers enable row level security;

drop policy if exists "members read text numbers" on public.text_numbers;
create policy "members read text numbers"
  on public.text_numbers for select
  using (private.is_member_of(charity_id));

revoke all on public.text_numbers from anon, authenticated;
grant select (charity_id, phone_number, agreed_at, agreed_by, opted_out_at, opted_in_at, updated_at)
  on public.text_numbers to authenticated;

-- =============================================================================
-- The switch's function. A super admin only: whether a line may text depends
-- on its registration at Twilio, which the owner sees and a charity does not.
-- =============================================================================

create or replace function public.set_line_texts(p_line_id uuid, p_on boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or p_line_id is null or p_on is null or not private.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.phone_lines set texts_enabled = p_on where id = p_line_id;
  if not found then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return p_on;
end $$;

comment on function public.set_line_texts(uuid, boolean) is
  'Card #7. Turns text messages on or off for a phone line. For a super admin.';

revoke execute on function public.set_line_texts(uuid, boolean) from public, anon;
grant execute on function public.set_line_texts(uuid, boolean) to authenticated;

-- =============================================================================
-- Filing a text that matched no one sponsor. Any member of the charity may.
-- Every unfiled text from the same number goes with it, since they are one
-- conversation. Once filed it is that sponsor's.
-- =============================================================================

create or replace function public.file_text(
  p_text_id uuid,
  p_customer_id uuid,
  p_contact_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  its_charity uuid;
  its_direction text;
  its_customer uuid;
  its_number text;
  sponsor_charity uuid;
begin
  if auth.uid() is null or p_text_id is null or p_customer_id is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select t.charity_id, t.direction, t.customer_id, t.other_number
    into its_charity, its_direction, its_customer, its_number
    from public.text_messages t where t.id = p_text_id
    for update;
  if its_charity is null or not private.is_member_of(its_charity) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if its_direction <> 'inbound' or its_customer is not null then
    raise exception 'already-filed' using errcode = 'P0001';
  end if;
  select s.charity_id into sponsor_charity from public.customers s where s.id = p_customer_id;
  if sponsor_charity is null or sponsor_charity <> its_charity then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_contact_id is not null and not exists (
    select 1 from public.customer_contacts p where p.id = p_contact_id and p.customer_id = p_customer_id
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.text_messages
     set customer_id = p_customer_id,
         contact_id = p_contact_id,
         filed_at = now(),
         filed_by = auth.uid(),
         set_aside_at = null,
         set_aside_by = null
   where charity_id = its_charity
     and customer_id is null
     and direction = 'inbound'
     and (id = p_text_id or (its_number is not null and other_number = its_number));
  return p_customer_id;
end $$;

comment on function public.file_text(uuid, uuid, uuid) is
  'Card #7. Files a text that came in from a number no one sponsor has, and the others from that number, under a sponsor of the same charity. For a member of the charity.';

-- Says a text that came in was not from a sponsor, or takes that back. The
-- other unfiled texts from the same number go with it.
create or replace function public.set_text_aside(p_text_id uuid, p_aside boolean default true)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  its_charity uuid;
  its_direction text;
  its_customer uuid;
  its_number text;
begin
  if auth.uid() is null or p_text_id is null or p_aside is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select t.charity_id, t.direction, t.customer_id, t.other_number
    into its_charity, its_direction, its_customer, its_number
    from public.text_messages t where t.id = p_text_id
    for update;
  if its_charity is null or not private.is_member_of(its_charity) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if its_direction <> 'inbound' or its_customer is not null then
    raise exception 'already-filed' using errcode = 'P0001';
  end if;
  update public.text_messages
     set set_aside_at = case when p_aside then now() else null end,
         set_aside_by = case when p_aside then auth.uid() else null end
   where charity_id = its_charity
     and customer_id is null
     and direction = 'inbound'
     and (id = p_text_id or (its_number is not null and other_number = its_number));
  return p_aside;
end $$;

comment on function public.set_text_aside(uuid, boolean) is
  'Card #7. Marks a text that came in, and the others from its number, as not from a sponsor, or unmarks them. For a member of the charity.';

revoke execute on function public.file_text(uuid, uuid, uuid) from public, anon;
grant execute on function public.file_text(uuid, uuid, uuid) to authenticated;
revoke execute on function public.set_text_aside(uuid, boolean) from public, anon;
grant execute on function public.set_text_aside(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
