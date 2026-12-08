// What every verb is handed: a database client that acts as the caller, the
// caller's id, and small helpers for answering.

import { PostgrestClient } from '@supabase/postgrest-js';
import type { AuthInfo, CallToolResult } from '@modelcontextprotocol/server';
import type { Env } from './auth';

export interface Caller {
  /** Acts as the signed-in person. Row-level security applies to every call. */
  db: PostgrestClient;
  userId: string;
  email: string | null;
  /** Calls one of the project's Edge Functions as the signed-in person. */
  callFunction(name: string, body: Record<string, unknown>): Promise<FunctionAnswer>;
}

export interface FunctionAnswer {
  ok: boolean;
  status: number;
  body: Record<string, unknown>;
}

export function callerFor(env: Env, auth: AuthInfo, fetcher: typeof fetch = fetch): Caller {
  const base = env.SUPABASE_URL.replace(/\/+$/, '');
  // Only the database's REST API is needed, so only that client is loaded.
  // The publishable key says which project; the person's token says who.
  const db = new PostgrestClient(`${base}/rest/v1`, {
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${auth.token}` },
    fetch: fetcher,
  });
  return {
    db,
    userId: String(auth.extra?.userId ?? ''),
    email: (auth.extra?.email as string | null | undefined) ?? null,
    async callFunction(name, body) {
      const res = await fetcher(`${base}/functions/v1/${name}`, {
        method: 'POST',
        headers: {
          apikey: env.SUPABASE_ANON_KEY,
          Authorization: `Bearer ${auth.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      const text = await res.text();
      let parsed: Record<string, unknown>;
      try {
        const json: unknown = text ? JSON.parse(text) : {};
        parsed = json && typeof json === 'object' && !Array.isArray(json) ? (json as Record<string, unknown>) : { value: json };
      } catch {
        parsed = { error: text.slice(0, 500) };
      }
      return { ok: res.ok && typeof parsed.error !== 'string', status: res.status, body: parsed };
    },
  };
}

/** A verb's answer: the data as JSON text, which is what an agent reads. */
export function ok(data: unknown): CallToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
}

/** A verb's refusal, in words the agent can act on or pass to its person. */
export function fail(message: string): CallToolResult {
  return { content: [{ type: 'text', text: message }], isError: true };
}

/** What the database said, without the hint and code noise. */
export function dbError(error: { message: string; code?: string }): CallToolResult {
  // 42501 is Postgres's "insufficient privilege": row-level security said no.
  if (error.code === '42501') return fail(`Your account is not allowed to do this. (${error.message})`);
  return fail(`The database refused: ${error.message}`);
}

// A write under row-level security that matches no row is not an error to the
// database: it answers "nothing changed". To a caller that looks like success,
// so every write asks for the rows back and says so when there are none.
export const NOTHING_CHANGED =
  'Nothing was changed. Either no such record exists, or your account is not allowed to change it.';

/** Trimmed text, or null for an empty box. Undefined (not sent) stays undefined. */
export function cleanText(value: string | null | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/** The fields that differ between two rows, as { field: { from, to } }. */
export function changedFields(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  keys: readonly string[],
): Record<string, { from: unknown; to: unknown }> {
  const out: Record<string, { from: unknown; to: unknown }> = {};
  for (const k of keys) {
    if ((before[k] ?? null) !== (after[k] ?? null)) out[k] = { from: before[k] ?? null, to: after[k] ?? null };
  }
  return out;
}
