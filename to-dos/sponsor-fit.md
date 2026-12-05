---
name: "Fit on the sponsor record: store whether a sponsor is worth pursuing, and show it where reps work"
number: 3
group: gated
status: asked 2026-12-05 by the owner · designed, built and the migration applied the same day (pull request 10, then the Ledger filter and queue order) · waits on one look at the live site
summary: >
  A rep can agree or disagree with a fit suggestion today, but the answer stays on the suggestion
  and never reaches the sponsor's record. This card stores fit on the record (fit, not a fit,
  unsure, or not judged yet), with a scope, a one-line note, where the judgment came from and when.
  It is set by agreeing with a suggestion or by hand, shown on the Update and Contact pages, and
  never archives a sponsor or moves the completeness score.
next: A member signs in to the live site and runs the short recipe under "How to verify". If it holds, retire this card.
size: M as a train of two (M · S)
blocker: A look at the live site by someone who can sign in. Nothing is left to build.
---

# Fit on the sponsor record (#3)

## The ask

Passed on by the session working card #2 on 2026-12-05; this is a paraphrase, not the owner's typed words. The owner wants fit tracked on every sponsor the charity works with, and asked whether the app should carry a fit metric.

Fit means the owner's rule for which sponsors are worth a rep's time. The working version is `FIT_RULE` in `scripts/research-pilot/tier2_judge.py`: keep a sponsor whose funds can grant outside its own area and that is not tied to one institution or cause. Card #2 lists the final wording of that rule as an open question. This card does not wait on it: a rep can judge fit by hand whatever the scripts do.

## What is true today

Read in the code on 2026-12-05, at commit `84dc448`.

- **A fit suggestion is a row in `research_findings`** with `field = 'fit'` and a value of `{suggestion: keep | archive | unsure, scope, restriction, note}`. The scope is one of local, regional, statewide, national, international or unclear. The loader only includes fit suggestions when run with `--with-fit`.
- **Agree and Disagree change the suggestion and nothing else.** `useReviewFinding` in `src/state/research.ts` writes to the record for a website, a phone or a person; for fit it only sets the suggestion's `status` to `accepted` or `rejected`. The fit card in `src/components/SuggestedPanel.tsx` says so: "This only records whether you agree. Archiving stays your call."
- **The record has nowhere to hold it.** `customers` has no fit column. After a rep answers, the suggestion leaves the panel and nothing about fit shows anywhere.
- **Archiving is separate and by hand.** Archive on the Update page, and "Archive & leave note" on the Contact page, both set `archived_at` and `archived_by` through `useArchiveCustomer` in `src/state/customers.ts`.
- **The queues know nothing about fit.** `src/state/queue.ts`: the Update queue is every active record under 100% complete; the Contact queue adds records with an open follow-up. Both are ordered by the rep's choice in Settings (`profiles.contact_queue_sort`).
- **The Ledger is where the charity's list is filtered** (tags, state, contacted or not, open follow-up). The Search tab searches the public IRS directory of organizations, not the charity's own records. The Metrics tab charts public figures about sponsors, also not the charity's records.
- **Every change to a record is already logged.** The `audit_customers` trigger writes who changed what, before and after, to `audit_log`.
- **Any member of the charity can change any field on a record** (the "members rw customers" policy).

## The design

### What is stored

Seven columns on `customers`. All start empty, so every existing record begins as "not judged".

