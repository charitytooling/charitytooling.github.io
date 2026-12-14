---
name: "Accessible forms and dialogs"
title: Accessible forms and dialogs
number: 29
phase: 1
group: building
stage: Tested locally
status: Local work on codex/meetings, pending release review.
summary: >
  Keyboard users and reps working one-handed need visible focus, a predictable exit and errors that explain what to do next.
next: Verify screen reader and physical iPhone behavior with #23.
size: M
blocker: none
---

# Accessible forms and dialogs (#29)

Keyboard users and reps working one-handed need visible focus, a predictable exit and errors that explain what to do next.

## Approach

Start with shared dialogs and the email and text composers. Reuse the existing modal, confirmation and input styles. Keep lightweight controls reachable and preserve the screen behind a dialog.

## How to check

Open, tab through, cancel and reopen from a phone and a keyboard. Verify confirmation dialogs take precedence. Validate long names, narrow screens, text scaling, dark mode and error feedback.

## Where to start

[Modal](../src/components/Modal.tsx) and [confirmation](../src/components/ConfirmDialog.tsx)

## December 13 rehearsal

The browser at 375 px showed labeled meeting controls, backward Tab wrapping, Escape and a confirmation with Cancel focused. The dialog suite passed 27 checks.

## December 13 local keyboard check

In Brave on desktop, dark theme, [Jamie’s long name](../docs/meeting-preview.md#check-a-narrow-conversation)
pushed the email dialog 95 px past its available width at 320 CSS px. The shared
heading now wraps and reserves space for Close. The dialog measured zero horizontal
overflow at 320, 375 and 402 px. At 320, Shift+Tab moved from Close to Cancel,
Tab wrapped back, and Escape restored the Email button with scroll unchanged at
16,349 px. Cancel at 375 and Escape at 402 also returned to the button.

At 402, after recovering Alex’s simulated meeting, the discard question focused
Keep editing. Tab reached Close draft. Escape dismissed only the question and
restored Close draft in the still-open form. The question now takes its accessible
name from its message. The [focus suite](../scripts/dialog-focus-check.mjs) passed
31 checks including fallback when a confirmation’s opener becomes disabled.

Still to check with a screen reader and physical iPhone are the spoken question,
focus order, validation feedback, enlarged text and keyboard dismissal. The sponsor
page itself still overflows with Jamie’s name. See #23 for the #33 handoff.
