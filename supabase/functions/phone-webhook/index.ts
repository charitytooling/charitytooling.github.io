// phone-webhook (to-do card #7, step 1)
//
// The one address Twilio talks to. Nobody signs in here: every message is
// checked against Twilio's signature instead, and one that fails is refused.
//
// A call the app places is two calls joined. phone-call rings the rep. Then,
// as Twilio asks or tells, `?call=<id>&step=`:
//
//   answer     the rep picked up. Ask them to press 1.
//   go         the rep pressed 1. Dial the sponsor from the charity's number,
//              recording the joined call with each side on its own channel.
//   whisper    the sponsor's side picked up. Say the recording notice to
//              them, before the two are connected.
//   after      the sponsor's side of the call is over. Write the History note.
//   status     the rep's side of the call is over, however it ended.
//   recording  the recording is ready. Copy the audio to storage and ask
//              Twilio for the transcript.
//
// and, with no call id, because Twilio keeps one address for all of them:
//
//   transcript the transcript is ready. Save it and delete Twilio's copy of
//              the audio.
//
// Talk here is the same call with the rep's side carried by their browser
// (Twilio's Voice SDK) in place of their phone. Nothing rings the rep and
// there is no 1 to press. Twilio asks the line's "TwiML App", which has two
// addresses, again with no call id in them:
//
//   talk         the rep's browser has connected. The message names the call
//                and the browser. Dial the sponsor, exactly as `go` does.
//   talk-status  the browser's side of the call is over, however it ended.
//
// From there `whisper`, `after`, `recording` and `transcript` are the same.
//
// Live words (the phone_live_words migration). Where the line's switch is on,
// the instructions that dial the sponsor first ask Twilio to listen to both
// sides and send each finished phrase, as the call goes on, to
// `?call=<id>&step=`:
//
//   live       a phrase was said. Keep it for the call screen, once the
//              sponsor has answered. The transcript stays the record: when
//              it is filed, the call's phrases are deleted.
//
// With the switch off, or where it cannot be read, a call is as it was.
//
// A call coming in (step 2) starts at Twilio, which asks the address set on
// the charity's number, with no call id in it:
//
//   incoming     someone has called the line. Say the notice, find the
//                sponsor by the caller's number, and ring whoever should take
//                it. Nobody to ring: take a message.
//   in-status    the caller's side is over, however it ended. A second
//                address on the number, and only a safety net.
//
// and then, for that call, `?call=<id>&step=`, with `&rep=` on the first two:
//
//   in-screen    one of the phones that rang has picked up. Ask for a 1.
//   in-take      a 1 was pressed. The first to press it is joined.
//   in-after     the ringing is over. Taken: file the call. Not taken: take
//                a message.
//   in-voicemail the message is over.
//
// `recording` and `transcript` are the ones a call going out uses. A line
// answers calls coming in only once its switch is on (the phone_calls_in
// migration); until then `incoming` turns the call away.
//
// The rep presses 1 so that a voicemail greeting on the rep's own phone is
// never connected to a sponsor.
//
// Every step can arrive twice, or out of order. Each one only ever moves a
// call forward, and the note is written once.

import { serviceClient } from '../_shared/supabase.ts';
import {
  TWILIO_API,
  accountToken,
  mainAccount,
  sha256Hex,
  signedByTwilio,
  talkIdentity,
  twilioDelete,
  twilioFetch,
  twiml,
  usNumber,
  webhookBase,
  webhookUrl,
  xml,
  type TwilioAccount,
} from '../_shared/twilio.ts';
import { sendPush } from './push.ts';

type Service = ReturnType<typeof serviceClient>;

const BUCKET = 'call-recordings';
// How long the sponsor's phone rings.
const DIAL_SECONDS = 25;
// No call runs longer than this.
const CALL_LIMIT_SECONDS = 2 * 60 * 60;
const VOICE_API = 'https://voice.twilio.com';

const CALL_FIELDS =
  'id, charity_id, line_id, customer_id, contact_id, rep_id, direction, status, other_number, started_at, ' +
  'answered_at, ended_at, duration_seconds, recording_status, transcript_status, note_id, noted_at, ' +
  'twilio_account_sid, twilio_call_sid, twilio_recording_sid';

interface CallRow {
  id: string;
  charity_id: string;
  line_id: string | null;
  customer_id: string | null;
  contact_id: string | null;
  rep_id: string | null;
  direction: string;
  status: string;
  other_number: string | null;
  started_at: string;
  answered_at: string | null;
  ended_at: string | null;
  duration_seconds: number | null;
  recording_status: string | null;
  transcript_status: string | null;
  note_id: string | null;
  noted_at: string | null;
  twilio_account_sid: string | null;
  twilio_call_sid: string | null;
  twilio_recording_sid: string | null;
}

const ok = () => new Response(null, { status: 204 });
const refuse = (status: number, word: string) => new Response(word, { status });
const hangUp = (say?: string) => twiml(`${say ? `<Say>${xml(say)}</Say>` : ''}<Hangup/>`);

// Lets the answer go back to Twilio while slow work carries on.
function inBackground(work: Promise<unknown>) {
  const guarded = work.catch((err) => console.error('phone-webhook background', err));
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(guarded);
}

async function loadCall(svc: Service, id: string): Promise<CallRow | null> {
  const { data } = await svc.from('calls').select(CALL_FIELDS).eq('id', id).maybeSingle();
  return (data as unknown as CallRow | null) ?? null;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return refuse(405, 'method-not-allowed');
  const main = mainAccount();
  if (!main) return refuse(503, 'phone-not-configured');

  const here = new URL(req.url);
  const step = here.searchParams.get('step') ?? '';
  const callId = here.searchParams.get('call');
  // The address as Twilio was given it. Twilio signs that, not whatever
  // address this function happens to be reached at inside the platform.
  const signedUrl = webhookBase() + here.search;
  const signature = req.headers.get('x-twilio-signature');
  const raw = await req.text();

  try {
    const svc = serviceClient();

    if (step === 'transcript') {
      return await onTranscript(svc, main, raw, signedUrl, here.searchParams.get('bodySHA256'), signature);
    }

    if (step === 'live') {
      return await onLive(svc, main, callId, raw, signedUrl, here.searchParams.get('bodySHA256'), signature);
    }

    const fields = [...new URLSearchParams(raw).entries()];
    const f = (name: string) => fields.find(([k]) => k === name)?.[1] ?? '';

    if (step === 'talk' || step === 'talk-status') {
      // One address for every browser call, so the account is all there is to
      // check the signature against before anything is read.
      const accountSid = f('AccountSid');
      if (!accountSid || !(await signedByTwilio({ main, accountSid, signature, url: signedUrl, fields }))) {
        return refuse(403, 'forbidden');
      }
      return step === 'talk'
        ? await onTalk(svc, accountSid, {
            callId: f('call'),
            from: f('From'),
            callSid: f('CallSid'),
            appSid: f('ApplicationSid'),
          })
        : await onTalkStatus(svc, accountSid, f('CallSid'), f('CallStatus'));
    }

    if (step === 'incoming' || step === 'in-status') {
      // One address for every call coming in, so again the account is all
      // there is to check the signature against.
      const accountSid = f('AccountSid');
      if (!accountSid || !(await signedByTwilio({ main, accountSid, signature, url: signedUrl, fields }))) {
        return refuse(403, 'forbidden');
      }
      return step === 'incoming'
        ? await onIncoming(svc, accountSid, { from: f('From'), to: f('To'), callSid: f('CallSid') })
        : await onInStatus(svc, accountSid, f('CallSid'), f('CallStatus'));
    }

    if (!callId || !/^[0-9a-f-]{36}$/i.test(callId)) return refuse(400, 'no-call');
    const call = await loadCall(svc, callId);
    if (!call) return refuse(404, 'no-call');
    const accountSid = f('AccountSid');
    if (!accountSid || accountSid !== call.twilio_account_sid) return refuse(403, 'forbidden');
    if (!(await signedByTwilio({ main, accountSid, signature, url: signedUrl, fields }))) {
      return refuse(403, 'forbidden');
    }

    switch (step) {
      case 'answer':
        return await onAnswer(svc, call, f('CallSid'));
      case 'go':
        return await onGo(svc, call, f('Digits'));
      case 'whisper':
        return await onWhisper(svc, call, f('CallSid'));
      case 'after':
        return await onAfter(svc, call, f('DialCallStatus'), f('DialCallDuration'), f('DialCallSid'));
      case 'status':
        return await onStatus(svc, call, f('CallStatus'));
      case 'recording':
        return await onRecording(svc, main, call, {
          status: f('RecordingStatus'),
          sid: f('RecordingSid'),
          seconds: f('RecordingDuration'),
        });
      case 'in-screen':
        return await onInScreen(svc, call, here.searchParams.get('rep') ?? '');
      case 'in-take':
        return await onInTake(svc, call, here.searchParams.get('rep') ?? '', f('Digits'), f('CallSid'));
      case 'in-after':
        return await onInAfter(svc, call, f('DialCallDuration'), f('DialCallSid'));
      case 'in-voicemail':
        return twiml('<Say>Thank you. Goodbye.</Say><Hangup/>');
      default:
        return refuse(400, 'unknown-step');
    }
  } catch (err) {
    console.error('phone-webhook', step, err);
    // For a step that speaks, say something and hang up rather than leave
    // the caller with Twilio's own error message.
    if (step === 'answer' || step === 'go' || step === 'after' || step === 'talk' || step === 'in-screen' || step === 'in-take') {
      return hangUp('Sorry, the call could not be connected.');
    }
    // Someone calling in hears why, in words meant for them.
    if (step === 'incoming' || step === 'in-after') return hangUp('Sorry, your call could not be taken. Please try again later.');
    // The sponsor is told the call is recorded even when the charity's own
    // wording could not be read.
    if (step === 'whisper') return twiml('<Say>This call is recorded.</Say>');
    return refuse(500, 'error');
  }
});

