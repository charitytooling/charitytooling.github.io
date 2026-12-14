---
name: "Automated PR checks"
title: Automated PR checks
number: 26
phase: 1
group: building
stage: Tested locally
status: Local work on codex/meetings, pending release review.
summary: >
  A maintainer needs a failed scenario to identify the broken behavior while changes are still small.
next: Check the database job in the first draft PR.
size: M
blocker: none
---

# Automated PR checks (#26)

A maintainer needs a failed scenario to identify the broken behavior while changes are still small.

## Approach

Use one local command to discover all offline checks and replays. Keep build, database rehearsals and agent tests separate so a failure points to an owner. Use fictional records with no production credentials.

## How to check

Run npm test, lint, build, the local database checks and the worker suite. Demonstrate that a failing check returns a nonzero exit code. Inspect the GitHub run before requiring checks in repository settings.

## Where to start

[Testing guide](../docs/testing.md)

## December 13 rehearsal

The app checks, local worker scenarios and two phone database suites passed. A macOS shared memory limit prevented the final native PostgreSQL rehearsal.
