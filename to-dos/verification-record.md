---
name: "A verification record behind the 95% promise: each charity's Form 990 check, when it was made, and when the next is due"
number: 16
group: gated
status: found 2026-12-09 by a review of the site against the repo · asked for as a card 2026-12-10 by the owner · designed the same day, and all three steps built and merged on the recommended answers (pull requests 128, 129 and 133) · the migration was run on the owner's word the same day and read back · `activity-digest` was deployed the same day, on the owner's word · the owner answered the four questions the same day, each with the recommended answer · the card and the marks were seen on the live site the same day, as a super admin and as a sandbox charity's own admin, and the form was tried on a sandbox charity with a made-up check · no real check is recorded
summary: >
  The home page says every charity is verified against its Form 990, that a new charity shows
  its books and signs an attestation, and that each is checked again every year. Nothing in the
  app recorded or enforced any of it. A charity's row holds only what the charity says of
  itself: a program percent, a filing year and a link. This card gives each charity a record of
  the check that was made, and shows a super admin which checks are due. The record, its
  screens and the digest's line are built and merged, and the table exists on the live project
  since 2026-12-10. A session read the card and the marks on the live site the same day, as a
  super admin and as a sandbox charity's own admin. One made-up check sits on a sandbox charity
  as a test of the form. No real check has been recorded, and the digest's line is deployed but
  reaches nobody until a super admin is a digest recipient.
next: The owner enters the first real record, and says whether a super admin's account becomes a digest recipient. If the block is to be seen once in a real email, the test digest goes out before the first record: "What is left", below.
size: M as a train of three (M · S · S)
blocker: The first real record is the owner's to enter, and the digest recipient is the owner's choice.
---

# The verification record (#16)

## Pick up here

Saved 2026-12-10, when the session that built this card was archived, and brought up to date the same evening by the session that made the live look, when it wound down. Everything that is built is on `main`.

**Where it stands.**

- **Built, merged and live:** the table `charity_verifications` on the live project (the migration was run and read back), the Verification card on each charity's admin page, and a mark under each charity on Admin and on Admin, Charities. All of these are for a super admin; a charity's own admin sees the card only once a check exists.
- **Deployed:** `activity-digest`, version 7, with a Verification block for a recipient who is a super admin.
- **Answered:** the four questions, each as recommended and as built.
- **Seen on the live site, 2026-12-10:** the card and the marks, signed in as a super admin; the form, with one made-up check recorded on a sandbox charity; and that charity's card as its own admin, a test account in the iPhone simulator. "Seen on the live site" below has what was read.
- **Not yet true:** no real check is recorded; no digest recipient is a super admin, so the block reaches nobody.

**What is left, in order.** None of it is a session's to do alone: each needs the owner's sign-in or word.

1. Done 2026-12-10. Signed in as a super admin, after two reloads: a Verification card on each charity's admin page; "Sandbox" on the two sandboxes and "Never checked" on the third, on both lists.
2. Done 2026-12-10. The form was tried on a sandbox charity, the one without a phone line, with made-up figures and a note that says it is a test. That row stays: a sandbox is never due, so it does no harm, and it can only be removed in the SQL editor. The same charity was then opened as a test account that was its admin for the look: no form, and "by CharityTooling". Both test accounts are reps in both sandboxes again.
3. The owner enters the first real record from the charity's filing (Form 990, Part IX, line 25, columns B and A), with the link: that charity's admin page, Verification, "Record a check". A session then reads it back after a reload, as a super admin: on both lists the charity's mark turns from "Never checked" to "Verified until" the next check's day, or to "Below 95%" in red, and its card shows the check with the checker's name. From then on the charity's own admins see the card too, read-only. No real charity's name or figures go in this card.
4. If the digest's block is wanted, a super admin's account is added as a recipient on Admin, Activity digests. A recipient gets the digest by email, daily or weekly as ticked there (weekly unless changed), and "Send test now" sends one at once: a real email, so a session asks first. Mind the order. The block has a line only for a charity whose check is never made, below 95%, overdue or due within 30 days, and with no line there is no block. Once the third charity has a passing check, every charity is verified or a sandbox, so a test digest shows no Verification block at all. To see the block once in a real email, send the test before item 3, while that charity still reads "Never checked". The order is the owner's to choose.