// --- The rep's side -----------------------------------------------------------

async function onAnswer(svc: Service, call: CallRow, callSid: string): Promise<Response> {
  if (call.ended_at) return hangUp();
  await svc
    .from('calls')
    .update({ status: 'rep_answered', ...(call.twilio_call_sid ? {} : { twilio_call_sid: callSid || null }) })
    .eq('id', call.id)
    .in('status', ['starting', 'ringing_rep']);

  let who = 'the sponsor';
  if (call.customer_id) {
    const { data } = await svc.from('customers').select('display_name').eq('id', call.customer_id).maybeSingle();
    if (data?.display_name) who = String(data.display_name).slice(0, 80);
  }
  const prompt = `Press 1 to call ${who}.`;
  return twiml(
    `<Gather numDigits="1" timeout="6" action="${xml(webhookUrl('go', call.id))}" method="POST">` +
      `<Say>${xml(prompt)}</Say><Pause length="2"/><Say>${xml(prompt)}</Say>` +
      `</Gather>` +
      `<Say>No key was pressed. Goodbye.</Say><Hangup/>`,
  );
}

async function onGo(svc: Service, call: CallRow, digits: string): Promise<Response> {
  if (call.ended_at) return hangUp();
  if (digits !== '1') return hangUp('Goodbye.');
  if (!call.other_number || !call.line_id) return hangUp('Sorry, the call could not be connected.');

  const [{ data: line }, live] = await Promise.all([
    svc.from('phone_lines').select('phone_number').eq('id', call.line_id).maybeSingle(),
    lineIsLive(svc, call.line_id),
  ]);
  if (!line?.phone_number) return hangUp('Sorry, the call could not be connected.');

  await svc
    .from('calls')
    .update({ status: 'dialing' })
    .eq('id', call.id)
    .in('status', ['starting', 'ringing_rep', 'rep_answered']);

  return dialSponsor(call.id, line.phone_number, call.other_number, live);
}

// Whether the line's live-words switch is on. Read on its own: where it
// cannot be read, for any reason (the migration not run, the database slow),
// it is off, and the call goes on as it always has.
async function lineIsLive(svc: Service, lineId: string): Promise<boolean> {
  try {
    const { data, error } = await svc.from('phone_lines').select('live_enabled').eq('id', lineId).maybeSingle();
    if (error) return false;
    return (data as { live_enabled?: boolean | null } | null)?.live_enabled === true;
  } catch {
    return false;
  }
}

// Dials the sponsor from the charity's number and joins them to whoever is
// already on the call: the rep's phone (Call) or the rep's browser (Talk
// here). The joined call is recorded from the moment the sponsor's side
// answers. Dual: the rep is the first channel and the sponsor the second,
// which is how the transcript tells the speakers apart.
//
// `live`: Twilio is first asked to listen to both sides of the call and send
// each finished phrase to the `live` step. It listens from this moment, while
// the sponsor's phone is still ringing; what it sends before the sponsor
// answers is not kept. Finished phrases only, never half-said ones, and
// Twilio's own choice of engine and language.
function dialSponsor(callId: string, lineNumber: string, otherNumber: string, live = false): Response {
  const listen = live
    ? `<Start><Transcription statusCallbackUrl="${xml(webhookUrl('live', callId))}" track="both_tracks"/></Start>`
    : '';
  return twiml(
    listen +
    `<Dial callerId="${xml(lineNumber)}" timeout="${DIAL_SECONDS}" timeLimit="${CALL_LIMIT_SECONDS}"` +
      ` action="${xml(webhookUrl('after', callId))}" method="POST"` +
      ` record="record-from-answer-dual"` +
      ` recordingStatusCallback="${xml(webhookUrl('recording', callId))}"` +
      ` recordingStatusCallbackMethod="POST" recordingStatusCallbackEvent="completed absent">` +
      `<Number url="${xml(webhookUrl('whisper', callId))}" method="POST">${xml(otherNumber)}</Number>` +
      `</Dial>`,
  );
}

// --- Talk here: the rep's side is their browser ---------------------------------

// The rep's browser has connected to Twilio, which asks what to do with it.
// The message names the call (the page sends its id along) and the browser
// (Twilio writes `client:` and the name the token was made for, which the
// page cannot change). The sponsor is dialled only when the two agree: the
// call is this rep's own, was started for a browser, and has not begun.
async function onTalk(
  svc: Service,
  accountSid: string,
  msg: { callId: string; from: string; callSid: string; appSid: string },
): Promise<Response> {
  const sorry = () => hangUp('Sorry, the call could not be connected.');
  if (!/^[0-9a-f-]{36}$/i.test(msg.callId)) return sorry();
  const { data } = await svc
    .from('calls')
    .select('id, rep_id, via, status, ended_at, line_id, other_number, twilio_account_sid, twilio_call_sid')
    .eq('id', msg.callId)
    .maybeSingle();
  const call = data as {
    id: string;
    rep_id: string | null;
    via: string | null;
    status: string;
    ended_at: string | null;
    line_id: string | null;
    other_number: string | null;
    twilio_account_sid: string | null;
    twilio_call_sid: string | null;
  } | null;
  if (!call || call.twilio_account_sid !== accountSid || call.via !== 'browser') return sorry();
  if (!call.rep_id || msg.from !== `client:${talkIdentity(call.rep_id)}`) return sorry();
  if (call.ended_at || !call.other_number || !call.line_id) return sorry();
  // Twilio asking a second time about the same connection gets the same answer.
  const again = call.status === 'dialing' && !!msg.callSid && call.twilio_call_sid === msg.callSid;
  if (call.status !== 'starting' && !again) return sorry();

  const [{ data: line }, live] = await Promise.all([
    svc.from('phone_lines').select('phone_number, twilio_app_sid').eq('id', call.line_id).maybeSingle(),
    lineIsLive(svc, call.line_id),
  ]);
  if (!line?.phone_number) return sorry();
  if (line.twilio_app_sid && msg.appSid && msg.appSid !== line.twilio_app_sid) return sorry();

  if (!again) {
    // Claim it: two browsers cannot both be this call.
    const { data: claimed } = await svc
      .from('calls')
      .update({ status: 'dialing', twilio_call_sid: msg.callSid || null })
      .eq('id', call.id)
      .eq('status', 'starting')
      .is('ended_at', null)
      .select('id');
    if (!claimed || claimed.length === 0) return sorry();
  }
  return dialSponsor(call.id, line.phone_number, call.other_number, live);
}

