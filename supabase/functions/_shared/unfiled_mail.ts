// Unfiled mail: conversations in a rep's own Google Mail that the app cannot
// yet tie to a sponsor (the sponsor-mail function's `unfiled` actions).
//
// Narrow on purpose. A conversation is offered only when all of this holds:
//
//   - somebody outside the rep's own organization is on it;
//   - none of those outside addresses is on file for any sponsor of the
//     charity (one that is already shows on that sponsor's page);
//   - one of them is at a domain some sponsor of the charity already has,
//     from a person's address or from the sponsor's website;
//   - that domain is not a public mail provider or a shared website host;
//   - its newest mail is from the last thirty days.
//
// Gmail's search only narrows what is looked at. The rule itself is applied
// here, to the headers Gmail hands back, so a search that finds too much
// offers nothing extra.
//
// Everything below is plain work on rows and on mail already read, so it can
// be tried against made-up ones (scripts/unfiled-mail-check.mjs).

import { cleanAddress, domainOf, type Mail } from './sponsor_mail.ts';

// How far back a suggestion looks.
export const UNFILED_DAYS = 30;
// One search asks about this many domains at most, and is this long at most.
const DOMAINS_PER_SEARCH = 30;
const SEARCH_CHARS = 2400;
// How many searches one look may make, so how many domains it covers.
export const MAX_SEARCHES = 40;
// How many conversations one look reads the headers of, and how many it shows.
export const MAX_SCAN = 120;
export const MAX_SHOWN = 50;
// How many set-aside conversations are listed for putting back.
export const MAX_ASIDE_SHOWN = 30;

const DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const NOT_MAIL = '-in:drafts -in:spam -in:trash -in:chats';

// --- Domains that say nothing about who somebody works for ----------------------

// Public mail providers, and hosts many unrelated websites share. A sponsor
// "having" one of these (a person's personal address, or a page on a social
// site given as the website) must not make every stranger there a candidate.
const PUBLIC = new Set([
  // Mail providers.
  'gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'yahoo.com', 'ymail.com',
  'rocketmail.com', 'aol.com', 'aim.com', 'icloud.com', 'me.com', 'mac.com', 'proton.me', 'protonmail.com', 'pm.me',
  'gmx.com', 'gmx.net', 'gmx.de', 'mail.com', 'email.com', 'zoho.com', 'zohomail.com', 'yandex.com', 'yandex.ru',
  'fastmail.com', 'fastmail.fm', 'hey.com', 'duck.com', 'tutanota.com', 'tuta.io', 'hushmail.com', 'inbox.com',
  'qq.com', '163.com', '126.com', 'naver.com', 'web.de', 'mail.ru',
  // Internet providers that hand out mailboxes.
  'comcast.net', 'verizon.net', 'att.net', 'sbcglobal.net', 'bellsouth.net', 'cox.net', 'charter.net',
  'spectrum.net', 'earthlink.net', 'juno.com', 'netzero.net', 'optonline.net', 'optimum.net', 'frontier.com',
  'frontiernet.net', 'windstream.net', 'centurylink.net', 'roadrunner.com', 'rr.com', 'twc.com', 'mchsi.com',
  'btinternet.com', 'sky.com', 'virginmedia.com', 'ntlworld.com', 'shaw.ca', 'rogers.com', 'telus.net',
  'bigpond.com', 'optusnet.com.au',
  // Hosts a sponsor's "website" may be a page on.
  'facebook.com', 'fb.com', 'fb.me', 'm.facebook.com', 'instagram.com', 'linkedin.com', 'twitter.com', 'x.com',
  'youtube.com', 'youtu.be', 'tiktok.com', 'pinterest.com', 'nextdoor.com', 'yelp.com', 'google.com',
  'sites.google.com', 'docs.google.com', 'goo.gl', 'bit.ly', 'linktr.ee', 'wixsite.com', 'wix.com',
  'wordpress.com', 'squarespace.com', 'weebly.com', 'godaddysites.com', 'blogspot.com', 'medium.com',
  'substack.com', 'github.io', 'github.com', 'eventbrite.com', 'gofundme.com', 'paypal.com', 'venmo.com',
  'guidestar.org', 'candid.org', 'charitynavigator.org', 'irs.gov', 'wikipedia.org', 'en.wikipedia.org',
]);
// The big providers' other country domains: yahoo.co.uk, hotmail.fr, outlook.de.
const PUBLIC_NAMES = new Set(['gmail', 'googlemail', 'yahoo', 'ymail', 'hotmail', 'outlook', 'live', 'msn', 'aol', 'icloud', 'gmx', 'protonmail', 'yandex']);

