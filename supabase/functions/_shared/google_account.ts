// A rep's own Google account, as the app reaches it through the Workspace's
// domain-wide delegation (card #21 for mail, card #25 for meetings).
//
// Whose account: one the rep has proved is theirs by signing in to Google as
// that very address, on a domain allowed for the charity, in a session made by
// signing in with Google. The same rules as `sponsor-mail`'s, written here so a
// second function shares them. `sponsor-mail` still holds its own copy; moving
// it onto this file is its own pull request, which owes that function a deploy.
//
// The token: asked for at Google's own address, whatever the key file says, as
// the one address chosen here, for the one scope the caller names. Nothing in
// here can name another person's address.
//
// Everything below is plain work on the request, the account and Google's
// answers, so it can be tried against made-up ones
// (scripts/google-meeting-replay.mjs).

import { GoogleRefusal, allowedDomains, cleanAddress, domainOf } from './sponsor_mail.ts';

export { GoogleRefusal, allowedDomains };

const TOKEN_URI = 'https://oauth2.googleapis.com/token';

// A request may not say whose account to act as.
export const NAMES_AN_ACCOUNT = ['mailbox', 'as', 'email', 'user_id', 'user', 'sub', 'impersonate', 'calendar_id', 'calendar'];

// --- The session and the account --------------------------------------------------

// How a session was made, as the Auth server writes it into the token (`amr`).
// Only these may be on a session that acts at Google: a Google sign-in, and
// what keeps such a session going. A password, a sign-in link, a recovery or
// an invite is not on the list, because an admin can hand a member a link or
// a temporary password, and a test account is signed in by a link.
const SESSION_OK = ['oauth', 'token_refresh', 'totp'];

function sessionMethods(req: Request): string[] {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const part = token.split('.')[1];
  if (!part) return [];
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)));
    if (!Array.isArray(claims?.amr)) return [];
    return claims.amr.map((m: unknown) =>
      typeof m === 'string' ? m : typeof (m as { method?: unknown })?.method === 'string' ? (m as { method: string }).method : '?',
    );
  } catch {
    return [];
  }
}

export function signedInWithGoogle(req: Request): boolean {
  const methods = sessionMethods(req);
  return methods.includes('oauth') && methods.every((m) => SESSION_OK.includes(m));
}

export type Caller = {
  email?: string | null;
  email_confirmed_at?: string | null;
  identities?: { provider?: string; identity_data?: Record<string, unknown> | null }[] | null;
};

// The addresses this account has proved at Google: one for each Google
// identity the Auth server holds for it.
export function provedAtGoogle(user: Caller): string[] {
  const out: string[] = [];
  for (const i of user.identities ?? []) {
    if (i.provider !== 'google' || i.identity_data?.email_verified === false) continue;
    const a = cleanAddress(i.identity_data?.email);
    if (a && !out.includes(a)) out.push(a);
  }
  return out;
}

export type OwnAccount =
  | { address: string }
  | { off: 'not-set-up' | 'no-address' | 'domain' | 'sign-in' }
  | { off: 'connect'; domains: string[] };

// The caller's own Google address, or why there is none. `forAll` is the
// secret's list of Workspace domains, `forCharity` the charity's own list.
// The charity's own domains come before the secret's, and the sign-in address
// before a connected one.
export function ownAccount(req: Request, user: Caller, forAll: string[], forCharity: string[]): OwnAccount {
  if (forAll.length === 0 && forCharity.length === 0) return { off: 'not-set-up' };
  const signIn = user.email_confirmed_at ? cleanAddress(user.email) : null;
  if (!signIn) return { off: 'no-address' };
  const proved = provedAtGoogle(user);
  const inOrder = [...proved.filter((a) => a === signIn), ...proved.filter((a) => a !== signIn).sort()];
  const mine = [...inOrder.filter((a) => forCharity.includes(domainOf(a))), ...inOrder.filter((a) => forAll.includes(domainOf(a)))];
  if (mine.length === 0) {
    if (forCharity.includes(domainOf(signIn)) || forAll.includes(domainOf(signIn))) return { off: 'sign-in' };
    return forCharity.length > 0 ? { off: 'connect', domains: forCharity } : { off: 'domain' };
  }
  if (!signedInWithGoogle(req)) return { off: 'sign-in' };
  return { address: mine[0] };
}

// --- Google's token ------------------------------------------------------------------

const b64url = (data: Uint8Array | string): string => {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

// Google's word when the Workspace has not let the key act for this scope:
// "Client is unauthorized to retrieve access tokens using this method, or
// client not authorized for any of the scopes requested."
export const NOT_GRANTED = 'unauthorized_client';

// A token to act as `address`, for `scope` alone. The key is the service
// account's JSON as Google hands it out. A refusal says Google's error word in
// its message, `token: <word>`, so the caller can tell "not granted" apart.
export async function delegatedToken(keyJson: string, address: string, scope: string): Promise<string> {
  let key: { client_email?: string; private_key?: string };
  try {
    key = JSON.parse(keyJson);
  } catch {
    throw new GoogleRefusal('google-refused', 0, 'The key is not JSON.');
  }
  if (!key.client_email || !key.private_key) throw new GoogleRefusal('google-refused', 0, 'The key has no client_email or private_key.');
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(JSON.stringify({ iss: key.client_email, sub: address, scope, aud: TOKEN_URI, iat: now, exp: now + 600 }));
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
    throw new GoogleRefusal(kind, res.status, `token: ${typeof body?.error === 'string' ? body.error : 'unknown'}`);
  }
  return body.access_token as string;
}

// Whether a refusal of the token is the Workspace not having granted the scope.
export function notGranted(err: unknown): boolean {
  return err instanceof GoogleRefusal && err.kind === 'google-refused' && err.message === `token: ${NOT_GRANTED}`;
}
