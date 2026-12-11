// Calls from the app (to-do card #7, step 1): the shapes and the words.

export type CallStatus =
  | 'starting'
  | 'ringing_rep'
  | 'rep_answered'
  | 'dialing'
  | 'answered'
  | 'completed'
  | 'no_answer'
  | 'busy'
  | 'failed'
  | 'rep_missed'
  | 'canceled'
  // A call that came in and nobody took (step 2): with no message, or with one.
  | 'missed'
  | 'voicemail';

export type RecordingStatus = 'pending' | 'stored' | 'failed' | 'none' | 'expired';
export type TranscriptStatus = 'pending' | 'ready' | 'failed' | 'none';

// One turn of a transcript: who spoke, how many seconds in, and the words.
export type TranscriptTurn = { who: 'rep' | 'other'; at: number; text: string };

// A call as a member reads it. Twilio's own ids are not granted to anyone
// signed in, so every read names its columns: `select('*')` is refused.
export type Call = {
  id: string;
  charity_id: string;
  line_id: string | null;
  customer_id: string | null;
  contact_id: string | null;
  rep_id: string | null;
  direction: 'outbound' | 'inbound';
  status: CallStatus;
  other_number: string | null;
  started_at: string;
  answered_at: string | null;
  ended_at: string | null;
  duration_seconds: number | null;
  notice_played_at: string | null;
  recording_status: RecordingStatus | null;
  recording_path: string | null;
  recording_seconds: number | null;
  transcript_status: TranscriptStatus | null;
  summary: string | null;
  note_id: string | null;
  created_at: string;
};

// Every column of a call but the transcript, which is read only when its fold
// is opened.
export const CALL_COLUMNS =
  'id, charity_id, line_id, customer_id, contact_id, rep_id, direction, status, other_number, ' +
  'started_at, answered_at, ended_at, duration_seconds, notice_played_at, recording_status, ' +
  'recording_path, recording_seconds, transcript_status, summary, note_id, created_at';

export type PhoneLine = {
  id: string;
  charity_id: string;
  phone_number: string;
  recording_notice: string | null;
  active: boolean;
};
export const LINE_COLUMNS = 'id, charity_id, phone_number, recording_notice, active';

export type RepPhone = {
  user_id: string;
  phone_number: string;
  verified_at: string | null;
};
export const REP_PHONE_COLUMNS = 'user_id, phone_number, verified_at';

// A US number as the line dials it, +1 and ten digits, or null when the text
// is not one. The same rule the phone-call function applies, so a button is
// never offered for a number the function would refuse.
export function usNumber(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const main = String(raw).replace(/(?:ext\.?|extension|x)\s*\d+\s*$/i, '');
  let d = main.replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('1')) d = d.slice(1);
  if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(d)) return null;
  if (/^(900|976)/.test(d)) return null;
  return `+1${d}`;
}

// +12025550142 -> (202) 555-0142. Anything else is shown as it is.
export function prettyNumber(e164: string | null | undefined): string {
  if (!e164) return '';
  const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(e164);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : e164;
}

// A call that is still going on, or about to.
export function isLive(status: CallStatus): boolean {
  return (
    status === 'starting' ||
    status === 'ringing_rep' ||
    status === 'rep_answered' ||
    status === 'dialing' ||
    status === 'answered'
  );
}

// How the rep's side of a call is carried: their own phone (Call) or the
// browser's microphone (Talk here).
export type CallVia = 'phone' | 'browser';

// What the page is open on, as a rep would say it: "this phone", "this
// computer". Talk here uses that thing's own microphone, so the words name it.
export function thisDevice(): 'phone' | 'tablet' | 'computer' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'computer';
  if (!window.matchMedia('(pointer: coarse)').matches) return 'computer';
  return window.matchMedia('(max-width: 640px), (max-height: 500px)').matches ? 'phone' : 'tablet';
}

// What the bar says while a call is going on. `who` is the person or sponsor
// being called.
export function liveLine(status: CallStatus, who: string, via: CallVia = 'phone'): string {
  switch (status) {
    case 'starting':
    case 'ringing_rep':
      return via === 'browser' ? `Connecting through this ${thisDevice()}.` : 'Your phone is ringing. Pick it up.';
    case 'rep_answered':
      if (via === 'browser') return `Connecting through this ${thisDevice()}.`;
      return who ? `Press 1 on your phone to call ${who}.` : 'Press 1 on your phone to place the call.';
    case 'dialing':
      return who ? `Ringing ${who}.` : 'Ringing.';
    case 'answered':
      return who ? `On the call with ${who}. It is recorded.` : 'On the call. It is recorded.';
    default:
      return endedLine(status, null);
  }
}

