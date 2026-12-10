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
  // Kept in a `fact_*` column, which is there only once the charity_facts
  // migration has run. Not offered before then.
  fact?: boolean;
  // Kept in `profiles.email_signature`, which is there only once the
  // profile_email_signature migration has run. Not offered before then.
  signature?: boolean;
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
  { key: 'charity.what_we_do', label: 'What we do', group: 'charity', fact: true },
  { key: 'charity.who_we_serve', label: 'Who we serve', group: 'charity', fact: true },
  { key: 'charity.where_we_serve', label: 'Where we serve', group: 'charity', fact: true },
  { key: 'charity.story_1', label: 'Story', group: 'charity', fact: true },
  { key: 'charity.story_2', label: 'Second story', group: 'charity', fact: true, optional: true },
  { key: 'charity.form_990_year', label: 'Filing year', group: 'charity', fact: true },
  { key: 'charity.revenue', label: 'Revenue', group: 'charity', fact: true },
  { key: 'charity.people_helped', label: 'People helped', group: 'charity', fact: true },
  { key: 'charity.program_percent', label: 'Share to the work', group: 'charity', fact: true },
  { key: 'charity.form_990_url', label: 'Filing link', group: 'charity', fact: true },
  { key: 'charity.next_contact_name', label: 'Next person to speak to', group: 'charity', fact: true },
  { key: 'charity.next_contact_title', label: 'Their title', group: 'charity', fact: true },
  { key: 'charity.tax_receipt_answer', label: 'Tax-receipt answer', group: 'charity', fact: true },
  { key: 'charity.reporting_promise', label: 'Reporting promise', group: 'charity', fact: true },
  { key: 'rep.name', label: 'Your name', group: 'rep' },
  { key: 'rep.signature', label: 'Your signature', group: 'rep', signature: true },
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
// `has` is which of the later columns the database has yet.
export function fieldsFor(scope: FieldScope, has: { facts: boolean; signature: boolean }): FieldDef[] {
  return FIELDS.filter(
    (f) => !f.hidden && inScope(f, scope) && (has.facts || !f.fact) && (has.signature || !f.signature),
  );
}

// The label a gap shows for the signature, so a screen can point at Settings.
export const SIGNATURE_LABEL = 'Your signature';

// The label a gap shows for the rep's own name, so a screen can point at Settings.
export const REP_NAME_LABEL = 'Your name';

// Where a gap is closed for good, by the name the email notice shows for it:
// on the charity's page, in Settings (the signature, and the rep's own
// name), or under People on the sponsor's record. Anything else is typed
// over in the email: a name typed by hand that is not a field.
export type GapHome = 'charity' | 'signature' | 'name' | 'person' | 'email';

export function gapHome(name: string): GapHome {
  const f = FIELDS.find((x) => x.label === name || x.key === name);
  if (!f) return 'email';
  if (f.signature) return 'signature';
  if (f.group === 'person') return 'person';
  if (f.group === 'charity') return 'charity';
  if (f.group === 'rep') return 'name';
  return 'email';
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
  const values: FieldValues = {
    'charity.name': name,
    // The name the app shows, unless the charity saved a legal name that differs.
    'charity.legal_name': trimmed(c.fact_legal_name) || name,
    'charity.ein': trimmed(c.ein),
    'charity.check_payable_to': trimmed(c.check_payable_to),
    'charity.grant_address': grantAddress(c),
    'charity.ach': isGateOpen('ach', c) ? 'yes, ask and I will send the bank details' : 'no, checks only',
  };
  // Each fact field is its column with `fact_` in front. Before the
  // migration the columns are absent and every one reads as empty.
  for (const f of FIELDS) {
    if (f.fact) values[f.key] = trimmed(c[factColumn(f.key)]);
  }
  return values;
}

export type FactColumn = Extract<keyof CharityRow, `fact_${string}`>;

function factColumn(key: string): FactColumn {
  return `fact_${key.slice('charity.'.length)}` as FactColumn;
}

