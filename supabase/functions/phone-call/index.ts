// phone-call (to-do card #7, step 1)
//
// Body: { action, ... }
//
//   start         { charity_id, customer_id, contact_id? }
//     Rings the caller's own proved phone from the charity's number. When
//     they pick up and press 1, phone-webhook dials the sponsor. Answers
//     { ok: true, call_id }.
//   verify-start  { charity_id, phone }
//     Saves the phone the caller answers on and calls it from the charity's
//     number to read out a six-digit code.
//   verify-check  { code }
//     Proves the phone with that code.
//   forget-phone  {}
//     Removes the caller's saved phone.
//   talk-start    { charity_id, customer_id, contact_id? }
//     Talk here: the caller talks through their browser and no phone rings on
//     their side. Makes the call's row and answers { ok: true, call_id, token }.
//     The page hands the token to Twilio's Voice SDK, which connects, and
//     phone-webhook then dials the sponsor (`step=talk`).
//   talk-token    { call_id }
//     A fresh token for a browser call that is still going.
//   talk-end      { call_id, reason? }
//     The browser never got through to Twilio: close the call's row.
//   sweep         {}
//     Deletes audio older than a year, and any copy Twilio still holds a day
//     after a call. Service role only: pg_cron calls it.
//
// Auth: every action but sweep needs a signed-in member. `start`,
// `talk-start` and `verify-start` need a member of `charity_id`.
//
// Nothing from Twilio's account is ever returned to the caller: not an id,
// not an auth token. A refusal is one word. The one exception is Talk here's
// token, which the browser must hold to talk. It lasts an hour, places calls
// through the charity's line and nothing else, and carries three of Twilio's
// ids inside it (the account, the key and the app) but no secret.

import { handleOptions, json, refusal } from '../_shared/cors.ts';
import { requireCharityMember, requireUser, serviceClient, userClient } from '../_shared/supabase.ts';
import {
  mainAccount,
  sha256Hex,
  talkIdentity,
  talkUrl,
  twilioDelete,
  twilioPost,
  twilioReason,
  usNumber,
  voiceKey,
  voiceToken,
  webhookUrl,
  xml,
  type TwilioAccount,
} from '../_shared/twilio.ts';

type Service = ReturnType<typeof serviceClient>;
type AsCaller = ReturnType<typeof userClient>;

// How long the rep's own phone rings before the call is given up.
const RING_SECONDS = 25;
// A call that never ended on our side stops blocking a new one after this.
const LIVE_WINDOW_MS = 2 * 60 * 60_000;
const SETUP_WINDOW_MS = 3 * 60_000;
// A code: how long it lasts, how many guesses, how often it may be asked for.
const CODE_MINUTES = 10;
const CODE_TRIES = 5;
const CODE_GAP_MS = 60_000;
const CODE_SENDS_A_DAY = 5;
// The audio is kept this long.
const AUDIO_DAYS = 365;
const BUCKET = 'call-recordings';
// How long a browser's token for Talk here lasts. A call may outlast it: the
// page asks for a fresh one shortly before it runs out.
const TALK_TOKEN_SECONDS = 60 * 60;

function sixDigits(): string {
  const buf = new Uint32Array(1);
  let n = 0;
  // Throw away the few values that would make some codes likelier.
  do {
    crypto.getRandomValues(buf);
    n = buf[0];
  } while (n >= 4_294_000_000);
  return String(n % 1_000_000).padStart(6, '0');
}

