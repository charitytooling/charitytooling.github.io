---
name: "Today for each rep"
title: Today for each rep
number: 32
phase: 3
group: open
stage: Planned
status: Added to the roadmap on 2026-12-13. Design proposal for review.
summary: >
  A rep should be able to start the morning knowing what needs attention and who is waiting.
next: Prototype an optional view with a rep’s real follow-up and calendar rules.
size: M
blocker: none
---

# Today for each rep (#32)

A rep should be able to start the morning knowing what needs attention and who is waiting.

## Approach

Combine mine-only overdue follow-ups, today’s meetings, replies, missed calls, undelivered messages, outstanding receipts and qualified sponsors still to approach. Link each row to its existing action and keep the current landing page selectable.

## How to check

Test a new rep, an overdue morning, a charity switch, a delegate working across time zones and a quiet day. The same call or follow-up appears once. Archived sponsors and unavailable actions stay out.

## Where to start

[Calendar](../src/routes/Calendar.tsx), [queue](../src/state/queue.ts) and [timeline](../src/lib/timeline.ts)
