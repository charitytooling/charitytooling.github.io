// Fill-in fields (to-do card #8).
//
// A field names a fact instead of repeating it: `{{charity.ein}}`. Email
// templates, FAQ answers and call script steps are written once and filled
// when shown, from whichever charity is active.
//
// One rule holds everywhere: an empty fact is never a blank. `fillFields`
// leaves a marker where the value would be, and says what was missing, so a
// screen can show the gap and an email can refuse to send with one in it.

import type { Database } from '@/lib/database.types';
import { isGateOpen } from '@/lib/donationGate';

type CharityRow = Database['public']['Tables']['charities']['Row'];

export type FieldGroup = 'charity' | 'rep' | 'person';

export interface FieldDef {
  key: string;
  // What a person calls it: on the "Insert a fact" buttons and in a gap.
  label: string;
  group: FieldGroup;
  // An optional fact that is empty leaves no trace instead of a gap.
  optional?: boolean;
  // An older spelling that still fills in but is not offered for new wording.
  hidden?: boolean;
}

// Where a piece of wording is shown. An email knows the sponsor and the
// person it goes to. The FAQ and the call script are about the charity, so
// the person fields are not fields there.
export type FieldScope = 'email' | 'charity';

export const FIELDS: FieldDef[] = [
  { key: 'charity.name', label: 'Charity name', group: 'charity' },
  { key: 'charity.legal_name', label: 'Legal name', group: 'charity' },
  { key: 'charity.ein', label: 'EIN', group: 'charity' },
  { key: 'charity.check_payable_to', label: 'Checks payable to', group: 'charity' },
  { key: 'charity.grant_address', label: 'Grant address', group: 'charity' },
  { key: 'charity.ach', label: 'ACH', group: 'charity' },
  { key: 'rep.name', label: 'Your name', group: 'rep' },
  { key: 'contact.first_name', label: 'First name', group: 'person' },
  { key: 'contact.last_name', label: 'Last name', group: 'person' },
  { key: 'contact.email', label: 'Their email', group: 'person' },
  { key: 'contact.phone', label: 'Their phone', group: 'person' },
  { key: 'contact.note', label: 'Note on the person', group: 'person' },
  { key: 'customer.display_name', label: 'Sponsor name', group: 'person' },
  // The spellings templates used before `contact.*` existed.
  { key: 'customer.first_name', label: 'First name', group: 'person', hidden: true },
  { key: 'customer.last_name', label: 'Last name', group: 'person', hidden: true },
  { key: 'customer.email', label: 'Their email', group: 'person', hidden: true },
  { key: 'customer.phone', label: 'Their phone', group: 'person', hidden: true },
];

const BY_KEY = new Map(FIELDS.map((f) => [f.key, f]));

function inScope(f: FieldDef, scope: FieldScope): boolean {
  return scope === 'email' || f.group !== 'person';
}

// The fields to offer on the "Insert a fact" buttons for a piece of wording.
export function fieldsFor(scope: FieldScope): FieldDef[] {
  return FIELDS.filter((f) => !f.hidden && inScope(f, scope));
}

export function fieldToken(key: string): string {
  return `{{${key}}}`;
}

export type FieldValues = Record<string, string>;