// The facts form (Admin, the charity, Charity facts): its sections, and for
// each box the column it saves to.
export interface FactBox {
  column: FactColumn;
  label: string;
  hint?: string;
  lines?: number;
  optional?: boolean;
}

export const FACT_SECTIONS: { title: string; boxes: FactBox[] }[] = [
  {
    title: 'Who you are',
    boxes: [
      { column: 'fact_legal_name', label: 'Legal name, if different', hint: 'Leave empty to use the name above.', optional: true },
      { column: 'fact_what_we_do', label: 'What you do, in a sentence or two', lines: 3 },
      { column: 'fact_who_we_serve', label: 'Who you serve', hint: 'Finishes the sentence "We serve ...".', lines: 2 },
      { column: 'fact_where_we_serve', label: 'Where', hint: 'For example "anywhere in Texas".' },
    ],
  },
  {
    title: 'Stories',
    boxes: [
      { column: 'fact_story_1', label: 'A true story', hint: 'Two or three sentences. No name without permission.', lines: 3 },
      { column: 'fact_story_2', label: 'A second story', lines: 3, optional: true },
    ],
  },
  {
    title: 'From the latest IRS filing',
    boxes: [
      { column: 'fact_form_990_year', label: 'Year of the filing' },
      { column: 'fact_revenue', label: 'Revenue that year', hint: 'As you would say it: "$412,000".' },
      { column: 'fact_people_helped', label: 'People helped that year', hint: 'As you would say it: "about 140 people".' },
      { column: 'fact_program_percent', label: 'Share of income that goes to the work', hint: 'For example "97%". Check it against the filing.' },
      { column: 'fact_form_990_url', label: 'Link to the filing' },
    ],
  },
  {
    title: 'Who a sponsor speaks to next',
    boxes: [
      { column: 'fact_next_contact_name', label: 'Name' },
      { column: 'fact_next_contact_title', label: 'Title' },
    ],
  },
  {
    title: 'Promises',
    boxes: [
      { column: 'fact_tax_receipt_answer', label: 'Will the donor get a tax receipt?', lines: 4 },
      { column: 'fact_reporting_promise', label: 'What you report back on a grant', lines: 3 },
    ],
  },
];

// The answer most charities give about a grant from a donor-advised fund.
// Offered in the form to start from; nothing is saved until the admin saves.
export const STANDARD_TAX_RECEIPT_ANSWER =
  "No, and the donor does not need one from us. A donor gets the tax deduction when they give to their donor-advised fund, and the receipt for that comes from the fund's sponsor. A grant from the fund comes to us from the sponsor, so we send the sponsor a written acknowledgment of the grant.";

// The facts still empty for a charity, by label: the boxes of the form that
// are not optional, and the three kept elsewhere that wording leans on.
export function factsMissing(c: Partial<CharityRow> | null | undefined): string[] {
  if (!c) return [];
  const out: string[] = [];
  if (!trimmed(c.ein)) out.push('EIN');
  for (const section of FACT_SECTIONS) {
    for (const box of section.boxes) {
      if (!box.optional && !trimmed(c[box.column])) out.push(box.label);
    }
  }
  if (!trimmed(c.check_payable_to)) out.push('Checks payable to');
  if (!grantAddress(c)) out.push('Mailing address for grants');
  return out;
}

export const FACTS_COUNTED =
  3 + FACT_SECTIONS.reduce((n, s) => n + s.boxes.filter((b) => !b.optional).length, 0);

// The mailing address for grants, for the form to show where it is kept.
export function grantAddressLine(c: Partial<CharityRow>): string {
  return grantAddress(c);
}

export function repFieldValues(profile: { full_name?: string | null } | null | undefined): FieldValues {
  return { 'rep.name': trimmed(profile?.full_name) };
}

// A signature as it reads under one charity. It may name the charity or the
// rep, so one signature serves a rep who works for two charities. A field
// that cannot be filled stays as a marker, and the email will not send.
export function signatureValue(signature: string | null | undefined, values: FieldValues): string {
  const text = trimmed(signature);
  return text ? fillFields(text, values, 'charity').text : '';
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
