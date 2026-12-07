// A rep's meeting link (card #7, step 4): the one video call link a rep saves
// in Settings and adds to an email. Labels and small pure helpers, free of
// React and Supabase.

import { cleanLink, markdownLink } from '@/lib/materials';

// A pasted meeting link as the database will accept it, or the reason it will
// not. An address pasted without its "https://" is given one: that is how a
// meeting app shows a link on its own screen.
export function cleanMeetingLink(raw: string): { ok: true; url: string } | { ok: false; reason: string } {
  let text = raw.trim();
  if (text && !/^[a-z][a-z0-9+.-]*:/i.test(text)) text = `https://${text}`;
  const cleaned = cleanLink(text);
  if (!cleaned.ok) return cleaned;
  // The composer writes the link as markdown, and a round bracket would end
  // it early.
  if (/[()]/.test(cleaned.url)) return { ok: false, reason: 'A meeting link cannot have a bracket in it.' };
  // "https://meet" parses as a link and is not one.
  if (!new URL(cleaned.url).hostname.includes('.')) {
    return { ok: false, reason: 'That is not a full link. It should look like https://meet.example.com/your-name' };
  }
  return cleaned;
}

// The link as a sponsor reads it in the email: the address without "https://",
// "www." or anything after a question mark. A sponsor who sees where a link
// goes is more likely to open it. The link itself keeps every part.
export function meetingLinkLabel(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./i, '');
    const path = u.pathname.replace(/\/+$/, '');
    return `${host}${path}`;
  } catch {
    return url.replace(/^https:\/\//i, '');
  }
}

// What the composer adds to the message, on a line of its own.
export function meetingMarkdown(url: string): string {
  return markdownLink(meetingLinkLabel(url), url);
}

// Which service a link belongs to, for the line under the saved link in
// Settings. Null for one the app does not know, which is fine.
export function meetingService(url: string): string | null {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  const is = (domain: string) => host === domain || host.endsWith(`.${domain}`);
  if (is('meet.google.com')) return 'Google Meet';
  if (is('zoom.us') || is('zoom.com')) return 'Zoom';
  if (is('teams.microsoft.com') || is('teams.live.com')) return 'Microsoft Teams';
  if (is('webex.com')) return 'Webex';
  if (is('whereby.com')) return 'Whereby';
  if (is('calendly.com')) return 'Calendly';
  return null;
}

// "14:00" as a rep would say it: "2:00 pm". Empty for anything that is not a
// time of day.
export function timeWords(hhmm: string): string {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!m) return '';
  const h = Number(m[1]);
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve}:${m[2]} ${h < 12 ? 'am' : 'pm'}`;
}

// The "why" of the follow-up a meeting leaves on the calendar. A follow-up
// holds a date and no time of day, so the time is kept in its words.
export function meetingReason(hhmm: string): string {
  const at = timeWords(hhmm);
  return at ? `Video call at ${at}` : 'Video call';
}
