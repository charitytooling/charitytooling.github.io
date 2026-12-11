// A note the Settings page leaves itself before it sends a person to Google
// to connect a mailbox, so the page they come back to knows why they left.
//
// Without it, a refusal came back as an address this hash router does not
// know. The app took it for a failed sign-in, went to the sign-in screen,
// found the person signed in and sent them on to their first page: no words,
// and no mailbox. A connect that worked came back to Settings and said
// nothing either.
//
// Kept in the tab's own session storage (it survives the trip to Google and
// back, and goes when the tab closes), and only for a few minutes, so a later
// failed sign-in in the same tab is still read as a sign-in.

const KEY = 'ct.mailbox-connect';
const GOOD_FOR_MS = 10 * 60_000;

export type ConnectNote = { at: number; had: string[] };

export function leaveForGoogle(had: string[]): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), had } satisfies ConnectNote));
  } catch {
    // Storage is off: the return is then read as it was before.
  }
}

// Is this page load a return from connecting a mailbox? Leaves the note.
export function cameBackFromConnect(): ConnectNote | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const note = JSON.parse(raw) as ConnectNote;
    if (typeof note?.at !== 'number' || !Array.isArray(note.had)) return null;
    if (Date.now() - note.at > GOOD_FOR_MS) {
      sessionStorage.removeItem(KEY);
      return null;
    }
    return note;
  } catch {
    return null;
  }
}

export function forgetConnect(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing kept, nothing to drop.
  }
}