function isServiceRole(req: Request): boolean {
  // The platform has already checked the token's signature (verify_jwt).
  const auth = req.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
  const parts = auth.split('.');
  if (parts.length !== 3) return false;
  try {
    const padded = parts[1] + '==='.slice((parts[1].length + 3) % 4);
    const payload = JSON.parse(atob(padded.replace(/-/g, '+').replace(/_/g, '/')));
    return payload?.role === 'service_role';
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  const pre = handleOptions(req);
  if (pre) return pre;
  const origin = req.headers.get('origin');
  if (req.method !== 'POST') {
    return json({ error: 'method-not-allowed' }, { status: 405 }, origin);
  }

  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action : '';
    const str = (k: string) => (typeof body[k] === 'string' ? (body[k] as string) : '');

    if (action === 'sweep') {
      if (!isServiceRole(req)) return json({ error: 'forbidden' }, { status: 403 }, origin);
      return json(await sweep(), {}, origin);
    }

    const supabase = userClient(req);

    if (action === 'start') {
      const charityId = str('charity_id');
      const customerId = str('customer_id');
      const contactId = str('contact_id') || null;
      if (!charityId || !customerId) return json({ error: 'missing-fields' }, { status: 400 }, origin);
      const caller = await requireCharityMember(supabase, charityId);

      const main = mainAccount();
      if (!main) return json({ error: 'phone-not-configured' }, { status: 503 }, origin);
      const service = serviceClient();

      const { data: line } = await service
        .from('phone_lines')
        .select('id, phone_number, twilio_account_sid')
        .eq('charity_id', charityId)
        .eq('active', true)
        .maybeSingle();
      if (!line) return json({ error: 'no-line' }, { status: 409 }, origin);

      const { data: mine } = await service
        .from('rep_phones')
        .select('phone_number, verified_at')
        .eq('user_id', caller.id)
        .maybeSingle();
      if (!mine?.verified_at) return json({ error: 'no-rep-phone' }, { status: 409 }, origin);

      const whom = await whomToCall(supabase, charityId, customerId, contactId, origin);
      if (whom instanceof Response) return whom;
      const { contact, other } = whom;
      if (other === mine.phone_number || other === line.phone_number) {
        return json({ error: 'same-number' }, { status: 400 }, origin);
      }

      const live = await callGoing(service, caller.id);
      if (live) {
        return json({ error: 'call-in-progress', call_id: live.id }, { status: 409 }, origin);
      }

      const { data: call, error: insErr } = await service
        .from('calls')
        .insert({
          charity_id: charityId,
          line_id: line.id,
          customer_id: customerId,
          // The person the rep meant, even when the front door is what rings.
          contact_id: contact?.id ?? null,
          rep_id: caller.id,
          direction: 'outbound',
          status: 'starting',
          other_number: other,
          twilio_account_sid: line.twilio_account_sid,
        })
        .select('id')
        .single();
      if (insErr || !call) return json({ error: insErr?.message ?? 'call-not-saved' }, { status: 500 }, origin);

      const placed = await twilioPost(main, line.twilio_account_sid, '/Calls.json', [
        ['To', mine.phone_number],
        ['From', line.phone_number],
        ['Url', webhookUrl('answer', call.id)],
        ['Method', 'POST'],
        ['StatusCallback', webhookUrl('status', call.id)],
        ['StatusCallbackMethod', 'POST'],
        ['StatusCallbackEvent', 'completed'],
        ['Timeout', String(RING_SECONDS)],
      ]);
      if (!placed.ok || typeof placed.data?.sid !== 'string') {
        await service
          .from('calls')
          .update({ status: 'failed', ended_at: new Date().toISOString(), last_error: twilioReason(placed) })
          .eq('id', call.id);
        return json({ error: 'twilio-failed', call_id: call.id }, { status: 502 }, origin);
      }
      await service.from('calls').update({ twilio_call_sid: placed.data.sid }).eq('id', call.id);
      // Twilio may already have told phone-webhook more than this.
      await service.from('calls').update({ status: 'ringing_rep' }).eq('id', call.id).eq('status', 'starting');

      return json({ ok: true, call_id: call.id }, {}, origin);
    }

    if (action === 'talk-start') {
      const charityId = str('charity_id');
      const customerId = str('customer_id');
      const contactId = str('contact_id') || null;
      if (!charityId || !customerId) return json({ error: 'missing-fields' }, { status: 400 }, origin);
      const caller = await requireCharityMember(supabase, charityId);

      const main = mainAccount();
      if (!main) return json({ error: 'phone-not-configured' }, { status: 503 }, origin);
      const service = serviceClient();

      // Refused with an error while the Talk here migration has not run.
      const { data: line, error: lineErr } = await service
        .from('phone_lines')
        .select('id, phone_number, twilio_account_sid, talk_enabled, twilio_app_sid')
        .eq('charity_id', charityId)
        .eq('active', true)
        .maybeSingle();
      if (lineErr) return json({ error: 'talk-not-ready' }, { status: 503 }, origin);
      if (!line) return json({ error: 'no-line' }, { status: 409 }, origin);
      const key = line.talk_enabled ? voiceKey(line.twilio_account_sid) : null;
      if (!key) return json({ error: 'talk-not-ready' }, { status: 409 }, origin);

      const whom = await whomToCall(supabase, charityId, customerId, contactId, origin);
      if (whom instanceof Response) return whom;
      const { contact, other } = whom;
      // The rep's own phone is not in this call, so it may be the one rung.
      if (other === line.phone_number) return json({ error: 'same-number' }, { status: 400 }, origin);

      const live = await callGoing(service, caller.id);
      if (live) {
        return json({ error: 'call-in-progress', call_id: live.id }, { status: 409 }, origin);
      }

      const appSid = line.twilio_app_sid ?? (await makeTalkApp(main, service, line.id, line.twilio_account_sid));
      if (!appSid) return json({ error: 'twilio-failed' }, { status: 502 }, origin);

      const { data: call, error: insErr } = await service
        .from('calls')
        .insert({
          charity_id: charityId,
          line_id: line.id,
          customer_id: customerId,
          contact_id: contact?.id ?? null,
          rep_id: caller.id,
          direction: 'outbound',
          via: 'browser',
          status: 'starting',
          other_number: other,
          twilio_account_sid: line.twilio_account_sid,
        })
        .select('id')
        .single();
      if (insErr || !call) return json({ error: insErr?.message ?? 'call-not-saved' }, { status: 500 }, origin);

      const token = await voiceToken({
        accountSid: line.twilio_account_sid,
        key,
        appSid,
        identity: talkIdentity(caller.id),
        seconds: TALK_TOKEN_SECONDS,
      });
      return json({ ok: true, call_id: call.id, token }, {}, origin);
    }

    if (action === 'talk-token') {
      const caller = await requireUser(supabase);
      const callId = str('call_id');
      if (!callId) return json({ error: 'missing-fields' }, { status: 400 }, origin);
      const service = serviceClient();
      const { data: call } = await service
        .from('calls')
        .select('id, rep_id, via, ended_at, line_id')
        .eq('id', callId)
        .maybeSingle();
      // Only the rep whose call it is, and only while it is going.
      if (!call || call.rep_id !== caller.id || call.via !== 'browser' || call.ended_at || !call.line_id) {
        return json({ error: 'no-call' }, { status: 404 }, origin);
      }
      const { data: line } = await service
        .from('phone_lines')
        .select('twilio_account_sid, talk_enabled, twilio_app_sid')
        .eq('id', call.line_id)
        .maybeSingle();
      const key = line?.talk_enabled ? voiceKey(line.twilio_account_sid) : null;
      if (!line?.twilio_app_sid || !key) return json({ error: 'talk-not-ready' }, { status: 409 }, origin);
      const token = await voiceToken({
        accountSid: line.twilio_account_sid,
        key,
        appSid: line.twilio_app_sid,
        identity: talkIdentity(caller.id),
        seconds: TALK_TOKEN_SECONDS,
      });
      return json({ ok: true, token }, {}, origin);
    }

    if (action === 'talk-end') {
      const caller = await requireUser(supabase);
      const callId = str('call_id');
      if (!callId) return json({ error: 'missing-fields' }, { status: 400 }, origin);
      // Why, as the page tells it: a short word, kept for whoever looks later.
      const reason = str('reason').replace(/[^a-z0-9 -]/gi, '').slice(0, 60) || 'ended';
      // Only a call Twilio never heard of is closed here: nobody was rung, so
      // there is no note to write. Once Twilio has the call, its own messages
      // say how it ended and this does nothing.
      const { data: closed } = await serviceClient()
        .from('calls')
        .update({
          status: reason === 'hung-up' ? 'canceled' : 'failed',
          ended_at: new Date().toISOString(),
          last_error: `browser: ${reason}`,
        })
        .eq('id', callId)
        .eq('rep_id', caller.id)
        .eq('via', 'browser')
        .eq('status', 'starting')
        .is('ended_at', null)
        .select('id');
      return json({ ok: true, closed: (closed ?? []).length > 0 }, {}, origin);
    }

    if (action === 'not-ringing') {
      // The rep says their own phone is not ringing (the owner's first test,
      // 2026-12-10: a phone that silences callers it does not know never
      // rang, and the screen sat out the whole ring). Stop the call now, so
      // it cannot ring late and the next one is free to start.
      const caller = await requireUser(supabase);
      const callId = str('call_id');
      if (!callId) return json({ error: 'missing-fields' }, { status: 400 }, origin);
      const service = serviceClient();
      // Only while the rep's own phone is the one being rung: once they have
      // answered, the phone rings after all and theirs is the way to stop.
      // Closed here first, so Twilio's own word that the call ended finds it
      // closed and the reason stays. Nobody else was rung, so no note.
      const { data: closed } = await service
        .from('calls')
        .update({ status: 'rep_missed', ended_at: new Date().toISOString(), last_error: 'rep: phone not ringing' })
        .eq('id', callId)
        .eq('rep_id', caller.id)
        .eq('via', 'phone')
        .in('status', ['starting', 'ringing_rep'])
        .is('ended_at', null)
        .select('id, twilio_call_sid, twilio_account_sid');
      const call = (closed ?? [])[0] as
        | { id: string; twilio_call_sid: string | null; twilio_account_sid: string | null }
        | undefined;
      if (!call) return json({ ok: true, stopped: false }, {}, origin);

      const main = mainAccount();
      if (main && call.twilio_call_sid && call.twilio_account_sid) {
        const path = `/Calls/${call.twilio_call_sid}.json`;
        // A call still ringing is canceled. One answered in the same moment
        // cannot be, and is hung up.
        const canceled = await twilioPost(main, call.twilio_account_sid, path, [['Status', 'canceled']]);
        if (!canceled.ok) await twilioPost(main, call.twilio_account_sid, path, [['Status', 'completed']]);
      }
      return json({ ok: true, stopped: true }, {}, origin);
    }

    if (action === 'verify-start') {
      const charityId = str('charity_id');
      if (!charityId) return json({ error: 'missing-fields' }, { status: 400 }, origin);
      const caller = await requireCharityMember(supabase, charityId);
      const number = usNumber(str('phone'));
      if (!number) return json({ error: 'not-us-number' }, { status: 400 }, origin);

      const main = mainAccount();
      if (!main) return json({ error: 'phone-not-configured' }, { status: 503 }, origin);
      const service = serviceClient();

      // The code is read out by a call from the charity's own number.
      const { data: line } = await service
        .from('phone_lines')
        .select('phone_number, twilio_account_sid')
        .eq('charity_id', charityId)
        .eq('active', true)
        .maybeSingle();
      if (!line) return json({ error: 'no-line' }, { status: 409 }, origin);
      if (number === line.phone_number) return json({ error: 'same-number' }, { status: 400 }, origin);

      const { data: had } = await service
        .from('rep_phones')
        .select('phone_number, verified_at, code_sent_at, code_sends_day, code_sends_count')
        .eq('user_id', caller.id)
        .maybeSingle();
      const now = new Date();
      const today = now.toISOString().slice(0, 10);
      if (had?.code_sent_at && now.getTime() - new Date(had.code_sent_at).getTime() < CODE_GAP_MS) {
        return json({ error: 'too-soon' }, { status: 429 }, origin);
      }
      const sentToday = had?.code_sends_day === today ? had.code_sends_count ?? 0 : 0;
      if (sentToday >= CODE_SENDS_A_DAY) return json({ error: 'too-many' }, { status: 429 }, origin);

      const code = sixDigits();
      const { error: upErr } = await service.from('rep_phones').upsert(
        {
          user_id: caller.id,
          phone_number: number,
          // A number already proved stays proved while it is proved again.
          verified_at: had?.phone_number === number ? had.verified_at : null,
          code_hash: await sha256Hex(`${caller.id}:${code}`),
          code_expires_at: new Date(now.getTime() + CODE_MINUTES * 60_000).toISOString(),
          code_attempts: 0,
          code_sent_at: now.toISOString(),
          code_sends_day: today,
          code_sends_count: sentToday + 1,
          updated_at: now.toISOString(),
        },
        { onConflict: 'user_id' },
      );
      if (upErr) return json({ error: upErr.message }, { status: 500 }, origin);

      const spoken = code.split('').join(', ');
      const say =
        `<Pause length="1"/>` +
        `<Say>${xml(`This is CharityTooling. Your code is ${spoken}.`)}</Say>` +
        `<Pause length="1"/>` +
        `<Say>${xml(`Again, your code is ${spoken}. Goodbye.`)}</Say>`;
      const placed = await twilioPost(main, line.twilio_account_sid, '/Calls.json', [
        ['To', number],
        ['From', line.phone_number],
        ['Twiml', `<Response>${say}</Response>`],
        ['Timeout', String(RING_SECONDS)],
      ]);
      if (!placed.ok) {
        // Nothing rang, so the code is taken back. The count stays.
        await service
          .from('rep_phones')
          .update({ code_hash: null, code_expires_at: null })
          .eq('user_id', caller.id);
        return json({ error: 'twilio-failed' }, { status: 502 }, origin);
      }
      return json({ ok: true, phone_number: number, minutes: CODE_MINUTES }, {}, origin);
    }

    if (action === 'verify-check') {
      const caller = await requireUser(supabase);
      const code = str('code').replace(/\D/g, '');
      if (code.length !== 6) return json({ error: 'wrong-code' }, { status: 400 }, origin);
      const service = serviceClient();
      const { data: row } = await service
        .from('rep_phones')
        .select('code_hash, code_expires_at, code_attempts')
        .eq('user_id', caller.id)
        .maybeSingle();
      if (!row?.code_hash || !row.code_expires_at) return json({ error: 'no-code' }, { status: 400 }, origin);
      if (new Date(row.code_expires_at).getTime() < Date.now()) {
        return json({ error: 'code-expired' }, { status: 400 }, origin);
      }
      if ((row.code_attempts ?? 0) >= CODE_TRIES) return json({ error: 'too-many-tries' }, { status: 429 }, origin);
      if ((await sha256Hex(`${caller.id}:${code}`)) !== row.code_hash) {
        await service
          .from('rep_phones')
          .update({ code_attempts: (row.code_attempts ?? 0) + 1 })
          .eq('user_id', caller.id);
        return json({ error: 'wrong-code' }, { status: 400 }, origin);
      }
      const nowIso = new Date().toISOString();
      const { error } = await service
        .from('rep_phones')
        .update({ verified_at: nowIso, code_hash: null, code_expires_at: null, code_attempts: 0, updated_at: nowIso })
        .eq('user_id', caller.id);
      if (error) return json({ error: error.message }, { status: 500 }, origin);
      return json({ ok: true }, {}, origin);
    }

    if (action === 'forget-phone') {
      const caller = await requireUser(supabase);
      const { error } = await serviceClient().from('rep_phones').delete().eq('user_id', caller.id);
      if (error) return json({ error: error.message }, { status: 500 }, origin);
      return json({ ok: true }, {}, origin);
    }

    return json({ error: 'unknown-action' }, { status: 400 }, origin);
  } catch (err) {
    if (err instanceof Response) return refusal(err, origin);
    return json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 }, origin);
  }
});