When all four are done, the card can be retired.

**For a session that picks this up.**

- Read "The design as built" and "What waits on the owner" below before changing anything.
- `bash scripts/verification-rules-check.sh` re-tries the table's 74 rules on a throwaway Postgres it starts and removes itself. It touches nothing live. It needs Postgres 15 or later installed; set `PG_BIN` if its tools are not on the path. An `initdb` from a client-only install can be on the path with no `postgres` beside it; it stops with "initdb failed", and `PG_BIN` pointed at the full install's `bin` folder mends it.
- `node scripts/verification-digest-replay.mjs` re-tries the digest's block with stand-ins. It sends nothing.
- Nothing of this card lives outside the repo and the live project. A look as a charity's own admin needs a test account that is an admin of a sandbox. Both test accounts are reps, so one is made an admin on Admin, Users, Change, on the owner's word, and put back afterwards; "Test accounts" in `to-dos/README.md` says how to sign one in on a simulator.
- A change to the table is a new migration, run in the SQL editor with the owner's OK, never `supabase db push`. A row is never edited: a wrong check is answered by a new one.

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
- **Three charities exist.** Two are sandboxes for testing ("Test accounts" in `to-dos/README.md`).

## The decision

Made by the owner on 2026-12-10: the four questions below were put to the owner, who chose the recommended answer to each. A session had built on those answers earlier the same day, as its task said to, so the answers changed nothing; "The design as built", further down, is what exists. What was recommended:

- **A table of checks, `charity_verifications`.** One row for each check, never edited afterwards: the charity; the basis, a 990 or books with an attestation; the filing year; program services expenses and total functional expenses as whole dollars; the link the figures were read from; who checked and when; a note; and when the next check is due. The ratio is worked out from the two figures, not typed.
- **Only a super admin writes a row.** The charity's members read their own charity's rows. Nobody else reads any.
- **A "Verification" card on the charity's admin page**, for a super admin: the latest check, the history under it, and a form for a new one. A charity's own admin sees the latest check and its date, read-only.
- **On Admin, Charities, each charity carries one mark:** verified until a date, due, overdue, or never checked. A sandbox charity is marked as a sandbox and is never due.
- **It flags and does not lock.** A ratio under 95%, or an overdue check, shows in red to the super admin. Access is still turned off by a person. A switch that locks a charity out by itself is a later card, once the record has run for a year.
- **The figures are typed by a person from the filing**, with the link beside them. Fetching them from ProPublica's Nonprofit Explorer is a later step: read its documentation for the field names before promising it.

The four questions, each with the owner's answer of 2026-12-10:

1. **Flag only, or lock out?** Answered: flag only. A check under 95%, or an overdue one, shows in red to the super admin, and access is still turned off by a person.
2. **May a charity's own members see their record?** Answered: yes, the charity's admins, read-only: the latest check, its mark and the note, with no form. Reps cannot open Admin and see nothing.
3. **Does the home page change before every active charity has a record?** Answered: no. The wording of the home page and the Terms stays; the first real charity's check is entered as soon as the owner can.
4. **A public roster of verified charities**, which the home page's "a charity on our roster" hints at? Answered: not now. The record stays inside the app.

## The design as built

Built on the recommended answers, which the owner confirmed on 2026-12-10.

**The table, `charity_verifications`** (`supabase/migrations/20261210160000_charity_verifications.sql`). One row for each check:

