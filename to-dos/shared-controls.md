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