// The browser's side has ended. The call is found by the id Twilio gave the
// connection, which `talk` kept. One that never got as far as `talk` is not
// found: the page closes that one itself, through phone-call.
async function onTalkStatus(svc: Service, accountSid: string, callSid: string, callStatus: string): Promise<Response> {
  if (!/^CA[0-9a-fA-F]{32}$/.test(callSid)) return ok();
  const { data } = await svc.from('calls').select(CALL_FIELDS).eq('twilio_call_sid', callSid).maybeSingle();
  const call = data as unknown as CallRow | null;
  if (!call) return ok();
  if (call.twilio_account_sid !== accountSid) return refuse(403, 'forbidden');
  return await onStatus(svc, call, callStatus, true);
}

// --- Live words -----------------------------------------------------------------
//
// Twilio's Real-Time Transcription, asked for in `dialSponsor`. It sends one
// message for each finished phrase, and one when it starts, stops or fails.
// Twilio keeps no copy: what is written here is the only one, and it is for
// the call screen. A phrase is kept when
//   - Twilio signed the message (checked first, before anything is read),
//   - the call is this account's and the message is about its own connection,
//   - the sponsor has answered and the call is not over, and
//   - it is a finished phrase with words in it, not seen before.
// Everything else is answered and dropped. Nothing here can end or change a
// call: if every message were refused, the call would go on without words.
//
// Twilio's pages do not say how these messages are written or signed (read
// 2026-12-11 and 12-12), so both of its ways are taken: a form, signed over
// its fields, and a JSON body, signed over the address, which then carries
// the body's hash.

// How long after a call ends its last phrase may still land.
const LIVE_GRACE_MS = 10_000;
const LIVE_WORDS_MAX = 2000;

// Whose words. The listening is on the rep's side of the call (their phone,
// or their browser), where "inbound" is what Twilio hears from the rep and
// "outbound" is what it plays to them: the sponsor.
const LIVE_SIDES: Record<string, 'rep' | 'other'> = { inbound_track: 'rep', outbound_track: 'other' };

async function onLive(
  svc: Service,
  main: TwilioAccount,
  callId: string | null,
  raw: string,
  signedUrl: string,
  bodyHash: string | null,
  signature: string | null,
): Promise<Response> {
  if (!callId || !/^[0-9a-f-]{36}$/i.test(callId)) return refuse(400, 'no-call');
  if (!signature) return refuse(403, 'forbidden');

  const asJson = raw.trimStart().startsWith('{');
  let fields: Array<[string, string]>;
  if (asJson) {
    let body: unknown = null;
    try {
      body = JSON.parse(raw);
    } catch {
      return refuse(400, 'not-json');
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return refuse(400, 'not-json');
    fields = Object.entries(body as Record<string, unknown>).map(([k, v]) => [
      k,
      typeof v === 'string' ? v : v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v),
    ]);
  } else {
    fields = [...new URLSearchParams(raw).entries()];
  }
  const f = (name: string) => fields.find(([k]) => k === name)?.[1] ?? '';

  const accountSid = f('AccountSid');
  if (!/^AC[0-9a-fA-F]{32}$/.test(accountSid)) return refuse(403, 'forbidden');
  if (asJson) {
    if (!bodyHash || (await sha256Hex(raw)) !== bodyHash.toLowerCase()) return refuse(403, 'forbidden');
    if (!(await signedByTwilio({ main, accountSid, signature, url: signedUrl, fields: null }))) return refuse(403, 'forbidden');
  } else if (!(await signedByTwilio({ main, accountSid, signature, url: signedUrl, fields }))) {
    return refuse(403, 'forbidden');
  }

  const event = f('TranscriptionEvent');
  if (event === 'transcription-error') {
    // The code and Twilio's short reason, never any words.
    console.log(`live words: Twilio reported ${f('TranscriptionErrorCode') || 'an error'} ${f('TranscriptionError').slice(0, 80)}`);
    return ok();
  }
  if (event !== 'transcription-content') return ok();
  if (f('Final').toLowerCase() !== 'true') return ok();
  const side = LIVE_SIDES[f('Track')];
  const seq = Number.parseInt(f('SequenceId'), 10);
  if (!side || !Number.isInteger(seq) || seq < 0 || seq > 2_000_000_000) return ok();

  let words = '';
  try {
    const data = JSON.parse(f('TranscriptionData') || 'null');
    if (typeof data?.transcript === 'string') words = data.transcript.trim();
  } catch {
    words = '';
  }
  if (!words) return ok();

  const { data: found } = await svc
    .from('calls')
    .select('id, charity_id, status, answered_at, ended_at, twilio_account_sid, twilio_call_sid')
    .eq('id', callId)
    .maybeSingle();
  const call = found as {
    id: string;
    charity_id: string;
    status: string;
    answered_at: string | null;
    ended_at: string | null;
    twilio_account_sid: string | null;
    twilio_call_sid: string | null;
  } | null;
  // Signed, and not a call of ours: nothing to do.
  if (!call) return ok();
  if (call.twilio_account_sid !== accountSid) return refuse(403, 'forbidden');
  // About another connection than this call's own: not this call's words.
  if (call.twilio_call_sid && f('CallSid') !== call.twilio_call_sid) return ok();
  // Before the sponsor answered, or well after the call was over.
  if (!call.answered_at) return ok();
  if (call.ended_at && Date.now() - new Date(call.ended_at).getTime() > LIVE_GRACE_MS) return ok();

  const stamp = Date.parse(f('Timestamp'));
  const { error } = await svc.from('call_live_words').upsert(
    {
      call_id: call.id,
      charity_id: call.charity_id,
      seq,
      side,
      words: words.slice(0, LIVE_WORDS_MAX),
      said_at: Number.isFinite(stamp) ? new Date(stamp).toISOString() : new Date().toISOString(),
    },
    { onConflict: 'call_id,side,seq', ignoreDuplicates: true },
  );
  // Never the words: only that one was lost, and why.
  if (error) console.log(`live words: a phrase was not kept: ${String(error.message ?? 'unknown').slice(0, 120)}`);
  return ok();
}

// The transcript is filed: the phrases kept for the call screen are no longer
// needed. Never throws: a transcript is filed whether or not this works.
async function dropLiveWords(svc: Service, callId: string): Promise<void> {
  try {
    await svc.from('call_live_words').delete().eq('call_id', callId);
  } catch (err) {
    console.error('live words: not deleted', err);
  }
}

// --- The sponsor's side -------------------------------------------------------

// Asked for by Twilio when the sponsor's side picks up, and played to them
// before the two sides are joined. The time this was asked for is kept: it is
// what the transcript screen means by "heard the notice".
//
// A charity's admins can switch the notice off for their line (the
// phone_notice_switch migration). Then nothing is said, the two sides are
// joined at once, and the call's row says so. The call is recorded either
// way. The switch is read on its own: where it cannot be read, for any
// reason, the notice is played.
async function onWhisper(svc: Service, call: CallRow, childSid: string): Promise<Response> {
  const now = new Date().toISOString();
  const waiting = ['starting', 'ringing_rep', 'rep_answered', 'dialing'];
  let notice = '';
  if (call.line_id) {
    const { data: its } = await svc.from('phone_lines').select('notice_enabled').eq('id', call.line_id).maybeSingle();
    if ((its as { notice_enabled?: boolean | null } | null)?.notice_enabled === false) {
      await svc
        .from('calls')
        .update({ status: 'answered', answered_at: now, notice_off: true, twilio_dial_sid: childSid || null })
        .eq('id', call.id)
        .in('status', waiting);
      return twiml('');
    }
    const { data } = await svc.from('phone_lines').select('recording_notice').eq('id', call.line_id).maybeSingle();
    notice = (data?.recording_notice ?? '').trim();
  }
  if (!notice) {
    const { data } = await svc.from('charities').select('name').eq('id', call.charity_id).maybeSingle();
    const charityName = String(data?.name ?? '').trim();
    notice = charityName ? `This call from ${charityName} is recorded.` : 'This call is recorded.';
  }

  await svc
    .from('calls')
    .update({ status: 'answered', answered_at: now, notice_played_at: now, twilio_dial_sid: childSid || null })
    .eq('id', call.id)
    .in('status', waiting);

  return twiml(`<Say>${xml(notice.slice(0, 300))}</Say>`);
}

