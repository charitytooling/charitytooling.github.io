---
name: "Resume Today after opening a sponsor"
title: Resume Today after opening a sponsor
number: 41
phase: 3
group: building
stage: Tested locally
status: Tested busy-day navigation, returning to the right row and preserving a note through the footer.
summary: >
  Reps can return to the same place in Today or move to the next sponsor without completing work.
next: Try Back and Next on a busy day and check spoken feedback on the phone.
size: M
blocker: none
---

# Resume Today after opening a sponsor (#41)

## Owner walkthrough

Use the fictional [Today preview](http://127.0.0.1:49580/preview?case=rounds) with
`PORT=49580 npm run preview:meetings`. Work in one disposable tab as Jordan at Preview Charity.

1. Open **Read conversation** on Maya’s callback. Check the note in History, then press
   **Back to Today**. Focus should return to that link. Try **Open follow-ups** and
   browser Back too. On a phone the follow-up opens Details.
2. For a longer list, open **Work through a busy day** from the walkthrough. In Today, press **Show more** and open the sixth row.
   Type a note, choose **Next sponsor** and then **Keep editing**. Check the text is still
   there. Clear it and try Next again. The seventh sponsor should open.
3. Go back once. The list should still be expanded with focus on the seventh row.
   Both follow-ups should still be open. At the last distinct sponsor only Back remains.
   Open a sponsor from Inbox and confirm the original History link still works.

## Behavior

The latest Today visit stays in memory for the same tab, rep, charity, local day
and time zone. A reload loses the place. The only addition to router state is the
originating entry key. URLs and existing email and text draft recovery are unchanged.
Next replaces the sponsor entry so browser Back leads directly to Today.

Next follows the original section and row order, skipping sponsors already listed
earlier and rows absent from the refreshed list. It stays hidden during a failed,
paused, incomplete or pending check. New work is available back on Today. If the
selected row disappears, return looks forward for a surviving row, then backward.
The new controls ask before discarding typed notes or an open new follow-up.
Native browser Back retains its existing behavior for unsaved inline edits.

## Offline evidence · December 13, 2026

- `node scripts/today-resume-check.mjs` passed with fictional rows, rendered routes,
  a disposable query cache and simulated focus and scroll measurements. It covers
  both sponsor links, expanded pages, missing and duplicate rows, interrupted reads,
  direct links, membership, rep and charity changes, and a new charity day.
- `node scripts/today-check.mjs` (91), `node scripts/timeline-check.mjs` (598),
  `node scripts/outgoing-draft-check.mjs` (49), `node scripts/inbox-check.mjs` (113)
  and `npm --offline run lint` passed.

Review the actual browser history, confirmation dialog, sticky controls, screen reader
and phone keyboard with the owner. The additional Today read on a sponsor page can
take time on large lists. Work can change between refreshes. No live service, device
or database check was run here. Combined checks and owner acceptance remain open.

## December 13 follow-up

Open **Work through a busy day** in the local walkthrough. The first nine follow-ups are due today, with one more overdue. Use **Show more** to focus row six. In Messages type a note, switch to Update, then Details, select Next sponsor and Keep editing. Return to Messages, clear the note and go to the next sponsor. Back to Today returns to row seven. The [browser exercise](../scripts/today-walkthrough.mjs) also checks browser Back to the secondary conversation link. Chromium and WebKit passed at 320 and 390 CSS pixels.