// Whom to ring: the person asked for, else the primary person. Their own line
// when there is one, else the sponsor's front door, in the order the Calendar
// uses. The sponsor and the person are read as the caller, so only this
// charity's own records can be reached. Answers a refusal when nobody can be.
async function whomToCall(
  supabase: AsCaller,
  charityId: string,
  customerId: string,
  contactId: string | null,
  origin: string | null,
): Promise<{ contact: { id: string; phone: string | null } | null; other: string } | Response> {
  const { data: customer, error: cuErr } = await supabase
    .from('customers')
    .select('id, archived_at, website_phone, filing_phone')
    .eq('id', customerId)
    .eq('charity_id', charityId)
    .maybeSingle();
  if (cuErr) return json({ error: cuErr.message }, { status: 500 }, origin);
  if (!customer) return json({ error: 'customer-not-found' }, { status: 404 }, origin);
  if (customer.archived_at) return json({ error: 'customer-archived' }, { status: 409 }, origin);

  let q = supabase.from('customer_contacts').select('id, phone').eq('customer_id', customerId);
  q = contactId ? q.eq('id', contactId) : q.eq('is_primary', true);
  const r = await q.maybeSingle();
  if (r.error) return json({ error: r.error.message }, { status: 500 }, origin);
  const contact: { id: string; phone: string | null } | null = r.data;
  if (contactId && !contact) return json({ error: 'contact-not-found' }, { status: 404 }, origin);

  const written =
    contact?.phone?.trim() || customer.website_phone?.trim() || customer.filing_phone?.trim() || '';
  if (!written) return json({ error: 'no-number' }, { status: 400 }, origin);
  const other = usNumber(written);
  if (!other) return json({ error: 'not-us-number' }, { status: 400 }, origin);
  return { contact, other };
}