const DIAL_ENDINGS: Record<string, string> = {
  completed: 'completed',
  answered: 'completed',
  busy: 'busy',
  'no-answer': 'no_answer',
  failed: 'failed',
  canceled: 'canceled',
};

async function onAfter(
  svc: Service,
  call: CallRow,
  dialStatus: string,
  dialDuration: string,
  dialSid: string,
): Promise<Response> {
  const ending = DIAL_ENDINGS[dialStatus] ?? 'failed';
  const seconds = Number.parseInt(dialDuration, 10);
  await finish(svc, call, ending, Number.isFinite(seconds) ? seconds : null, dialSid || null);
  return hangUp();
}

// The rep's side has ended. Usually `after` has already said how the
// sponsor's side went. When it has not, this is the last word on the call.
async function onStatus(svc: Service, call: CallRow, callStatus: string, browser = false): Promise<Response> {
  if (callStatus !== 'completed' && callStatus !== 'busy' && callStatus !== 'no-answer' &&
      callStatus !== 'failed' && callStatus !== 'canceled') {
    return ok();
  }
  let now = call;
  if (!now.ended_at && (now.status === 'dialing' || now.status === 'answered')) {
    // `after` may be a moment behind. Give it that moment.
    await new Promise((r) => setTimeout(r, 3000));
    now = (await loadCall(svc, call.id)) ?? call;
  }
  if (now.ended_at) return ok();

  if (now.status === 'answered') {
    const talked = now.answered_at ? Math.max(0, Math.round((Date.now() - new Date(now.answered_at).getTime()) / 1000)) : null;
    await finish(svc, now, 'completed', talked, null);
  } else if (now.status === 'dialing') {
    await finish(svc, now, 'canceled', null, null);
  } else {
    // The sponsor's phone never rang. A browser has no ring to miss.
    await finish(svc, now, browser || callStatus === 'failed' ? 'failed' : 'rep_missed', null, null);
  }
  return ok();
}

// --- Calls coming in (step 2) ---------------------------------------------------
//
// Someone calls the charity's number. The caller's number is compared, digits
// only, with the phones of the charity's sponsors and their people. Exactly
// one sponsor: the call is theirs, and it rings the rep who is locked in
// there, or, with nobody locked in, every admin who has a proved phone, all
// at once. No sponsor, or more than one: it rings nobody and goes straight to
// a message, to be filed by a member later.
//
// A phone that rings shows the charity's number and is asked for a 1, so a
// rep's own voicemail never takes the call. The first to press it is joined.
// Nobody after twenty seconds: the line takes a message.
//
// The recording notice follows the line's switch, as a call going out does:
// on, the caller hears it before anything rings; off, nothing is said and
// the call is recorded all the same.

// How long the phones ring before the line takes a message.
const RING_SECONDS = 20;
// The longest message a caller can leave.
const MESSAGE_SECONDS = 120;
// Twilio rings ten numbers at once at most.
const MAX_RUNG = 10;

interface LineIn {
  id: string;
  charity_id: string;
  phone_number: string;
  notice_enabled: boolean | null;
  recording_notice: string | null;
  inbound_enabled: boolean | null;
}

const turnAway = () => twiml('<Reject/>');
const inUrl = (step: string, callId: string, repId: string) =>
  `${webhookUrl(step, callId)}&rep=${encodeURIComponent(repId)}`;

async function charityNameOf(svc: Service, charityId: string): Promise<string> {
  const { data } = await svc.from('charities').select('name').eq('id', charityId).maybeSingle();
  return String(data?.name ?? '').trim().slice(0, 80);
}

async function onIncoming(
  svc: Service,
  accountSid: string,
  msg: { from: string; to: string; callSid: string },
): Promise<Response> {
  // Twilio writes the number that was called as the line's row has it.
  const to = msg.to.trim();
  if (!/^\+[1-9][0-9]{7,14}$/.test(to) || !/^CA[0-9a-fA-F]{32}$/.test(msg.callSid)) return turnAway();

  // The switch is read with the line. Where it cannot be read, because the
  // migration has not run, there is no line to answer for.
  const { data: found, error } = await svc
    .from('phone_lines')
    .select('id, charity_id, phone_number, notice_enabled, recording_notice, inbound_enabled')
    .eq('phone_number', to)
    .eq('twilio_account_sid', accountSid)
    .eq('active', true)
    .maybeSingle();
  const line = error ? null : (found as unknown as LineIn | null);
  if (!line || line.inbound_enabled !== true) return turnAway();

  // Twilio asking twice about the same call gets the same answer.
  const known = async () =>
    (await svc.from('calls').select('id').eq('twilio_call_sid', msg.callSid).maybeSingle()).data?.id as string | undefined;
  let callId = await known();
  if (!callId) {
    const from = usNumber(msg.from);
    const match = from ? await matchCaller(svc, line.charity_id, from) : { customerId: null, contactId: null };
    const ring = match.customerId ? await whoRings(svc, line.charity_id, match.customerId, from) : [];
    const now = new Date().toISOString();
    const { data: made } = await svc
      .from('calls')
      .insert({
        charity_id: line.charity_id,
        line_id: line.id,
        customer_id: match.customerId,
        contact_id: match.contactId,
        rep_id: null,
        direction: 'inbound',
        status: ring.length > 0 ? 'ringing_rep' : 'missed',
        // A withheld or foreign number is not kept: there is nothing to call back.
        other_number: from,
        twilio_account_sid: accountSid,
        twilio_call_sid: msg.callSid,
        rang_user_ids: ring.map((r) => r.id),
        ...(line.notice_enabled === false ? { notice_off: true } : { notice_played_at: now }),
        ...(ring.length > 0 ? {} : { ended_at: now }),
      })
      .select('id')
      .single();
    if (made?.id) {
      callId = made.id as string;
      if (ring.length === 0) inBackground(pushMissed(svc, callId));
    } else {
      // Two of the same message at once: the other one made the row.
      callId = await known();
    }
  }
  if (!callId) return hangUp('Sorry, your call could not be taken. Please try again later.');
  return incomingAnswer(svc, callId, line);
}

