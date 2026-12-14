---
name: "Release inventory and verification"
title: Release inventory and verification
number: 30
phase: 1
group: review
stage: Verified
status: Release inventory exercised across PRs #399 through #401.
summary: >
  The person shipping a change needs to distinguish a website merge from function deployment, database changes and live acceptance.
next: Compare the next PR summary with its committed diff and flag separate deployment steps.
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

## December 13 local recheck on codex/ct-26-checks

Against local `origin/main` at `b29a6d8`, the full branch includes Pages and checks, two new migrations and five functions. The Worker changes are tests only. The inventory now excludes `mcp/test/` from deployment scope and still flags Worker source and configuration. All 12 inventory checks passed. Comparing `7f00ec9` with its parent found both receipt callers, `send-receipt` and `stripe-webhook`. The docs-only change `3727b92` listed no functions or migrations.

Review the [release order](../docs/release-review.md#release-order-for-the-combined-branch) against the eventual PR summary. Keep the meeting migration and three consumers ahead of `google-meeting`. Gate the mailbox migration, `sponsor-mail` and dedicated client ID separately. Owner decisions on delegation, test accounts, renewal and retention remain open. Nothing merged, deployed or verified live.

## December 13 follow-up

The checks workflow generated a release summary in [CI on PR #401](https://github.com/charitytooling/charitytooling.github.io/actions/runs/49220779156). Running `npm run release-plan -- b29a6d8 ed88d46` identified Pages and GitHub changes, five migrations through saved charity inboxes and five functions (`calendar-feed`, `google-meeting`, `phone-text`, `send-email`, `sponsor-mail`). No Worker deployment was listed. The inventory describes code changes only. Provider checks stay with the feature cards.
