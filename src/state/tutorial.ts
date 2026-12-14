// The tab tour is offered only on an account's first app visit. A new
// browser is a reason to check, never by itself a reason to open the tour.
// Settings can always start a replay.
import { useSyncExternalStore } from 'react';

export type TutorialTab = 'update' | 'contact' | 'details' | 'ledger' | 'search';

export interface TutorialCard {
  id: TutorialTab | 'welcome' | 'admin' | 'finish';
  // Admin is reached from Settings, so it has no tab in the footer.
  tab: TutorialTab | null;
  title: string;
  body: string;
  adminOnly?: boolean;
}

// In the order the work is done, not the order of the tab bar.
const CARDS: TutorialCard[] = [
  { id: 'welcome', tab: null, title: 'Welcome to CharityTooling', body: 'Use the tabs below to find a sponsor and stay in touch.' },
  { id: 'ledger', tab: 'ledger', title: 'Saved Sponsors', body: 'Search the list your charity shares. Tap a sponsor to open their record.' },
  { id: 'search', tab: 'search', title: 'Search for new sponsors', body: 'Look up any US nonprofit. Swipe right to save it.' },
  { id: 'update', tab: 'update', title: 'Update a contact', body: 'Fill in missing information. Tap Next only when you want to change sponsors.' },
  { id: 'contact', tab: 'contact', title: 'Messages and calls', body: 'Call, email, text or log a note. You can check Details and return to your draft.' },
  { id: 'details', tab: 'details', title: 'Sponsor details', body: 'Check people and follow-ups. Update, Messages and Details keep the same sponsor open.' },
  { id: 'admin', tab: null, title: 'Manage your team', body: 'Open Settings, choose your charity under Charity settings, then open Team & invitations.', adminOnly: true },
  { id: 'finish', tab: 'ledger', title: "You're set", body: 'Three places to know before you start.' },
];

export function tutorialCards(isAdmin: boolean): TutorialCard[] {
  return isAdmin ? CARDS : CARDS.filter((c) => !c.adminOnly);
}

// ---- Whether the walk is open, and on which card ----------------------------
// A module-level store so the shell (Layout), the tab bar and Settings can all
// read and change it without a provider. null means closed.

let step: number | null = null;
// The cards shown since the walk was opened, by their place in the list. The
// bars start under a fog, and a tab comes clear once its card has been shown
// (see TutorialFog.tsx). Replaced, never changed in place, so a reader can
// tell a new one from the old.
let shown: ReadonlySet<number> = new Set();
const listeners = new Set<() => void>();

function setStep(next: number | null) {
  if (next === step) return;
  step = next;
  if (next === null) shown = new Set();
  else if (!shown.has(next)) shown = new Set(shown).add(next);
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useTutorialStep(): number | null {
  return useSyncExternalStore(subscribe, () => step);
}

// Explicit replay from Settings.
export function openTutorial() {
  setStep(0);
}

export function goToTutorialStep(n: number) {
  if (step !== null) setStep(Math.max(0, n));
}

// A tap on a tab while the walk is up, or on the Calendar or Settings icon:
// the walk turns to the card about it. Nothing behind the walk opens.
export function goToTutorialCard(id: TutorialCard['id'], isAdmin: boolean) {
  if (step === null) return;
  const n = tutorialCards(isAdmin).findIndex((c) => c.id === id);
  if (n >= 0) setStep(n);
}

// A tap on something the walk has no card for (the charity's name, the mark
// beside it): the walk says how to leave. A count, so each tap is a new one.
let nudges = 0;

export function nudgeTutorial() {
  if (step === null) return;
  nudges += 1;
  listeners.forEach((l) => l());
}

export function useTutorialNudge(): number {
  return useSyncExternalStore(subscribe, () => nudges);
}

// Unmounting or switching accounts must also release the shared tab overlay.
// This is separate from a user action so cleanup never marks a different user.
export function resetTutorial() {
  setStep(null);
}

// Skip, Done or Esc: the walk goes away and does not show by itself again.
export function closeTutorial(userId: string | undefined) {
  if (userId) write(userId, 'seen');
  setStep(null);
}

// The card the walk is on, or null when it is closed. The tab bar uses this to
// light the tab the card is about.
export function useTutorialCard(isAdmin: boolean): TutorialCard | null {
  const at = useTutorialStep();
  if (at === null) return null;
  const cards = tutorialCards(isAdmin);
  return cards[Math.min(at, cards.length - 1)];
}

// The tabs whose fog has cleared: every tab on the last card, and before that
// each tab whose card has been shown since the walk was opened.
export function useTutorialClearedTabs(isAdmin: boolean): ReadonlySet<TutorialTab> {
  const at = useTutorialStep();
  const seen = useSyncExternalStore(subscribe, () => shown);
  const cards = tutorialCards(isAdmin);
  const cleared = new Set<TutorialTab>();
  if (at === null) return cleared;
  const last = Math.min(at, cards.length - 1) === cards.length - 1;
  cards.forEach((c, n) => {
    if (c.tab && (last || seen.has(n))) cleared.add(c.tab);
  });
  return cleared;
}

// ---- The flag in the browser ------------------------------------------------
// 'due'  check the account's first visit when its session starts
// 'seen' never open automatically on this device

const key = (userId: string) => `ct.tutorial.${userId}`;

function write(userId: string, value: 'due' | 'seen') {
  try {
    window.localStorage.setItem(key(userId), value);
  } catch {
    /* private mode: nothing is remembered, and the walk does not show by itself */
  }
}

// Called from accessRequests.ts the first time this device sees the account
// answer "member". Never overrides 'seen'.
export function markTutorialDue(userId: string) {
  try {
    if (window.localStorage.getItem(key(userId)) === null) write(userId, 'due');
  } catch {
    /* see write() */
  }
}

function isTutorialDue(userId: string): boolean {
  try {
    return window.localStorage.getItem(key(userId)) === 'due';
  } catch {
    return false;
  }
}

// Only an authenticated first visit is eligible. The tracker has already
// saved that visit, so it survives sign-out, storage resets and new devices.
// A failed check, a stale response or a Settings replay must never open or
// restart the overlay. Consume the offer even if the user leaves mid-tour.
export async function offerFirstTutorial(
  userId: string,
  isFirstVisit: () => Promise<boolean>,
  stillHere: () => boolean,
) {
  if (!isTutorialDue(userId) || step !== null) return;
  const first = await isFirstVisit().catch(() => false);
  if (!stillHere() || !isTutorialDue(userId) || step !== null) return;
  write(userId, 'seen');
  if (first) setStep(0);
}