// What the caller's side is told to do, worked out from the call's row so a
// repeat of the message says the same.
async function incomingAnswer(svc: Service, callId: string, line: LineIn): Promise<Response> {
  const { data } = await svc.from('calls').select('id, status, rang_user_ids, notice_off').eq('id', callId).maybeSingle();
  const row = data as { id: string; status: string; rang_user_ids: string[] | null; notice_off: boolean | null } | null;
  if (!row) return hangUp('Sorry, your call could not be taken. Please try again later.');

  const charityName = await charityNameOf(svc, line.charity_id);
  let notice = '';
  if (row.notice_off !== true) {
    const own = (line.recording_notice ?? '').trim();
    const words = own || (charityName ? `This call to ${charityName} is recorded.` : 'This call is recorded.');
    notice = `<Say>${xml(words.slice(0, 300))}</Say>`;
  }

  let numbers = '';
  if (row.status === 'ringing_rep' && (row.rang_user_ids ?? []).length > 0) {
    const { data: phones } = await svc
      .from('rep_phones')
      .select('user_id, phone_number, verified_at')
      .in('user_id', row.rang_user_ids!);
    for (const p of (phones ?? []) as Array<{ user_id: string; phone_number: string; verified_at: string | null }>) {
      if (!p.verified_at) continue;
      numbers += `<Number url="${xml(inUrl('in-screen', callId, p.user_id))}" method="POST">${xml(p.phone_number)}</Number>`;
    }
  }
  if (!numbers) {
    if (row.status === 'ringing_rep') await markMissed(svc, callId);
    return twiml(notice + takeMessage(callId, charityName));
  }
  // The phones that ring see the charity's number, so the rep knows what the
  // call is before answering. The joined call is recorded on two channels:
  // the caller is the first and the rep the second.
  return twiml(
    notice +
      `<Dial callerId="${xml(line.phone_number)}" timeout="${RING_SECONDS}" timeLimit="${CALL_LIMIT_SECONDS}"` +
      ` action="${xml(webhookUrl('in-after', callId))}" method="POST"` +
      ` record="record-from-answer-dual"` +
      ` recordingStatusCallback="${xml(webhookUrl('recording', callId))}"` +
      ` recordingStatusCallbackMethod="POST" recordingStatusCallbackEvent="completed absent">` +
      numbers +
      `</Dial>`,
  );
}

function takeMessage(callId: string, charityName: string): string {
  const greeting =
    (charityName ? `You have reached ${charityName}. ` : '') +
    'Nobody can take your call right now. Please leave a message after the tone.';
  return (
    `<Say>${xml(greeting)}</Say>` +
    `<Record maxLength="${MESSAGE_SECONDS}" timeout="5" finishOnKey="#" playBeep="true"` +
    ` action="${xml(webhookUrl('in-voicemail', callId))}" method="POST"` +
    ` recordingStatusCallback="${xml(webhookUrl('recording', callId))}"` +
    ` recordingStatusCallbackMethod="POST" recordingStatusCallbackEvent="completed absent"/>` +
    `<Hangup/>`
  );
}

// Which sponsor a number belongs to, if exactly one. Phones are typed by
// hand in many shapes, so the database is asked for anything with these ten
// digits in this order and each answer is then read as a number.
async function matchCaller(
  svc: Service,
  charityId: string,
  from: string,
): Promise<{ customerId: string | null; contactId: string | null }> {
  const pattern = `%${from.slice(2).split('').join('%')}%`;
  const [people, bySite, byFiling] = await Promise.all([
    svc.from('customer_contacts').select('id, customer_id, phone').eq('charity_id', charityId).ilike('phone', pattern).limit(200),
    svc.from('customers').select('id, website_phone, archived_at').eq('charity_id', charityId).ilike('website_phone', pattern).limit(200),
    svc.from('customers').select('id, filing_phone, archived_at').eq('charity_id', charityId).ilike('filing_phone', pattern).limit(200),
  ]);
  const sponsors = new Set<string>();
  for (const c of (bySite.data ?? []) as Array<{ id: string; website_phone: string | null; archived_at: string | null }>) {
    if (!c.archived_at && usNumber(c.website_phone) === from) sponsors.add(c.id);
  }
  for (const c of (byFiling.data ?? []) as Array<{ id: string; filing_phone: string | null; archived_at: string | null }>) {
    if (!c.archived_at && usNumber(c.filing_phone) === from) sponsors.add(c.id);
  }
  const theirs = ((people.data ?? []) as Array<{ id: string; customer_id: string; phone: string | null }>).filter(
    (p) => usNumber(p.phone) === from,
  );
  if (theirs.length > 0) {
    // A person's sponsor counts only while it is not archived.
    const ids = [...new Set(theirs.map((p) => p.customer_id))];
    const { data: live } = await svc.from('customers').select('id, archived_at').eq('charity_id', charityId).in('id', ids);
    const open = new Set(((live ?? []) as Array<{ id: string; archived_at: string | null }>).filter((c) => !c.archived_at).map((c) => c.id));
    for (const p of theirs) if (open.has(p.customer_id)) sponsors.add(p.customer_id);
  }
  if (sponsors.size !== 1) return { customerId: null, contactId: null };
  const customerId = [...sponsors][0];
  const who = theirs.filter((p) => p.customer_id === customerId);
  return { customerId, contactId: who.length === 1 ? who[0].id : null };
}

async function lockedInRep(svc: Service, charityId: string, customerId: string): Promise<string | null> {
  const { data } = await svc
    .from('approaches')
    .select('rep_id, opened_at')
    .eq('charity_id', charityId)
    .eq('customer_id', customerId)
    .is('closed_at', null)
    .not('rep_id', 'is', null)
    .order('opened_at', { ascending: false })
    .limit(1);
  return ((data ?? []) as Array<{ rep_id: string | null }>)[0]?.rep_id ?? null;
}

async function adminsOf(svc: Service, charityId: string): Promise<string[]> {
  const { data } = await svc.from('charity_members').select('user_id').eq('charity_id', charityId).eq('role', 'admin');
  return ((data ?? []) as Array<{ user_id: string }>).map((m) => m.user_id);
}

// Whose phones a matched call rings: the rep who is locked in with the
// sponsor, or, when nobody is or that rep has no proved phone, the charity's
// admins. Only a proved phone rings, and never the phone that is calling.
async function whoRings(
  svc: Service,
  charityId: string,
  customerId: string,
  from: string | null,
): Promise<Array<{ id: string; phone: string }>> {
  const proved = async (ids: string[]) => {
    if (ids.length === 0) return [];
    const { data } = await svc.from('rep_phones').select('user_id, phone_number, verified_at').in('user_id', ids);
    return ((data ?? []) as Array<{ user_id: string; phone_number: string; verified_at: string | null }>)
      .filter((p) => p.verified_at && p.phone_number !== from)
      .map((p) => ({ id: p.user_id, phone: p.phone_number }));
  };
  const rep = await lockedInRep(svc, charityId, customerId);
  if (rep) {
    const own = await proved([rep]);
    if (own.length > 0) return own;
  }
  return (await proved(await adminsOf(svc, charityId))).slice(0, MAX_RUNG);
}

async function rangFor(svc: Service, callId: string): Promise<string[]> {
  const { data } = await svc.from('calls').select('rang_user_ids').eq('id', callId).maybeSingle();
  return ((data as { rang_user_ids?: string[] | null } | null)?.rang_user_ids ?? []) as string[];
}

// One of the phones that rang has picked up. It may be a person or their
// voicemail, so nothing is joined until a 1 is pressed.
async function onInScreen(svc: Service, call: CallRow, repId: string): Promise<Response> {
  if (call.direction !== 'inbound' || !repId || !(await rangFor(svc, call.id)).includes(repId)) return hangUp();
  if (call.ended_at || call.status !== 'ringing_rep') return hangUp('This call has been taken, or has ended.');

  let who = 'a sponsor';
  if (call.customer_id) {
    const { data } = await svc.from('customers').select('display_name').eq('id', call.customer_id).maybeSingle();
    if (data?.display_name) who = String(data.display_name).slice(0, 80);
  }
  const charityName = await charityNameOf(svc, call.charity_id);
  const prompt = `Call ${charityName ? `for ${charityName}, ` : ''}from ${who}. Press 1 to take it.`;
  return twiml(
    `<Gather numDigits="1" timeout="6" action="${xml(inUrl('in-take', call.id, repId))}" method="POST">` +
      `<Say>${xml(prompt)}</Say><Pause length="2"/><Say>${xml(prompt)}</Say>` +
      `</Gather>` +
      `<Hangup/>`,
  );
}

