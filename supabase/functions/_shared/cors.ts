// Shared CORS helpers for Edge Functions.

const ALLOWED_ORIGINS = [
  'https://charitytooling.com',
  'https://www.charitytooling.com',
  'https://costtooling.com',
  'https://www.costtooling.com',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://127.0.0.1:8766',
];

export function corsHeaders(origin: string | null): HeadersInit {
  const allow = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type, stripe-signature',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export function handleOptions(req: Request): Response | null {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(req.headers.get('origin')) });
  }
  return null;
}

export function json(body: unknown, init: ResponseInit = {}, origin: string | null = null): Response {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: {
      ...corsHeaders(origin),
      'content-type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
}

// The sign-in helpers in supabase.ts refuse by throwing a bare Response, with
// no CORS headers on it. A browser keeps such an answer from the page, so the
// page learns only that the request failed ("Failed to send a request to the
// Edge Function"). This gives the refusal its headers and the JSON shape every
// other answer has, so the page can read why: `unauthorized` when there is no
// sign-in or it has ended, `forbidden` when the person may not do this.
// Any other status keeps the words the helper gave it.
export async function refusal(res: Response, origin: string | null): Promise<Response> {
  let error = res.status === 401 ? 'unauthorized' : res.status === 403 ? 'forbidden' : '';
  if (!error) {
    try {
      error = (await res.text()) || 'failed';
    } catch {
      error = 'failed';
    }
  }
  return json({ error }, { status: res.status }, origin);
}
