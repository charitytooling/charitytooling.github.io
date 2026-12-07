-- Calls from the app (to-do card #7, step 1).
--
-- The Call button rings the rep's own phone and then connects the sponsor
-- from the charity's number. Twilio carries the call, records it and writes
-- the transcript. The app files what Twilio sends back.
--
--   public.phone_lines   a charity's phone number, and which Twilio account
--                        holds it. One live line per charity.
--   public.rep_phones    the phone a rep answers on, proved once with a code
--                        that a call reads out to it.
--   public.calls         one row per call. Each message from Twilio fills in
--                        more of the same row.
--   bucket call-recordings   the audio, private, <charity_id>/<call_id>.mp3
--
-- Who reads what
--   A member reads their own charity's line and calls, the same people who
--   read the sponsor's notes. A rep reads their own phone and nobody else's.
--   Twilio's own ids, and the code a rep is proving a phone with, are not
--   granted to anyone signed in: only the functions read them.
--
-- Who writes
--   Only the functions phone-call and phone-webhook, as the service role.
--   Nobody signed in can insert, change or delete a row here.
--
-- How a line is added
--   By hand, in the SQL editor, by the owner: see the card. There is no
--   screen for it yet.
--
-- What is kept, and for how long
--   The transcript stays on the call's row. The audio is deleted a year after
--   the call, by a daily job at the bottom of this file.
--
-- Until this has run, the app shows what it did before: the Call button opens
-- the rep's own dialer.
--
-- Safe to run twice.

set lock_timeout = '5s';

-- =============================================================================
-- phone_lines
-- =============================================================================

create table if not exists public.phone_lines (
  id uuid primary key default gen_random_uuid(),
  charity_id uuid not null references public.charities(id) on delete cascade,
  -- The number as Twilio writes it: a plus, the country code, the digits.
  phone_number text not null,
  -- The Twilio account that holds the number: the charity's sub-account, or
  -- the main account when the number was bought there.
  twilio_account_sid text not null,
  twilio_number_sid text,
  -- Twilio's transcription settings for this account, made by phone-webhook
  -- the first time a recording is transcribed.
  twilio_transcription_config text,
  -- What the line says to the sponsor before the call connects. Null means
  -- the wording built into the function.
  recording_notice text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint phone_lines_number_shape check (phone_number ~ '^\+[1-9][0-9]{7,14}$'),
  constraint phone_lines_account_shape check (twilio_account_sid ~ '^AC[0-9a-fA-F]{32}$'),
  constraint phone_lines_number_sid_shape check (twilio_number_sid is null or twilio_number_sid ~ '^PN[0-9a-fA-F]{32}$'),
  constraint phone_lines_notice_len check (recording_notice is null or length(btrim(recording_notice)) between 1 and 300)
);

comment on table public.phone_lines is
  'Card #7. A charity''s phone number at Twilio. One live line per charity.';

create unique index if not exists phone_lines_one_live_per_charity
  on public.phone_lines (charity_id)
  where active;
create unique index if not exists phone_lines_live_number
  on public.phone_lines (phone_number)
  where active;

alter table public.phone_lines enable row level security;

drop policy if exists "members read phone lines" on public.phone_lines;
create policy "members read phone lines"
  on public.phone_lines for select
  using (private.is_member_of(charity_id));

revoke all on public.phone_lines from anon, authenticated;
grant select (id, charity_id, phone_number, recording_notice, active, created_at)
  on public.phone_lines to authenticated;

-- =============================================================================
-- rep_phones
-- =============================================================================

create table if not exists public.rep_phones (
  user_id uuid primary key references auth.users(id) on delete cascade,
  phone_number text not null,
  -- Null until the rep has typed the code back.
  verified_at timestamptz,
  -- The code being proved: its hash, never the code.
  code_hash text,
  code_expires_at timestamptz,
  code_attempts integer not null default 0,
  -- How often a code was asked for, so a phone cannot be rung without end.
  code_sent_at timestamptz,
  code_sends_day date,
  code_sends_count integer not null default 0,
  updated_at timestamptz not null default now(),
  constraint rep_phones_number_shape check (phone_number ~ '^\+1[2-9][0-9]{9}$')
);

comment on table public.rep_phones is
  'Card #7. The phone a rep answers on. A US number, proved with a code read out by a call.';

alter table public.rep_phones enable row level security;

drop policy if exists "a rep reads their own phone" on public.rep_phones;
create policy "a rep reads their own phone"
  on public.rep_phones for select
  using (user_id = (select auth.uid()));

revoke all on public.rep_phones from anon, authenticated;
grant select (user_id, phone_number, verified_at, updated_at)
  on public.rep_phones to authenticated;

-- =============================================================================
-- calls
-- =============================================================================

create table if not exists public.calls (
  id uuid primary key default gen_random_uuid(),
  charity_id uuid not null references public.charities(id) on delete cascade,
  line_id uuid references public.phone_lines(id) on delete set null,
  -- Null only for a call nobody has filed yet (calls coming in, step 2).
  customer_id uuid references public.customers(id) on delete cascade,
  contact_id uuid references public.customer_contacts(id) on delete set null,
  -- Null only if the rep's account has been deleted.
  rep_id uuid references auth.users(id) on delete set null,
  direction text not null default 'outbound',
  -- starting      the row is made and Twilio is being asked
  -- ringing_rep   the rep's own phone is ringing
  -- rep_answered  the rep picked up and is asked to press 1
  -- dialing       the sponsor's phone is ringing
  -- answered      the sponsor's side picked up and heard the notice
  -- completed     an answered call that has ended
  -- no_answer, busy, failed   the sponsor's side, when it was never answered
  -- rep_missed    the rep did not pick up, or did not press 1
  -- canceled      the rep hung up before the sponsor's phone was answered
  status text not null default 'starting',
  -- The other party's number, as dialled.
  other_number text,
  started_at timestamptz not null default now(),
  answered_at timestamptz,
  ended_at timestamptz,
  -- How long the two sides talked.
  duration_seconds integer,
  -- When the line played the recording notice to the other party.
  notice_played_at timestamptz,
  -- pending, stored, failed, none, expired (deleted after a year)
  recording_status text,
  recording_path text,
  recording_seconds integer,
  -- pending, ready, failed, none
  transcript_status text,
  -- [{ "who": "rep" | "other", "at": seconds, "text": "..." }]
  transcript jsonb,
  -- Three lines, written later. Not filled in by step 1.
  summary text,
  -- The call note in History that stands for this call.
  note_id uuid references public.notes(id) on delete set null,
  -- Set once, by whichever message from Twilio writes the note, so two
  -- messages arriving together write one note and not two.
  noted_at timestamptz,
  -- Twilio's own ids. Not granted to anyone signed in.
  twilio_account_sid text,
  twilio_call_sid text,
  twilio_dial_sid text,
  -- Set while Twilio still holds its own copy of the audio. Emptied when
  -- that copy is deleted, once ours is stored and the transcript is in.
  twilio_recording_sid text,
  twilio_transcript_sid text,
  last_error text,
  created_at timestamptz not null default now(),
  constraint calls_direction check (direction in ('outbound', 'inbound')),
  constraint calls_status check (status in (
    'starting', 'ringing_rep', 'rep_answered', 'dialing', 'answered',
    'completed', 'no_answer', 'busy', 'failed', 'rep_missed', 'canceled'
  )),
  constraint calls_recording_status check (
    recording_status is null or recording_status in ('pending', 'stored', 'failed', 'none', 'expired')
  ),
  constraint calls_transcript_status check (
    transcript_status is null or transcript_status in ('pending', 'ready', 'failed', 'none')
  )
);

comment on table public.calls is
  'Card #7. One call placed or taken through a charity''s line. Written only by the phone functions.';

create index if not exists calls_customer_idx on public.calls (customer_id, started_at desc);
create index if not exists calls_charity_idx on public.calls (charity_id, started_at desc);
create index if not exists calls_rep_live_idx on public.calls (rep_id, started_at desc)
  where ended_at is null;
create index if not exists calls_note_idx on public.calls (note_id) where note_id is not null;
create unique index if not exists calls_twilio_call_sid on public.calls (twilio_call_sid)
  where twilio_call_sid is not null;
create index if not exists calls_audio_kept_idx on public.calls (started_at)
  where recording_path is not null;
create index if not exists calls_twilio_recording_sid on public.calls (twilio_recording_sid)
  where twilio_recording_sid is not null;

alter table public.calls enable row level security;

drop policy if exists "members read calls" on public.calls;
create policy "members read calls"
  on public.calls for select
  using (private.is_member_of(charity_id));

revoke all on public.calls from anon, authenticated;
grant select (
    id, charity_id, line_id, customer_id, contact_id, rep_id, direction, status,
    other_number, started_at, answered_at, ended_at, duration_seconds,
    notice_played_at, recording_status, recording_path, recording_seconds,
    transcript_status, transcript, summary, note_id, created_at
  )
  on public.calls to authenticated;

-- =============================================================================
-- The audio. Private. Only the functions add or remove a file.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit)
values ('call-recordings', 'call-recordings', false, 104857600)
on conflict (id) do nothing;

