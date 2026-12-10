---
name: "FAQ and call script: reachable without a sponsor open, named in the tutorial, in an order an admin sets, and edited by admins only"
number: 14
group: gated
status: seen 2026-12-07 by card #5's session and left as a note · asked for as a card 2026-12-10 by the owner · built the same day by one session, a pull request per step: 121 (the FAQ from the Me page), 123 (the tutorial), 126 (Edit and Delete for admins only), 131 (the order), 132 (the rules, as a file) · all merged and live · both migrations were run on 2026-12-10 in the SQL editor, on the owner's word "Yes, run both", and checked there and from outside · nothing has been opened on the live site signed in since · the two open questions are built to their recommended answers and not answered
summary: >
  Four things about the FAQ and the call script were seen and never built: they opened only from
  a sponsor's page, the tutorial never named them, the FAQ had no order, and any rep could edit
  or delete. All four are built, merged and switched on: both migrations have run. What is left
  is a look on the live site by a signed-in person, and the owner's answer to two questions.
next: A signed-in look on the live site, in a sandbox charity: an admin sees Reorder and moves an entry, and a Rep sees no Edit, Delete or Reorder. The owner signs in; a session can do the looking beside them.
size: M as a train of four (S · S · S · S)
blocker: A sign-in, which is the owner's. Nothing is waiting to be built or run.
---

# FAQ and call script (#14)

## The ask

There is no ask in the owner's own words for this piece. Card #5's session wrote the four gaps down on 2026-12-07 under "Seen and not built". On 2026-12-10 the owner asked whether there were punch list items for things still to build, was shown this note, and said: "Write the cards and then open sessions to do them".

## Waiting on the owner

Everything is built and both migrations have run. Three things are left, all the owner's:

1. **A look on the live site, signed in.** Nobody has yet seen any of this there. The list is under "How to verify". A session's browser pane was not signed in to the site on 2026-12-10, and a session never types a password.
2. **Should a rep still be able to add an FAQ entry?** Recommended, built, and now what the database allows: yes. Saying "Yes, run both" to the migrations was not an answer to this.
3. **Should the call script be readable away from a sponsor?** Recommended, and built: not yet.

## Switched on, 2026-12-10

On the owner's word, "Yes, run both", a session ran both files in the Supabase SQL editor, signed in there as the owner, each pasted whole from `main` and compared with the file character for character before Run was pressed.

- **`20261210143000_faq_sort_order.sql`:** "Success. No rows returned". Asked from outside straight after, signed out, the live API answers the column with an empty list where it had answered "does not exist".
- **`20261210150000_faq_and_script_admin_writes.sql`:** the editor's "Potential issue detected" came up, as it does for any file that drops something, and was answered with "Run query". The file's own check found no write rule it did not know. The editor then showed the eight policies the file ends by listing: on each table "members read", on `call_script_items` three "admins" rules for insert, update and delete, and on `faq_entries` "members insert", "admins update" and "admins delete".
- **A read-only count afterwards:** 42 FAQ entries in three charities, every one at `sort_order` 0, so no list has changed its order; 27 script steps; the three rules on `call_script_ticks` still there; the new index there. The 42 and the 27 are the counts from before.

The editor kept the three queries in the owner's private list there: the two files and the count.

## What exists today

Read in the code and the live database on 2026-12-10.

- **The FAQ** is `src/routes/contact/FaqModal.tsx`, fed by `src/state/faq.ts` from `faq_entries`. It needs only a charity. It already has a search box, which reads the filled-in wording. It listed newest first, because the table had no order column. Step 3's migration added `sort_order` on 2026-12-10; every entry is at 0, so every list still reads newest first until an admin moves something.
- **The call script** is `src/routes/contact/CallScriptModal.tsx`, fed by `src/state/callScript.ts` from `call_script_items`, which has a `sort_order`. Its ticks (`call_script_ticks`) belong to one sponsor, so the script as built needs a sponsor.
- **Both open from a sponsor's page:** two buttons on `src/routes/Contact.tsx`. Since step 1 the FAQ also opens from the Me page.
- **The tutorial** (`src/components/Tutorial.tsx`) named neither. Since step 2 its Contact card shows and names both.
- **Who may write.** The rules in `supabase/migrations/20260528000000_call_script_and_faq.sql` let any member of the charity insert, update and delete in both tables. The screens offered edit and delete to every member; since the screen half of step 4 they offer them to an admin of the charity only. Step 4's migration, run on 2026-12-10, made the database hold to the same split: a rep who goes round the screen now changes nothing, apart from adding an FAQ entry and ticking. The live tables carried exactly the rules of that file and no others: the migration looks for a write rule it does not know, and found none.
- **How much is there.** 42 FAQ entries and 27 script steps across the three charities.