// A 1 was pressed. The first to press it has the call, and the rest are told so.
async function onInTake(svc: Service, call: CallRow, repId: string, digits: string, legSid: string): Promise<Response> {
  if (call.direction !== 'inbound' || !repId || !(await rangFor(svc, call.id)).includes(repId)) return hangUp();
  if (digits !== '1') return hangUp();
  const { data: claimed } = await svc
    .from('calls')
    .update({ status: 'answered', rep_id: repId, answered_at: new Date().toISOString(), twilio_dial_sid: legSid || null })
    .eq('id', call.id)
    .eq('status', 'ringing_rep')
    .is('ended_at', null)
    .select('id');
  if (!claimed || claimed.length === 0) return hangUp('Someone else has taken this call.');
  // Nothing more to say: Twilio joins the two.
  return twiml('');
}

// The ringing is over. Taken: the call itself is over, so file it. Not
// taken: the caller is still there, and is asked for a message.
async function onInAfter(svc: Service, call: CallRow, dialDuration: string, dialSid: string): Promise<Response> {
  if (call.direction !== 'inbound') return hangUp();
  const now = (await loadCall(svc, call.id)) ?? call;
  if (now.status === 'answered') {
    const seconds = Number.parseInt(dialDuration, 10);
    const talked = now.answered_at ? Math.max(0, Math.round((Date.now() - new Date(now.answered_at).getTime()) / 1000)) : null;
    await finish(svc, now, 'completed', Number.isFinite(seconds) ? seconds : talked, dialSid || null);
    return hangUp();
  }
  if (now.status === 'completed') return hangUp();
  await markMissed(svc, call.id);
  return twiml(takeMessage(call.id, await charityNameOf(svc, call.charity_id)));
}

// The caller's side has ended. Usually `in-after` has said so already; this
// closes a call it never spoke for, such as a caller who hung up while the
// phones rang.
async function onInStatus(svc: Service, accountSid: string, callSid: string, callStatus: string): Promise<Response> {
  if (!/^CA[0-9a-fA-F]{32}$/.test(callSid)) return ok();
  if (callStatus !== 'completed' && callStatus !== 'busy' && callStatus !== 'no-answer' &&
      callStatus !== 'failed' && callStatus !== 'canceled') {
    return ok();
  }
  const { data } = await svc.from('calls').select(CALL_FIELDS).eq('twilio_call_sid', callSid).maybeSingle();
  let call = data as unknown as CallRow | null;
  if (!call || call.direction !== 'inbound') return ok();
  if (call.twilio_account_sid !== accountSid) return refuse(403, 'forbidden');
  if (!call.ended_at && call.status === 'answered') {
    // `in-after` may be a moment behind. Give it that moment.
    await new Promise((r) => setTimeout(r, 3000));
    call = (await loadCall(svc, call.id)) ?? call;
  }
  if (call.ended_at) return ok();
  if (call.status === 'answered') {
    const talked = call.answered_at ? Math.max(0, Math.round((Date.now() - new Date(call.answered_at).getTime()) / 1000)) : null;
    await finish(svc, call, 'completed', talked, null);
  } else {
    await markMissed(svc, call.id);
  }
  return ok();
}

// Nobody took it. Said once, however many messages report it, and the push
// goes with the saying.
async function markMissed(svc: Service, callId: string): Promise<void> {
  const { data: claimed } = await svc
    .from('calls')
    .update({ status: 'missed', ended_at: new Date().toISOString(), recording_status: 'none', transcript_status: 'none' })
    .eq('id', callId)
    .eq('status', 'ringing_rep')
    .select('id');
  if (claimed && claimed.length > 0) inBackground(pushMissed(svc, callId));
}

// A push for a call nobody took: to the rep who is locked in with the
// sponsor, or to the admins when nobody is or the number matched no one
// sponsor. It names the sponsor and never the number.
async function pushMissed(svc: Service, callId: string): Promise<void> {
  const { data } = await svc.from('calls').select('id, charity_id, customer_id').eq('id', callId).maybeSingle();
  const call = data as { id: string; charity_id: string; customer_id: string | null } | null;
  if (!call) return;
  if (!call.customer_id) {
    await sendPush(svc, await adminsOf(svc, call.charity_id), {
      title: 'A call to file',
      body: 'Someone called from a number no sponsor has. It is waiting under Calls.',
      url: '/calls',
    });
    return;
  }
  const { data: sponsor } = await svc.from('customers').select('display_name').eq('id', call.customer_id).maybeSingle();
  const rep = await lockedInRep(svc, call.charity_id, call.customer_id);
  await sendPush(svc, rep ? [rep] : await adminsOf(svc, call.charity_id), {
    title: 'Missed call',
    body: `${String(sponsor?.display_name ?? 'A sponsor').slice(0, 80)} called and nobody could take it.`,
    url: `/contact/${call.customer_id}`,
  });
}

// --- Filing a call that is over -----------------------------------------------

const NOTE_WORDS: Record<string, (seconds: number | null) => string> = {
  completed: (s) => `Call through the app, ${s != null && s >= 60 ? `${Math.round(s / 60)} min` : 'under a minute'}. Recorded.`,
  no_answer: () => 'Called through the app. No answer.',
  busy: () => 'Called through the app. The line was busy.',
  canceled: () => 'Called through the app. Hung up before an answer.',
};

async function finish(
  svc: Service,
  call: CallRow,
  ending: string,
  seconds: number | null,
  dialSid: string | null,
): Promise<void> {
  const nowIso = new Date().toISOString();
  const answered = ending === 'completed';
  const patch: Record<string, unknown> = {
    status: ending,
    ended_at: call.ended_at ?? nowIso,
    duration_seconds: answered ? seconds ?? call.duration_seconds : null,
  };
  if (dialSid) patch.twilio_dial_sid = dialSid;
  if (answered && !call.answered_at) {
    patch.answered_at = new Date(Date.now() - (seconds ?? 0) * 1000).toISOString();
  }
  await svc.from('calls').update(patch).eq('id', call.id);
  // The recording's own message may already have come, so these two only
  // fill a gap and never overwrite what it said.
  const waiting = answered ? 'pending' : 'none';
  await svc.from('calls').update({ recording_status: waiting }).eq('id', call.id).is('recording_status', null);
  await svc.from('calls').update({ transcript_status: waiting }).eq('id', call.id).is('transcript_status', null);

  // A call that came in writes a note only when somebody took it: a missed
  // call or a voicemail opens no approach and is no contact.
  const words =
    call.direction === 'inbound'
      ? answered
        ? `Took a call through the app, ${seconds != null && seconds >= 60 ? `${Math.round(seconds / 60)} min` : 'under a minute'}. Recorded.`
        : undefined
      : NOTE_WORDS[ending]?.(answered ? seconds : null);
  if (!words || !call.customer_id || !call.rep_id) return;

  if (call.note_id) {
    // Already noted, and now the ending is known better: say so.
    await svc.from('notes').update({ body: words }).eq('id', call.note_id);
    return;
  }

  // Claim the note, so two messages arriving together write one.
  const { data: claimed } = await svc
    .from('calls')
    .update({ noted_at: nowIso })
    .eq('id', call.id)
    .is('noted_at', null)
    .select('id');
  if (!claimed || claimed.length === 0) return;

  const note = {
    charity_id: call.charity_id,
    customer_id: call.customer_id,
    kind: 'call',
    body: words,
    created_by: call.rep_id,
  };
  // The person the call was with, where the database can hold one (card #4).
  let made = call.contact_id
    ? await svc.from('notes').insert({ ...note, contact_id: call.contact_id }).select('id').single()
    : await svc.from('notes').insert(note).select('id').single();
  if (made.error && call.contact_id) {
    made = await svc.from('notes').insert(note).select('id').single();
  }
  if (made.error || !made.data) {
    // The note did not save. The call itself stays on record.
    await svc
      .from('calls')
      .update({ last_error: `note: ${made.error?.message ?? 'not saved'}`.slice(0, 300) })
      .eq('id', call.id);
    return;
  }
  await svc.from('calls').update({ note_id: made.data.id }).eq('id', call.id);
  await svc.from('customers').update({ last_contacted_at: nowIso }).eq('id', call.customer_id);
}

// --- The recording ------------------------------------------------------------

