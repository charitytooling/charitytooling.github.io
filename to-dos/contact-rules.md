---
name: "Consistent contact and reply rules"
title: Consistent contact and reply rules
number: 28
phase: 1
group: building
stage: Tested locally
status: Local checks on codex/ct-22-history, pending owner review with #22.
summary: >
  A rep must distinguish an attempt from a response and know who will receive the next message.
next: Review ambiguous email notes and Write again with #22. Live delivery checks need approval.
size: M
blocker: none
---

# Consistent contact and reply rules (#28)

A rep must distinguish an attempt from a response and know who will receive the next message.

## Approach

Use the existing note and timeline rules. Keep a text in History without advancing Last contacted. Separate an opt-out from a delivery failure. Never silently address a follow-up to a different person.

## How to check

Replay missed and answered calls, failed email, STOP, archived sponsors and deleted contacts. Confirm the owner’s existing contact rule is preserved in the demo and app.

## Where to start

[Contact rules](../docs/contact-rules.md)

## December 13 rehearsal

535 timeline checks passed. The rep and admin walkthrough showed an answered call and a separate failed email. Matching simultaneous messages with the same subject still needs a persistent reference.

## December 13 follow-up with [#22](timeline-punchlist.md)

Local only on `codex/ct-22-history`, based on `96ef720`. The offline suite grew from 535 to 598 passing checks in `node scripts/timeline-check.mjs`. The suite uses invented rows and rendered History, Activity and sponsor pages. It checks both input orders for overlapping subjects, four payment methods beside a receipt, distinct retries, duplicate log rows, identical timestamps, changes of rep, changed or missing contacts, shared addresses, failure, bounce, archive and STOP. Activity's receipt link names the matching non-primary person. A deleted person cannot silently become the primary contact.

Review the [matching rules](../docs/contact-rules.md#matching-email-in-history-and-activity). A separate Email note increases the entry count and can suppress Write again. This is deliberate when the rows cannot safely be paired. A permanent link would require a separate proposal to save the send ID on the note. No migration or sender changes here.

Still open for owner review. Check the live contact lookup and provider outcomes under #22 with approval. These checks use simulated events and rendered markup. They do not press Send or prove delivery.
