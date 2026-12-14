---
name: "Shared inbox and unfiled replies"
title: Shared inbox and unfiled replies
number: 34
phase: 3
group: building
stage: Tested locally
status: Shared review and handoff tested with fictional records. Two-rep review pending.
summary: >
  A rep covering a teammate needs one list of conversations that still need an answer.
next: Review coverage filters, History links and private mail separation with two reps.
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

## Rules for the first prototype

| Source | What the rep sees | What to check |
| --- | --- | --- |
| Calls → Calls to return | Newest inbound missed call or voicemail for a sponsor | A later logged contact removes it for both reps. An unanswered outgoing call alone never creates a callback. |
| Calls → Calls and texts to file | Unmatched calls and a group for each unmatched text number | Filing moves an event to the right sponsor once. Setting aside and restoring remain reversible. |
| Activity → Answered | Incoming texts and replies explicitly saved to History for review | Connected calls and meetings do not create reply requests. An opt-out stays recorded and offers no reply. |
| Activity → Emails and texts that did not arrive | The failed delivery and a link to the original event | Exclude typed notes and inbound opt-outs. Never retry automatically. |
| Calls → My mail to file | A separate personal entry that reads only on request | No private subject, address, count or unread indicator in team data. Refresh on account, mailbox or charity change. |

Use [Activity’s outcome and rep rules](../src/lib/timeline.ts) and
[Today’s ownership rules](../src/lib/today.ts). Keep unassigned calls visible in the
team view. An event in History alone cannot tell us that a reply is still owed.
Use “Review” until the team can record a resolution. Recheck for a newer response
before opening a reply and show a retry option if the source is unavailable.

## Local review on 2026-12-13

Open `#/calls` in the fictional walkthrough. As Jordan, find Oak Grove Trust’s
volunteering text under **Replies**. Choose **Delivery problems** for Clear Lake
Fund’s bounced email. **Review in History** checks for changes and highlights
the original event. Try **Me** and switch to an admin to pick Casey. Maple Street
Partners’ missed call stays in **Calls to return**. **My mail to file** appears
separately when the signed-in rep has an eligible mailbox. Only **Look** opens it.

- The filters apply to the 30-day review list. Everyone sees shared work.
  A rep’s view includes their sends, replies in conversations they saved and
  shared texts on their open accounts or matching due follow-ups.
- The list compares the team’s newest events per sponsor and text number,
  email destination or saved thread before filtering. STOP stays in History.
  A new message elsewhere or in an unsaved mailbox cannot establish resolution.
  Review opens History without starting a draft or retrying delivery.
- A [handoff](42-ownership.md) while a filtered shared text is open in the list
  triggers a coverage recheck on the way to History.
- A source failure offers a retry. The list flags sources reaching 1,000 rows.
  A removed event or one beyond History’s own limits can be unavailable.

[Offline inbox checks](../scripts/inbox-check.mjs) exercise fictional data,
rendered pages, role changes, duplicate filing, a second rep’s response and
interrupted reads. The timeline, Today, mail cache and unfiled mail suites and
`npm run lint` passed. Browser focus on a physical phone, real provider delivery
and concurrent use by two signed-in reps remain unverified. Owner review is pending.
