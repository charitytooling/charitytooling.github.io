---
name: "Join two accounts into one, with the history moved across"
number: 19
group: parked
status: named 2026-12-07 on card #11 as "not offered", a card of its own if the owner wants it · written as a card 2026-12-10 · not designed, and not asked for
summary: >
  Several people hold more than one account, one for each email address. Card #11 lets the
  owner keep one account for a person and take the spare ones out of their charities, but what
  a spare account wrote stays under its name. Joining two accounts would move that history to
  the account the person keeps. It reaches every app on the shared project, so it is parked
  until the owner says they want it.
next: The owner says whether this is wanted at all, after card #11's clean-up of spare accounts has been lived with.
size: L
blocker: The owner's decision. Nothing is to be designed or built before it.
---

# Join two accounts into one (#19)

## The ask

Nobody has asked for this. Card #11 (`to-dos/users-and-charities.md`) set it aside in one line: "Not offered: joining two accounts into one, with the history moved across. About forty columns across the tables of the three sites point at an account. It is a card of its own if the owner wants it after Option A." On 2026-12-10 the owner asked for cards for what was still unbuilt; this one is written so the idea is not lost, and it starts parked.

## Why it is parked

- **It is not needed for card #11 to work.** A person keeps one account, the owner adds it to their other charities, and the spare accounts are taken out. Their old notes and donations stay readable, under the spare account's name.
- **It is the riskiest change on the list.** It rewrites who did what, across every table that points at an account, in a production database shared by several apps. A mistake cannot be put right from the app.
- **It cannot be tried first.** There is no test database.

## What it would take, if the owner wants it

Read on 2026-12-07 for card #11, not worked out further:

- **About forty columns point at an account**, across CharityTooling, CostTooling and CaseTooling: who wrote a note, who owns a follow-up, who made a donation row, who was invited by whom, each app's memberships, the audit log, app sessions, and more. Each needs a rule: move it, keep it, or refuse the join when both accounts have a row that must be unique.
- **Some rows would collide.** Two accounts in the same charity, each with settings of their own, a calendar feed, a meeting link, notification choices. The account that is kept wins, or the join is refused.
- **The sign-in side is Supabase Auth's.** The spare account's way in is removed or the account is deleted, and a deleted account cascades through anything not moved first.
- **The audit log should keep the truth**: who did a thing at the time, and that the two accounts were later joined by a named super admin.
- **It would be one database function, run by a super admin from Admin, Users**, inside one transaction, with a read-only preview first: what would move, and what stands in the way.

## Before anything is built

1. **The owner says it is wanted**, and for whom: how many people, and whether their spare accounts hold work worth moving.
2. **Every column that points at an account is listed**, from the live schema and not from memory, for all the apps on the project, with its rule.
3. **The other apps' owners are told**, since their tables are touched.
4. **A copy of the database to try it on** exists. Without one this card should stay parked.

## How to verify

Not written. It starts with the list in step 2 above.
