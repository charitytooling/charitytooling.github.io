---
name: "Guided charity onboarding"
title: Guided charity onboarding
number: 38
phase: 5
group: building
stage: Tested locally
status: Checklist on main. Interactive practice tested locally for reps and admins.
summary: >
  A new charity needs to see which steps are ready before inviting its team or contacting sponsors.
next: Watch a new rep practice a follow-up and an admin compare roles without coaching.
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

1. In the offline walkthrough, open **Check charity setup** as an admin.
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

## Hands-on practice · 2026-12-13

- In **Get started as a new rep**, choose **Try a follow-up**. Alex asks for
  a call in three days. Try **Tomorrow**, then **3 days**. The date picker
  uses the same shortcuts and charity clock as a real follow-up. Check the
  date and where to find saved reminders. Close and reopen to start over.
- In **Check charity setup**, also try **Compare roles with a sample teammate**.
  Choose **Admin**, then **Rep** for Sam. The explanation should make clear
  which role covers outreach and which also allows team management.
- Practice uses local component state. Closing the exercise or checklist,
  changing charities or switching accounts clears the exercise. No reminder,
  invitation or real sponsor record is involved.

The role and access checks passed in `node scripts/getting-started-check.mjs`.
With `PORT=49738 npm run preview:meetings` running, use
`node scripts/getting-started-walkthrough.mjs` with local Playwright. Run again
with `BROWSER=webkit`. Both browsers passed at 320 pixels wide for a rep and
an admin, including keyboard activation, alternate choices, reset, horizontal
fit and blocking write requests during practice. Human review remains open.
