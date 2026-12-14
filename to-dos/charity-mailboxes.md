---
name: "Use an existing charity Google mailbox without adding another login"
number: 39
phase: 1
title: Separate mailboxes for multiple charities
group: gated
stage: Live checks
status: The combined inbox reached main in PR #400. Real mailbox acceptance remains open.
summary: >
  A rep can verify a different Google Workspace mailbox in each charity even when the work address has its own app account.
next: Check the combined sponsor list, address labels and independent saves using two approved mailboxes.
size: M
blocker: Two approved Workspace inboxes needed for live acceptance.
---

# Separate mailboxes for multiple charities (#39)

[Setup, recovery and rollout](../docs/charity-mailboxes.md) · [Sponsor mail](gmail-punchlist.md)

## Multiple inboxes · December 13, 2026

[Release 399](https://github.com/charitytooling/charitytooling.github.io/pull/399)
delivered a single active choice per charity. The next change preserves the
first address when another is verified, with independent 90-day deadlines.
The sponsor panel shows all eligible inboxes together, newest first. In the
fictional preview, two conversations shared a Gmail ID. Only the chosen inbox
was marked saved. Both addresses fit at 320 and 390 pixels. Check both inboxes with a willing rep before
acceptance. Keep sign-in, sender, Calendar and shared History separate.

## Single-inbox local evidence · December 13, 2026

The rep reviews the Workspace address, charity and current app account before confirming.
The owner chose **90 days** for the choice. The Google challenge stays at five minutes.
Gmail reads use the existing read-only setup. No login, membership, sender, Calendar,
saved History or database schema was changed.

- `npm test` passed all 25 offline suites. The 86 sponsor-mail replay cases include the app
  callback and function with signed synthetic proofs, delayed or cancelled responses, separate
  accounts, shared domains, access revoked during confirmation, and History preservation.
  At 90 days minus 1 ms the selected address was available. At the deadline and 1 ms later
  all nine live requests were refused without calling Google or trying a matching login.
- The Google proof suite passed 31 checks, the live cache suite 10 and the preview suite 90.
  The cache checks reuse identical sponsor and thread IDs across users, charities and addresses,
  and resolve a pending request after logout. The optional two-charity case restores ordinary
  walkthrough data on exit.
- `npm run lint` and `npm run build` passed. The loopback preview built and started.
  A separate local React renderer exercised Settings and the charity switcher with a simulated
  reload, both addresses, wrong domain, cancel, reset, confirm, off/on, logout and a late callback.
  No real Google session, database or send was used.

In the combined offline browser preview, switching from Preview Charity to Westside
Pantry changed the selected mailbox. Westside refused the first charity’s address and
kept its original choice. The confirmation showed the account, charity and address.
After confirming, the expiry was 90 days away. Switching back restored the first address.
The in-memory database check passed all 64 migrations and both SQL suites, including
the charity mailbox checks. A native database rehearsal remains outstanding.

## Renewal from a sponsor · `44168a6`

[Practice renewal](http://127.0.0.1:49581/preview?case=mailbox-expired) with
fictional records. In a desktop browser and at 390 × 844, Settings focused
Google mailboxes and the sponsor return focused the collapsed private mail
card. A different charity’s address was rejected. The right one restored the
90-day reading window. The 37 routing and confirmation checks and 179
walkthrough checks passed locally. A physical device and Google remain untested.

## Still open

Review the [one-minute demo and test Workspace checklist](../docs/charity-mailboxes.md#one-minute-offline-walkthrough).
Decide expired-address retention and whether reinstated members must verify again.
The original Google chooser is configured in testing mode. Check real mail only with the owner on #21.

## Combined inbox browser review

The [offline walkthrough](../scripts/mailbox-walkthrough.mjs) uses the same
thread ID in two fictional inboxes. Chromium and WebKit at 320 CSS pixels showed
both source labels in date order. Cancel kept the conversation private. Saving
one left the other private, and removing one saved copy left the other in History.
The real two-inbox check remains open.
