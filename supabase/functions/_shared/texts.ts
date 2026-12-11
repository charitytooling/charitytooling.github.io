// Text messages on a charity's line (to-do card #7, step 5): what the two
// text functions share. phone-text sends; text-webhook takes Twilio's
// messages about a text. Nothing else imports this file, so a change here
// owes a deploy of those two and no other.
//
// Every pick the owner may want changed is a constant in this file.

// The longest text a rep may write: three ordinary texts' worth.
export const TEXT_MAX_CHARS = 480;
// One text to a number, then a short wait, so a double press sends once.
export const TEXT_GAP_MS = 10_000;
// The most texts a line sends in a day.
export const TEXTS_A_DAY = 250;

// The words the carriers reserve, as Twilio's "Advanced Opt-Out" page lists
// them on 2026-12-11. Twilio acts on them by itself: after a stop word it
// refuses every send to that person from the line (error 21610) until they
// send a start word. It still passes the text on to us, which is how the app
// knows, shows it, and stops offering to text that number.
const STOP_WORDS = ['STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT', 'REVOKE', 'OPTOUT'];
const START_WORDS = ['START', 'UNSTOP', 'YES'];
const HELP_WORDS = ['HELP', 'INFO'];

export type Keyword = 'stop' | 'start' | 'help';

// Whether a text that came in is one of those words and nothing else.
// `optOutType` is what Twilio itself says it was, sent only where its
// Advanced Opt-Out is switched on; when present it wins.
export function keywordOf(body: string, optOutType = ''): Keyword | null {
  const said = optOutType.trim().toUpperCase();
  if (said === 'STOP') return 'stop';
  if (said === 'START') return 'start';
  if (said === 'HELP') return 'help';
  const word = body.trim().replace(/[.!]+$/, '').toUpperCase();
  if (STOP_WORDS.includes(word)) return 'stop';
  if (START_WORDS.includes(word)) return 'start';
  if (HELP_WORDS.includes(word)) return 'help';
  return null;
}

// What the first text to a number ends with: who it is from and how to stop
// it. The carriers ask for both.
export function firstTextTail(charityName: string): string {
  const name = charityName.trim().slice(0, 60);
  return name ? `\n${name}. Reply STOP to opt out.` : '\nReply STOP to opt out.';
}

// Our own status for each of Twilio's. A text Twilio has only taken is
// "queued" here whatever Twilio calls that.
const FROM_TWILIO: Record<string, string> = {
  accepted: 'queued',
  scheduled: 'queued',
  queued: 'queued',
  sending: 'sending',
  sent: 'sent',
  delivered: 'delivered',
  read: 'delivered',
  undelivered: 'undelivered',
  failed: 'failed',
  canceled: 'failed',
};

export function statusFromTwilio(twilioStatus: string): string | null {
  return FROM_TWILIO[twilioStatus.trim().toLowerCase()] ?? null;
}

// Twilio does not promise its delivery reports arrive in order. A status is
// taken only when it is further along than the one the row has, and a text
// that has reached an ending stays there.
const RANK: Record<string, number> = {
  starting: 0,
  queued: 1,
  sending: 2,
  sent: 3,
  delivered: 4,
  undelivered: 4,
  failed: 4,
};

// The statuses a row may be in for `next` to be taken.
export function statusesBefore(next: string): string[] {
  const at = RANK[next];
  if (at == null) return [];
  return Object.keys(RANK).filter((s) => RANK[s] < at);
}

// Twilio's errors that mean the person has said STOP to this line.
export function meansOptedOut(code: number | null | undefined): boolean {
  return code === 21610;
}

function env(name: string): string | undefined {
  // Read late, so this file can be loaded where there is no Deno (the tests).
  // deno-lint-ignore no-explicit-any
  return (globalThis as any).Deno?.env?.get(name) ?? undefined;
}

// Where Twilio sends its messages about texts. Built from the project's own
// address, so the address Twilio is given and the address the signature is
// checked against are the same string.
export function textWebhookBase(): string {
  const set = env('TEXT_WEBHOOK_URL');
  if (set) return set.replace(/\/+$/, '');
  return `${(env('SUPABASE_URL') ?? '').replace(/\/+$/, '')}/functions/v1/text-webhook`;
}

// The address a text's delivery reports come back to. It names our row, so a
// report that arrives before Twilio's own id is saved still finds it.
export function textStatusUrl(textId: string): string {
  return `${textWebhookBase()}?step=status&text=${encodeURIComponent(textId)}`;
}
