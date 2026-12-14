---
name: "Shared inbox and unfiled replies"
title: Shared inbox and unfiled replies
number: 34
phase: 3
group: open
stage: Planned
status: Added to the roadmap on 2026-12-13. Design proposal for review.
summary: >
  A rep covering a teammate needs one list of conversations that still need an answer.
next: Map the existing Calls and Activity filters to inbox states.
size: L
blocker: none
---

# Shared inbox and unfiled replies (#34)

A rep covering a teammate needs one list of conversations that still need an answer.

## Approach

Combine inbound mail, texts, missed calls, voicemail, failed delivery and unmatched items. Link to the original sponsor event. Keep unfiled personal Gmail private until explicitly shared. Do not introduce read receipts.

## How to check

Check deduplication after filing, two reps replying in succession, STOP, unknown senders, archived sponsors and provider downtime. Never show another rep’s private inbox.

## Where to start

[Calls](../src/routes/Calls.tsx), [Activity](../src/routes/Activity.tsx) and [Gmail](gmail-punchlist.md)
