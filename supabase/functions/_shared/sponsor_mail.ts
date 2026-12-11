// Reading a rep's own Google Mail with a sponsor (the sponsor-mail function).
//
// How the app gets in: a Google service account that the Workspace's own
// admin has let act for its users, for reading mail and nothing else
// ("domain-wide delegation", scope gmail.readonly). The app asks Google for a
// token as one mailbox, and that mailbox is always the signed-in person's own
// sign-in address. Nothing in here can name another one.
//
// Everything below is plain work on Google's answers, so it can be tried
// against made-up ones (scripts/sponsor-mail-replay.mjs).

export const GMAIL_READONLY = 'https://www.googleapis.com/auth/gmail.readonly';
const GMAIL = 'https://gmail.googleapis.com/gmail/v1/users/me';
const TOKEN_URI = 'https://oauth2.googleapis.com/token';

// How many of a sponsor's addresses one search asks about, how many
// conversations a page holds, and how long a mail's words may be when kept.
export const MAX_ADDRESSES = 25;
export const PAGE = 20;
export const MAX_BODY_CHARS = 200_000;

// --- Addresses and domains -----------------------------------------------------

// An address the app is willing to put in a Gmail search or compare against:
// lower case, one @, nothing that could change the meaning of the search.
const ADDRESS = /^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/;

export function cleanAddress(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const a = v.trim().toLowerCase();
  return a.length <= 254 && ADDRESS.test(a) ? a : null;
}

export function domainOf(address: string): string {
  return address.slice(address.lastIndexOf('@') + 1);
}

// The Workspace domains whose mail the app may read, from the function's
// secret: a list split by commas or spaces. Empty means nobody.
export function allowedDomains(raw: string | undefined | null): string[] {
  return (raw ?? '')
    .split(/[\s,]+/)
    .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
    .filter((d) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d));
}

// A sponsor's addresses as a search may use them: clean, once each, never the
// rep's own address (which would match all of their mail), a fixed number at most.
export function sponsorAddresses(raw: unknown[], mailbox: string): string[] {
  const out: string[] = [];
  for (const v of raw) {
    const a = cleanAddress(v);
    if (a && a !== mailbox && !out.includes(a)) out.push(a);
  }
  return out.slice(0, MAX_ADDRESSES);
}

// Mail to or from any of the addresses. Never Drafts, Spam, Trash or Chats.
export function sponsorQuery(addresses: string[]): string {
  const any = addresses.flatMap((a) => [`from:${a}`, `to:${a}`, `cc:${a}`, `bcc:${a}`]).join(' ');
  return `{${any}} -in:drafts -in:spam -in:trash -in:chats`;
}

// --- Google's token --------------------------------------------------------------

// Google said no: to the token, or to a read of the mailbox. `kind` is what
// the page is told; Google's own words stay in the function's log.
export class GoogleRefusal extends Error {
  kind: 'google-refused' | 'google-busy' | 'not-found';
  status: number;
  constructor(kind: GoogleRefusal['kind'], status: number, message: string) {
    super(message);
    this.kind = kind;
    this.status = status;
  }
}

