---
name: "Guided charity onboarding"
title: Guided charity onboarding
number: 38
phase: 5
group: building
stage: Tested locally
status: Settings checklist on codex/ct-38-setup. Local review pending.
summary: >
  A new charity needs to see which steps are ready before inviting its team or contacting sponsors.
next: Observe a new charity admin and a first-time rep using fictional records.
size: M
blocker: none
---

# Guided charity onboarding (#38)

A new charity needs to see which steps are ready before inviting its team or contacting sponsors.

## Approach

Reuse charity facts, verification, team roles, receipt branding, scripts and templates, phone and mailbox setup. Explain what a rep can do now, what needs an administrator and what requires a provider. Offer a rehearsal with sample sponsors.

## How to check

Resume an incomplete setup as an admin. Try a first login as a rep. Verify the charity identity on outreach, accessible explanations for pending features and no leakage between charities.

## Where to start

[Admin](../src/routes/Admin.tsx) and [Settings](../src/routes/Settings.tsx)

## Local review on 2026-12-13

Open **Settings → Getting started** or use `#/settings?setup=1`. The checklist
reads saved details for the active charity and signed-in person. The greeting
uses a fictional sponsor and the same name fields as an email. Nothing in the
checklist saves data, sends a message or changes access.

1. In the offline walkthrough, open **Review the charity** as an admin.
   Open the checklist, follow **Review charity and members**, then go Back.
   Check the charity name, incomplete items and invitation guidance.
2. Try **Switch between two charity mailboxes** as a rep. Open the checklist,
   switch charities and check the greeting and phone status. The rep should see
   **Open Today** and no admin link. Mailbox addresses stay in Google mailboxes.

`node scripts/getting-started-check.mjs` rendered the checklist with fictional
query results, including failed reads, expired mail access, a new rep, a returning
admin and switches of user and charity. The mailbox cache, sponsor mail and test
sign-in suites and `npm run lint` passed offline. A saved template or logo only
confirms its presence. Provider delivery and live access remain unchecked.

A first-time rep and admin still need to review the wording, keyboard focus on
section jumps and screen reader announcements on a phone. Owner review is open.
