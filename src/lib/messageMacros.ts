import { FIELDS, fillFields, listWords, openGaps, type FieldValues } from './fields';
import { addToMessage } from './materials';

export type Macro = { id: string; name: string; text: string };
export const macroKey = (user: string, charity: string) =>
  'ct.macros.v1.' + JSON.stringify([user, charity]);

// Do not make private contact notes, raw addresses or signatures available
// through the picker. New emails already include the rep's signature.
export const macroFields = FIELDS.filter(f => !f.hidden && !f.signature && f.key !== 'charity.ach' &&
  (f.group !== 'person' || ['contact.first_name', 'contact.last_name', 'customer.display_name'].includes(f.key)));

export function invalidMacro(text: string): string | null {
  const rest = text.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (token, key) =>
    macroFields.some(f => f.key === key) ? '' : token);
  return /\{\{|\}\}/.test(rest) || openGaps(rest).length
    ? 'Replace the unknown or incomplete field using Insert a field.' : null;
}

export function expandMacro(text: string, values: FieldValues) {
  const invalid = invalidMacro(text);
  if (invalid) return { text: '', problem: invalid };
  const filled = fillFields(text, values, 'email');
  const gaps = openGaps(filled.text);
  const problem = gaps.length ? 'Missing ' + listWords(gaps) + '. Edit this macro or fill in the details first.'
    : !filled.text.trim() || /\{\{|\}\}/.test(filled.text) ? 'This macro needs a value before you can insert it.' : null;
  return { text: filled.text.trim(), problem };
}

export function addMacros(body: string, parts: string[], channel: 'email' | 'text', signature = '') {
  if (!parts.length) return body;
  if (channel === 'email') {
    const sig = signature.trim();
    const signed = body.trimEnd() === sig || body.trimEnd().endsWith('\n' + sig);
    return addToMessage(body, parts.join('\n\n'), signed ? sig : '');
  }
  return [body.trimEnd(), ...parts].filter(Boolean).join(' ');
}

export function readMacros(key: string): Macro[] {
  const raw = window.localStorage.getItem(key);
  if (raw === null) return [];
  const items: unknown = JSON.parse(raw);
  if (!Array.isArray(items) || !items.every(item => item && typeof item.id === 'string' &&
      typeof item.name === 'string' && typeof item.text === 'string')) {
    throw new Error('Invalid macro list');
  }
  return items;
}

// Never overwrite a different version from another tab.
export function writeMacros(key: string, previous: Macro[], next: Macro[]) {
  if (JSON.stringify(readMacros(key)) !== JSON.stringify(previous)) {
    throw new Error('Your macros changed in another tab. Reopen Macros to see the latest copy.');
  }
  if (next.length) window.localStorage.setItem(key, JSON.stringify(next));
  else window.localStorage.removeItem(key);
}
