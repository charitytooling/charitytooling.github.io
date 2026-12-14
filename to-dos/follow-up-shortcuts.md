---
name: "One follow-up prompt across channels"
title: One follow-up prompt across channels
number: 35
phase: 3
group: open
stage: Planned
status: Added to the roadmap on 2026-12-13. Design proposal for review.
summary: >
  A rep finishing an interaction should be able to record the next step in a few taps.
next: Extend the existing note picker to an optional prompt after successful outreach.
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

[Note form](../src/routes/contact/NoteForm.tsx) and [follow-up controls](../src/components/FollowUpParts.tsx)
