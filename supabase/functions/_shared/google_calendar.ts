// A rep's own Google Calendar (card #25): a new Google Meet for each meeting,
// made as an event on the rep's own calendar.
//
// The scope is the Calendar events scope alone (the card's call 8, taken on
// 2026-12-13): events on calendars owned by the rep, and not the wider `calendar`
// scope that can change calendars and their sharing. The Workspace's admin
// adds it to the service account's delegation entry, beside the Gmail one.
// Until then Google refuses the token, and the function says "not granted".
//
// Everything below is plain work on Google's answers, so it can be tried
// against made-up ones (scripts/google-meeting-replay.mjs).

import { GoogleRefusal } from './sponsor_mail.ts';

export const CALENDAR_EVENTS = 'https://www.googleapis.com/auth/calendar.events.owned';
export const CALENDAR = 'https://www.googleapis.com/calendar/v3';

// Keep the account address and request body out of errors and logs.
export async function calendarApi<T>(token: string, path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`${CALENDAR}${path}`, {
    method: init.method ?? 'GET',
    headers: { Authorization: `Bearer ${token}`, ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  });
  // A delete answers 204 with nothing in it.
  const body = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (!res.ok) {
    const kind = res.status === 404 || res.status === 410 ? 'not-found' : res.status >= 500 || res.status === 429 ? 'google-busy' : 'google-refused';
    throw new GoogleRefusal(kind, res.status, `calendar ${init.method ?? 'GET'}: ${res.status}`);
  }
  return body as T;
}

// calendars.get needs a separate calendar metadata scope. Ask the events
// endpoint for the access role alone, on the verified account's own calendar.
// No event titles, ids or other appointment data come back.
export function eventsPath(address: string) {
  return '/calendars/' + encodeURIComponent(address) + '/events';
}

export async function ownsCalendar(token: string, address: string) {
  const answer = await calendarApi<{ accessRole?: string }>(
    token, eventsPath(address) + '?fields=accessRole&maxResults=1',
  );
  return answer.accessRole === 'owner';
}