| Column | Holds | Why it is needed |
|---|---|---|
| `fit` | `fit`, `not_fit` or `unsure`. Empty means not judged yet. | The answer itself. The words differ from the suggestion's keep and archive on purpose, so that nothing stored on a record reads like an instruction to archive. Empty for "not judged" matches how `preferred_contact_method` works, and makes "not judged" something the Ledger can filter on. |
| `fit_scope` | `local`, `regional`, `statewide`, `national` or `international`. Empty when not known. | The first half of the rule is about where a sponsor's funds can go. A fixed list, in the same words the research uses, lets a rep filter on it later and stops ten spellings of "national". |
| `fit_note` | One line, plain text. | The reason, in the words a rep would use on a call sheet: "Local only: funds nonprofits in one county". The second half of the rule (tied to one institution or cause) goes here. |
| `fit_source` | `rep` or `suggestion`. | Whether a person judged this from scratch or agreed with something a script proposed. The owner needs that to tell how much of the list rests on the scripts, and how far to trust the rule. |
| `fit_finding_id` | The suggestion that was agreed with. Cleared if that suggestion is ever deleted. | Leads back to the source page and the quoted evidence, and lets a bad batch of suggestions be traced to the records it touched. It cannot be filled in afterwards, so it is stored from the start even though the first build does not show it. |
| `fit_set_by` | The signed-in person who last set it. | Who to ask. Stamped by the database, so the app cannot claim a judgment for someone else. |
| `fit_set_at` | When it was last set. | Shown beside the value. Sponsors change their rules, and an old judgment should look old. |

A database trigger keeps these honest: when `fit`, `fit_scope` or `fit_note` changes it stamps `fit_set_by` and `fit_set_at`; when `fit` is set with no source it records `rep`; when `fit` is cleared it clears the other six, so a record never carries a scope or note for a judgment that is gone.

No new access rules. Fit can be changed by any member of the charity, like every other field on a record, and each change lands in the audit log through the trigger that is already there.

### How it gets set

1. **Agree with a fit suggestion.** The record gets the suggestion's verdict (keep becomes fit, archive becomes not a fit, unsure stays unsure), its scope ("unclear" is stored as empty) and its note, with the source "suggestion" and a link to the suggestion. The suggestion is marked `accepted`. If the record already carried a fit, the card shows "On the record now: ..." before the rep agrees, the way a website suggestion does.
2. **Disagree.** The card asks one more thing: "What is it, then?", offering the other two verdicts and Skip. Picking a verdict writes it to the record as the rep's own judgment (source "rep"), leaves any scope and note already on the record alone, and marks the suggestion `edited`, which already means "the rep saved their own value instead". Skip writes nothing to the record and marks the suggestion `rejected`, as today.
3. **By hand.** A Fit block on the Update page: three buttons (Fit, Not a fit, Unsure), then a scope picker and a one-line note once a verdict is chosen. A Clear link puts the record back to not judged, and asks first when a scope or note would go with it. It saves the way the other fields do. Changing the verdict by hand sets the source to "rep"; editing only the scope or note keeps the source as it was.

The line under the fit card changes from "This only records whether you agree. Archiving stays your call." to "Agreeing saves this to the record as its fit. Archiving stays your call."

### Where it shows

- **Update page.** The Fit block sits in its own card directly under the Suggested panel, above the other fields, because it is the question to settle before filling in the rest. Under the buttons, one line says where the value came from and when: "From a suggestion a rep agreed with · 5 Dec 2026" or "Set by a rep · 5 Dec 2026".
- **Contact page.** A Fit entry in the overview under the sponsor's name (`CompanyOverview`): the verdict, the scope and the note. Read-only there; it is changed on the Update page, and a record nobody has judged carries a "Set it" link that opens the Fit block.
- **Ledger.** A Fit group in Filters with four choices: Fit, Not a fit, Unsure, Not judged; more than one can be on at once. "Not judged" is how the owner gets fit onto every sponsor: filter to it and work down the list. Each row carries a small label once it is judged, and the search box also looks in the fit note.
- **The queues.** A sponsor marked not a fit drops to the end of the Update and Contact queues; nothing is hidden and the rep's chosen order is otherwise unchanged. When the queue holds such sponsors, the line under Next reads "Order: ... Not a fit comes last."
- **Search and Metrics: no change.** Neither lists the charity's own records.

### What it must not do

- **Archive anything.** No path in this design writes `archived_at`. Marking a sponsor not a fit leaves it active, in the Ledger and in the queues. Archiving stays the two buttons a rep presses today.
- **Be set by a script.** A script can only propose. A fit reaches a record when a signed-in rep agrees or sets it by hand.
- **Count toward `completeness_score`.** That score says how filled-in a record is, not whether the sponsor is worth pursuing. The ten scored fields in `private.compute_completeness`, and their mirror in `src/lib/completeness.ts`, are not touched. A record at 100% can still be not judged, which is why the Ledger filter matters.
- **Follow archiving the other way.** Archiving a sponsor does not mark it not a fit. Sponsors are archived for other reasons too (a duplicate, a closed fund).

