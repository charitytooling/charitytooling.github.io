---
name: "Release inventory and verification"
title: Release inventory and verification
number: 30
phase: 1
group: building
stage: Tested locally
status: Local work on codex/meetings, pending release review.
summary: >
  The person shipping a change needs to distinguish a website merge from function deployment, database changes and live acceptance.
next: Review the two migrations and five functions before release.
size: S
blocker: none
---

# Release inventory and verification (#30)

The person shipping a change needs to distinguish a website merge from function deployment, database changes and live acceptance.

## Approach

Produce a read-only list of migrations, changed functions including shared imports, worker changes and manual checks. Carry a release record from planned to built, tested, merged, deployed and verified.

## How to check

Run npm run release-plan against the branch and a previous change. Check that a shared receipt edit includes both receipt callers, and that a documentation change triggers no function action.

## Where to start

[Release guide](../docs/release-review.md)

## December 13 rehearsal

The inventory suite passed 10 checks for shared imports, deletions and manual review.
