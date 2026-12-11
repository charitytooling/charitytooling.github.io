// What the mail service says happened to an email the app sent, and the proof
// that it was the mail service saying it. Used by the email-webhook function;
// kept apart from it so scripts/email-webhook-replay.mjs can try the rules.

// The words kept in email_log.status. 'sent' is what every sender writes.
export type EmailStatus = 'sent' | 'delayed' | 'delivered' | 'complained' | 'bounced' | 'failed';

// The mail service's event names (Resend), and the status each one means.
// Opens and clicks are not tracked: anything not listed here changes nothing.
const BY_EVENT: Record<string, EmailStatus> = {
  'email.sent': 'sent',
  'email.delivery_delayed': 'delayed',
  'email.delivered': 'delivered',
  'email.complained': 'complained',
  'email.bounced': 'bounced',
  'email.failed': 'failed',
};

export function statusFromEvent(type: unknown): EmailStatus | null {
  return typeof type === 'string' ? BY_EVENT[type] ?? null : null;
}

// A status only moves forward. The mail service can deliver its messages late,
// twice, or out of order, so each one is applied only when it says more than
// what is already on the row: "delivered" never undoes "bounced", and the same
// message a second time changes nothing.
const RANK: Record<string, number> = { sent: 1, delayed: 2, delivered: 3, complained: 4, bounced: 4, failed: 4 };

export function mayReplace(current: string | null | undefined, next: EmailStatus): boolean {
  return RANK[next] > (RANK[(current ?? '').toLowerCase()] ?? 0);
}

// --- The signature -------------------------------------------------------------
//
// The mail service signs each message the Svix way. Three headers come with
// it: svix-id, svix-timestamp (seconds) and svix-signature, a space-separated
// list of "v1,<base64>". The signature is HMAC-SHA256, keyed with the bytes
// of the secret (the base64 after "whsec_"), over `${id}.${timestamp}.${body}`.

const FIVE_MINUTES = 5 * 60;

function fromBase64(b64: string): Uint8Array | null {
  try {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

// Compares every character whatever the first difference, so the time it
// takes says nothing about how much of a guess was right.
function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function signedByMailService(
  body: string,
  headers: { id: string | null; timestamp: string | null; signature: string | null },
  secret: string,
  nowMs: number = Date.now(),
): Promise<boolean> {
  const { id, timestamp, signature } = headers;
  if (!id || !timestamp || !signature) return false;
  if (!/^\d+$/.test(timestamp)) return false;
  // A message older or newer than five minutes is refused, so one that was
  // overheard cannot be played back later.
  if (Math.abs(Math.floor(nowMs / 1000) - Number(timestamp)) > FIVE_MINUTES) return false;

  const keyBytes = fromBase64(secret.startsWith('whsec_') ? secret.slice('whsec_'.length) : secret);
  if (!keyBytes || keyBytes.length === 0) return false;
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${timestamp}.${body}`));
  const expected = toBase64(new Uint8Array(mac));

  // Several signatures may come at once while a secret is being changed.
  for (const part of signature.split(' ')) {
    const comma = part.indexOf(',');
    if (comma < 0 || part.slice(0, comma) !== 'v1') continue;
    if (sameText(part.slice(comma + 1), expected)) return true;
  }
  return false;
}
