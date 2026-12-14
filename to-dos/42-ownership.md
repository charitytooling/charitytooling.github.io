---
name: "Ownership in the shared Inbox"
title: Ownership in the shared Inbox
number: 42
phase: 3
group: building
stage: Tested locally
status: Read-only review on codex/ct-42-ownership. Owner review pending.
summary: >
  A covering rep can see who sent or saved a message, who holds the approach and who owns a matching follow-up.
next: Review a handoff and a shared conversation with two reps.
size: M
blocker: none
---

# Ownership in the shared Inbox (#42)

A rep covering a teammate can check recent activity before deciding who should
act. The [shared Inbox](inbox.md) keeps its History links and existing filters.
A recorded assignment alone cannot establish whether anyone owes a response.

## What to try

Open the [fictional Inbox](http://127.0.0.1:49580/preview?case=inbox) as Jordan
with `PORT=49580 npm run preview:meetings`.

- Oak Grove Trust’s text is on the shared line. With no matching assignment,
  the row asks the team to confirm who will take it.
- Clear Lake Fund’s bounce names Casey Brooks as sender and shows Casey’s
  follow-up due tomorrow. Check the address in History. There is no resend action.
- Maple Street Partners’ missed call shows **You** for today’s follow-up.
  Casey wrote the earlier note. Open History to review the original call.

## Which records count

An open approach covers the sponsor. Open or snoozed follow-ups count for the
same contact or for the sponsor as a whole. Meeting reminders stay separate.
The row shows the earliest date per assignee. Different owners prompt coordination.
A shared email address or conflicting saved copies give no contact-specific match.

Future tasks appear as context. Only a due task or an open approach brings an
unassigned incoming text into a rep’s filter. Only admins can select a teammate.
Private mail stays separate. STOP remains in History. The review adds no writes.

## Local evidence and remaining review

On December 13, 2026, `node scripts/inbox-check.mjs` passed 185 checks using
fictional records, an in-memory reader and rendered markup. Cases included
reassignment, missing sources, conflicting contacts, opt-outs and switching
users and charities. The Today, timeline, sponsor mail cache and unfiled mail
checks and `npm run lint` passed. The three walkthrough rows were also rendered
with the local sample data.

A source reaching 1,000 records can omit assignments. The list flags partial
results. Another rep can change an assignment between refreshes. Review the
wording and simultaneous coverage on a phone with two reps. Browser interaction,
live access policies and providers were outside this offline check. Owner
acceptance is pending.
