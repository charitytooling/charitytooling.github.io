---
name: "Conversation summary and draft recovery"
title: Conversation summary and draft recovery
number: 33
phase: 3
group: building
stage: Tested locally
status: Local draft recovery and compact summary tested with a fictional rep account. Open for review.
summary: >
  A rep returning after a call needs the right person, last response and next commitment at a glance.
next: Review same-tab draft recovery and check the keyboard on a physical iPhone.
size: L
blocker: none
---

# Conversation summary and draft recovery (#33)

A rep returning after a call needs the right person, last response and next commitment at a glance.

## Approach

Keep the conversation at the center. Show owner, fit, giving, next commitment and who owes a reply. Add pinned context, previous materials and recoverable drafts keyed to account, charity, sponsor, person and channel. Let reps finish and advance without losing their place.

## Local review, 2026-12-13

For reps and admins using the sponsor conversation. Expand the line beside the newest History entry for the primary person, last response in shared History, approach holder when recorded, fit and giving. The earliest unfinished follow-up shows its date, time, contact, owner and reason. The summary uses the sponsor charity’s clock like Today, falling back to the stored date if the time zone is missing or invalid. It uses the existing order and assignment labels. Last response follows History’s definition, including a STOP text. It makes no claim about who owes a reply.

### Drafts

- Open Email or Text for the original person in the same tab. Restore is a choice. Closing keeps an ordinary draft. Discard, a confirmed send or signing out clears it. A blank composer or the initial signature alone creates no draft.
- The browser keeps the outgoing subject and words as plain text in session storage for up to 24 hours from the last save. The key binds the user, charity, sponsor, contact (including no contact), exact trimmed email or normalized phone number, and channel. No raw address in the key. Expired entries are removed on read or session startup. A storage failure shows a warning.
- The app rechecks the recipient when opening, restoring and sending. A lost send response requires a History check before retry. Restoring never sends. Review any links in the words, add files or donation options again and confirm first-text consent afresh. Nothing reads from private mail.
- Scheduled Meet messages and Calendar updates stay in memory. Scheduling removes any ordinary draft for that message. The pending meeting ID and time allow an explicit check of the same event after interruption, without recreating the invitation. A pending meeting from an older build with an unverified meeting address directs the rep to Calendar.

### Evidence

- Node 20, `npm test` passed 25 of 25 suites, including 49 new draft checks and 535 timeline checks. `npm run lint` and `npm run build` passed. Vite warned about the main chunk size and stale browsers data.
- With a fresh `PORT=49533 npm run preview:meetings`, run `node scripts/draft-walkthrough.mjs` using an existing Playwright installation (`PLAYWRIGHT_MODULE` can point to its absolute `index.mjs`). Repeat with `BROWSER=webkit`. The script resets only the in-memory preview. It adds a second fictional charity membership, sponsor and another contact in the browser’s responses.
- Chromium and WebKit at 360 × 740, touch emulation, rep role. Checked separate people and charities sharing an address, changed address and phone, stale send blocked, explicit restore and discard, reload mid-text, fresh consent, STOP, lost email response, double press, successful sends, one Meet ID across reload with `recover_only`, summary and logout. The text dialog also fit at 360 × 410 with the field focused. WebKit reported canceled text refresh reads while the intercepted send was deliberately interrupted by reload. The script reports those separately and fails on unexpected errors.
- Reused the long sponsor name from #27 (`abdc7b4`) in a browser fixture. Before the fix Chromium overflowed by 213, 159 and 131 px at 320, 375 and 402 px. Afterwards both engines measured 0 px for the page and heading at all three widths. This isolates the heading, without the 130-note fixture. The WebKit recipient picker also fits after an 8 px overflow fix.

### Still open

- Review the 24-hour same-tab policy and the words-only recovery choice. Closing the tab or clearing browser data can lose a draft. No cross-device sync. Check the real keyboard, focus, tab bar and return from Details in Safari and the installed app on a physical iPhone.
- These are local stand-ins only. Provider delivery and simultaneous changes between the last client check and the server resolving a contact remain unverified. Atomic recipient checks and deduplication across tabs would require server support.
- Pinned context, a previous-materials list, inferred reply ownership and automatic advancement are outside this pass. No change to shared auth, navigation, Gmail, calendar or follow-up rules.

## How to check

Interrupt a draft, change contacts and change charities. Show a recovery choice only for its original context. Clear discarded or sent drafts, avoid stale recipient fallbacks and keep private mail private. Check the small-screen keyboard.

## Where to start

[Conversation card](sponsor-conversation/README.md) and [composer](../src/routes/contact/Composer.tsx)