// One call at a time for a rep: a second press does not ring twice. A call
// being talked on blocks for as long as a call can last. One that is still
// being set up blocks for a few minutes only, so a call whose ending never
// reached us does not shut the rep out.
async function callGoing(service: Service, repId: string): Promise<{ id: string } | null> {
  const since = new Date(Date.now() - LIVE_WINDOW_MS).toISOString();
  const { data: open } = await service
    .from('calls')
    .select('id, status, started_at')
    .eq('rep_id', repId)
    .is('ended_at', null)
    .gte('started_at', since)
    .order('started_at', { ascending: false })
    .limit(5);
  const live = (open ?? []).find(
    (c) => c.status === 'answered' || Date.now() - new Date(c.started_at).getTime() < SETUP_WINDOW_MS,
  );
  return live ? { id: live.id } : null;
}

// The "TwiML App" a browser call goes through: Twilio's name for the two
// addresses it asks when a browser connects. It belongs to the account that
// holds the number, is made the first time Talk here is used on a line, and
// its id is kept on the line. Null when Twilio will not make it.
async function makeTalkApp(
  main: TwilioAccount,
  service: Service,
  lineId: string,
  accountSid: string,
): Promise<string | null> {
  const made = await twilioPost(main, accountSid, '/Applications.json', [
    ['FriendlyName', 'CharityTooling, Talk here'],
    ['VoiceUrl', talkUrl('talk')],
    ['VoiceMethod', 'POST'],
    ['StatusCallback', talkUrl('talk-status')],
    ['StatusCallbackMethod', 'POST'],
  ]);
  const sid = typeof made.data?.sid === 'string' ? (made.data.sid as string) : '';
  if (!made.ok || !/^AP[0-9a-fA-F]{32}$/.test(sid)) {
    console.error('phone-call talk app', twilioReason(made));
    return null;
  }
  // Two first presses at once: the one that saved its app keeps it, and the
  // other's is deleted again.
  const { data: kept } = await service
    .from('phone_lines')
    .update({ twilio_app_sid: sid })
    .eq('id', lineId)
    .is('twilio_app_sid', null)
    .select('id');
  if (kept && kept.length > 0) return sid;
  const { data: now } = await service.from('phone_lines').select('twilio_app_sid').eq('id', lineId).maybeSingle();
  if (!now?.twilio_app_sid) return null;
  await twilioDelete(main, accountSid, `/Applications/${sid}.json`);
  return now.twilio_app_sid as string;
}