async function onRecording(
  svc: Service,
  main: TwilioAccount,
  call: CallRow,
  rec: { status: string; sid: string; seconds: string },
): Promise<Response> {
  if (rec.status !== 'completed') {
    if (rec.status === 'absent' || rec.status === 'failed') {
      await svc
        .from('calls')
        .update({ recording_status: rec.status === 'failed' ? 'failed' : 'none', transcript_status: 'none' })
        .eq('id', call.id)
        .is('recording_path', null);
    }
    return ok();
  }
  if (!/^RE[0-9a-fA-F]{32}$/.test(rec.sid)) return refuse(400, 'no-recording');
  const seconds = Number.parseInt(rec.seconds, 10);

  // A call that came in and nobody took: this is the message the caller
  // left. One with nothing on it (the caller hung up at the tone) is not a
  // voicemail: Twilio's copy goes and the call stays a missed one.
  const message = call.direction === 'inbound' && (call.status === 'missed' || call.status === 'ringing_rep');
  if (message && !(Number.isFinite(seconds) && seconds >= 2)) {
    await svc
      .from('calls')
      .update({ recording_status: 'none', transcript_status: 'none' })
      .eq('id', call.id)
      .is('recording_path', null);
    if (call.twilio_account_sid) {
      inBackground(twilioDelete(main, call.twilio_account_sid, `/Recordings/${rec.sid}.json`));
    }
    return ok();
  }

  // Claim it: a repeat of this message does nothing.
  const { data: claimed } = await svc
    .from('calls')
    .update({
      twilio_recording_sid: rec.sid,
      recording_seconds: Number.isFinite(seconds) ? seconds : null,
      recording_status: 'pending',
    })
    .eq('id', call.id)
    .is('twilio_recording_sid', null)
    .is('recording_path', null)
    .select('id');
  if (!claimed || claimed.length === 0) return ok();
  if (message) {
    await svc.from('calls').update({ status: 'voicemail' }).eq('id', call.id).in('status', ['missed', 'ringing_rep']);
  }

  // Twilio waits fifteen seconds for an answer and a long call's audio can
  // take longer to copy, so the answer goes back now.
  inBackground(keepRecording(svc, main, call, rec.sid, Number.isFinite(seconds) ? seconds : 0));
  return ok();
}

async function keepRecording(
  svc: Service,
  main: TwilioAccount,
  call: CallRow,
  recordingSid: string,
  seconds: number,
): Promise<void> {
  const account = call.twilio_account_sid!;

  // 1. Ask for the transcript first: it is made from Twilio's own copy.
  let transcriptAsked = false;
  if (seconds >= 2) {
    const asked = await askForTranscript(svc, main, call, recordingSid);
    transcriptAsked = asked.ok;
    await svc
      .from('calls')
      .update(
        asked.ok
          ? { transcript_status: 'pending', twilio_transcript_sid: asked.id }
          : { transcript_status: 'failed', last_error: `transcript: ${asked.reason}`.slice(0, 300) },
      )
      .eq('id', call.id);
  } else {
    await svc.from('calls').update({ transcript_status: 'none' }).eq('id', call.id);
  }

  // 2. Copy the audio into our own storage, both channels.
  const base = `${TWILIO_API}/Accounts/${account}/Recordings/${recordingSid}.mp3`;
  let audio = await twilioFetch(main, `${base}?RequestedChannels=2`);
  if (!audio.ok) {
    await audio.body?.cancel();
    audio = await twilioFetch(main, base);
  }
  if (!audio.ok) {
    await audio.body?.cancel();
    await svc
      .from('calls')
      .update({ recording_status: 'failed', last_error: `recording: download ${audio.status}` })
      .eq('id', call.id);
    return;
  }
  const bytes = new Uint8Array(await audio.arrayBuffer());
  const path = `${call.charity_id}/${call.id}.mp3`;
  const up = await svc.storage.from(BUCKET).upload(path, bytes, { contentType: 'audio/mpeg', upsert: true });
  if (up.error) {
    await svc
      .from('calls')
      .update({ recording_status: 'failed', last_error: `recording: ${up.error.message}`.slice(0, 300) })
      .eq('id', call.id);
    return;
  }
  await svc.from('calls').update({ recording_status: 'stored', recording_path: path }).eq('id', call.id);

  // 3. Twilio's copy goes once nothing is waiting on it: now, when no
  //    transcript was asked for or it has already come, and otherwise when
  //    the transcript arrives.
  const { data: after } = await svc.from('calls').select('transcript_status').eq('id', call.id).maybeSingle();
  if (!transcriptAsked || after?.transcript_status !== 'pending') {
    await dropTwilioCopy(svc, main, call.id, account, recordingSid);
  }
}

// Deletes Twilio's copy of the audio, which is billed for every month it is
// kept, once ours is safely stored.
async function dropTwilioCopy(
  svc: Service,
  main: TwilioAccount,
  callId: string,
  account: string,
  recordingSid: string,
): Promise<void> {
  const { data } = await svc.from('calls').select('recording_status').eq('id', callId).maybeSingle();
  if (data?.recording_status !== 'stored') return;
  const gone = await twilioDelete(main, account, `/Recordings/${recordingSid}.json`);
  if (gone.ok || gone.status === 404) {
    await svc.from('calls').update({ twilio_recording_sid: null }).eq('id', callId);
  }
}

// --- The transcript -----------------------------------------------------------
//
// Twilio's Batch Transcription. A transcription needs a configuration, which
// belongs to the account that holds the number and names the one address the
// result is sent to. It is made the first time and its id is kept on the line.
// These requests go to voice.twilio.com, which takes the owning account's own
// credentials: for a sub-account, its id and the token read from Twilio.

// Why Twilio refused, kept short for `last_error`: the status, Twilio's own
// code, and its words. Any Twilio id in the words is cut out, because a
// member can read `last_error` and an account's id is not theirs to see.
// deno-lint-ignore no-explicit-any
function refusal(status: number, body: any): string {
  const said = typeof body?.message === 'string' ? body.message : typeof body?.detail === 'string' ? body.detail : '';
  // "Malformed request body" alone does not say which part (2026-12-10). Keep
  // whatever else the answer carries about it, such as the field at fault.
  let more = '';
  if (body && typeof body === 'object') {
    const rest: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(body)) {
      if (['message', 'detail', 'code', 'status', 'httpStatusCode', 'more_info', 'moreInfo', 'userError', 'type'].includes(k)) continue;
      if (v == null || v === '' || (typeof v === 'object' && Object.keys(v as object).length === 0)) continue;
      rest[k] = v;
    }
    if (Object.keys(rest).length > 0) more = JSON.stringify(rest);
  }
  const words = `${said} ${more}`
    .replace(/\b[A-Z]{2}[0-9a-fA-F]{32}\b/g, '(id)')
    .replace(/\bvoice_[a-z]+_[0-9a-z]{20,}\b/g, '(id)')
    .replace(/\+?\d{10,15}\b/g, '(number)')
    .replace(/\s+/g, ' ')
    .trim();
  return `${status} ${body?.code ?? ''} ${words}`.replace(/\s+/g, ' ').trim().slice(0, 240);
}

async function ownCredentials(main: TwilioAccount, account: string): Promise<string | null> {
  const token = await accountToken(main, account);
  return token ? 'Basic ' + btoa(`${account}:${token}`) : null;
}

