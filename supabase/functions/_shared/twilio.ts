// Twilio, for the phone functions (to-do card #7).
//
// The functions' secrets hold the main account's id and auth token:
// TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN. A charity's number lives in that
// charity's sub-account. The main account's credentials reach a sub-account's
// calls and recordings, and can read the sub-account's own auth token, which
// is what Twilio signs that sub-account's messages with. So Call needs no
// secret for each charity, and no token is ever written to the database.
// Talk here does need one for each charity, an API key: see `voiceKey`.
//
// Nothing here uses Twilio's SDK: every request is a plain fetch.

export const TWILIO_API = 'https://api.twilio.com/2010-04-01';

export interface TwilioAccount {
  sid: string;
  token: string;
}

function env(name: string): string | undefined {
  // Read late, so this file can be loaded where there is no Deno (the tests).
  // deno-lint-ignore no-explicit-any
  return (globalThis as any).Deno?.env?.get(name) ?? undefined;
}

// The main account, or null when the secrets are not set.
export function mainAccount(): TwilioAccount | null {
  const sid = env('TWILIO_ACCOUNT_SID');
  const token = env('TWILIO_AUTH_TOKEN');
  if (!sid || !token) return null;
  return { sid, token };
}

// Where Twilio sends its messages. Built from the project's own address, so
// the address Twilio is given and the address the signature is checked
// against are the same string.
export function webhookBase(): string {
  const set = env('PHONE_WEBHOOK_URL');
  if (set) return set.replace(/\/+$/, '');
  return `${(env('SUPABASE_URL') ?? '').replace(/\/+$/, '')}/functions/v1/phone-webhook`;
}

export function webhookUrl(step: string, callId: string): string {
  return `${webhookBase()}?call=${encodeURIComponent(callId)}&step=${encodeURIComponent(step)}`;
}

function basic(acct: TwilioAccount): string {
  return 'Basic ' + btoa(`${acct.sid}:${acct.token}`);
}

// A US number as Twilio wants it, +1 and ten digits, or null when the text is
// not one. Step 1 calls US numbers only. An extension is dropped: the line
// cannot dial one.
export function usNumber(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const main = String(raw).replace(/(?:ext\.?|extension|x)\s*\d+\s*$/i, '');
  let d = main.replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('1')) d = d.slice(1);
  if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(d)) return null;
  // Numbers that bill the caller.
  if (/^(900|976)/.test(d)) return null;
  return `+1${d}`;
}

