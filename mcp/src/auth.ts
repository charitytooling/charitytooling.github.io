// Who is calling.
//
// This Worker is an OAuth resource server and nothing more. Supabase Auth is
// the authorization server: it signs the person in on charitytooling.com,
// shows them the consent screen, and issues the access token. The Worker's
// part is to check each token with Supabase and to tell a client without one
// where to go and get it.
//
// The token is an ordinary Supabase sign-in token for that person, so every
// read and write the verbs make is held by the same row-level security and the
// same Edge Function checks as the app. The Worker holds no key that could do
// more than the person can.

import {
  OAuthError,
  OAuthErrorCode,
  type AuthInfo,
  type OAuthMetadata,
  type OAuthTokenVerifier,
} from '@modelcontextprotocol/server';

export interface Env {
  /** https://<project ref>.supabase.co */
  SUPABASE_URL: string;
  /** The publishable (anon) key. Never the service role key. */
  SUPABASE_ANON_KEY: string;
  /** The address agents connect to, without a path. */
  PUBLIC_URL: string;
  /**
   * "on" offers the three verbs that write a rep's work: add_note,
   * add_follow_up and complete_follow_up. Anything else, or not set, leaves
   * them out. Whether an agent may write these at all is the owner's answer
   * (card #15), so it is off until the owner turns it on in wrangler.jsonc.
   */
  REP_WORK_WRITES?: string;
}

/** Whether the verbs that write a rep's work are offered. */
export function repWorkWrites(env: Partial<Env>): boolean {
  return env.REP_WORK_WRITES === 'on';
}

/** What is missing from the Worker's settings, or null when it can run. */
export function envProblem(env: Partial<Env>): string | null {
  const missing = (['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'PUBLIC_URL'] as const).filter((k) => !env[k]);
  if (missing.length) return `Not set on the Worker: ${missing.join(', ')}.`;
  if (looksLikeServiceRoleKey(env.SUPABASE_ANON_KEY!)) {
    return 'SUPABASE_ANON_KEY holds a service role or secret key. This Worker must only ever hold the publishable key.';
  }
  return null;
}

// A guard against the one mistake that would undo the design: putting the
// master key where the public key goes. Then every verb would skip row-level
// security for every caller.
export function looksLikeServiceRoleKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true;
  const claims = decodeClaims(key);
  return claims?.role === 'service_role';
}

/** The claims of a JWT, unverified. Null when the text is not a JWT. */
export function decodeClaims(token: string): Record<string, unknown> | null {
  const part = token.split('.')[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** The issuer agents are sent to: Supabase Auth for this project. */
export function issuerUrl(env: Env): string {
  return `${env.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1`;
}

// Supabase checks the token: its signature, its expiry, and that the account
// still exists and is not banned. Asking it on every request costs one round
// trip and means a revoked or suspended account stops working here at once,
// with no signing key to keep in step.
export function supabaseVerifier(env: Env, fetcher: typeof fetch = fetch): OAuthTokenVerifier {
  return {
    async verifyAccessToken(token: string): Promise<AuthInfo> {
      const res = await fetcher(`${issuerUrl(env)}/user`, {
        headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 403) {
        throw new OAuthError(OAuthErrorCode.InvalidToken, 'The sign-in has expired or was withdrawn. Sign in again.');
      }
      if (!res.ok) {
        throw new OAuthError(OAuthErrorCode.ServerError, `The sign-in service answered ${res.status}.`);
      }
      const user = (await res.json()) as { id?: string; email?: string | null };
      if (!user.id) {
        throw new OAuthError(OAuthErrorCode.InvalidToken, 'The token does not name a person.');
      }
      const claims = decodeClaims(token) ?? {};
      // The anon key is itself a JWT that Supabase accepts on some routes. It
      // names no person, and is refused above; this is a second lock.
      if (claims.role !== 'authenticated') {
        throw new OAuthError(OAuthErrorCode.InvalidToken, 'The token is not a signed-in person\'s.');
      }
      return {
        token,
        clientId: typeof claims.client_id === 'string' ? claims.client_id : 'supabase-session',
        scopes: typeof claims.scope === 'string' ? claims.scope.split(' ').filter(Boolean) : [],
        expiresAt: typeof claims.exp === 'number' ? claims.exp : undefined,
        extra: { userId: user.id, email: user.email ?? null },
      };
    },
  };
}

// The authorization server's own description of itself, passed on so a client
// that asks this Worker (and not Supabase) still finds the sign-in. Kept for a
// few minutes per isolate; it changes only when the project's settings do.
let cached: { at: number; url: string; metadata: OAuthMetadata } | null = null;
const CACHE_MS = 5 * 60 * 1000;

export async function authServerMetadata(env: Env, fetcher: typeof fetch = fetch): Promise<OAuthMetadata> {
  const base = env.SUPABASE_URL.replace(/\/+$/, '');
  const url = `${base}/.well-known/oauth-authorization-server/auth/v1`;
  if (cached && cached.url === url && Date.now() - cached.at < CACHE_MS) return cached.metadata;
  const res = await fetcher(url, { headers: { apikey: env.SUPABASE_ANON_KEY } });
  if (!res.ok) {
    throw new Error(
      `Supabase's OAuth server did not answer (${res.status}). It is switched on in the Supabase dashboard under Authentication, OAuth Server.`,
    );
  }
  const metadata = (await res.json()) as OAuthMetadata;
  cached = { at: Date.now(), url, metadata };
  return metadata;
}
