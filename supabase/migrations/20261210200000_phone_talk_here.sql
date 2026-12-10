-- Talk here: a call spoken through the browser (to-do card #7).
--
-- Call rings the rep's own phone first. Talk here is a second button: the
-- rep talks through the computer's microphone and no phone rings on their
-- side. Twilio's Voice SDK carries the rep's side from the page. The
-- sponsor's side is the same as for Call: the charity's number, the spoken
-- notice, the recording, the transcript, the note in History.
--
--   public.calls.via                 how the rep's side was carried: 'phone'
--                                    (Call) or 'browser' (Talk here).
--   public.phone_lines.talk_enabled  the switch. Talk here shows for a
--                                    charity only when this is true.
--   public.phone_lines.twilio_app_sid  Twilio's own id for the "TwiML App"
--                                    a browser call goes through. Made by the
--                                    phone-call function the first time, and
--                                    kept here. Not granted to anyone signed in.
--
-- How Talk here is switched on for a line, by the owner, after this has run
-- and both phone functions are deployed: see the card. In short, an API key
-- is made in the charity's own Twilio account and set as a function secret,
-- and then:
--
--   update public.phone_lines set talk_enabled = true where id = '<the line's id>';
--
-- Until this has run, and until that switch is on, the app shows what it did
-- before: Call, and no second button.
--
-- Run it before the two functions are deployed with Talk here in them. The
-- other way round is safe too: Call does not read these columns.
--
-- Adds columns and nothing else. Drops nothing. Safe to run twice.

set lock_timeout = '5s';

alter table public.calls
  add column if not exists via text not null default 'phone';

alter table public.phone_lines
  add column if not exists talk_enabled boolean not null default false,
  add column if not exists twilio_app_sid text;

do $do$
begin
  if not exists (select 1 from pg_constraint where conname = 'calls_via' and conrelid = 'public.calls'::regclass) then
    alter table public.calls
      add constraint calls_via check (via in ('phone', 'browser'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'phone_lines_app_sid_shape' and conrelid = 'public.phone_lines'::regclass) then
    alter table public.phone_lines
      add constraint phone_lines_app_sid_shape check (twilio_app_sid is null or twilio_app_sid ~ '^AP[0-9a-fA-F]{32}$');
  end if;
end $do$;

comment on column public.calls.via is
  'Card #7. How the rep''s side of the call was carried: phone (Call) or browser (Talk here).';
comment on column public.phone_lines.talk_enabled is
  'Card #7. Talk here is offered for this line. Set by the owner once the charity''s API key is a function secret.';

-- A member reads the two plain columns. Twilio's id stays with the functions.
grant select (via) on public.calls to authenticated;
grant select (talk_enabled) on public.phone_lines to authenticated;

notify pgrst, 'reload schema';