drop policy if exists "members read call recordings" on storage.objects;
create policy "members read call recordings"
  on storage.objects for select
  using (
    bucket_id = 'call-recordings'
    and private.is_member_of((storage.foldername(name))[1]::uuid)
  );

-- =============================================================================
-- The audio is kept for a year. Once a day the phone-call function is asked
-- to delete what is older. Same road as the digests: pg_cron posts with the
-- service-role key kept in Vault. Skipped on a database without pg_cron.
-- =============================================================================

do $do$
declare
  jid bigint;
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron')
     or not exists (select 1 from pg_extension where extname = 'pg_net')
     or not exists (select 1 from pg_namespace where nspname = 'vault') then
    raise notice 'pg_cron, pg_net or vault is not here; the yearly audio sweep is not scheduled';
    return;
  end if;

  execute $fn$
    create or replace function private.invoke_phone_sweep()
    returns void
    language plpgsql
    security definer
    set search_path = public, vault, pg_temp
    as $body$
    declare
      url text := 'https://cjwybuhogxyayjnuxpem.supabase.co/functions/v1/phone-call';
      key text;
    begin
      select decrypted_secret into key
      from vault.decrypted_secrets
      where name = 'cron_service_role_key'
      limit 1;

      if key is null or key = '' then
        raise notice 'cron_service_role_key not in vault; skipping';
        return;
      end if;

      perform net.http_post(
        url := url,
        headers := jsonb_build_object(
          'Authorization', 'Bearer ' || key,
          'Content-Type', 'application/json'
        ),
        body := jsonb_build_object('action', 'sweep', 'source', 'pg_cron')
      );
    end $body$;
  $fn$;

  select jobid into jid from cron.job where jobname = 'charitytooling-phone-audio-sweep';
  if jid is not null then
    perform cron.unschedule(jid);
  end if;

  perform cron.schedule(
    'charitytooling-phone-audio-sweep',
    '17 9 * * *',
    'select private.invoke_phone_sweep();'
  );
end $do$;

notify pgrst, 'reload schema';