export function isPublicDomain(domain: string): boolean {
  const d = domain.toLowerCase();
  if (PUBLIC.has(d)) return true;
  const labels = d.split('.');
  return labels.length <= 3 && PUBLIC_NAMES.has(labels[0]);
}

// A sponsor's website as the domain its people's mail would come from:
// "https://www.Harlow.example/giving?x=1" is "harlow.example". Null when it is
// not a web address at all.
export function websiteDomain(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  let s = v.trim().toLowerCase();
  if (!s || s.length > 500 || /\s/.test(s)) return null;
  s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
  s = s.split(/[/?#]/)[0];
  s = s.slice(s.lastIndexOf('@') + 1).replace(/:\d+$/, '').replace(/\.$/, '').replace(/^www\./, '');
  return s.length <= 253 && DOMAIN.test(s) ? s : null;
}

// --- What the charity already has on file ---------------------------------------

export type SponsorRow = { id: string; website: string | null; archived_at?: string | null };
export type PersonRow = { customer_id: string; email: string | null };

export type Known = {
  // Every address on file, and the sponsor it is on (the first, when several).
  addresses: Map<string, string>;
  // Every domain a sponsor in use has, and up to three sponsors that have it.
  // People's addresses first, then websites.
  domains: Map<string, string[]>;
};

// `own`: the rep's own organization's domains. Mail among colleagues is never
// a candidate, whatever a sponsor's record says.
export function knownOf(sponsors: SponsorRow[], people: PersonRow[], own: string[]): Known {
  const archived = new Set(sponsors.filter((s) => s.archived_at).map((s) => s.id));
  const addresses = new Map<string, string>();
  const domains = new Map<string, string[]>();
  const has = (domain: string, sponsorId: string) => {
    if (isPublicDomain(domain) || own.includes(domain) || archived.has(sponsorId)) return;
    const ids = domains.get(domain) ?? [];
    if (!ids.includes(sponsorId) && ids.length < 3) ids.push(sponsorId);
    domains.set(domain, ids);
  };
  for (const p of people) {
    const a = cleanAddress(p.email);
    if (!a) continue;
    // An address on an archived sponsor is still on file: it is not offered.
    if (!addresses.has(a)) addresses.set(a, p.customer_id);
    has(domainOf(a), p.customer_id);
  }
  for (const s of sponsors) {
    const d = websiteDomain(s.website);
    if (d) has(d, s.id);
  }
  return { addresses, domains };
}

// --- Gmail searches ------------------------------------------------------------------

// The searches that find recent mail to or from the domains, a fixed number
// of domains to a search. `covered` is how many domains they ask about: a
// charity with more than a look can cover is told so.
export function unfiledSearches(domains: string[]): { searches: string[]; covered: number } {
  const groups: string[][] = [];
  let group: string[] = [];
  for (const d of domains) {
    if (!DOMAIN.test(d)) continue;
    const term = `from:${d} to:${d} cc:${d} bcc:${d}`;
    if (group.length >= DOMAINS_PER_SEARCH || (group.length > 0 && group.join(' ').length + term.length > SEARCH_CHARS)) {
      groups.push(group);
      group = [];
    }
    if (groups.length >= MAX_SEARCHES) break;
    group.push(term);
  }
  if (group.length > 0 && groups.length < MAX_SEARCHES) groups.push(group);
  return {
    searches: groups.map((g) => `{${g.join(' ')}} newer_than:${UNFILED_DAYS}d ${NOT_MAIL}`),
    covered: groups.reduce((n, g) => n + g.length, 0),
  };
}

// What a rep typed in the search box, as words a Gmail search may hold: no
// operator, no bracket, no quote, nothing that could change what the search
// means. Null when there is too little to look for.
export function searchWords(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const words = v
    .slice(0, 200)
    .replace(/[^\p{L}\p{N}@._+'-]+/gu, ' ')
    .split(' ')
    .map((w) => w.replace(/^[-.+']+/, '').replace(/[-.']+$/, ''))
    .filter((w) => w.length > 0 && !/^(or|and|not|around)$/i.test(w))
    .slice(0, 5);
  const text = words.join(' ').slice(0, 80).trim();
  return text.length >= 2 ? text : null;
}

// Mail to or from an address, or somebody of that name, at any time.
export function findSearch(words: string): string {
  const address = cleanAddress(words);
  const any = address
    ? [`from:${address}`, `to:${address}`, `cc:${address}`, `bcc:${address}`]
    : [`from:(${words})`, `to:(${words})`, `cc:(${words})`, `bcc:(${words})`];
  return `{${any.join(' ')}} ${NOT_MAIL}`;
}

// Gmail's ids are hex numbers that grow with time. Newest first.
export function newestFirst(ids: string[]): string[] {
  return [...new Set(ids)].sort((a, b) => b.length - a.length || (a < b ? 1 : a > b ? -1 : 0));
}

// --- One conversation, looked at ---------------------------------------------------

export type Party = { name: string | null; address: string };

export type Seen = {
  subject: string | null;
  count: number;
  last_at: string | null;
  last_direction: 'in' | 'out';
  // Who it is with: the outside party the conversation would be filed by.
  other: Party;
  // How many more outside addresses are on it.
  others: number;
  // Sponsors that have the other party's domain: who it is probably with.
  suggest: string[];
  // The sponsor one of its outside addresses is already on file for.
  on_file: string | null;
};

type Rules = { mailbox: string; own: string[]; known: Known };

const isOutside = (address: string, r: { mailbox: string; own: string[] }) => address !== r.mailbox && !r.own.includes(domainOf(address));

// Everybody on the conversation who is not the rep or a colleague, the one
// who wrote most recently first.
export function outsiders(mail: Mail[], r: { mailbox: string; own: string[] }): Party[] {
  const out: Party[] = [];
  const add = (address: string, name: string | null) => {
    if (!isOutside(address, r)) return;
    const have = out.find((p) => p.address === address);
    if (have) have.name ??= name;
    else out.push({ address, name });
  };
  const newest = [...mail].sort((a, b) => (b.sent_at ?? '').localeCompare(a.sent_at ?? ''));
  for (const m of newest) if (m.from_email) add(m.from_email, m.names?.[m.from_email] ?? m.from_name);
  for (const m of newest) for (const a of m.everyone) add(a, m.names?.[a] ?? null);
  return out;
}

// A conversation as the list shows it, from its live mail. Null when nobody
// outside the rep's organization is on it. `words`: what the rep searched
// for, so the party they were looking for is the one named.
export function lookAt(mail: Mail[], r: Rules, words?: string | null): Seen | null {
  if (mail.length === 0) return null;
  const parties = outsiders(mail, r);
  if (parties.length === 0) return null;
  const sorted = [...mail].sort((a, b) => (a.sent_at ?? '').localeCompare(b.sent_at ?? ''));
  const last = sorted[sorted.length - 1];
  const w = (words ?? '').toLowerCase().split(' ').filter(Boolean);
  const searched = w.length > 0 ? parties.find((p) => w.every((x) => `${p.name ?? ''} ${p.address}`.toLowerCase().includes(x))) : undefined;
  const matching = parties.find((p) => r.known.domains.has(domainOf(p.address)));
  const other = searched ?? matching ?? parties[0];
  const onFile = parties.find((p) => r.known.addresses.has(p.address));
  return {
    subject: sorted[0].subject,
    count: mail.length,
    last_at: last.sent_at,
    last_direction: last.direction,
    other,
    others: parties.length - 1,
    suggest: r.known.domains.get(domainOf(other.address)) ?? [],
    on_file: onFile ? (r.known.addresses.get(onFile.address) ?? null) : null,
  };
}

// The rule: is this conversation one to offer, unasked?
export function isCandidate(seen: Seen | null, now: number): seen is Seen {
  if (!seen || seen.on_file || seen.suggest.length === 0) return false;
  const at = seen.last_at ? Date.parse(seen.last_at) : NaN;
  return Number.isFinite(at) && at >= now - UNFILED_DAYS * 86_400_000;
}

// Which conversations a look reads at all: not one the rep set aside, and not
// one they have filed already.
export function stillOffered(ids: string[], setAside: Set<string>, filed: Set<string>): string[] {
  return ids.filter((id) => !setAside.has(id) && !filed.has(id));
}

// The addresses that stand for the sponsor on a conversation filed by `other`:
// that address, everybody outside at the same organization's domain (never a
// public mail domain: two strangers on gmail.com are not one organization),
// and the addresses the sponsor already has on file.
export function sponsorSide(other: string, mail: Mail[], r: { mailbox: string; own: string[] }, onFile: string[] = []): string[] {
  const domain = domainOf(other);
  const side = new Set<string>([other, ...onFile]);
  if (!isPublicDomain(domain)) for (const p of outsiders(mail, r)) if (domainOf(p.address) === domain) side.add(p.address);
  return [...side];
}

// The other party a request names, if it may stand for a sponsor at all:
// a real address, not the rep's own and not a colleague's.
export function otherParty(v: unknown, r: { mailbox: string; own: string[] }): string | null {
  const a = cleanAddress(v);
  return a && isOutside(a, r) ? a : null;
}
