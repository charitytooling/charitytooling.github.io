---
name: "Keyboard and small-screen sponsor messages"
title: Keyboard and small-screen sponsor messages
number: 43
phase: 3
group: building
stage: Tested locally
status: Phone walkthrough now checks Details with an active follow-up badge.
summary: >
  A rep can check the recipient, resume a draft and return to the same sponsor action using a keyboard.
next: Review initial focus, draft recovery and spoken feedback on a phone.
size: S
blocker: none
---

# Keyboard and small-screen sponsor messages (#43)

Jordan, a rep at Preview Charity, opens Email or Text from Alex’s conversation.
The editor used to remember the Close button in the temporary recipient check.
Once that button disappeared, Escape could leave focus on the page body.

[Dialog focus](../src/lib/dialogFocus.ts) now carries the original action through
replacement dialogs. A nested window still returns to its parent. The shared
[Close button](../src/components/Modal.tsx) has a full-sized focus outline.
A fresh editor starts on Close so Jordan can check the recipient before typing.
[Draft recovery](../src/routes/contact/DraftRecovery.tsx) moves to Subject or
Message after a choice. A failed restore brings the warning into focus if the
disabled button lost focus.

[Email](../src/routes/contact/EmailComposer.tsx) describes Subject with the
selected address and makes the preview reachable by Tab. Both editors show
missing requirements near Send. [Text](../src/routes/contact/TextComposer.tsx)
keeps the changing character count separate from status announcements.
The send rules, draft contents and consent checks are unchanged.

## One-minute demo

Run `PORT=49580 npm run preview:meetings` with the local dependencies. Use fictional
details only. Leave Send untouched.

1. Open [Alex’s conversation](http://127.0.0.1:49580/preview?sponsor=1).
   Let History settle. Select New email. On a phone, Tab can reach the
   footer from the editor. Use Details, Update and Messages in turn.
   Desktop dialogs still wrap focus inside the panel.
2. Enter a message. Check the subject reminder, then use Shift+Tab and Enter
   to preview. Tab into the preview. Escape should return to the same Email
   button, with History in place. Reopen and choose Restore draft to focus Subject.
3. Close and open New text. Check the recipient, then enter 481 characters and remove
   one. The length warning should give way to the first-text permission reminder.
   Escape returns to Text. Reopen and restore to focus Message.

## Local evidence on 2026-12-13

- `node scripts/dialog-focus-check.mjs` reproduced the lost opener before the
  fix. All 35 checks now pass, including replacement after a recipient switch,
  nested confirmation, autofocus and removed controls.
- `node scripts/outreach-check.mjs` passed 148 checks with simulated hooks.
  `node scripts/outgoing-draft-check.mjs` passed 49 including changes of user,
  charity and address. `node scripts/freeze-page-check.mjs` passed 13 simulated
  checks. `npm run lint` passed.
- Headless desktop Chrome with disposable storage and blocked send endpoints
  showed zero horizontal overflow for the dialogs and page at 320 px, including
  a long preview and a 340 px tall text view. Restored text also fit at 375 px.
  Chrome’s accessibility tree exposed the email field names and Alex’s address
  on Subject. Close measured 44 × 44 CSS px at default text size.
- [Jamie’s long History](http://127.0.0.1:49580/preview?case=history) fit at
  320 px in dark mode with a 24 px root font. Removing the fictional saved draft
  while its offer was open focused the expiry warning on restore. Escape returned
  to Email at the same scroll position. [Sam’s opt-out](http://127.0.0.1:49580/preview?stop=1)
  showed STOP with no text editor.

## Still open

Review whether starting on Close works for reps and check spoken feedback,
keyboard dismissal and History position on a physical phone with a screen reader.
One early run saw the page move while the conversation was loading. Repeated
checks after the conversation settled preserved position. The sponsor tab row
still uses Tab and Enter without arrow-key navigation. This pass leaves the
conversation layout and tab row unchanged. No live providers or deliveries were
tested. Owner acceptance remains open.

## December 13 follow-up

The footer names the destination before the full count, such as “Details, 1 open follow-up”. The visual badge still caps at 9+. Test the spoken label with VoiceOver on a phone.
