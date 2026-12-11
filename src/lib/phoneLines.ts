// A charity's phone line, as a super admin keeps it (to-do card #7): the
// shapes, and the words for each refusal. The database's functions check
// everything again; what is here only saves a round trip and says it plainly.

import { prettyNumber } from '@/lib/phone';

// One line as list_phone_lines() gives it, live or retired. A switch is null
// on a database where its migration has not run. Twilio's ids are not here
// whole: `account_tail` is the last four characters of the account's.
export type LineRow = {
  id: string;
  charity_id: string;
  charity_name: string;
  charity_is_sandbox: boolean;
  phone_number: string;
  active: boolean;
  talk_enabled: boolean | null;
  inbound_enabled: boolean | null;
  texts_enabled: boolean | null;
  notice_enabled: boolean | null;
  account_tail: string;
  has_number_id: boolean;
  created_at: string;
  added_by_name: string | null;
  retired_at: string | null;
  retired_by_name: string | null;
  moved_from: string | null;
  moved_to_charity_name: string | null;
};

// What was typed, as the table keeps a number: a plus, the country code, the
// digits. Ten digits, or eleven starting with 1, are taken for a US number.
// Anything typed with a plus is kept as that country's number. Null when it
// is neither.
export function tidyLineNumber(raw: string): string | null {
  const typed = raw.trim();
  const digits = typed.replace(/\D/g, '');
  let out: string;
  if (typed.startsWith('+')) out = `+${digits}`;
  else if (digits.length === 10) out = `+1${digits}`;
  else if (digits.length === 11 && digits.startsWith('1')) out = `+${digits}`;
  else return null;
  return /^\+[1-9][0-9]{7,14}$/.test(out) ? out : null;
}

// Twilio's id for an account: AC and 32 characters of 0-9 and a-f.
export function isAccountId(raw: string): boolean {
  return /^AC[0-9a-fA-F]{32}$/.test(raw.trim());
}

// Twilio's id for a number: PN and 32 characters of 0-9 and a-f.
export function isNumberId(raw: string): boolean {
  return /^PN[0-9a-fA-F]{32}$/.test(raw.trim());
}

// The word a function refused with. The database sends it as the error's
// message; a refusal for not being a super admin comes with code 42501.
export function lineRefusal(err: unknown): string {
  const e = err as { message?: unknown; code?: unknown } | null;
  const said = typeof e?.message === 'string' ? e.message.trim() : '';
  if (e?.code === '42501' || said === 'forbidden') return 'forbidden';
  return said;
}

export function lineRefusalWords(word: string): string {
  switch (word) {
    case 'forbidden':
      return 'Only a super admin can change a phone line.';
    case 'bad-number':
      return 'That is not a phone number the line can use. Type all ten digits, or a plus and the country code for a number outside the US.';
    case 'bad-account':
      return 'That is not a Twilio account id. It starts with AC and has 32 more characters, each a digit or a letter from a to f.';
    case 'bad-number-id':
      return 'That is not a Twilio number id. It starts with PN and has 32 more characters, each a digit or a letter from a to f. It can be left empty.';
    case 'charity-has-line':
      return 'That charity already has a line. Retire or move its line first.';
    case 'number-in-use':
      return 'That number is already another charity’s line. Move it from that charity instead, or retire it there first.';
    case 'same-charity':
      return 'The line is already on that charity.';
    case 'no-line':
      return 'That line is no longer active. Reload the page to see where it stands.';
    case 'no-charity':
      return 'That charity was not found. Reload the page and try again.';
    default:
      return 'That did not save. Nothing was changed. Try again.';
  }
}

// "on", "off", or nothing where the switch cannot be read.
export function switchWord(on: boolean | null): string {
  return on === null ? 'not known' : on ? 'on' : 'off';
}

// What a move will do, said before it is done. Every word of it is true of
// move_phone_line(): the old row is retired and kept, the new one starts
// with its switches off.
export function moveQuestion(line: Pick<LineRow, 'phone_number'>, from: string, to: { name: string; is_sandbox: boolean }): string {
  const number = prettyNumber(line.phone_number);
  const toName = to.is_sandbox ? `${to.name} (a sandbox)` : to.name;
  return (
    `Move ${number} from ${from} to ${toName}? ` +
    `From then on, calls and texts to this number are filed under ${to.name}, and ${to.name}'s calls and texts go out from it. ` +
    `${from} will have no line: its Call button opens each rep's own dialer again. ` +
    `Everything already in ${from}'s History stays there. ` +
    `On ${to.name} the line starts with Call here, calls coming in and texts all off, and the recording notice on: turn on what it needs on its admin page. ` +
    `People who agreed to texts from ${from} are asked again by ${to.name}. ` +
    `Nothing changes at Twilio.`
  );
}

export function retireQuestion(line: Pick<LineRow, 'phone_number'>, charityName: string): string {
  const number = prettyNumber(line.phone_number);
  return (
    `Retire ${number} as ${charityName}'s line? ` +
    `Its Call button will open each rep's own dialer again, calls coming in to the number will be turned away, and texts to it will not be filed. ` +
    `Everything already in History stays. The number is not released at Twilio, and it can be added again later, here or on another charity.`
  );
}

// 11 Dec 2026, in the reader's own way of writing a date.
export function dayWords(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

// How a retired line ended, in a few words.
export function endWords(l: Pick<LineRow, 'moved_to_charity_name' | 'retired_at' | 'retired_by_name'>): string {
  const what = l.moved_to_charity_name ? `moved to ${l.moved_to_charity_name}` : 'retired';
  const when = l.retired_at ? ` on ${dayWords(l.retired_at)}` : '';
  const who = l.retired_by_name ? ` by ${l.retired_by_name}` : '';
  return `${what}${when}${who}`;
}