// Text made safe to sit inside TwiML.
export function xml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function twiml(inner: string): Response {
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><Response>${inner}</Response>`, {
    status: 200,
    headers: { 'content-type': 'text/xml; charset=utf-8' },
  });
}

// --- Signing -----------------------------------------------------------------

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function toHex(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += b.toString(16).padStart(2, '0');
  return s;
}

// What Twilio puts in X-Twilio-Signature. The address exactly as Twilio was
// given it, query string included; then, for a form post, every field's name
// and value with nothing between them, in name order; HMAC-SHA1 with the
// account's auth token; Base64. For a JSON body pass no fields: Twilio signs
// the address alone, which then carries the body's hash as `bodySHA256`.
export async function signatureFor(
  token: string,
  url: string,
  fields: Array<[string, string]> | null,
): Promise<string> {
  let data = url;
  if (fields) {
    const sorted = [...fields].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    for (const [k, v] of sorted) data += k + v;
  }
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(token), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return toBase64(new Uint8Array(mac));
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return toHex(new Uint8Array(digest));
}

// Compares two strings without stopping at the first difference.
export function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// A sub-account's auth token, read from Twilio with the main account's
// credentials and kept in memory for a few minutes. Null when Twilio does not
// know the account under this main account.
const tokenCache = new Map<string, { token: string; at: number }>();
const TOKEN_TTL_MS = 10 * 60_000;

export async function accountToken(main: TwilioAccount, accountSid: string, fresh = false): Promise<string | null> {
  if (accountSid === main.sid) return main.token;
  if (!/^AC[0-9a-fA-F]{32}$/.test(accountSid)) return null;
  const hit = tokenCache.get(accountSid);
  if (!fresh && hit && Date.now() - hit.at < TOKEN_TTL_MS) return hit.token;
  try {
    const r = await fetch(`${TWILIO_API}/Accounts/${accountSid}.json`, {
      headers: { Authorization: basic(main) },
    });
    if (!r.ok) {
      await r.body?.cancel();
      return null;
    }
    const data = await r.json();
    const token = typeof data?.auth_token === 'string' ? data.auth_token : null;
    if (!token) return null;
    tokenCache.set(accountSid, { token, at: Date.now() });
    return token;
  } catch {
    return null;
  }
}

// Whether a message was signed by Twilio for the account it names.
//
// Twilio's pages say the account that owns the number signs with its own
// token, and do not say which token signs a call the main account placed at a
// sub-account's address. So the sub-account's token is tried, then the main
// account's, and either is taken. A token can be changed at Twilio at any
// time and the old one stops at once, so a failed check reads the
// sub-account's token again, once, before refusing.
export async function signedByTwilio(args: {
  main: TwilioAccount;
  accountSid: string;
  signature: string | null;
  url: string;
  fields: Array<[string, string]> | null;
}): Promise<boolean> {
  const { main, accountSid, signature, url, fields } = args;
  if (!signature) return false;
  const tryToken = async (token: string | null) =>
    !!token && sameText(await signatureFor(token, url, fields), signature);

  const isSub = accountSid !== main.sid;
  if (isSub && (await tryToken(await accountToken(main, accountSid)))) return true;
  if (await tryToken(main.token)) return true;
  if (isSub && (await tryToken(await accountToken(main, accountSid, true)))) return true;
  return false;
}

// --- Talk here: a call spoken through the browser ------------------------------
//
// Twilio's Voice SDK in the page needs an Access Token: a short-lived pass,
// signed with an API key, that lets one browser place calls through one
// "TwiML App" in one account. Twilio's pages say a main account's API key is
// refused a sub-account's resources, so the key is made in the account that
// holds the charity's number. Its secret is the one thing kept for each
// charity, as a function secret and never in the database:
//
//   TWILIO_VOICE_KEY_<the account's id> = <the key's id>:<the key's secret>

export interface VoiceKey {
  sid: string;
  secret: string;
}

// The API key for an account's browser calls, or null when it is not set or
// not in the shape above.
export function voiceKey(accountSid: string): VoiceKey | null {
  if (!/^AC[0-9a-fA-F]{32}$/.test(accountSid)) return null;
  const raw = (env(`TWILIO_VOICE_KEY_${accountSid}`) ?? '').trim();
  const cut = raw.indexOf(':');
  if (cut < 0) return null;
  const sid = raw.slice(0, cut).trim();
  const secret = raw.slice(cut + 1).trim();
  if (!/^SK[0-9a-fA-F]{32}$/.test(sid) || !secret) return null;
  return { sid, secret };
}

// The name a rep's browser is known to Twilio by. Twilio allows letters,
// digits and underscores. It comes back as `client:<this>` in the From of
// every call that browser places, which is how phone-webhook knows who is
// talking.
export function talkIdentity(userId: string): string {
  return `rep_${userId.replace(/[^0-9a-zA-Z]/g, '')}`;
}

function base64Url(bytes: Uint8Array): string {
  return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// An Access Token for one browser: it may place calls through `appSid` in
// `accountSid`, as `identity`, and nothing else. It cannot take calls.
// The shape is the one Twilio's own libraries write.
export async function voiceToken(args: {
  accountSid: string;
  key: VoiceKey;
  appSid: string;
  identity: string;
  seconds: number;
}): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const enc = new TextEncoder();
  const part = (o: unknown) => base64Url(enc.encode(JSON.stringify(o)));
  const head = part({ typ: 'JWT', alg: 'HS256', cty: 'twilio-fpa;v=1' });
  const body = part({
    jti: `${args.key.sid}-${now}`,
    iss: args.key.sid,
    sub: args.accountSid,
    iat: now,
    exp: now + args.seconds,
    grants: {
      identity: args.identity,
      voice: { outgoing: { application_sid: args.appSid } },
    },
  });
  const signer = await crypto.subtle.importKey('raw', enc.encode(args.key.secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', signer, enc.encode(`${head}.${body}`));
  return `${head}.${body}.${base64Url(new Uint8Array(mac))}`;
}

// The two addresses a TwiML App is given. No call id is in them, because one
// app serves every call: the call is named in the message itself.
export function talkUrl(step: 'talk' | 'talk-status'): string {
  return `${webhookBase()}?step=${step}`;
}

// --- Requests to Twilio ------------------------------------------------------

export interface TwilioAnswer {
  ok: boolean;
  status: number;
  // deno-lint-ignore no-explicit-any
  data: any;
}

async function answerOf(r: Response): Promise<TwilioAnswer> {
  let data: unknown = null;
  try {
    data = r.status === 204 ? null : await r.json();
  } catch {
    data = null;
  }
  return { ok: r.ok, status: r.status, data };
}

// `path` starts after the account, for example `/Calls.json`. The main
// account's credentials are used whichever account the path names.
export async function twilioPost(
  main: TwilioAccount,
  accountSid: string,
  path: string,
  form: Array<[string, string]>,
): Promise<TwilioAnswer> {
  const body = new URLSearchParams();
  for (const [k, v] of form) body.append(k, v);
  const r = await fetch(`${TWILIO_API}/Accounts/${accountSid}${path}`, {
    method: 'POST',
    headers: { Authorization: basic(main), 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  return answerOf(r);
}

export async function twilioDelete(main: TwilioAccount, accountSid: string, path: string): Promise<TwilioAnswer> {
  const r = await fetch(`${TWILIO_API}/Accounts/${accountSid}${path}`, {
    method: 'DELETE',
    headers: { Authorization: basic(main) },
  });
  return answerOf(r);
}

// A request to a full Twilio address, for the few that are not under
// /Accounts/<id>.
export async function twilioFetch(main: TwilioAccount, url: string, init: RequestInit = {}): Promise<Response> {
  return fetch(url, { ...init, headers: { ...(init.headers ?? {}), Authorization: basic(main) } });
}

// A short reason out of a Twilio refusal, safe to keep on a call's row. It
// never carries a credential: Twilio's errors are a code and a sentence.
export function twilioReason(a: TwilioAnswer): string {
  const code = a.data?.code ? ` ${a.data.code}` : '';
  const msg = typeof a.data?.message === 'string' ? `: ${a.data.message.slice(0, 200)}` : '';
  return `twilio ${a.status}${code}${msg}`;
}
