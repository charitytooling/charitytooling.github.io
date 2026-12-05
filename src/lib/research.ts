// Shapes and small pure helpers for research findings: facts the research
// scripts found in public sources, held in `research_findings` until a rep
// accepts, edits or rejects them. Kept free of React and Supabase so the
// loader's assumptions and the panel's rendering can be reasoned about (and
// exercised) on their own.
import type { Database, Json } from '@/lib/database.types';
import { isFitScope, type Fit, type FitPatch } from '@/lib/fit';

export type FindingRow = Database['public']['Tables']['research_findings']['Row'];
export type FindingField = FindingRow['field'];
export type ScalarField = 'website' | 'filing_phone' | 'website_phone';

// proposed_value for website / filing_phone / website_phone.
export type ScalarValue = { value: string };

// proposed_value for a suggested person.
export type ContactValue = {
  name?: string | null;
  title?: string | null;
  email?: string | null;
  phone?: string | null;
  role?: string | null;
  background?: string | null;
};

// proposed_value for a fit suggestion. Agreeing saves it to the record as its
// fit (see fitPatchFromSuggestion); it never archives anything, the rep still
// does that by hand.
export type FitValue = {
  suggestion: 'keep' | 'archive' | 'unsure';
  scope?: string | null;
  restriction?: string | null;
  note?: string | null;
};

// What accepting a person writes to customer_contacts.
export type ContactPatch = {
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  note: string | null;
};

export const FIELD_LABEL: Record<FindingField, string> = {
  website: 'Website',
  filing_phone: 'Phone on the Form 990',
  website_phone: 'Phone on their website',
  contact: 'Person',
  fit: 'Fit',
};

export const SOURCE_LABEL: Record<FindingRow['source_kind'], string> = {
  filing: 'Public Form 990',
  website: 'Their website',
  web_search: 'Web search',
};

export function isScalarField(field: FindingField): field is ScalarField {
  return field === 'website' || field === 'filing_phone' || field === 'website_phone';
}

function asObject(v: Json | null | undefined): Record<string, Json | undefined> {
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}

function str(v: Json | undefined): string | null {
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

export function scalarValue(v: Json | null | undefined): string {
  return str(asObject(v).value) ?? '';
}

export function contactValue(v: Json | null | undefined): ContactValue {
  const o = asObject(v);
  return {
    name: str(o.name),
    title: str(o.title),
    email: str(o.email),
    phone: str(o.phone),
    role: str(o.role),
    background: str(o.background),
  };
}

export function fitValue(v: Json | null | undefined): FitValue {
  const o = asObject(v);
  const s = str(o.suggestion);
  return {
    suggestion: s === 'keep' || s === 'archive' ? s : 'unsure',
    scope: str(o.scope),
    restriction: str(o.restriction),
    note: str(o.note),
  };
}

// A suggestion speaks in actions (keep, archive); the record stores a
// judgment (fit, not_fit), so nothing on a record reads like an instruction
// to archive.
export const FIT_FROM_SUGGESTION: Record<FitValue['suggestion'], Fit> = {
  keep: 'fit',
  archive: 'not_fit',
  unsure: 'unsure',
};

// What agreeing with a fit suggestion writes to the customer. A scope the
// record cannot hold ("unclear") is left empty; the note falls back to the
// restriction when the suggestion has no note of its own.
export function fitPatchFromSuggestion(v: FitValue, findingId: string): Required<FitPatch> {
  return {
    fit: FIT_FROM_SUGGESTION[v.suggestion],
    fit_scope: isFitScope(v.scope) ? v.scope : null,
    fit_note: v.note ?? v.restriction ?? null,
    fit_source: 'suggestion',
    fit_finding_id: findingId,
  };
}

// "Jane Q. Doe, CAP" -> ["Jane", "Q. Doe"]. Credentials after a comma are
// dropped; a single-word name lands in first_name.
export function splitName(name: string | null | undefined): [string | null, string | null] {
  const clean = (name ?? '').split(',')[0].trim().replace(/\s+/g, ' ');
  if (!clean) return [null, null];
  const i = clean.indexOf(' ');
  if (i < 0) return [clean, null];
  return [clean.slice(0, i), clean.slice(i + 1)];
}

// The contact row a suggested person becomes. Title and background go into
// the note, with the page they came from, so the rep who calls later can see
// who this is and where the detail was found.
export function contactPatch(v: ContactValue, sourceUrl: string | null): ContactPatch {
  const [first, last] = splitName(v.name);
  const lines = [v.title, v.background, sourceUrl ? `Source: ${sourceUrl}` : null].filter(
    (x): x is string => !!x,
  );
  return {
    first_name: first,
    last_name: last,
    email: v.email ?? null,
    phone: v.phone ?? null,
    note: lines.length ? lines.join('\n') : null,
  };
}

// True when a contact row carries nothing a rep typed, so a suggested person
// can fill it instead of adding a second row beside an empty one.
export function isBlankContact(c: {
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  note: string | null;
}): boolean {
  return ![c.first_name, c.last_name, c.email, c.phone, c.note].some((x) => x && x.trim());
}

export function sourceHost(url: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    // Only ever link out to a web page.
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return u.host.replace(/^www\./, '');
  } catch {
    return null;
  }
}