| Column | What it holds |
|---|---|
| `charity_id` | The charity. Its checks go when the charity is deleted. |
| `basis` | `form_990`, or `books` for a charity too new to have filed. |
| `filing_year` | The tax year of the filing, or the year the books cover. |
| `program_expenses`, `total_expenses` | Whole dollars as the filing prints them. Form 990, Part IX, line 25, columns (B) and (A). |
| `program_ratio`, `meets_standard` | Worked out by the database, and refused if typed. `meets_standard` is whole-number arithmetic, so exactly 95% passes and a dollar under does not. |
| `source_url` | The link the figures were read from. A Form 990 check must have one. |
| `attested_on` | The day the attestation was signed. A books check must have one, on or before the check. |
| `checked_by`, `checked_on` | Who and which day. A write through the app is stamped with the signed-in account, whatever it asked for. The day may be in the past, never the future. |
| `next_due_on` | After the check, and within two years of it. The form offers one year on. |
| `note` | Free words, up to 2,000 characters. |

- **What the table refuses, whoever writes:** a total of zero or less; program expenses above the total; cents; a Form 990 check with no link; a books check with no attestation day; a link that is not https; a year after the check's own; a check dated in the future; a next check that is not after this one.
- **A row is never edited**, by anyone, the SQL editor included: a trigger refuses it. A check entered wrongly is answered by a new check, which becomes the latest, with a note that says so. Only the SQL editor deletes a row. The one change let through is the database's own: when the account that made a check is deleted, the row forgets who it was.
- **Who writes:** a super admin, and nobody else. **Who reads:** a super admin, and the charity's own members, admins and reps alike; a member who was turned off reads none, a member of another charity reads none, a signed-out visitor is refused.
- **The latest check** is the one with the latest `checked_on`; of two made the same day, the one written last.

**The mark** (`verificationStatus` in `src/lib/verification.ts`). One for each charity, the first of these that is true:

1. **Sandbox**: the charity is a sandbox ("Test accounts" in `to-dos/README.md`). Never due, whatever checks it holds.
2. **Never checked**: no check on record.
3. **Below 95%**: the latest check came out under the line. Red.
4. **Overdue since a day**: the next check's day has passed. Red.
5. **Check due**: the day is today, tomorrow or within 30 days. Amber.
6. **Verified until a day**: the rest. Green.

A ratio is read out to two places, cut and never rounded: 94.999% reads "94.99%", so a figure never looks like a pass the arithmetic refused.

