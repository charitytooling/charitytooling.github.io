// The address a phone's calendar subscribes to (card #4, question 7). Kept
// free of React and of the database so it can be read and checked on its own.
//
// The secret is the only key to the feed: anyone holding the address can
// read that rep's open follow-ups in that charity.

// 64 characters, 0-9 and a-f: what the database makes.
const TOKEN_RE = /^[0-9a-f]{64}$/;

// The address of a feed, or null when the secret is not one or the app does
// not know where its functions live.
export function feedAddress(supabaseUrl: string | undefined, token: string): string | null {
  if (!TOKEN_RE.test(token)) return null;
  let base: URL;
  try {
    base = new URL(supabaseUrl ?? '');
  } catch {
    return null;
  }
  if (base.protocol !== 'https:' && base.protocol !== 'http:') return null;
  return `${base.origin}/functions/v1/calendar-feed/${token}.ics`;
}

// The same address as a link that opens the phone's or the Mac's own calendar
// with "subscribe" ready.
export function webcalLink(address: string): string {
  return address.replace(/^https?:\/\//, 'webcal://');
}

// The address with the middle of its secret left out, for showing on a
// screen someone else may be looking at.
export function shortAddress(address: string): string {
  return address.replace(/\/([0-9a-f]{6})[0-9a-f]{52}([0-9a-f]{6})\.ics$/, '/$1…$2.ics');
}
