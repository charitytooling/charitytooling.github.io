---
name: "Use an existing charity Google mailbox without adding another login"
number: 39
phase: 1
title: Separate mailboxes for multiple charities
group: building
stage: Tested locally
status: Built on codex/meetings after the owner encountered a second existing account on December 13. Local checks only.
summary: >
  A rep can verify a different Google Workspace mailbox in each charity even when the work address has its own app account.
next: Test 90-day verification offline. Hold the live Workspace check.
size: M
blocker: Test Google web client and Workspace setup required for live verification.
---

# Separate mailboxes for multiple charities (#39)

[Setup, recovery and rollout](../docs/charity-mailboxes.md) · [Sponsor mail](gmail-punchlist.md)

## What passed locally

Google proof checks, mocked Gmail requests and the browser walkthrough covered the wrong domain,
a correct mailbox, automatic selection and two separate charities on one domain. The migration ran
twice in embedded PostgreSQL against stand-in users and charities. The full native rehearsal remains open.
No sign-in identity or existing history was moved.

## Required before release

Check this with separate rep accounts and the actual Google chooser in a test project. Confirm
a former member cannot read live mail and that the correct mailbox is shown after changing charity.
Check the expiry and reset paths. The owner chose 90 days on December 13 and requested offline testing only for now.