## The decision

Not made by the owner. The recommended design below was built on 2026-12-10 as it stood, without being put to the owner question by question. Each piece is small to change:

1. **Where they open from.** The FAQ gets a second way in that needs no sponsor, for the charity in the top bar. **Built as a row at the top of the Me page**, which the mark in the top bar opens from every screen. The top bar was the other candidate and has no menu to put a row in: it holds the mark, the charity's name, Calendar and Settings, a fifth thing does not fit at phone width, and the tutorial fogs and lights each thing in that bar. This was the session's pick between the two places the card named, not the owner's; moving the row is a small change. The call script stays on the sponsor's page, because its ticks are the sponsor's; reading it without ticks from the same new place is a small extra if the owner wants it.
2. **The tutorial** gains one card, or one line on the Contact card, that names both. **Built on the Contact card**, not as a card of its own: the example draws the Call script and FAQ buttons where they sit on a sponsor's page, with a ring round each, and the line under it reads "Open the call script and the FAQ. Call or email, log a note, set a follow-up." The walk stays the same length. It does not mention the Me page's row.
3. **The FAQ's order.** An admin sets it, the way the script's steps are ordered. That needs a `sort_order` column on `faq_entries`: a migration. Until it runs the list stays newest first. **Built:**
   - **Every entry starts at 0, and ties read newest first.** So the day the migration runs, each list reads exactly as it does today, and the migration numbers no rows. That is also what makes it safe to run again after an admin has set an order.
   - **An admin presses Reorder** at the top of the FAQ sheet and moves entries with up and down arrows. The first move numbers that charity's list 10, 20, 30 and so on; a later move writes two rows.
   - **An entry added later starts at 0 and comes first** until an admin moves it. Nothing that adds an entry had to change: the sheet, the starter set, a rep's "+ Add FAQ".
   - **Reorder is hidden** from a rep, on a list of one, and for everyone until the column exists.
4. **Who edits.** Admins of the charity add, edit and delete; every member reads. This is the split email templates and the materials library already use. The screens hide the buttons from a rep first, which needs nothing from the database; the rules follow in a migration, so that a rep cannot write around the screen. **Built, the screens:** in the FAQ a rep sees no Edit and no Delete, and a line under the list says who changes an entry; in the call script a rep sees no Edit, so cannot add, reword, reorder or delete a step, and still ticks. A super admin counts as an admin, as in the database's `private.is_admin_of`. **Written, the rules:** on `faq_entries`, update and delete are for admins and insert stays with members; on `call_script_items`, insert, update and delete are for admins; `call_script_ticks` is untouched, so every member still ticks.

Open, for the owner:

- **Should a rep still be able to add an FAQ entry**, for a question they were just asked, with admins doing the editing and deleting? Recommended: yes for adding, no for editing and deleting. **The screens are built to the recommendation, which is not the owner's answer:** "+ Add FAQ" still shows for a rep. If the answer is no, the button is hidden from a rep in `src/routes/contact/FaqModal.tsx` and the insert rule in step 4's migration names admins. One thing the recommendation costs: a rep who adds an entry cannot then fix a slip in it, and has to ask an admin.
- **Should the script be readable away from a sponsor?** Recommended: not yet. **Built to the recommendation:** the script opens from a sponsor's page only. If the answer is yes, it is a second row on the Me page that opens the script with its ticks left out.

## The plan

Each step is one pull request with `npm run lint` and `npm run build` passing.

