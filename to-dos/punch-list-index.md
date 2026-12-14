---
name: "One current punch list"
title: One current punch list
number: 31
phase: 1
group: building
stage: Tested locally
status: Local work on codex/meetings, pending release review.
summary: >
  A new contributor needs to see priorities and dependencies without reconciling several historical handoffs.
next: Verify the generated index in the first draft PR.
size: S
blocker: none
---

# One current punch list (#31)

A new contributor needs to see priorities and dependencies without reconciling several historical handoffs.

## Approach

Keep numbered card files authoritative. Generate the board at the top of the index and check drift on each PR. Keep owner-only tasks on card 24, and point to them from the relevant work.

## How to check

Run npm run punch-list twice. The second run leaves the board unchanged. Regression tests cover duplicate numbers, missing and retired cards, invalid stages, and stale entries.

## Where to start

[Index](README.md) and [generator](../scripts/punch-list.mjs)

## December 13 rehearsal

The index suite passed 12 checks for stale, malformed and misnumbered cards.
