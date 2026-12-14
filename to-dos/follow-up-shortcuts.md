---
name: "One follow-up prompt across channels"
title: One follow-up prompt across channels
number: 35
phase: 3
group: review
stage: Merged
status: Merged in PR #399. Native concurrent reminder saves passed.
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
- The combined checkout calls [save_outreach_follow_up](../supabase/migrations/20261214030554_save_outreach_follow_up.sql)
  after the client recheck. It serializes prompt saves for the same charity,
  sponsor and person, and checks ownership again before completing a task.
  A failed save leaves the previous outreach intact. Separate tasks in Details
  and meeting creation keep their own rules.
- The combined composer and prompt suite passed 182 checks. The [two-rep test](../scripts/outreach-task-check.sql)
  passed in memory. The two-connection PostgreSQL check still needs a native
  run. Phone layout, live providers and owner review remain open.

## December 13 follow-up

The PostgreSQL 16 job in [CI on PR #401](https://github.com/charitytooling/charitytooling.github.io/actions/runs/49220779156) passed the simultaneous reminder test for two reps. The user still needs to review wrap-up on a phone.