## The owner's answers

Six questions were put to the owner on 2026-12-05, each with a recommendation. The owner agreed with all six, so each recommendation below is the decision.

1. **When a rep disagrees, ask or assume the opposite?** Recommended: ask, as described above. It costs one more tap. A rep can disagree because the evidence is wrong without knowing the opposite is true, and "unsure" has no opposite.
2. **Should fit change the order of the queues?** Three choices: leave the queues alone; move not-a-fit sponsors to the end; hide them. Recommended: move them to the end, in the second pull request. Hiding is archiving by another name, and leaving them means a sponsor a rep has just marked not a fit comes straight back to the top.
3. **Should "Not a fit" offer to archive?** Recommended: no. The Archive button is on the same page, and a prompt after every "Not a fit" would train reps to archive on a verdict that may be a script's.
4. **What about sponsors already in the list?** Recommended: all start as not judged, archived ones included. Guessing "fit" for every sponsor a rep has kept, or "not a fit" for every archived one, would put judgments on records that nobody made.
5. **Scope: a fixed list or free text?** Recommended: the fixed list of five, with the note for anything it cannot say.
6. **Show "Not judged" on the Contact page, or show nothing until there is a verdict?** Recommended: show it, in grey. The ask is fit on every sponsor, and a blank does not remind anyone.

Decided in the design without asking, and easy to change: any member can set fit; the app stores who set it but shows only the source and the date; the restriction text on a suggestion is not stored on its own (the note covers it).

## Where it plugs in

Everything in this list is built.

- **Database.** `supabase/migrations/20261205120000_customer_fit.sql`: the seven columns, their checks, and a `private.stamp_customer_fit` trigger on `customers`. No change to `research_findings`, to the access policies, or to `private.compute_completeness`.
- **Types.** `customers` in `src/lib/database.types.ts`, edited by hand like the rest of that file.
- **The review.** `useReviewFinding` in `src/state/research.ts` gains the fit branch; the keep-to-fit mapping is in `src/lib/research.ts`, and the labels and small helpers for the stored value are in `src/lib/fit.ts`.
- **The fit card.** `FindingCard` in `src/components/SuggestedPanel.tsx`: the "What is it, then?" step after Disagree, and the new line under the buttons.
- **Update page.** `FitEditor` in `src/components/FitField.tsx`, placed in `UpdateForm` in `src/routes/Update.tsx` and saving through the same autosave as the other fields.
- **Contact page.** `FitSummary`, from the same file, in `src/routes/contact/CompanyOverview.tsx`.
- **Ledger and queues.** The Fit filter and row label in `src/routes/Ledger.tsx`; the ordering is `notFitLast` in `src/state/queue.ts`, wrapped around whichever order the rep chose; the caption is in `src/routes/Update.tsx` and `src/routes/contact/ContactNav.tsx`. No new sort choice in Settings, so `profiles`, which is shared with the other apps, is not touched.

For card #2, not part of this work: once fit is on the record, the loader (`scripts/load-research-findings.mjs`) should skip a fit suggestion for a sponsor a rep has already judged, as it does for a website the record already has.

## The plan

1. **First pull request (M). Done: pull request 10, merged 2026-12-05.** The migration file, the types, the review change, the Fit block on the Update page and the Fit entry on the Contact page. The Fit block hides itself while the columns do not exist, so merging before the migration is applied breaks nothing.
2. **Apply the migration. Done 2026-12-05**, by itself, with the owner's explicit OK, through the SQL editor in the Supabase dashboard (never `supabase db push`: the repo's migration history does not match the shared project). The SQL editor does not write to the project's migration history table, so this migration has no row there, unlike `research_findings`.
3. **Second pull request (S). Done 2026-12-05.** The Ledger filter and row label, and the queue order (not-a-fit sponsors last, as the owner picked).

