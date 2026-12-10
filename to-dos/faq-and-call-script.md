---
name: "FAQ and call script: reachable without a sponsor open, named in the tutorial, in an order an admin sets, and edited by admins only"
number: 14
group: building
status: seen 2026-12-07 by card #5's session and left as a note · asked for as a card 2026-12-10 by the owner · a session is building it on 2026-12-10, one branch per step (`card-14-*`) · step 1, the FAQ from the Me page, is pull request 121, merged · step 2, the tutorial, is pull request 123, merged · the screen half of step 4 is pull request 126, merged · step 3, the order, is pull request 131: its migration is a file and has not been run
summary: >
  The FAQ and the call script work, and four things about them were seen and never built. They
  open only from a sponsor's Contact page. The tutorial never mentions them. The FAQ is one flat
  list, newest first. Any rep can edit or delete any FAQ entry or script step. This card is those
  four, smallest first.
next: The same session writes step 4's migration. Then the owner says yes or no to each of the two migrations. Each migration waits on the owner's OK.
size: M as a train of four (S · S · S · S)
blocker: none for steps 1 to 3. Step 4's migration waits on the owner's OK, as every migration does.
---

# FAQ and call script (#14)

## The ask

There is no ask in the owner's own words for this piece. Card #5's session wrote the four gaps down on 2026-12-07 under "Seen and not built". On 2026-12-10 the owner asked whether there were punch list items for things still to build, was shown this note, and said: "Write the cards and then open sessions to do them".

## What exists today

Read in the code and the live database on 2026-12-10.

- **The FAQ** is `src/routes/contact/FaqModal.tsx`, fed by `src/state/faq.ts` from `faq_entries`. It needs only a charity. It already has a search box, which reads the filled-in wording. It lists newest first, and on the live database the table has no order column: asked on 2026-12-10, signed out, the live API answered "column faq_entries.sort_order does not exist". Step 3's migration adds it.
- **The call script** is `src/routes/contact/CallScriptModal.tsx`, fed by `src/state/callScript.ts` from `call_script_items`, which has a `sort_order`. Its ticks (`call_script_ticks`) belong to one sponsor, so the script as built needs a sponsor.
- **Both open from a sponsor's page:** two buttons on `src/routes/Contact.tsx`. Since step 1 the FAQ also opens from the Me page.
- **The tutorial** (`src/components/Tutorial.tsx`) named neither. Since step 2 its Contact card shows and names both.
- **Who may write.** The rules in `supabase/migrations/20260528000000_call_script_and_faq.sql` let any member of the charity insert, update and delete in both tables. The screens offered edit and delete to every member; since the screen half of step 4 they offer them to an admin of the charity only. The rules themselves are unchanged until step 4's migration runs.
- **How much is there.** 42 FAQ entries and 27 script steps across the three charities.

## The decision

Not made. Recommended, and easy to change:

1. **Where they open from.** The FAQ gets a second way in that needs no sponsor, for the charity in the top bar. **Built as a row at the top of the Me page**, which the mark in the top bar opens from every screen. The top bar was the other candidate and has no menu to put a row in: it holds the mark, the charity's name, Calendar and Settings, a fifth thing does not fit at phone width, and the tutorial fogs and lights each thing in that bar. This was the session's pick between the two places the card named, not the owner's; moving the row is a small change. The call script stays on the sponsor's page, because its ticks are the sponsor's; reading it without ticks from the same new place is a small extra if the owner wants it.
2. **The tutorial** gains one card, or one line on the Contact card, that names both. **Built on the Contact card**, not as a card of its own: the example draws the Call script and FAQ buttons where they sit on a sponsor's page, with a ring round each, and the line under it reads "Open the call script and the FAQ. Call or email, log a note, set a follow-up." The walk stays the same length. It does not mention the Me page's row.
3. **The FAQ's order.** An admin sets it, the way the script's steps are ordered. That needs a `sort_order` column on `faq_entries`: a migration. Until it runs the list stays newest first. **Built:**
   - **Every entry starts at 0, and ties read newest first.** So the day the migration runs, each list reads exactly as it does today, and the migration numbers no rows. That is also what makes it safe to run again after an admin has set an order.
   - **An admin presses Reorder** at the top of the FAQ sheet and moves entries with up and down arrows. The first move numbers that charity's list 10, 20, 30 and so on; a later move writes two rows.
   - **An entry added later starts at 0 and comes first** until an admin moves it. Nothing that adds an entry had to change: the sheet, the starter set, a rep's "+ Add FAQ".
   - **Reorder is hidden** from a rep, on a list of one, and for everyone until the column exists.
