// Unfiled mail: conversations in the rep's own Google Mail that the app
// cannot yet tie to a sponsor (the sponsor-mail function's `unfiled`
// actions; the rule is in supabase/functions/_shared/unfiled_mail.ts).
//
// Read live through the function and kept nowhere: not in the database, and
// not on this device beyond the page being open. Only the rep sees them. A
// conversation is kept once the rep files it under a sponsor; "Not a sponsor"
// keeps Google's id for the conversation and nothing else.

// One conversation, by its headers: who, when and the subject. Never a word
// of the mail.
export type UnfiledThread = {
  thread_id: string;
  subject: string | null;
  count: number;
  last_at: string | null;
  last_direction: 'in' | 'out';
  // The outside party the conversation is with, and would be filed by.
  other: { name: string | null; address: string };
  // How many more outside addresses are on it.
  others: number;
  // Sponsors that have the other party's domain: who it is probably with.
  suggest: string[];
  // The sponsor an address on it is already on file for. Only a search shows these.
  on_file: string | null;
  // The sponsor this rep has filed it under already. Only a search shows these.
  filed: string | null;
  // This rep set it aside as "Not a sponsor".
  aside: boolean;
};

export type UnfiledList = {
  ok: true;
  // True when this answers a search, false when it is the suggestions.
  searched: boolean;
  threads: UnfiledThread[];
  // There is more than one look could read.
  more: boolean;
  // How many organizations' domains the charity's sponsors have, and how many
  // of them this look asked about.
  domains: number;
  covered: number;
  // False until the database can keep a filed conversation, or a set-aside one.
  can_file: boolean;
  can_set_aside: boolean;
  // How many conversations this rep has set aside in this charity.
  set_aside: number;
};

export type AsideList = Pick<UnfiledList, 'ok' | 'threads' | 'can_file' | 'can_set_aside' | 'set_aside'>;

// "Lee Reyes" or "Reyes, Lee" as a first and a last name, for the person the
// rep may add. Empty when the mail gave no name.
export function splitName(name: string | null | undefined): { first: string; last: string } {
  const n = (name ?? '').trim().replace(/\s+/g, ' ');
  if (!n || n.includes('@')) return { first: '', last: '' };
  const comma = n.indexOf(',');
  if (comma > 0) return { first: n.slice(comma + 1).trim(), last: n.slice(0, comma).trim() };
  const space = n.lastIndexOf(' ');
  return space < 0 ? { first: n, last: '' } : { first: n.slice(0, space), last: n.slice(space + 1) };
}

// "Lee Reyes · lee@harlow.example", or the address alone.
export function partyLabel(p: { name: string | null; address: string }): string {
  return p.name?.trim() ? `${p.name.trim()} · ${p.address}` : p.address;
}
