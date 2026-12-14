---
name: "A reusable demo charity"
title: A reusable demo charity
number: 27
phase: 1
group: building
stage: Tested locally
status: Local work on codex/meetings, pending release review.
summary: >
  A new rep needs somewhere to practice. A team lead needs to demonstrate a handoff without exposing a donor record.
next: Try the walkthrough on a physical phone and review reset behavior.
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