4. **Who edits.** Admins of the charity add, edit and delete; every member reads. This is the split email templates and the materials library already use. The screens hide the buttons from a rep first, which needs nothing from the database; the rules follow in a migration, so that a rep cannot write around the screen. **Built, the screens:** in the FAQ a rep sees no Edit and no Delete, and a line under the list says who changes an entry; in the call script a rep sees no Edit, so cannot add, reword, reorder or delete a step, and still ticks. A super admin counts as an admin, as in the database's `private.is_admin_of`.

Open, for the owner:

- **Should a rep still be able to add an FAQ entry**, for a question they were just asked, with admins doing the editing and deleting? Recommended: yes for adding, no for editing and deleting. **The screens are built to the recommendation, which is not the owner's answer:** "+ Add FAQ" still shows for a rep. If the answer is no, the button is hidden from a rep in `src/routes/contact/FaqModal.tsx` and the insert rule in step 4's migration names admins. One thing the recommendation costs: a rep who adds an entry cannot then fix a slip in it, and has to ask an admin.
- **Should the script be readable away from a sponsor?** Recommended: not yet.

## The plan

Each step is one pull request with `npm run lint` and `npm run build` passing.

1. **A second way in to the FAQ (S). Merged as pull request 121.** The site only. `src/routes/Me.tsx` opens `FaqModal` for the charity in the top bar. Checked against a stand-in at phone width as a Rep and as an Admin.
2. **The tutorial names them (S). Merged as pull request 123.** The site only. The Contact card's example in `src/components/Tutorial.tsx` and its line in `src/state/tutorial.ts`. The example is taller by one row of buttons (`SCENE_REM.contact` is 20.5), so on a 320 by 568 screen it is drawn at about two thirds size; nothing is cut off. Checked against a stand-in at four phone sizes, as a Rep and as an Admin.
3. **An order for the FAQ (S). Pull request 131. The migration is not run.** `supabase/migrations/20261210143000_faq_sort_order.sql` adds the column and an index. `useFaqOrderColumn` in `src/state/faq.ts` is the probe, `useReorderFaqEntries` the write, and Reorder is in `src/routes/contact/FaqModal.tsx`. The migration was run twice on a throwaway database, with an admin's order set between the two runs and still there after the second. The screen was checked against a stand-in at phone width as a Rep and as an Admin, with the column missing and with it there.
4. **Admins edit, members read (S).** The buttons first; then a migration that replaces the insert, update and delete rules on both tables. It is safe to merge before the migration runs. **The buttons are pull request 126:** `src/routes/contact/FaqModal.tsx` and `src/routes/contact/CallScriptModal.tsx`, both on `useIsCharityAdmin`. Checked against a stand-in at phone width as a Rep and as an Admin, with the stand-in holding to today's rules and then to the tightened ones.

## How to verify

There is no test database. Before a merge: lint, build, and each screen at phone width against a stand-in with made-up entries, as a Rep and as an Admin. A migration is run twice on a throwaway database with a stub of the tables it leans on, and its rules are tried as an admin, a rep, a member of another charity and a signed-out visitor.

On the live site, after a deploy and with the owner signed in: the FAQ opens from its new place for the charity in the top bar. As a Rep, in a sandbox charity with a test account (card #12), the edit and delete buttons are gone.

Each migration, once the owner says yes: paste the whole file into the SQL editor and run it. Then:

- **Step 3** can be checked signed out. Ask the live API for `faq_entries?select=sort_order&limit=1` with the site's public key: "does not exist" means not run, an empty list means run. On the site, an admin then sees "Reorder" at the top of the FAQ, after a reload or within five minutes. Try a move in a sandbox charity, not in the first charity.

Gotchas:

- The first charity's FAQ holds real, finished answers: fourteen of them when last counted. Test entries go in a sandbox charity only.
- Any sheet throws the page behind it back to the top (`src/components/Modal.tsx`).
- An entry can hold fill-in fields, `{{charity.*}}` and `{{rep.name}}`; `src/lib/fields.ts` fills them. A moved or reordered entry must still read filled.