const b64url = (data: Uint8Array | string): string => {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

// A token to read `mailbox`, and only to read. The key is the service
// account's JSON as Google hands it out.
export async function googleToken(keyJson: string, mailbox: string): Promise<string> {
  let key: { client_email?: string; private_key?: string };
  try {
    key = JSON.parse(keyJson);
  } catch {
    throw new GoogleRefusal('google-refused', 0, 'The key is not JSON.');
  }
  if (!key.client_email || !key.private_key) throw new GoogleRefusal('google-refused', 0, 'The key has no client_email or private_key.');
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  // The token is always asked for at Google's own address, whatever the key
  // file says, and always for the one read-only scope.
  const claims = b64url(JSON.stringify({ iss: key.client_email, sub: mailbox, scope: GMAIL_READONLY, aud: TOKEN_URI, iat: now, exp: now + 600 }));
  let signature: Uint8Array;
  try {
    const pem = key.private_key.replace(/-----[A-Z ]+-----/g, '').replace(/\s+/g, '');
    const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
    const signer = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
    signature = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', signer, new TextEncoder().encode(`${head}.${claims}`)));
  } catch {
    throw new GoogleRefusal('google-refused', 0, 'The key could not sign.');
  }
  const res = await fetch(TOKEN_URI, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claims}.${b64url(signature)}` }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || typeof body?.access_token !== 'string') {
    const kind = res.status >= 500 || res.status === 429 ? 'google-busy' : 'google-refused';
    throw new GoogleRefusal(kind, res.status, `token: ${body?.error ?? 'unknown'}`);
  }
  return body.access_token as string;
}

// --- Gmail's answers ---------------------------------------------------------------

type Header = { name?: string; value?: string };
type Part = { mimeType?: string; filename?: string; headers?: Header[]; body?: { data?: string; size?: number; attachmentId?: string }; parts?: Part[] };
export type GmailMessage = { id: string; threadId?: string; labelIds?: string[]; snippet?: string; internalDate?: string; payload?: Part };
export type GmailThread = { id: string; messages?: GmailMessage[] };

async function gmail<T>(token: string, path: string): Promise<T> {
  const res = await fetch(`${GMAIL}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const kind = res.status === 404 ? 'not-found' : res.status >= 500 || res.status === 429 ? 'google-busy' : 'google-refused';
    throw new GoogleRefusal(kind, res.status, `gmail ${path.split('?')[0].split('/')[1] ?? ''}: ${res.status}`);
  }
  return body as T;
}

// Whose mailbox the token opens, as Google says it.
export function gmailProfile(token: string): Promise<{ emailAddress?: string }> {
  return gmail(token, '/profile');
}

// One page of the conversations a search finds, newest first.
export function gmailThreads(token: string, query: string, pageToken?: string, max: number = PAGE): Promise<{ threads?: { id: string }[]; nextPageToken?: string }> {
  const page = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
  return gmail(token, `/threads?q=${encodeURIComponent(query)}&maxResults=${max}${page}`);
}

// A conversation by its headers alone: who, when, the subject. Never the words.
export function gmailThreadHeaders(token: string, id: string): Promise<GmailThread> {
  const asked = ['From', 'To', 'Cc', 'Bcc', 'Subject', 'Date'].map((h) => `&metadataHeaders=${h}`).join('');
  return gmail(token, `/threads/${encodeURIComponent(id)}?format=metadata${asked}`);
}

// A conversation whole.
export function gmailThreadFull(token: string, id: string): Promise<GmailThread> {
  return gmail(token, `/threads/${encodeURIComponent(id)}?format=full`);
}

// --- One mail, read ------------------------------------------------------------------

export type MailAttachment = { name: string; size: number | null };
export type Mail = {
  gmail_message_id: string;
  rfc_message_id: string | null;
  sent_at: string | null;
  // 'out' when the rep's own mailbox sent it, 'in' otherwise.
  direction: 'in' | 'out';
  from_name: string | null;
  from_email: string | null;
  to_emails: string[];
  cc_emails: string[];
  subject: string | null;
  snippet: string | null;
  body_text: string | null;
  attachments: MailAttachment[];
  // Every address on the mail, for deciding whether the sponsor is on it.
  everyone: string[];
  // The name the mail gives each address, where it gives one. Never kept.
  names: Record<string, string>;
};

const header = (p: Part | undefined, name: string): string | null => {
  const h = p?.headers?.find((x) => x.name?.toLowerCase() === name.toLowerCase());
  return h?.value?.trim() || null;
};

// "Name <a@b>, c@d" as [{ name, address }]. A comma inside quotes or angle
// brackets does not split.
export function parseAddresses(v: string | null): { name: string | null; address: string }[] {
  if (!v) return [];
  const pieces: string[] = [];
  let cur = '';
  let quoted = false;
  let angle = 0;
  for (const ch of v) {
    if (ch === '"') quoted = !quoted;
    else if (!quoted && ch === '<') angle++;
    else if (!quoted && ch === '>') angle = Math.max(0, angle - 1);
    if (ch === ',' && !quoted && angle === 0) {
      pieces.push(cur);
      cur = '';
    } else cur += ch;
  }
  pieces.push(cur);
  const out: { name: string | null; address: string }[] = [];
  for (const piece of pieces) {
    const m = piece.match(/<([^<>]+)>\s*$/);
    const address = cleanAddress(m ? m[1] : piece);
    if (!address) continue;
    const name = m ? piece.slice(0, m.index).trim().replace(/^"|"$/g, '').trim() : '';
    out.push({ name: name || null, address });
  }
  return out;
}