async function askForTranscript(
  svc: Service,
  main: TwilioAccount,
  call: CallRow,
  recordingSid: string,
): Promise<{ ok: true; id: string | null } | { ok: false; reason: string }> {
  const account = call.twilio_account_sid!;
  const auth = await ownCredentials(main, account);
  if (!auth) return { ok: false, reason: 'no credentials for the account' };
  if (!call.line_id) return { ok: false, reason: 'no line' };

  const { data: line } = await svc
    .from('phone_lines')
    .select('id, twilio_transcription_config')
    .eq('id', call.line_id)
    .maybeSingle();
  if (!line) return { ok: false, reason: 'no line' };

  let configId: string | null = line.twilio_transcription_config ?? null;
  if (!configId) {
    const made = await fetch(`${VOICE_API}/v2/Configurations/Transcription`, {
      method: 'POST',
      headers: { Authorization: auth, 'content-type': 'application/json' },
      body: JSON.stringify({
        unique_name: `charitytooling_${String(line.id).replace(/-/g, '')}`,
        description: 'Calls placed through CharityTooling',
        configuration: {
          configurationType: 'Transcription',
          transcriptionEngine: 'twilio_managed',
          language: 'en-US',
          transcriptionStatusCallback: { url: `${webhookBase()}?step=transcript`, method: 'POST' },
          // The rep's side of the joined call is the first channel.
          participantDefaults: [
            { audioChannelIndex: 1, type: 'HUMAN_AGENT' },
            { audioChannelIndex: 2, type: 'CUSTOMER' },
          ],
        },
      }),
    });
    const body = await made.json().catch(() => null);
    if (!made.ok || typeof body?.id !== 'string') {
      return { ok: false, reason: `configuration ${refusal(made.status, body)}` };
    }
    configId = body.id as string;
    await svc.from('phone_lines').update({ twilio_transcription_config: configId }).eq('id', line.id);
  }

  // Twilio refused this request three times as "Malformed request body" (code
  // 1308, which has no page), with nothing on which part: first as its
  // documentation page gives it, then with the participants named as well
  // (2026-12-10 and 11). It matches Twilio's published definition field for
  // field. What the refused requests shared, and Twilio's own example in that
  // definition does not have, is `inputSource`. So ask as the example does,
  // and if that too is called malformed, with the two required fields alone.
  // Each refusal is written to the log in full, with Twilio's id for the
  // request, which is what its support would ask for.
  // A call going out has the rep on the first channel. A call that came in
  // has the caller there, and a voicemail has the caller alone.
  const participants =
    call.direction === 'inbound'
      ? [
          { audioChannelIndex: 1, type: 'CUSTOMER' },
          { audioChannelIndex: 2, type: 'HUMAN_AGENT' },
        ]
      : [
          { audioChannelIndex: 1, type: 'HUMAN_AGENT' },
          { audioChannelIndex: 2, type: 'CUSTOMER' },
        ];
  const ways: Array<[string, Record<string, unknown>]> = [
    ['as the example', { transcriptionConfigurationId: configId, sourceId: recordingSid, participants }],
    ['the two fields alone', { transcriptionConfigurationId: configId, sourceId: recordingSid }],
  ];
  const refused: string[] = [];
  for (const [way, payload] of ways) {
    const asked = await fetch(`${VOICE_API}/v3/Transcriptions`, {
      method: 'POST',
      headers: { Authorization: auth, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = await asked.json().catch(() => null);
    if (asked.ok) {
      console.log(`transcript asked for, ${way}`);
      const id = typeof body?.transcription?.id === 'string' ? (body.transcription.id as string) : null;
      return { ok: true, id };
    }
    console.log(
      `transcript refused, ${way}: ${asked.status} request ${asked.headers.get('twilio-request-id') ?? 'unknown'} ${JSON.stringify(body)}`,
    );
    refused.push(`${way}: ${refusal(asked.status, body)}`);
    // Only a body called malformed is worth sending another way.
    if (!(asked.status === 400 && body?.code === 1308)) break;
  }
  return { ok: false, reason: `request ${refused.join('; ')}` };
}

// The result arrives as JSON at the one address the configuration names, so
// the call is found by the recording it was made from.
async function onTranscript(
  svc: Service,
  main: TwilioAccount,
  raw: string,
  signedUrl: string,
  bodyHash: string | null,
  signature: string | null,
): Promise<Response> {
  // deno-lint-ignore no-explicit-any
  let body: any = null;
  try {
    body = JSON.parse(raw);
  } catch {
    return refuse(400, 'not-json');
  }
  const accountSid = typeof body?.accountId === 'string' ? body.accountId : '';
  const recordingSid = typeof body?.sourceId === 'string' ? body.sourceId : '';
  if (!accountSid || !/^RE[0-9a-fA-F]{32}$/.test(recordingSid)) return refuse(400, 'no-recording');

  // The signature comes first, as it does for `talk`: one address for every
  // transcript, so the account the message names is all there is to check it
  // against, and nothing is looked up for a message Twilio did not sign. For
  // a JSON body Twilio signs the address, which carries the body's hash.
  if (!signature) return refuse(403, 'forbidden');
  if (!bodyHash || (await sha256Hex(raw)) !== bodyHash.toLowerCase()) return refuse(403, 'forbidden');
  if (!(await signedByTwilio({ main, accountSid, signature, url: signedUrl, fields: null }))) {
    return refuse(403, 'forbidden');
  }

  const { data: found } = await svc
    .from('calls')
    .select(CALL_FIELDS)
    .eq('twilio_recording_sid', recordingSid)
    .maybeSingle();
  const call = found as unknown as CallRow | null;
  // Not ours, or already filed and Twilio's copy gone: nothing to do.
  if (!call) return ok();
  if (call.twilio_account_sid !== accountSid) return refuse(403, 'forbidden');

  // Twilio writes the status in capitals, "COMPLETED", where its page shows
  // small letters. The first transcript it ever sent us (2026-12-11) was
  // filed as failed for that alone, so read it either way.
  const status = String(body?.status ?? '').toLowerCase();
  const sentences = Array.isArray(body?.sentences)
    ? body.sentences
    : Array.isArray(body?.transcription?.sentences)
      ? body.transcription.sentences
      : null;
  if (status === 'completed' && sentences) {
    await svc
      .from('calls')
      .update({ transcript: turnsOf(sentences, call.direction === 'inbound'), transcript_status: 'ready', last_error: null })
      .eq('id', call.id);
    // The record is filed, so the phrases kept for the call screen go. Where
    // there are none, or no table yet, this does nothing.
    await dropLiveWords(svc, call.id);
  } else {
    const code = body?.error?.code ? ` ${body.error.code}` : '';
    // Finished, and the words are not where they were looked for: keep the
    // names of what did come (never the words themselves), so the shape can
    // be read from the row.
    const shape = status === 'completed' ? `, no sentences among: ${Object.keys(body ?? {}).sort().join(', ')}` : '';
    console.log(`transcript not filed: ${body?.status ?? 'unknown'}${code}${shape}`);
    await svc
      .from('calls')
      .update({ transcript_status: 'failed', last_error: `transcript: ${body?.status ?? 'unknown'}${code}${shape}`.slice(0, 300) })
      .eq('id', call.id)
      .neq('transcript_status', 'ready');
  }
  await dropTwilioCopy(svc, main, call.id, accountSid, recordingSid);
  return ok();
}

// Twilio's sentences, as turns: who spoke, how many seconds in, the words.
// Sentences one speaker says in a row are one turn. The rep is the first
// channel of a call going out and the second of a call that came in.
// deno-lint-ignore no-explicit-any
function turnsOf(sentences: any[], cameIn = false): Array<{ who: 'rep' | 'other'; at: number; text: string }> {
  const repChannel = cameIn ? 2 : 1;
  const clean = sentences
    .filter((s) => s && typeof s.text === 'string' && s.text.trim())
    .map((s) => ({
      who: (Number(s.audioChannelIndex) === repChannel ? 'rep' : 'other') as 'rep' | 'other',
      at: Number.isFinite(Number(s.startTimeSeconds)) ? Math.max(0, Number(s.startTimeSeconds)) : 0,
      text: String(s.text).trim(),
    }))
    .sort((a, b) => a.at - b.at);
  const turns: Array<{ who: 'rep' | 'other'; at: number; text: string }> = [];
  for (const s of clean) {
    const last = turns[turns.length - 1];
    if (last && last.who === s.who) last.text += ' ' + s.text;
    else turns.push({ who: s.who, at: Math.round(s.at), text: s.text });
  }
  return turns;
}
