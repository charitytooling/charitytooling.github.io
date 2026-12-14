---
name: "Fundraising opportunities and forecasts"
title: Fundraising opportunities and forecasts
number: 37
phase: 5
group: building
stage: Tested locally
status: Fictional walkthrough prototype on codex/ct-37-pipeline. Awaiting feedback.
summary: >
  A lead wants to see outstanding commitments and stalled opportunities while keeping data entry light.
next: Review stages, the 14-day stall rule and forecast with a rep and charity lead.
size: L
blocker: none
---

# Fundraising opportunities and forecasts (#37)

A lead wants to see outstanding commitments and stalled opportunities while keeping data entry light.

## Approach

Try Prospect, Contacted, Interested, Proposal, Committed and Donated, plus Declined, Not a fit and Revisit later. Reuse known giving, dates and ownership. Keep expected value distinct from received gifts. Offer forecasts, conversion and channel comparisons.

## How to check

Test partial gifts, corrected receipts, recurring donors, multiple charities and a sponsor with no past contact. Totals reconcile with the gift ledger. No inferred commitment becomes a confirmed pledge.

## Where to start

[Ledger](../src/routes/Ledger.tsx) and [receipts](first-donation-and-receipt.md)

## Local review on 2026-12-13

Open the [standalone preview](../scripts/pipeline-preview.html) locally in a browser.
This optional exercise has its own fictional appeal for each charity. Changes last
only on this page. The production app and its ledger are unchanged.

1. As a lead at Stand-in Charity, find the stalled proposal from Clear Lake Fund.
   Its $600 estimate stays outside the $1,100 forecast. Try Committed without
   checking confirmation. Confirm $600 to bring the forecast to $1,700.
2. As a rep, pick Maple Street Partners and choose **Add gift**. Enter $250.
   Its balance falls from $750 to $500. The forecast holds steady because net
   gifts replace the same amount due. Refund or correct a gift and check again.
3. Compare Oak Grove Trust’s two gifts with the email conversion count. Inspect
   Juniper Books for a first contact. Switch to Westside Pantry to see a separate
   Maple Street opportunity. Switch back, then **Reset both charities**.

The prototype uses one opportunity per sponsor per appeal. Every positive net
donor counts once per channel. A refund can reopen a paid commitment. Only open
opportunities with a recorded contact at least 14 days ago are marked stalled.

- `node scripts/pipeline-preview-check.mjs` exercises the calculations and form
  handlers with a simulated document, including refusals, overpayments, corrections,
  partial and full refunds, switching charities and reset. All 29 suites passed
  with `npm test`, and `npm run lint` passed.
- Offline headless Chrome passed the gift, refund, confirmation, switch and reset
  walkthrough. The layout fit at 320, 375, 768 and 1024 pixels.
- Ask a rep and lead to try the definitions, conversion denominator and forecast.
  Physical phone and screen reader checks remain open. No storage, live integration
  or owner acceptance is part of this prototype.
