---
name: "A verification record behind the 95% promise: each charity's Form 990 check, when it was made, and when the next is due"
number: 16
group: open
status: found 2026-12-09 by a review of the site against the repo · asked for as a card 2026-12-10 by the owner · not designed
summary: >
  The home page says every charity is verified against its Form 990, that a new charity shows
  its books and signs an attestation, and that each is checked again every year. Nothing in the
  app records or enforces any of it. A charity's row holds only what the charity says of
  itself: a program percent, a filing year and a link. This card gives each charity a record of
  the check that was made, and shows a super admin which checks are due.
next: A session designs the record and builds step 1 behind a probe. Its migration waits on the owner's OK, and so do the answers to the four questions.
size: M as a train of three (M · S · S)
blocker: The migration waits on the owner's OK. The first three records are the owner's to enter, or to give a session the figures for.
---

# The verification record (#16)

## The ask

There is no ask in the owner's own words for this piece. A session reviewing the live site on 2026-12-09 found the gap. On 2026-12-10 it put the choice to the owner, build the record or soften the wording, and recommended building. The owner then asked for cards for what was still to build and said: "Write the cards and then open sessions to do them".

## What the site promises

`src/routes/Landing.tsx`, and the Terms (`src/routes/Terms.tsx`, "Eligibility" and "Re-verification and termination"):

- **A Form 990 check.** Program services expenses divided by total functional expenses, on the most recent Form 990, is 95% or higher.
- **Books for a new charity.** One younger than 12 months shows its current books and signs an attestation that its first 990 will land above 95%.
- **Every year again.** When the next 990 is public, the check is made again, and a charity that slipped below 95% loses access.

## What exists today

- **Three self-reported facts** on `charities`, from card #8: `fact_program_percent`, `fact_form_990_year` and `fact_form_990_url`. An admin of the charity types them. They are wording for reps to quote, not a check.
- **No record of a check:** who made it, when, from which filing, with which two figures.
- **Nothing that comes due.** No date, no list, no reminder.
- **Nothing that turns access off** for a ratio. A member's access is turned off by hand, account by account.
- **Three charities exist.** Two are sandboxes for testing (card #12).

## The decision

Not made. Recommended:

- **A table of checks, `charity_verifications`.** One row for each check, never edited afterwards: the charity; the basis, a 990 or books with an attestation; the filing year; program services expenses and total functional expenses as whole dollars; the link the figures were read from; who checked and when; a note; and when the next check is due. The ratio is worked out from the two figures, not typed.
- **Only a super admin writes a row.** The charity's members read their own charity's rows. Nobody else reads any.
- **A "Verification" card on the charity's admin page**, for a super admin: the latest check, the history under it, and a form for a new one. A charity's own admin sees the latest check and its date, read-only.
- **On Admin, Charities, each charity carries one mark:** verified until a date, due, overdue, or never checked. A sandbox charity is marked as a sandbox and is never due.
- **It flags and does not lock.** A ratio under 95%, or an overdue check, shows in red to the super admin. Access is still turned off by a person. A switch that locks a charity out by itself is a later card, once the record has run for a year.
- **The figures are typed by a person from the filing**, with the link beside them. Fetching them from ProPublica's Nonprofit Explorer is a later step: read its documentation for the field names before promising it.

Questions for the owner, each with the recommended answer:

1. **Flag only, or lock out?** Recommended: flag only, for now.
2. **May a charity's own members see their record?** Recommended: yes, the latest check, read-only.
3. **Does the home page change before every active charity has a record?** Recommended: no change to the wording; enter the first charity's check as soon as the table exists.
4. **A public roster of verified charities**, which the home page's "a charity on our roster" hints at? Recommended: not in this card.

## The plan

1. **The record and its card (M).** Migration `charity_verifications` with its rules; a probe so nothing shows until the table exists; the Verification card on `src/routes/admin/CharityDetail.tsx`. Merging is safe before the migration runs.
2. **The marks on Admin, Charities (S).** `src/routes/admin/CharitiesList.tsx`.
3. **A due check reaches the super admin (S).** A line in the activity digest (`supabase/functions/activity-digest`), which already goes to the super admin. That is a function deploy.

## How to verify

Before a merge: lint, build, the migration run twice on a throwaway database and its rules tried as a super admin, the charity's admin, a rep, a member of another charity and a signed-out visitor. The card and the marks at phone width against a stand-in with made-up figures: a ratio of exactly 95%, one just under, a check due tomorrow, one overdue, a new charity on books.

On the live site: the first write is a real one. Use a sandbox charity first, with made-up figures, and say in the note that it is a test. The first real record is the owner's to enter.

Gotchas:

- **A ratio is a division.** A total of zero, or program expenses above the total, is refused by the table, not only by the form.
- **Money is whole dollars as the filing prints them**, kept as integers.
- **The repo is public.** A real charity's figures are public filings, but no real charity's name or figures go in a card, a commit or a pull request.
- **A new column or table on a shared project.** The Supabase project is shared with other apps: `docs/multi-app-tenancy.md`.
