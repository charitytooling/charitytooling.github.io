---
name: "One follow-up prompt across channels"
title: One follow-up prompt across channels
number: 35
phase: 3
group: building
stage: Tested locally
status: Tested offline on codex/ct-35-followups. Owner review pending.
summary: >
  A rep finishing an interaction should be able to record the next step in a few taps.
next: Review dismissal, teammate tasks and call wrap-up on a phone.
size: M
blocker: none
---

# One follow-up prompt across channels (#35)

A rep finishing an interaction should be able to record the next step in a few taps.

## Approach

Offer tomorrow, three days, next week, a date and time, or no follow-up. Show the existing matching task before offering a new one. Preselect the right person and rep. Never create a second task for a scheduled Meet.

## How to check

Check outstanding tasks owned by a teammate, cross-midnight calls, failed sends, repeated taps and dismissal. A reminder or assignment requires an explicit action.

## Where to start

[Shared prompt](../src/routes/contact/NextStep.tsx), [matching rules](../src/routes/contact/outreach.ts)
and [offline checks](../scripts/outreach-check.mjs)

## Local review on 2026-12-13

In the fictional preview, open Birch Landing and send Alex an ordinary email.
Choose **Follow up → 3 days**, add a time and press **Set for**. Check Calendar
under Mine. Text Alex with consent and check that the same task appears with
its owner. Close it without making any changes. Try Lee at Clear Lake Fund to
see Casey’s task, or use a fresh preview and choose **No follow-up**.

- Email and text use the confirmed recipient. Text acceptance can precede delivery.
  Scheduled Meet messages skip this prompt. Emails with a saved meeting link
  keep their existing date question.
- An answered, completed outbound call offers the same choice on the full call
  screen. The minimized bar and device dialer have no new prompt.
- Active members can set a date on their own calendar using the charity clock.
  Open and snoozed tasks for the same person block another reminder. After a
  note, only **Mark mine done** completes an existing personal task. Closing
  never changes a task. Manage other work in Details.
- `node scripts/outreach-check.mjs` passed 118 checks with simulated hooks,
  send results and writes. Draft, meeting preview, timeline, Today and lint
  checks passed locally. Phone layout, live providers and owner review remain
  open. The client rechecks before saving. Simultaneous writes from separate
  devices can still race.
