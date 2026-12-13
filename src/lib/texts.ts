// Text messages on a charity's line (to-do card #7, step 5): the shapes and
// the words.

export type TextStatus =
  | 'starting'
  | 'queued'
  | 'sending'
  | 'sent'
  | 'delivered'
  | 'undelivered'
  | 'failed'
  | 'refused'
  | 'received';

// A text as a member reads it. Twilio's own ids are not granted to anyone
// signed in, so every read names its columns: `select('*')` is refused.
export type TextMessage = {
  id: string;
  charity_id: string;
  customer_id: string | null;
  contact_id: string | null;
  rep_id: string | null;
  direction: 'outbound' | 'inbound';
  status: TextStatus;
  other_number: string | null;
  body: string;
  media_count: number;
  keyword: 'stop' | 'start' | 'help' | null;
  error_code: number | null;
  refused_for: string | null;
  set_aside_at: string | null;
  created_at: string;
};

export const TEXT_COLUMNS =
  'id, charity_id, customer_id, contact_id, rep_id, direction, status, other_number, body, media_count, ' +
  'keyword, error_code, refused_for, set_aside_at, created_at';

// What the app knows about one number, for one charity.
export type TextNumber = {
  phone_number: string;
  agreed_at: string | null;
  opted_out_at: string | null;
};
export const TEXT_NUMBER_COLUMNS = 'phone_number, agreed_at, opted_out_at';

// The longest text a rep may write. The phone-text function holds the same
// figure and is the one that counts.
export const TEXT_MAX_CHARS = 480;

// What the first text to a number ends with. The function adds it; the
// composer shows it so the rep is not surprised.
export function firstTextTail(charityName: string): string {
  const name = charityName.trim();
  return name ? `${name}. Reply STOP to opt out.` : 'Reply STOP to opt out.';
}

// A text that has not reached an ending yet, so its row is worth reading again.
export function isOnItsWay(t: Pick<TextMessage, 'direction' | 'status'>): boolean {
  return t.direction === 'outbound' && (t.status === 'starting' || t.status === 'queued' || t.status === 'sending' || t.status === 'sent');
}

// Whether a text did not go, and History should say so in red.
export function didNotGo(t: Pick<TextMessage, 'status'>): boolean {
  return t.status === 'failed' || t.status === 'undelivered' || t.status === 'refused';
}

// Why a text failed or was not delivered, in plain words, from Twilio's
// error number. The numbers and their meanings are Twilio's public ones.
export function errorWords(code: number | null | undefined): string {
  switch (code) {
    case 21610:
      return 'This number has asked not to be texted. They replied STOP.';
    case 21211:
    case 21614:
      return 'This is not a number that can take a text. It may be a landline.';
    case 21408:
      return 'The line is not allowed to text numbers in that region.';
    case 30003:
      return 'Their phone could not be reached. It may be off or out of range.';
    case 30004:
      return 'The message was blocked on its way to their phone.';
    case 30005:
      return 'The carrier does not know this number. It may no longer be in use.';
    case 30006:
      return 'This number cannot take a text. It may be a landline.';
    case 30007:
      return 'The carrier filtered the message out as unwanted.';
    case 30008:
      return 'The carrier did not deliver it and gave no reason.';
    case 30032:
    case 30034:
      return 'The charity’s number is not yet registered to send texts. The owner finishes that at Twilio.';
    default:
      return code ? `The phone service gave error ${code}.` : 'The phone service gave no reason.';
  }
}

// The line under a text in History: how far it got.
export function statusLine(t: Pick<TextMessage, 'direction' | 'status' | 'error_code' | 'refused_for'>): string {
  if (t.direction === 'inbound') return '';
  switch (t.status) {
    case 'starting':
    case 'queued':
    case 'sending':
      return 'Sending…';
    case 'sent':
      return 'Sent. The carrier has not said it was delivered yet.';
    case 'delivered':
      return 'Delivered.';
    case 'undelivered':
      return `Not delivered. ${errorWords(t.error_code)}`;
    case 'failed':
      return `Not sent. ${errorWords(t.error_code)}`;
    case 'refused':
      return 'Not sent. This number has asked not to be texted. They replied STOP.';
    default:
      return '';
  }
}

// What a reserved word that came in did.
export function keywordLine(keyword: TextMessage['keyword']): string {
  switch (keyword) {
    case 'stop':
      return 'They asked to stop getting texts. The line will not text this number again unless they text START.';
    case 'start':
      return 'They asked to get texts again.';
    case 'help':
      return 'They asked for help. The phone service answered with how to stop the texts.';
    default:
      return '';
  }
}

// What the screen says when the phone-text function refuses a send.
export function textRefusalWords(error: string | null | undefined, code?: number | null): string {
  switch (error) {
    case 'meeting-changed':
      return 'Check the meeting link, time and phone number before sending. Open the calendar to see the latest details.';
    case 'texts-off':
    case 'texts-not-ready':
    case 'phone-not-configured':
      return 'Texts are not switched on for this charity yet.';
    case 'no-line':
      return 'This charity has no phone line yet.';
    case 'empty':
      return 'Write something first.';
    case 'too-long':
      return `That is too long for a text. Keep it to ${TEXT_MAX_CHARS} characters.`;
    case 'no-number':
      return 'There is no phone number on record.';
    case 'not-us-number':
      return 'That is not a US phone number the line can text. It needs ten digits.';
    case 'same-number':
      return 'That is the charity’s own line.';
    case 'customer-archived':
      return 'This sponsor is archived.';
    case 'opted-out':
      return 'This number has asked not to be texted. They replied STOP, so nothing was sent.';
    case 'need-agreement':
      return 'Tick the box to say this person agreed to get texts, then send.';
    case 'too-soon':
      return 'A text just went to this number. Wait a few seconds.';
    case 'too-many':
      return 'The line has sent as many texts as it may in a day. Try again tomorrow.';
    case 'twilio-failed':
      return `The text was not sent. ${errorWords(code)}`;
    case 'forbidden':
    case 'unauthorized':
      return 'You are not signed in as a member of this charity.';
    default:
      return 'The text was not sent. Try again in a minute.';
  }
}

// The texts nobody could put on a sponsor, one group for each number they
// came from, each group newest first, the groups by their newest text.
export type TextsFromNumber = { key: string; number: string | null; texts: TextMessage[] };
export function byNumber(texts: TextMessage[]): TextsFromNumber[] {
  const groups = new Map<string, TextsFromNumber>();
  for (const t of texts) {
    // A text with no number at all stands by itself.
    const key = t.other_number ?? `none:${t.id}`;
    const had = groups.get(key);
    if (had) had.texts.push(t);
    else groups.set(key, { key, number: t.other_number, texts: [t] });
  }
  return [...groups.values()];
}