**The Verification card** (`src/routes/admin/VerificationCard.tsx`, on the charity's admin page under Charity facts):

- **A super admin** sees the mark, the latest check in full, "Record a check" and the earlier checks, each of which opens. The form works the ratio out as the two figures are typed, says in red when it is under 95% and still lets it be recorded, and asks once before it writes, because nothing is edited afterwards.
- **The charity's own admin** sees the mark and the latest check, read-only, and "by CharityTooling" in place of the checker's name. Before the first check is recorded they see no card at all.
- **A rep** cannot open Admin, so sees nothing, though the database would let them read their charity's rows.
- **Nothing turns access off.** No code reads the mark to refuse anyone anything.

**The marks on the lists** (`useVerificationMarks` in `src/state/verifications.ts`; `src/routes/admin/CharitiesList.tsx` and `src/routes/admin/AdminIndex.tsx`). For a super admin, each charity on Admin and on Admin, Charities carries its one mark under its name. Admin is the page a super admin lands on and draws the same list, so it carries the marks too. Anyone else sees the lists as they were.

**Hidden until the table exists.** `useVerificationsTable` in `src/state/verifications.ts` asks for the table once; while the API says it is not there, the card and the marks are not drawn.

Choices a session made that the owner may want otherwise:

- **The charity's admin sees nothing until there is a check**, so no real charity reads "Never checked" on the day the migration runs.
- **The marks on the lists are for a super admin only.** The checks that are due are theirs to make. A charity's own admin reads their charity's standing on its admin page, not on the list.
- **The charity's admin sees the same mark a super admin does**, "Overdue" and "Below 95%" included, and reads the note. The form says so beside the note.
- **A check under 95% can be recorded.** It is a record of what was found.
- **A check writes no `audit_log` row.** The row cannot change, so it is its own record.

## The plan

1. **The record and its card (M). Built: pull request 128. Live since the migration ran on 2026-12-10.** Migration `charity_verifications` with its rules; a probe so nothing shows until the table exists; the Verification card on `src/routes/admin/CharityDetail.tsx`.
2. **The marks on Admin, Charities (S). Built: pull request 129. Live since the migration ran.** `src/routes/admin/CharitiesList.tsx`, and the same list on `src/routes/admin/AdminIndex.tsx`.
3. **A due check reaches the super admin (S). Built: pull request 133. Deployed on 2026-12-10 as version 7.** A "Verification" block under the tables of the activity digest, for a recipient who is a super admin: one line for each charity in the digest's coverage whose latest check is below 95%, overdue, due within 30 days, or never made, worst first. A verified charity and a sandbox have no line, and with no line there is no block. `supabase/functions/_shared/verification_due.ts` holds the rule, the same one as `verificationStatus` in `src/lib/verification.ts`; `supabase/functions/activity-digest/index.ts` reads the rows.
   - **Who gets it.** The function reads with the service role, so its own code keeps the block to a recipient whose account is a super admin. Any other recipient's digest is what it was.
   - **If the table is missing**, or reading it fails in any way, there is no block and the digest goes out as it does today. So a deploy before the migration would change nothing; the order is still migration first, so that the first digest with a block is one somebody chose to switch on.
   - **A line repeats** in every digest until a check is recorded. On the day of the deploy, every charity that is not a sandbox and has no check reads "never checked".
   - **Deployed on 2026-12-10**, after the migration, on the owner's word ("Deploy it for me"), from an up-to-date `main`: `supabase functions deploy activity-digest --project-ref <ref>`. Version 6, of 2026-12-08, became version 7. A first try the same day, before the owner said so in as many words, was refused by the session's own permission check. The deploy also carried two shared changes merged since version 6, the ones from pull requests 101 and 104, which other functions already ran. Read back: the function list shows version 7, and a signed-out ask is answered "forbidden" by the function itself, so it starts. Nothing was sent.
   - **Nobody gets the block yet.** One digest recipient is switched on, and that account is not a super admin, so its digest is what it was. For the block to reach anyone, a super admin's account is added as a recipient on Admin, Activity digests. No digest carrying the block has been sent or seen.

## What waits on the owner

1. **A look, signed in.** Done 2026-12-10, by a session in the owner's sign-in: "Seen on the live site", below.
2. **A try of the form on a sandbox charity.** Done 2026-12-10, each write on the owner's yes: the form, then the same charity opened as a test account that is its admin ("Test accounts" in `to-dos/README.md`): no form, and "by CharityTooling".
3. **The first real record.** The owner reads the two figures from the charity's filing and enters them on the charity's admin page, with the link. A session does not enter a real charity's check.
4. **A super admin's account as a digest recipient**, on Admin, Activity digests, if the digest's block is wanted. "Send test now" then shows it at once; it sends a real email, so a session does not press it without the owner's word.
5. **The four questions are answered**, above, each as recommended and as built. Nothing waits here.
6. **The home page and the Terms were not touched**, and by the owner's answer to question 3 they stay as they are.

## How to verify

Before a merge: lint, build, the migration run twice on a throwaway database and its rules tried as a super admin, the charity's admin, a rep, a member of another charity and a signed-out visitor. The card and the marks at phone width against a stand-in with made-up figures: a ratio of exactly 95%, one just under, a check due tomorrow, one overdue, a new charity on books.

What step 1's pull request checked, on 2026-12-10:

- **The migration** was run three times on a throwaway Postgres 15, the third time with rows in the table, with stubs of `auth.users`, `profiles`, `charities`, `charity_members` and the two helpers it leans on. Seventy-four tries of its rules passed: as a super admin, the charity's admin, its rep, a member who was turned off, another charity's admin, a signed-in person in no charity, a signed-out visitor, the service role and the SQL editor. Among them: exactly 95% passes and a dollar under does not; the stamp cannot be forged; a row cannot be edited by anyone; deleting the checker's account keeps the row; deleting the charity takes its checks.
- **The card** was walked at phone width, light and dark, and wide, in a headless browser against a stand-in API with seven made-up charities: each mark, the history, the form's refusals, a check recorded through the form, the charity's admin's read-only view, and the table missing, where nothing is drawn for anyone.
- **The marks** (step 2's pull request) were read at phone width, light and dark, and wide, against the same stand-in: all six marks on both lists for a super admin; no mark for a charity's own admin; no mark for anyone with the table missing.
- **The digest's block** (step 3's pull request): `node scripts/verification-digest-replay.mjs` bundles the function as it is, with a stand-in database and a stand-in mail service, and asks for a digest the way "Send test now" does. Ten checks pass: the lines and their order; due today, on the thirtieth day and not on the thirty-first; the latest check deciding; a super admin's digest with the block, names made safe; a recipient who is not a super admin without it; a digest for chosen charities naming only those; and the digest still going out, with no block, when the table is missing or reading it throws. Nothing is sent.
- **After both merges, on 2026-12-10:** the live site's script carries the new screens, and the live API, asked without a sign-in, says the table does not exist. That is the answer the screens stay hidden on.
- **Kept in the repo, and not:** the rule tries are `scripts/verification-rules-check.sh`, which brings its own throwaway database (added when the session was archived; 74 of 74 pass). The stand-in API and the browser walk were temporary files and were not kept; a new look at the screens is the owner's, signed in, on the live site.
- **Not checked:** anything on the live project. The stubs are shaped like the live tables, not copied from them. No real browser on a real phone has drawn the card.

**The migration was run on 2026-12-10**, on the owner's word ("run it"), as the file stands on `main`, whole, as raw SQL through the Supabase connector. That does what the SQL editor does and leaves the project's migration list alone. Read back the same hour:

- **Before:** the table and its two functions were not there; the helpers it leans on, and `charities.is_sandbox`, were.
- **After:** fifteen columns, two of them worked out; eight rules on the figures; two triggers; row security on, with one rule for reading and one for adding; the signed-in role may read and add and nothing else; the signed-out role may do nothing. No rows.
- **The rules were tried on the live table inside one block that ends by undoing itself**, so nothing was kept: a signed-in person in no charity reads nothing and cannot add or edit; a signed-out visitor is refused; 95 of 100 meets the standard and 949,999 of 1,000,000 does not; an edit is refused even to the SQL editor; a zero total and program expenses above the total are refused by name.
- **Asked without a sign-in, the live API now answers "permission denied"** for the table, where before it answered that there was no such table.
- **Not seen then:** the card and the marks on the live site, signed in; they were read later the same day, below. The live project is Postgres 17; the throwaway database was 15.

**Seen on the live site, 2026-12-10**, by a session in the browser pane, in the owner's sign-in as a super admin, after two reloads. The first pass only read:

- **Admin** and **Admin, Charities:** one mark under each charity. "Sandbox" on the two sandboxes, "Never checked" on the third.
- **Each charity's admin page:** a Verification card under Charity facts, with the mark, "No check is on record for this charity." and "Record a check". A sandbox's card adds that a check there is never due.
- **The form**, opened and cancelled with nothing typed: it offers last year as the tax year, today as the day of the check and one year on as the next.

Then one write, on the owner's yes, after the owner was told the row cannot be edited or taken back through the app. On the sandbox without a phone line: a Form 990 check for tax year 2025, program services expenses of $96,000 of a total of $100,000, a link at `example.org`, checked 2026-12-10, next due 2027-12-10, and a note that says it is a test with made-up figures.

- **As the figures were typed** the form read "96.00%" and "Meets the 95% standard."
- **Record** brought up the app's own question, "Record this check at 96.00%? A check is never edited afterwards. A mistake is answered by recording a new check.", and Record there wrote it.
- **Read back after a reload:** the card shows the ratio, the basis and year, both figures, the link by its host, the day and who checked, the next day due and the note, with "Record a check" still under it. The link opens in a new tab.
- **The marks did not move:** that sandbox still reads "Sandbox" on both lists, the other sandbox's card still has no check, and the third charity still reads "Never checked".
- **The write goes to the charity whose page is open**, not to the charity in the top bar, which named the other sandbox throughout.
- **No fault was found.** The pane's console shows only the service worker failing to register, which is the pane's: the site serves the file.

Then the same sandbox as its own admin, on the owner's yes. Both test accounts are reps, so the second one was made an Admin of that sandbox on Admin, Users, Change. A new iPhone simulator on iOS 26.4, made for this card, asked to sign in from Test device, and the label it showed was approved on Admin, Test sign-ins, with nothing typed ("Test accounts" in `to-dos/README.md`). In its Safari, at phone width:

- **The card is there, with no form:** the mark "Sandbox", the ratio, the basis and year, both figures, the link, the next day due and the note. There is no "Record a check".
- **"Checked" reads the day and "by CharityTooling"**, where the super admin's card names the account.
- **The words at the top are the admin's own:** that CharityTooling checks each charity against its 95% standard, that this is the latest check on record, and that only CharityTooling records one.
- **Admin, Charities carries no mark** for this account, under either sandbox.
- **Put back and read back:** the account is a Rep in both sandboxes again, seen on Admin, Users after a reload. On the simulator, after a reload, the same address then read "You do not have admin access to any charity." and the Admin tab was gone: a rep reaches no card. The simulator, named `card-16`, is still signed in as that test account.
- **What the look left on the live site:** the role change and its undo each wrote a row to the audit log, as every change to a membership does; the sign-in left one collected ask in `test_sign_ins`, which the function clears on a later ask, an hour after it runs out; and the test account's app time grew by the minutes it was signed in. Nothing was written outside the two sandboxes, apart from the owner's own app time.
- **Not seen:** an earlier check opened from the history, which needs a second check; a check under 95% or on books on the live site; the super admin's card at phone width on the live site; a digest with the block.

The steps, for the record and for what is left:

1. Done 2026-12-10. Paste the whole file into the SQL editor. It will warn about what the file drops: two triggers and two rules, all on the new table.
2. Done 2026-12-10. Read it back without signing in: ask the live API for `charity_verifications` with the site's public key. "Permission denied" means it ran: the signed-out role may not read the table at all. "Could not find the table" means it did not.
3. Done 2026-12-10. Reload the site twice. A super admin now has a Verification card on every charity's admin page, and a mark under each charity on Admin and on Admin, Charities: "Sandbox" on the two sandboxes, "Never checked" on the rest. Nobody else sees anything yet.
4. Done 2026-12-10: the write, on a sandbox charity, with made-up figures and a note that says it is a test; then the same charity opened as a test account that is its admin ("Test accounts" in `to-dos/README.md`): no form, "by CharityTooling".
5. The first real record is the owner's to enter.
6. Done 2026-12-10. Deploy `activity-digest` from an up-to-date `main`. The next digest to a recipient who is a super admin, at 8am in its time zone, carries the Verification block if any check is due. No recipient is one yet.

A test check cannot be taken back through the app. In a sandbox it does no harm, because a sandbox is never due; to remove one, delete the row in the SQL editor.

Gotchas:

- **A ratio is a division.** A total of zero, or program expenses above the total, is refused by the table, not only by the form.
- **Money is whole dollars as the filing prints them**, kept as integers.
- **The repo is public.** A real charity's figures are public filings, but no real charity's name or figures go in a card, a commit or a pull request.
- **A new column or table on a shared project.** The Supabase project is shared with other apps: `docs/multi-app-tenancy.md`.
