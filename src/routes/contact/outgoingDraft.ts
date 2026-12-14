import { z } from 'zod';
import { usNumber } from '@/lib/phone';

export type Destination = {
  user: string;
  charity: string;
  sponsor: string;
  person: string | null;
  channel: 'email' | 'text';
  address: string;
  replyToMessageId?: string;
};

const prefix = 'ct.outgoing.v1.';
const lifetime = 24 * 60 * 60 * 1000;

// The key never contains the person's address or number in clear text.
// Session storage is local to the tab. The message itself is plain text.
export async function draftKey(d: Destination) {
  const tuple = [d.user, d.charity, d.sponsor, d.person, d.channel, d.address];
  // Keep existing draft keys intact, and each saved message’s reply separate.
  if (d.replyToMessageId) tuple.push(d.replyToMessageId);
  const bytes = new TextEncoder().encode(JSON.stringify(tuple));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return prefix + d.user + '.' + Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

export type Sponsor = {
  id: string;
  charity_id: string;
  archived_at: string | null;
  website_phone: string | null;
  filing_phone: string | null;
  customer_contacts: { id: string; is_primary: boolean; email: string | null; phone: string | null }[];
};

// Match the two send functions, including a sponsor with no primary person.
// A missing named contact must never fall through to the sponsor's number.
export function matchesDestination(d: Destination, sponsor: Sponsor) {
  if (!d.user || !d.address || sponsor.archived_at || sponsor.id !== d.sponsor || sponsor.charity_id !== d.charity)
    return false;
  const person = sponsor.customer_contacts.find((p) => (d.person === null ? p.is_primary : p.id === d.person));
  if ((person?.id ?? null) !== d.person) return false;
  if (d.channel === 'email') return person?.email?.trim() === d.address;
  return usNumber(person?.phone?.trim() || sponsor.website_phone?.trim() || sponsor.filing_phone) === d.address;
}

// Explicit allowlist. Never serialize a composer, a timeline item, a template,
// a checkout session, a consent checkbox or a Google meeting.
const record = z
  .object({
    subject: z.string(),
    body: z.string(),
    checking: z.boolean(),
    expires: z.number().finite(),
  })
  .strict();
export type Words = Pick<z.infer<typeof record>, 'subject' | 'body'>;

export function readDraft(key: string) {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const saved = record.safeParse(JSON.parse(raw));
    if (saved.success && saved.data.expires > Date.now() && saved.data.expires <= Date.now() + lifetime)
      return saved.data;
  } catch {
    /* A damaged record must not block the composer. */
  }
  clearDraft(key);
  return null;
}

export function clearDraft(key: string) {
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* Storage disabled. */
  }
}

export function saveDraft(key: string, { subject, body }: Words, checking: boolean) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ subject, body, checking, expires: Date.now() + lifetime }));
    return true;
  } catch {
    // Don't leave an earlier version looking safe to send if a write failed.
    clearDraft(key);
    return false;
  }
}

export function cleanDrafts(user?: string) {
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i);
      if (key?.startsWith(prefix)) {
        if (!user || !key.startsWith(prefix + user + '.')) clearDraft(key);
        else readDraft(key); // prune expired entries on startup
      }
      if (key?.startsWith('pendingMeet.') && (!user || !key.startsWith('pendingMeet.' + user + '.'))) clearDraft(key);
    }
  } catch {
    /* Storage disabled. */
  }
}