## How to verify

There is no test database and no test framework; everything is production.

What was checked for the first pull request, on 2026-12-05:

- `npm run build` passes.
- The Update page and the Contact overview were clicked through in a browser at phone width, against an in-memory stand-in for the database with one made-up record and three made-up fit suggestions. The stand-in copied the trigger's rules in JavaScript. Covered: setting a verdict, scope and note by hand; Agree (the record takes verdict, scope and note, source "suggestion"); Disagree then a verdict (the record takes only the verdict, source "rep", the suggestion is marked `edited`); Disagree then Skip (the record is untouched, the suggestion is `rejected`); Clear; the "Set it" link; and a record with no fit columns, where the Fit block and the Contact entry are absent and Agree and Disagree behave as before. In every case `archived_at` stayed empty and the completeness score did not move. The stand-in page was not committed.

What was checked when the migration was applied, on 2026-12-05:

- **A rehearsal on the real database, undone afterwards.** The migration and eleven checks of the trigger ran as one transaction that ended by raising on purpose, so nothing was kept; a query afterwards confirmed no fit columns and no leftover rows. The checks: a verdict by hand records "rep" and a time and leaves completeness and `archived_at` alone; scope and note save; the stamps and the source cannot be rewritten on their own; a verdict or scope outside the lists is refused; agreeing with a fit suggestion records "suggestion" and the link; editing the note keeps the source; a new verdict by hand drops the link and keeps scope and note; deleting the suggestion clears the link and keeps the fit; a suggestion that is not about fit cannot be linked; clearing the verdict clears the other six; an unrelated save touches nothing.
- **The migration itself**, run byte for byte as merged. Read back afterwards: seven columns, three checks, two foreign keys, the seven column comments, the `customers_stamp_fit` trigger beside the three older triggers, and the function (security invoker, empty search path, same length as in the file). No record had a fit and none had been archived.
- **The API** answers a request for the seven columns, and refuses a made-up column name.

What was checked for the second pull request, on 2026-12-05: `npm run build` passes, and the Ledger and both queues were looked at in a browser at phone width against the in-memory stand-in with six made-up sponsors. The Fit chips filter alone and together and clear; judged rows carry their label; under "Last contacted, oldest first" the two not-a-fit sponsors came last, in that same order between themselves, and the caption said so; with no fit columns there is no Fit group, no label and the old order.

What was not checked:

- **The live site with a member signed in.** The browser used to apply the migration was not signed in to charitytooling.com. The recipe below is still to run.
- **`fit_set_by` with a real person, and the audit log entry.** The rehearsal ran with nobody signed in, so the name was empty, as designed.
- **The access rule with a second sign-in.**

The live recipe:

- **On the live site, with one sponsor** (reload once first, so the browser is not showing an older build):
  - Set Fit by hand on the Update page, add a scope and a note, reload: all three are still there, with today's date and "Set by a rep".
  - Note the completeness percentage before and after: it must not move.
  - Open the same sponsor on the Contact page: the Fit entry matches.
  - Mark it Not a fit: the sponsor is still in the Ledger's active list and is not under "Show archived".
  - In the Ledger, open Filters and tap "Not a fit": that sponsor is listed, with its label. Tap "Not judged" instead: it is not.
  - On the Update page, tap Next until the queue comes round: the sponsor marked not a fit comes after the others, and the line under Next says "Not a fit comes last."
  - Tap Clear and confirm: the record goes back to not judged and the scope and note are gone.
  - In the database, the row's `fit_set_by` is the person who made the change and `fit_set_at` is the time of the last one.
- **With a fit suggestion loaded** (card #2, `--with-fit`): Agree on one sponsor and check the record took the verdict, scope and note; Disagree on another, pick a verdict, and check the record took only the verdict; Disagree and Skip on a third and check the record did not change. In all three the suggestion leaves the panel.
- **Access.** A member of another charity can neither see nor change the value. This rests on the existing policy; it is worth one look with a real second sign-in.
