---
name: "Automated PR checks"
title: Automated PR checks
number: 26
phase: 1
group: review
stage: Verified
status: All three jobs passed for efa6296, merged in ed88d46.
summary: >
  A maintainer needs a failed scenario to identify the broken behavior while changes are still small.
next: Review check names before any change to branch protection.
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

## December 13 local recheck on codex/ct-26-checks

- Clean installs with lifecycle scripts disabled. Node 20 passed all 25 script suites, lint and the PWA build. Vite warned about chunk size and stale browser data. A temporary runner fixture reported both failures, continued to the passing suite, cleaned up and exited 1.
- Node 22 passed the Worker typecheck and 19 loopback scenarios (20 tests including the parent). No live services were used.
- `npm run test:db:memory` passed 66 phone administration, 40 live words and 74 verification assertions, all 64 migrations and the mailbox and meeting SQL suites. PGlite used disposable data and Supabase stand-ins. With temporary fixtures, a wrong Bash expectation and a SQL error each named the failing suite and exited 1. Native PostgreSQL was left alone after the Mac shared memory issue.
- The workflow YAML and shell commands parsed locally. Follow the [first draft PR checklist](../docs/testing.md#first-draft-pr) to verify GitHub actions, the summary and native PostgreSQL 16 before making checks required.

## December 13 follow-up

The app, native PostgreSQL 16 and agent jobs passed in [CI on PR #401](https://github.com/charitytooling/charitytooling.github.io/actions/runs/49220779156). The app log includes 37 script suites and a full migration replay. The database job requires simultaneous claims and reminder saves. No repository settings changed.