1. **A second way in to the FAQ (S). Merged as pull request 121 and live.** The site only. `src/routes/Me.tsx` opens `FaqModal` for the charity in the top bar. Checked against a stand-in at phone width as a Rep and as an Admin.
2. **The tutorial names them (S). Merged as pull request 123 and live.** The site only. The Contact card's example in `src/components/Tutorial.tsx` and its line in `src/state/tutorial.ts`. The example is taller by one row of buttons (`SCENE_REM.contact` is 20.5), so on a 320 by 568 screen it is drawn at about two thirds size; nothing is cut off. Checked against a stand-in at four phone sizes, as a Rep and as an Admin.
3. **An order for the FAQ (S). Merged as pull request 131 and live. The migration was run on 2026-12-10.** `supabase/migrations/20261210143000_faq_sort_order.sql` adds the column and an index. `useFaqOrderColumn` in `src/state/faq.ts` is the probe, `useReorderFaqEntries` the write, and Reorder is in `src/routes/contact/FaqModal.tsx`. The migration was run twice on a throwaway database, with an admin's order set between the two runs and still there after the second. The screen was checked against a stand-in at phone width as a Rep and as an Admin, with the column missing and with it there.
4. **Admins edit, members read (S).** The buttons first; then a migration that replaces the insert, update and delete rules on both tables. It is safe to merge before the migration runs. **The buttons are pull request 126, merged and live:** `src/routes/contact/FaqModal.tsx` and `src/routes/contact/CallScriptModal.tsx`, both on `useIsCharityAdmin`. Checked against a stand-in at phone width as a Rep and as an Admin, with the stand-in holding to today's rules and then to the tightened ones. **The rules are pull request 132, run on 2026-12-10:** `supabase/migrations/20261210150000_faq_and_script_admin_writes.sql`. Run twice on a throwaway database and tried as an admin, a rep, a member of another charity, a super admin, an admin whose access is turned off and a signed-out visitor: after it a rep reads, adds an FAQ entry and ticks, and changes nothing else. The whole change is one statement, so it happens entirely or not at all.

## How to verify

There is no test database. Before a merge: lint, build, and each screen at phone width against a stand-in with made-up entries, as a Rep and as an Admin. A migration is run twice on a throwaway database with a stub of the tables it leans on, and its rules are tried as an admin, a rep, a member of another charity and a signed-out visitor.

On the live site, after a deploy and with the owner signed in: the FAQ opens from its new place for the charity in the top bar. As a Rep, in a sandbox charity with a test account (card #12), the edit and delete buttons are gone.

**What has been seen on the live site, and what has not.** On 2026-12-10, after each deploy, the script the site serves was read, signed out, and carries the new wording of all four steps. Both migrations were then run and checked in the SQL editor and from outside: see "Switched on". No screen of the site has been opened signed in. Left to see, in a sandbox charity and never in the first charity:

- **As the owner or another admin:** the Me page starts with the FAQ row and it opens the sheet; the sheet reads "N questions · Reorder"; one entry moved down and back up stays where it is put after a reload; an FAQ entry and a script step can still be edited.
- **As a Rep**, a test account signed in through card #12: the FAQ shows no Edit, no Delete and no Reorder, and still "+ Add FAQ"; the script shows no Edit and a tick still saves.
- **The tutorial**, from Settings: the Contact card shows the two ringed buttons and its new line.

A move in a sandbox charity writes that charity's `sort_order` numbers and nothing else. A test entry added there is deleted again by an admin.

How each migration is checked, for a second run or another project. Paste the whole file into the SQL editor and run it. Then:

- **Step 3** can be checked signed out. Ask the live API for `faq_entries?select=sort_order&limit=1` with the site's public key: "does not exist" means not run, an empty list means run. On the site, an admin then sees "Reorder" at the top of the FAQ, after a reload or within five minutes. Try a move in a sandbox charity, not in the first charity.
- **Step 4** cannot be checked signed out. When the file has run, the editor shows eight rows: the policies now on the two tables. Each table has one "members read"; every write reads "admins", apart from "members insert faq_entries". If the editor shows an error that starts "Card 14, step 4", the live tables carry a write rule the file does not know; nothing was changed, and the error names the rule. On the site nothing looks different. The proof on the site is an admin still editing an FAQ entry and a script step, in a sandbox charity.

Gotchas:

- **A write the rules turn away is not an error.** After step 4's migration, an update or a delete by a rep changes no rows and the API answers as if there were none. The reorder write asks for the rows back and treats none as a failure; the edit and delete writes in `src/state/faq.ts` and `src/state/callScript.ts` do not, which is fine while the screen offers them to admins only.
- **The stand-in is not kept.** Each session has written its own: a small Node server answering Supabase's REST paths from made-up rows, and a headless browser at phone width. This card's was not added to the repo.

- The first charity's FAQ holds real, finished answers: fourteen of them when last counted. Test entries go in a sandbox charity only.
- Any sheet throws the page behind it back to the top (`src/components/Modal.tsx`).
- An entry can hold fill-in fields, `{{charity.*}}` and `{{rep.name}}`; `src/lib/fields.ts` fills them. A moved or reordered entry must still read filled.
