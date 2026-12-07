// A fill-in field that was never filled (to-do card #8).
//
// The app fills `{{charity.ein}}`-style fields before an email is sent. Where
// a fact is empty it leaves `[[EIN: not filled in yet]]` in the text, and
// where the name is not a field, `[[charity.eni: not a field here]]`. The
// composer does not send while either is left, or while a `{{...}}` is. This
// is the same rule held on the server, for a caller that is not the composer.
//
// Keep the two patterns in step with MARKER and TOKEN in `src/lib/fields.ts`.

const MARKER = /\[\[([^\[\]\n<]{1,120}): (?:not filled in yet|not a field here)\]\]/g;
const TOKEN = /\{\{\s*([\w.]+)\s*\}\}/g;

// The names of what is still open in the given texts. Empty when none is.
export function unfilledFields(...texts: string[]): string[] {
  const out: string[] = [];
  for (const text of texts) {
    for (const m of text.matchAll(MARKER)) if (!out.includes(m[1])) out.push(m[1]);
    for (const m of text.matchAll(TOKEN)) if (!out.includes(m[1])) out.push(m[1]);
  }
  return out;
}