function trimmed(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

// The mailing address for grants as one line: the check "mail to" lines from
// Donation instructions.
function grantAddress(c: Partial<CharityRow>): string {
  const cityState = [trimmed(c.check_mail_to_city), trimmed(c.check_mail_to_state)].filter(Boolean).join(', ');
  const last = [cityState, trimmed(c.check_mail_to_postal_code)].filter(Boolean).join(' ');
  return [trimmed(c.check_mail_to_line1), trimmed(c.check_mail_to_line2), last].filter(Boolean).join(', ');
}

// A charity's values, from where they are already kept. The payee has no
// fallback to the charity's name: a wrong payee costs a returned check.
// Bank numbers are never a value. `charity.ach` says yes or no and no more,
// by the same test that lights ACH up on the Donation modal.
export function charityFieldValues(c: Partial<CharityRow> | null | undefined): FieldValues {
  if (!c) return {};
  const name = trimmed(c.name);
  return {
    'charity.name': name,
    'charity.legal_name': name,
    'charity.ein': trimmed(c.ein),
    'charity.check_payable_to': trimmed(c.check_payable_to),
    'charity.grant_address': grantAddress(c),
    'charity.ach': isGateOpen('ach', c) ? 'yes, ask and I will send the bank details' : 'no, checks only',
  };
}

export function repFieldValues(profile: { full_name?: string | null } | null | undefined): FieldValues {
  return { 'rep.name': trimmed(profile?.full_name) };
}

// A stretch of filled wording: words as typed, a value that came from a
// fact, or a gap where a fact is missing.
export interface FilledPiece {
  kind: 'text' | 'value' | 'gap';
  text: string;
}

export interface Filled {
  pieces: FilledPiece[];
  // The same wording as one string, each gap written as a `[[...]]` marker.
  text: string;
  // Labels of the facts that are empty, each once, in order.
  missing: string[];
  // Field names that are not fields here: misspelt, or a person field
  // outside an email.
  unknown: string[];
}

const TOKEN = /\{\{\s*([\w.]+)\s*\}\}/g;
const EMPTY_WORDS = 'not filled in yet';
const UNKNOWN_WORDS = 'not a field here';

// A gap as it reads inside an email body, where it can be typed over.
const MARKER = new RegExp(`\\[\\[([^\\[\\]\\n]{1,80}): (?:${EMPTY_WORDS}|${UNKNOWN_WORDS})\\]\\]`, 'g');

// An optional fact that is empty takes a paragraph of its own with it.
function dropEmptyOptionalParagraphs(source: string, values: FieldValues, scope: FieldScope): string {
  const isEmptyOptional = (key: string) => {
    const f = BY_KEY.get(key);
    return !!f && !!f.optional && inScope(f, scope) && !trimmed(values[key]);
  };
  let any = false;
  source.replace(TOKEN, (m, key: string) => {
    if (isEmptyOptional(key)) any = true;
    return m;
  });
  if (!any) return source;
  return source
    .split(/\n{2,}/)
    .filter((para) => {
      let hadOptional = false;
      const rest = para.replace(TOKEN, (m, key: string) => {
        if (isEmptyOptional(key)) {
          hadOptional = true;
          return '';
        }
        return m;
      });
      return !(hadOptional && rest.trim() === '');
    })
    .join('\n\n');
}

export function fillFields(source: string, values: FieldValues, scope: FieldScope): Filled {
  const pieces: FilledPiece[] = [];
  const missing: string[] = [];
  const unknown: string[] = [];
  const push = (kind: FilledPiece['kind'], text: string) => {
    if (!text) return;
    const last = pieces[pieces.length - 1];
    if (kind === 'text' && last?.kind === 'text') last.text += text;
    else pieces.push({ kind, text });
  };

  const text = dropEmptyOptionalParagraphs(source, values, scope);
  let at = 0;
  for (const m of text.matchAll(TOKEN)) {
    push('text', text.slice(at, m.index));
    at = m.index + m[0].length;
    const key = m[1];
    const f = BY_KEY.get(key);
    if (!f || !inScope(f, scope)) {
      if (!unknown.includes(key)) unknown.push(key);
      push('gap', `${key}: ${UNKNOWN_WORDS}`);
      continue;
    }
    const value = trimmed(values[key]);
    if (value) push('value', value);
    else if (!f.optional) {
      if (!missing.includes(f.label)) missing.push(f.label);
      push('gap', `${f.label}: ${EMPTY_WORDS}`);
    }
  }
  push('text', text.slice(at));

  return {
    pieces,
    text: pieces.map((p) => (p.kind === 'gap' ? `[[${p.text}]]` : p.text)).join(''),
    missing,
    unknown,
  };
}

// What is still open in wording a rep may have edited since it was filled:
// the names in the markers left, plus any field that was typed in by hand
// and never filled. Empty when it is ready to go.
export function openGaps(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(MARKER)) if (!out.includes(m[1])) out.push(m[1]);
  for (const m of text.matchAll(TOKEN)) if (!out.includes(m[1])) out.push(m[1]);
  return out;
}

// "EIN", "EIN and Legal name", "EIN, Legal name and ACH".
export function listWords(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