// What is said once it is over.
export function endedLine(status: CallStatus, seconds: number | null): string {
  switch (status) {
    case 'completed':
      return seconds != null ? `Call ended, ${spokenFor(seconds)}. It is in History.` : 'Call ended. It is in History.';
    case 'no_answer':
      return 'No answer. It is in History.';
    case 'busy':
      return 'The line was busy. It is in History.';
    case 'rep_missed':
      return 'You did not pick up and press 1, so nobody was called.';
    case 'canceled':
      return 'You hung up before anyone answered.';
    case 'failed':
      return 'The call did not go through.';
    default:
      return '';
  }
}

// 65 -> "1 min", 3 -> "under a minute", 840 -> "14 min".
export function spokenFor(seconds: number): string {
  if (seconds < 60) return 'under a minute';
  return `${Math.round(seconds / 60)} min`;
}

// The small line under a call in History: "14 min · answered · recorded".
export function callFacts(call: Call): string {
  const parts: string[] = [];
  if (call.status === 'completed' || call.status === 'answered') {
    if (call.duration_seconds != null) parts.push(spokenFor(call.duration_seconds));
    parts.push('answered');
  } else if (call.status === 'no_answer') parts.push('no answer');
  else if (call.status === 'busy') parts.push('busy');
  else if (call.status === 'canceled') parts.push('hung up before an answer');
  else if (call.status === 'failed') parts.push('did not go through');
  else if (call.status === 'missed') parts.push('nobody took it');
  else if (call.status === 'voicemail') {
    parts.push(call.recording_seconds != null ? `voicemail, ${call.recording_seconds} sec` : 'voicemail');
  }
  if (call.status === 'voicemail') return parts.join(' · ');
  if (call.recording_status === 'stored') parts.push('recorded');
  else if (call.recording_status === 'expired') parts.push('audio deleted after a year');
  return parts.join(' · ');
}

// A call that came in and nobody took, with or without a message.
export function isMissedIn(call: Pick<Call, 'direction' | 'status'>): boolean {
  return call.direction === 'inbound' && (call.status === 'missed' || call.status === 'voicemail');
}

// What a call that came in adds to a call's row (the phone_calls_in
// migration). Read only where that migration has run.
export type CallIn = Call & { filed_at: string | null; set_aside_at: string | null };
export const CALL_IN_COLUMNS = `${CALL_COLUMNS}, filed_at, set_aside_at`;

// 9 -> "0:09", 75 -> "1:15".
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Why a call or a code was refused, in words a rep can act on.
export function refusalWords(error: string | null | undefined): string {
  switch (error) {
    case 'no-line':
      return 'This charity has no phone line yet.';
    case 'no-rep-phone':
      return 'Save and prove your phone in Settings first.';
    case 'no-number':
      return 'There is no phone number on record.';
    case 'not-us-number':
      return 'That is not a US phone number the line can call. It needs ten digits.';
    case 'same-number':
      return 'That is your own number, or the charity’s line.';
    case 'call-in-progress':
      return 'You already have a call going. Hang up first.';
    case 'customer-archived':
      return 'This sponsor is archived.';
    case 'phone-not-configured':
      return 'Calls from the app are not switched on yet.';
    case 'twilio-failed':
      return 'The phone service did not take the call. Try again in a minute.';
    case 'talk-not-ready':
      return 'Call here is not switched on for this charity yet.';
    case 'no-microphone':
      return 'This browser was not allowed to use the microphone. Allow it for this site, then try again.';
    case 'silent-microphone':
      return 'Your microphone is giving no sound, so the other side would not hear you. No call was placed. "Test my microphone", under the buttons, shows which one works.';
    case 'no-connection':
      return `This ${thisDevice()} could not reach the phone service. Check the connection, then try again.`;
    case 'too-soon':
      return 'A code was just sent. Wait a minute before asking again.';
    case 'too-many':
      return 'Too many codes today. Try again tomorrow.';
    case 'wrong-code':
      return 'That is not the code. Listen again and retype it.';
    case 'code-expired':
      return 'That code has run out. Ask for a new one.';
    case 'no-code':
      return 'Ask for a code first.';
    case 'too-many-tries':
      return 'Too many wrong tries. Ask for a new code.';
    default:
      return 'That did not work. Try again.';
  }
}
