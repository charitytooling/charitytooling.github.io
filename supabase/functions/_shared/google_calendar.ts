// A rep's own Google Calendar (card #25): a new Google Meet for each meeting,
// made as an event on the rep's own calendar.
//
// The scope is the Calendar events scope alone (the card's call 8, taken on
// 2026-12-13): events on the rep's calendars, and not the wider `calendar`
// scope that can change calendars and their sharing. The Workspace's admin
// adds it to the service account's delegation entry, beside the Gmail one.
// Until then Google refuses the token, and the function says "not granted".
//
// Everything below is plain work on Google's answers, so it can be tried
// against made-up ones (scripts/google-meeting-replay.mjs).

import { GoogleRefusal, cleanAddress } from './sponsor_mail.ts';

export const CALENDAR_EVENTS = 'https://www.googleapis.com/auth/calendar.events';
export const CALENDAR = 'https://www.googleapis.com/calendar/v3';

// One call to Calendar's API with the rep's token. Google's words stay in the
// function's log; the page is told the kind.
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
    throw new GoogleRefusal(kind, res.status, `calendar ${init.method ?? 'GET'} ${path.split('?')[0].split('/').slice(0, 3).join('/')}: ${res.status}`);
  }
  return body as T;
}

// Whose primary calendar the token opens, as Google says it: the calendar's
// id is its owner's address. Null when Google names none.
export async function primaryCalendarOwner(token: string): Promise<string | null> {
  const cal = await calendarApi<{ id?: string }>(token, '/calendars/primary');
  return cleanAddress(cal.id);
}