function bytesOf(data: string): Uint8Array {
  const b64 = data.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0));
}

function textOf(p: Part): string {
  if (!p.body?.data) return '';
  const charset = header(p, 'Content-Type')?.match(/charset="?([^";\s]+)/i)?.[1] ?? 'utf-8';
  const bytes = bytesOf(p.body.data);
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}

// A web-page mail as plain words: no markup is ever kept or shown.
export function htmlToText(html: string): string {
  return html
    .replace(/<(style|script|head|title)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h[1-6]|blockquote|table)\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d+);/g, (_, n) => (Number(n) > 0 && Number(n) < 0x110000 ? String.fromCodePoint(Number(n)) : ''))
    .replace(/&amp;/gi, '&')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function walk(p: Part | undefined, found: { plain: string[]; html: string[]; files: MailAttachment[] }) {
  if (!p) return;
  if (p.filename) {
    found.files.push({ name: p.filename.slice(0, 200), size: typeof p.body?.size === 'number' ? p.body.size : null });
    return;
  }
  if (p.mimeType === 'text/plain') found.plain.push(textOf(p));
  else if (p.mimeType === 'text/html') found.html.push(textOf(p));
  for (const child of p.parts ?? []) walk(child, found);
}

// Messages Gmail still holds in a conversation that are not mail to read: a
// draft, or something in Spam or Trash.
export function isLive(m: GmailMessage): boolean {
  const labels = m.labelIds ?? [];
  return !labels.includes('DRAFT') && !labels.includes('SPAM') && !labels.includes('TRASH');
}

export function readMail(m: GmailMessage, mailbox: string): Mail {
  const named = ['From', 'To', 'Cc', 'Bcc'].map((h) => parseAddresses(header(m.payload, h)));
  const from = named[0][0] ?? null;
  const [to, cc, bcc] = named.slice(1).map((list) => list.map((a) => a.address));
  const names: Record<string, string> = {};
  for (const a of named.flat()) if (a.name && !names[a.address]) names[a.address] = a.name.slice(0, 200);
  const found = { plain: [] as string[], html: [] as string[], files: [] as MailAttachment[] };
  walk(m.payload, found);
  const words = found.plain.join('\n').trim() || htmlToText(found.html.join('\n'));
  const ms = Number(m.internalDate);
  return {
    gmail_message_id: m.id,
    rfc_message_id: header(m.payload, 'Message-ID')?.slice(0, 998) ?? null,
    sent_at: Number.isFinite(ms) && ms > 0 ? new Date(ms).toISOString() : null,
    direction: from?.address === mailbox ? 'out' : 'in',
    from_name: from?.name?.slice(0, 200) ?? null,
    from_email: from?.address ?? null,
    to_emails: to,
    cc_emails: cc,
    subject: header(m.payload, 'Subject')?.slice(0, 500) ?? null,
    snippet: m.snippet?.slice(0, 300) ?? null,
    body_text: words ? words.slice(0, MAX_BODY_CHARS) : null,
    attachments: found.files.slice(0, 50),
    everyone: [...(from ? [from.address] : []), ...to, ...cc, ...bcc],
    names,
  };
}

// The mail of a conversation that the sponsor is on, oldest first, and how
// many others were left out (a reply among colleagues the sponsor never saw).
export function sponsorMail(thread: GmailThread, mailbox: string, addresses: string[]): { mail: Mail[]; leftOut: number } {
  const live = (thread.messages ?? []).filter(isLive).map((m) => readMail(m, mailbox));
  const mail = live.filter((m) => m.everyone.some((a) => addresses.includes(a)));
  mail.sort((a, b) => (a.sent_at ?? '').localeCompare(b.sent_at ?? ''));
  return { mail, leftOut: live.length - mail.length };
}
