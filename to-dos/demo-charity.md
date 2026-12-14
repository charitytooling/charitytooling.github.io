---
name: "A reusable demo charity"
title: A reusable demo charity
number: 27
phase: 1
group: building
stage: Tested locally
status: The walkthrough includes a busy day with ten follow-ups and resets between scenarios.
summary: >
  A new rep needs somewhere to practice. A team lead needs to demonstrate a handoff without exposing a donor record.
next: Ask a new rep to try the busy day and reset the fictional records.
size: M
blocker: none
---

# A reusable demo charity (#27)

A new rep needs somewhere to practice. A team lead needs to demonstrate a handoff without exposing a donor record.

## Approach

Start with npm run preview:meetings. Keep the server on loopback. Include a missed call, bounced email, STOP, a receipt, a teammate, scheduled calls and interrupted sends. Clearly label fictional data and provide a clean reset.

## How to check

As a rep, recover an invitation and open History. As a lead, find the right teammate and sponsor. Check reset restores the original records. Confirm no external messages or invitations are sent.

## Where to start

[Local walkthrough](../docs/meeting-preview.md)

## December 13 rehearsal

The browser showed a rep handoff, team Activity, a $250 fictional check and simulated mailbox recovery. The preview suite passed 68 checks.

## December 13 local reset and handoff check

Desktop Brave, private window, fictional loopback preview at 402 CSS px. As admin,
Casey’s Activity showed Clear Lake Fund and Maple Street Partners. Everyone also
showed Jordan’s new note for Jamie and Maya’s missed call. Back as a rep, Maya’s
History had Casey’s answered call and note together, the open follow-up and the
missed call. Alex’s simulated lost confirmation recovered with Retry. Closing the
draft left one meeting in History without sending mail.

Reset from admin restored Jamie’s 130 notes, the folded composer and Alex’s single
original call. The [preview suite](../scripts/meeting-preview-check.mjs) passed 84
checks, including rep and admin visibility, restoring the original note IDs and
clearing practice activity. All 24 offline suites, lint and build passed.

[Repeat the walkthrough](../docs/meeting-preview.md#check-a-narrow-conversation)
in one tab. Records and role are shared by the preview server. Pending meeting
retries are per tab. Review this reset behavior and repeat on a physical phone
before acceptance. No live accounts, providers or database were exercised.

## December 13 follow-up

The busy-day example adds only practice tasks. Opening another scenario removes those sample tasks. Reset sample activity clears all practice changes. The preview suite checks repeated entry and removal and preserves existing assignments.

## December 14 midnight check

A preview started before midnight retained yesterday’s follow-up dates after
reset. Reset now moves the two original sample tasks to today and tomorrow in
the charity’s time zone. Leaving the page open never moves a task. The offline
test checks both sides of midnight and a repeated reset across New Year.