// The audio is kept a year. The transcript stays.
async function sweep(): Promise<{ ok: true; removed: number; dropped: number }> {
  const service = serviceClient();
  const before = new Date(Date.now() - AUDIO_DAYS * 86_400_000).toISOString();
  let removed = 0;
  for (let round = 0; round < 10; round++) {
    const { data: old } = await service
      .from('calls')
      .select('id, recording_path')
      .not('recording_path', 'is', null)
      .lt('started_at', before)
      .limit(100);
    if (!old || old.length === 0) break;
    const paths = old.map((c) => c.recording_path as string);
    const { error } = await service.storage.from(BUCKET).remove(paths);
    if (error) break;
    await service
      .from('calls')
      .update({ recording_path: null, recording_status: 'expired' })
      .in('id', old.map((c) => c.id));
    removed += old.length;
    if (old.length < 100) break;
  }

  // Twilio bills for each month it keeps its own copy of a recording. Ours is
  // stored within minutes and the transcript follows. A copy still at Twilio a
  // day later is one whose transcript never came back: delete it there.
  const main = mainAccount();
  let dropped = 0;
  if (main) {
    const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
    const { data: left } = await service
      .from('calls')
      .select('id, twilio_account_sid, twilio_recording_sid')
      .not('twilio_recording_sid', 'is', null)
      .eq('recording_status', 'stored')
      .lt('started_at', dayAgo)
      .limit(50);
    for (const c of left ?? []) {
      if (!c.twilio_account_sid || !c.twilio_recording_sid) continue;
      const gone = await twilioDelete(main, c.twilio_account_sid, `/Recordings/${c.twilio_recording_sid}.json`);
      if (!gone.ok && gone.status !== 404) continue;
      await service.from('calls').update({ twilio_recording_sid: null }).eq('id', c.id);
      await service
        .from('calls')
        .update({ transcript_status: 'failed', last_error: 'transcript: never arrived' })
        .eq('id', c.id)
        .eq('transcript_status', 'pending');
      dropped += 1;
    }
  }
  return { ok: true, removed, dropped };
}
