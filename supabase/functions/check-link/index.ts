// check-link
//
// Body: { charity_id: string, url: string }
//
// Auth: caller must be a member of `charity_id`.
// Action: says whether a link opens for a reader who is not signed in, for
// the materials library (to-do card #7, step 3). Answers
// { ok: true, access: 'open' | 'sign_in' | null }; null means it could not be
// told. Nothing is stored here and the page itself is never read or returned.
//
// The link comes from a person, so only public https addresses are fetched:
// no bare IP address, no local or internal name, and every redirect is
// checked the same way before it is followed.

import { handleOptions, json, refusal } from '../_shared/cors.ts';
import { requireCharityMember, userClient } from '../_shared/supabase.ts';

const MAX_HOPS = 5;
const TIMEOUT_MS = 8000;

function fetchable(raw: string): URL | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:') return null;
  if (u.username || u.password) return null;
  if (u.port && u.port !== '443') return null;
  const host = u.hostname.toLowerCase();
  // A bare IPv4 or IPv6 address.
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':') || host.startsWith('[')) return null;
  // A name that is not on the public internet.
  if (!host.includes('.')) return null;
  if (/(^|\.)(localhost|local|internal|lan|home|corp|test|invalid|example)$/.test(host)) return null;
  return u;
}

// A page that is asking the reader to sign in.
function isSignIn(u: URL): boolean {
  const host = u.hostname.toLowerCase();
  if (host === 'accounts.google.com' || host === 'login.microsoftonline.com' || host === 'login.live.com') return true;
  return /\/(signin|sign-in|sign_in|login|log-in|servicelogin|sso|oauth2?|authorize)(\/|$)/i.test(u.pathname);
}

async function accessOf(start: URL): Promise<'open' | 'sign_in' | null> {
  let url = start;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    for (let hop = 0; hop <= MAX_HOPS; hop++) {
      if (isSignIn(url)) return 'sign_in';
      const r = await fetch(url, {
        method: 'GET',
        redirect: 'manual',
        signal: ctrl.signal,
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; link-check)', accept: 'text/html,*/*' },
      });
      // The answer is in the status line. The page is not read.
      await r.body?.cancel();
      if (r.status >= 300 && r.status < 400) {
        const loc = r.headers.get('location');
        if (!loc) return null;
        const next = fetchable(new URL(loc, url).toString());
        if (!next) return null;
        url = next;
        continue;
      }
      if (r.status === 401 || r.status === 403) return 'sign_in';
      if (r.status >= 200 && r.status < 300) return 'open';
      return null;
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

Deno.serve(async (req) => {
  const pre = handleOptions(req);
  if (pre) return pre;
  const origin = req.headers.get('origin');
  if (req.method !== 'POST') {
    return json({ error: 'method-not-allowed' }, { status: 405 }, origin);
  }

  try {
    const body = (await req.json()) as { charity_id?: string; url?: string };
    if (!body.charity_id || !body.url) {
      return json({ error: 'missing-fields' }, { status: 400 }, origin);
    }
    await requireCharityMember(userClient(req), body.charity_id);

    const url = fetchable(body.url);
    if (!url) return json({ ok: true, access: null }, {}, origin);
    return json({ ok: true, access: await accessOf(url) }, {}, origin);
  } catch (err) {
    if (err instanceof Response) return refusal(err, origin);
    return json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 }, origin);
  }
});
