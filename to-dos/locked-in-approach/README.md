---
name: "Locked in: a rep approaching a sponsor for one charity is tied to that charity there, and other reps are told who is approaching and that the sponsor is still open to them"
number: 6
group: gated
status: asked 2026-12-06 by the owner · designed with a mock-up, built on five recommended answers and merged as pull request 31 the same day, with its migration applied · pull request 42 closed one gap on 2026-12-07 · on 2026-12-07 the owner answered the five one by one: 2, 4 and 5 stand as built, 1 changed from block to warn, 3 changed from "another charity" to naming the charity and the rep · both changes merged as pull request 70 the same day on the owner's yes, with its migration run through the SQL editor and checked, and its three functions deployed · pull request 71 (card #4) then named the rep who holds a sponsor its "account man" · the two-person live check has not been run
summary: >
  A rep can work for more than one charity, and the same donor-advised fund sponsor sits in each
  charity's own list. When a rep starts approaching a sponsor for one charity, that rep is locked in
  for that charity at that sponsor until the approach is closed. Under their other charities the
  rep is warned and not stopped. Other reps can still approach the sponsor for other charities, and
  are told which charity and which rep is already approaching. The lock never ends by itself: a
  relationship can be a campaign that runs for years.
next: Card #11 (test device) is switched on, on the owner's word. A session then signs the two test accounts in on the iPhone simulator, one in Safari and one in the installed app, adds both to the second charity from Admin, runs the live check under "How to verify", clears up after it, and retires the card.
size: L as a train of three (M · M · S), then one more M for the two changed answers
blocker: Card #11. Found on 2026-12-07 - two test accounts already exist as invited members of the first of the two charities, at addresses the owner controls; neither has signed in and neither is in the second charity. A session never types a password or a sign-in code, and on 2026-12-07 the owner asked for card #11 so that a session can sign test accounts in without one. The owner's own account is a super admin outside every member list, so it cannot be one of the two.
---

# Locked in (#6)

## Pick up here: what closes this card

Written 2026-12-07, after pull request 70 was merged, its migration run and its functions deployed. Everything is built and switched on. Three things are left, in this order.

1. **Two test accounts.** The live check needs two signed-in people who are each a listed member of the same two charities. Found on 2026-12-07: the owner's own account is a super admin and is not listed under Members in any charity, so its notes open no approach and it cannot be one of the two. The owner's answers the same day: use two test accounts, in the two charities that have no members yet, so no real rep sees any of it. A session cannot type a password or a sign-in code, so what is asked of the owner is:
   - two email addresses the owner controls, one for each test account. They never go in this repo;
   - the invites to both charities, sent from Admin by a session with the owner signed in, on the owner's word, since each invite is an email;
   - each test account's first sign-in, typed by the owner in the iPhone simulator: one in Safari, one in the app on the Home Screen, which keeps its own storage.

   The owner's account, signed in in the session's Browser pane, does the invites, the looks at Admin, Open approaches, and the clear-up.
2. **The live check** under "How to verify", with the sponsor, notes and approaches it leaves removed afterwards, and the test account taken out of both charities.
3. **A session retires the card.** One pull request: delete `to-dos/locked-in-approach/`, take card 6's row out of the table in `to-dos/README.md`, add #6 to the "Retired" line there with its pull requests (30, 31, 32, 42, 44, 55, 64, 70 and 87), and take its row out of card #5's table. Do not merge it without the owner's word.

If the live check finds something wrong, fix it on a branch with a pull request, then run the affected step again.

## Where it stands

Built, merged and live on 2026-12-06 as a block that named nobody. Changed on 2026-12-07 to a warning that names the charity and the rep: pull request 70, merged and switched on the same day.

- **Pull request 31** carries the first build: the sponsor page, the blocks, the Ledger chip and filter, the line on Search results, and the admin's list.
- **The first migration** `supabase/migrations/20261206180000_approaches.sql` is applied. It was read back afterwards: the table, its two rules, the three triggers and the three functions are there, and signed-out visitors can reach none of it.
- **Checked on the real database on 2026-12-06.** A self-test saved a research note, a call note and a follow-up, saw the call open one approach for the right rep, and rolled all of it back.
- **Pull request 42**, merged 2026-12-07, made the Donation button's "Help donor send" respect the block, and its two functions were deployed. The card #4 session deployed all three email functions again later that day from `main` at `e86d51a`.
- **Read against the code again on 2026-12-07**, after cards #7 and #8 and pull request 65. Nothing had drifted: every screen and function that could reach a sponsor checked the lock, and pull request 65's "when is the call?" follow-up sat behind it too.
- **The owner's five answers, 2026-12-07.** They are under "Questions for the owner".
- **Pull request 70**, merged 2026-12-07 on the owner's yes, is the two changed answers:
  - *Warn, do not block.* Call, Email, the note form, follow-ups and "Help donor send" all work for a rep locked in elsewhere. The strip warns, Call asks first, and the note form, the email composer and the Donation form each carry a line. The database no longer refuses anything, and the functions no longer refuse.
  - *Name them.* Where a screen said "Being approached for another charity" it now says "Being approached for (charity) by (rep)": the sponsor's page, the Ledger row and the Search row.
- **Checked before the pull request.** `npm ci` and `npm run build` pass. Both migrations ran in order against a throwaway local database with made-up rows, the new one twice: a locked-in rep's call note and follow-up save under the second charity and open nothing there; the signal names the charity and the rep, oldest approach first; a rep with no name is named by the start of their email address; a non-member and a signed-out caller get nothing; the one-charity-per-rep rule and Hand over's refusal still hold. The changed parts were looked at, at phone width, in a throwaway page with made-up records: the strip in each wording, Call's question answered no and yes, the composer's line and the Donation form's line.
- **Switched on, 2026-12-07, on the owner's yes.**
  - *The site* redeployed with the merge and serves the new screens.
  - *The migration* `20261207200000_approaches_warn_and_names.sql` was run through the SQL editor with the owner signed in. The text in the editor was compared with the file before it ran, by checksum. Read back afterwards: the `follow_ups_lock` trigger and the two functions behind the refusals are gone; the note trigger is still there and no longer refuses; `approach_signals` is one function with the new `others` column, a signed-out visitor cannot run it, a signed-in member can, and it runs.
  - *The functions* `send-email` (version 11), `send-payment-instructions` and `send-card-instructions` (version 7 each) were deployed from `main` at the merge commit. Over what was deployed before, they carry only the refusal taken out. Each answers a browser's preflight. No email was sent through them.
- **Nobody had an approach** when the migration ran: the table was empty.
- **Pull request 71** (card #4), merged after 70, renamed what a rep sees inside their own charity: the holder is the sponsor's "account man". "Locked in" is kept for what a rep is told under their other charities. This card's steps use the words the screens show now.
- **Not checked.** None of pull request 70 has been seen on the live site by a signed-in person. The three functions were not type-checked, because this Mac has no Deno; the change to each only takes lines out. `phone-call` loses the same refusal in the code; it has never been deployed and gets it when card #7 deploys it.

### Decided while building, and easy to change

- **Nothing was made for relationships that already exist.** A sponsor already being worked gets its approach with the next call, email or meeting note, for whoever writes it. If the wrong rep gets there first, Hand over fixes it.
- **A note by someone who is not a member opens no approach.** The account that can open a charity without belonging to it logs notes as before.
- **The Ledger shows a chip only where there is something to say.** A sponsor nobody has ever approached shows no "Nobody" chip, so the list does not fill with them. The "Nobody's" filter still finds them.
- **An approach follows its sponsor's EIN.** If a sponsor added by hand gets its EIN later, the open approach takes it and the lock starts to reach across charities.
- **An "Other" note is treated like a research note.** It opens no approach.
- **A receipt for a recorded gift is not an approach.**
- **How a locked-in rep is warned.** The strip on the sponsor's page says it. Call asks "You are locked in with this sponsor for (charity). Call anyway?" before it dials or rings, on the sponsor's page and on a Calendar row. The note form (with Call, Email or Meeting picked), the email composer and "Help donor send" each show one line. Adding a follow-up carries no warning of its own.
- **What a locked-in rep logs under the second charity moves nothing.** The owner's answer. The note saves under their name, the lock stays with the first charity, and the sponsor stays open for a teammate in the second charity.
- **A rep with no name on their profile** is named to another charity by the part of their email address before the @, the way a teammate is named inside a charity. No email address crosses.
- **Who can see the names.** Any member, for any sponsor they can look up, including a Search result their charity does not keep yet. The window function answers for any EIN it is asked about, as it did before.
- **Names show only where "another charity" showed.** A rep who holds the sponsor, or whose teammate does, is not also told who is approaching for other charities.
- **Ten names at most** for one sponsor, oldest approach first.

### Known gaps

- **A tab opened before 2026-12-07's merges keeps the old screens** until it is reloaded, and the installed app until it next updates. Old screens still switch Call and Email off for a locked-in rep.
- **A rep can hold the same real sponsor for two charities in one narrow case:** both sponsor rows had no EIN when the approaches opened. When the EINs arrive, the second approach keeps no EIN rather than break the rule. The admin's list shows both.
- **The mock-up beside this card shows the first design:** a block, and "another charity" with nobody named.

## The ask

Typed by the owner on 2026-12-06:

> I would like to work through what might need to happen if someone is approaching a DAF fund as one charity and until that person has been rejected we need to signal that others could contact them with other charities but that person needs to be listed as locked in for that charity

Asked whether the lock should go stale after a quiet stretch, the owner answered:

> the lock should not automatically release for example we may have someone who us managing their relationship with the charity in a multi year campaign

A note on words. The owner's "DAF fund" is what the app calls a sponsor (the `customers` table). The owner's second "charity", the one the relationship is managed with, is the sponsor too. This card keeps "charity" for the organization a rep works for.

## The reading, confirmed by the owner

- **The rep is the one locked.** A rep who starts approaching a sponsor for Charity A is tied to Charity A at that sponsor until A's approach is closed. Since 2026-12-07 the rep is warned under Charity B and not stopped.
- **The sponsor stays open to everyone else.** Another rep can approach it for another charity, and sees that an approach is already under way, for which charity and by whom.
- **A decline releases the lock.** Nothing else does by itself. No timer, no quiet-period rule.

## What exists today

Read in the code on 2026-12-06.

- **Each charity has its own list of sponsors.** A sponsor is a `customers` row with a `charity_id`. The same real sponsor is a separate row in each charity that keeps it, and the rows share an `ein` when they came from Search.
- **A charity's rows are closed to every other charity.** The database lets a member read only their own charity's sponsors, notes, people and follow-ups. Nothing today tells Charity B that Charity A is talking to a sponsor.
- **A rep can belong to more than one charity** (`charity_members`, `useMyCharities`), and switches between them in the top bar.
- **Nothing ties a sponsor to a rep.** Card #4 gave a follow-up an owner and parked "an owner on the sponsor" as its question 3. This card is that idea, taken across charities.
- **Nothing records a decline.** A rep can set fit to "not a fit" or archive a sponsor. Neither means "we asked and they said no".

## The design

The mock-up is [mock-up.html](mock-up.html): one made-up sponsor as four different people see it, and the Ledger. It shows the first design. What follows is the design as the owner's answers of 2026-12-07 left it.

### An approach

One record: a sponsor, a charity, a rep, the day it opened, and how it ended if it has.

- It **opens by itself** with the rep's first call, email or meeting note on a sponsor nobody in that charity is approaching. Nobody has to remember a button. A research note does not open one.
- It is **open until someone closes it**. There are three ways:
  - **They declined.** The rep, or an admin, records it, with a line of why if they like.
  - **Withdraw.** The rep, or an admin, gives it up without a decline.
  - **Hand over.** The rep, or an admin, gives it to a teammate. The old one closes and a new one opens for the teammate, so the history shows both.
- A **gift does not close it.** The relationship goes on.
- **Time does not close it.** An approach two years old with no contact in six months is still that rep's.
- A closed approach stays in the sponsor's history. After a decline, the sponsor can be approached again, by anyone, later.

### The two rules

The database holds both, so two phones cannot break them at once.

1. **One open approach per sponsor per charity.** Two reps never approach the same sponsor for the same charity.
2. **One open approach per sponsor per rep.** A rep is tied to one charity at a sponsor. This is the lock the owner asked for. It decides what the record says, not what the rep may do: a rep who logs a call under a second charity is warned, the call saves, and no second approach opens.

Rule 2 needs the sponsor to be recognised across charities, which is by EIN. A sponsor added by hand with no EIN gets rule 1 and not rule 2.

### What each person sees

On the sponsor's Contact page, above the note form, and as a chip on its Ledger row.

| Who is looking | What they see | What they can do |
|---|---|---|
| The rep who holds it | "Account man: you, for this charity", since when, last contact | Everything, plus They declined, Withdraw, Hand over |
| A teammate in the same charity | "Account man: a teammate's name" | Read everything. Log a note, with a notice (question 2) |
| The same rep, under another of their charities | "You are locked in here for the other charity", and a warning | Everything, warned (question 1). What they log saves and does not move the lock |
| Another rep, another charity | "Being approached for (charity) by (rep). You can still approach for yours." | Everything. Their first spoken note locks them in for their charity |

The last row is the signal the owner asked for. It names the charity and the rep and nothing more: not a date, not a note (question 3).

### The Ledger

A chip on each row: Yours, a teammate's name, Locked where the rep holds it for another of their charities, "Open to you" where only another charity is approaching (with the rep and the charity beside it), or Nobody. A filter, "Account man": Me, A teammate, Nobody.

### For an admin

A list of the charity's open approaches with the rep and the last contact, oldest contact first. It is where an admin sees a lock held by someone who has left, and hands it over. It nags nobody and releases nothing (question 4).

### What this does not do

- **Release a lock by itself.** The owner's rule.
- **Show one charity's notes, people or follow-ups to another.** Only "an approach is open, for this charity, by this rep" crosses the line between charities.
- **Stop a rep.** A rep locked in for one charity is warned under another and can still call, email, log and follow up.
- **Stop another charity's approach.** A sponsor can be approached for several charities at once, by different reps.
- **Change who owns a follow-up.** Card #4's rules stand: a follow-up belongs to whoever made it.

## Questions for the owner

Answered by the owner, one by one, on 2026-12-07. Two answers changed what was built; pull request 70 is that change, merged and switched on the same day.

1. **Block the locked rep, or only warn?** Recommended: block. **The owner's answer: only warn.**
   - *Was built:* a block, on the screen, in the database and in the functions.
   - *Built now (pull request 70):* a warning. Under their other charity the rep sees "You are locked in here for (charity)" and why it matters. Call asks first. The note form, the email composer and "Help donor send" each say it in a line. Everything saves and sends.
   - *Asked next: what does the record show when the rep goes ahead?* **The owner's answer: the note saves and the lock stays put.** The rep stays listed as locked in for the first charity only, and the sponsor stays open for a teammate in the second charity. A rep still holds one charity per sponsor.
2. **Can a teammate in the same charity still log a call?** Recommended: yes, with a notice that it is someone else's. **The owner's answer: yes, as built.**
   - *Built:* the strip says "Account man: (name), for (charity)" and "Talk to (name) before you contact (sponsor)". The note saves, with the line "Saved under your name. (Name) stays the account man." under the form. Only the holder and an admin get They declined, Withdraw and Hand over.
3. **What does another charity see?** Recommended: "another charity", with no charity or rep named. **The owner's answer: name the charity and the rep.**
   - *Was built:* "Being approached for another charity", and a function that answered yes or no.
   - *Built now (pull request 70):* "Being approached for (charity) by (rep). You can still approach (sponsor) for (your charity)." on the sponsor's page, "(rep) for (charity)" beside the "Open to you" chip in the Ledger, and the sentence on Search rows. The one function that looks across charities, `approach_signals`, now also answers with each such approach's charity name and rep name. Still no id, no date, no note and no email address.
4. **A lock held by a rep who has left or gone quiet?** Recommended: it stays, and shows in the admin's list for an admin to hand over. No reminder is sent to anyone. **The owner's answer: as built.**
   - *Built:* it stays. Admin, the charity, **Open approaches** lists every open one with the longest-quiet first and a Hand over button on each row. A holder who is no longer a member shows as "a former teammate" with a red "No longer on the team" mark. Nothing reads the clock, and nothing is sent to anyone.
5. **Does it start by itself?** Recommended: yes, on the first call, email or meeting note. **The owner's answer: by itself, as built.**
   - *Built:* yes, by a trigger on the note, so it does not matter which screen wrote it: the note form, the Call button (which logs "Initiated call"), the email composer, or payment instructions sent from Donation. There is no "Start an approach" button. A note by someone who is not a listed member of the charity opens nothing, and nor does one by a rep already locked in at that sponsor for another charity.

Decided by the owner: the rep is the one locked; the lock never releases by itself; and the five answers above.

Decided in the design without asking, and easy to change: a gift does not close an approach; a research note does not open one; a declined sponsor can be approached again; the holder and any admin can close or hand over.

## Where it plugs in

- **Database.** One new table, `approaches`: the sponsor row, its EIN, the charity, the rep, opened and closed days, and the outcome. Two unique rules over the open ones: one per sponsor row, and one per EIN per rep. Members read their own charity's approaches. Applied through the SQL editor with the owner's OK, like every migration here. A second migration, `20261207200000_approaches_warn_and_names.sql`, takes the refusals out and adds the names.
- **The window between charities.** `approach_signals` takes EINs and answers for each: whether the person asking holds an open approach there and for which of their charities, and who else has one open, by charity name and rep name. It answers nothing else. This is the only place one charity learns anything about another, so it gets read twice before it is applied.
- **Opening one.** Where a note is saved: `useCreateNote` in `src/state/notes.ts`, or a trigger on `notes` so the two cannot disagree.
- **Warning.** `src/routes/contact/ApproachStrip.tsx`, `src/components/CallButton.tsx`, `src/routes/contact/NoteForm.tsx`, `src/routes/contact/EmailComposer.tsx` and `src/routes/contact/DonationModal.tsx`. Nothing in the database or the functions refuses.
- **Showing it.** A strip on `src/routes/Contact.tsx`, a chip and a filter in `src/routes/Ledger.tsx`, and the result rows in Search, where a rep first meets a sponsor.
- **Admin.** A list on the Admin page.
- **Types.** `src/lib/database.types.ts`, edited by hand like the rest of that file.

As with card #4, each screen hides its new parts until the table exists, so a pull request can merge before the migration is applied.

## The plan

All three steps shipped together in pull request 31. A fourth, the two changed answers, shipped as pull request 70.

1. **The lock inside one charity (M).** The table. An approach opens on the first spoken note. The strip on the Contact page with They declined, Withdraw and Hand over. The chip and filter on the Ledger. The history on the sponsor. Useful by itself: it is the sponsor owner card #4 parked.
2. **Across charities (M).** The window function. The block for the same rep under another charity. The "being approached for another charity" notice. Search rows.
3. **The admin's list (S).** Open approaches by last contact, with Hand over.
4. **The two changed answers (M).** The block becomes a warning. The notice names the charity and the rep.

## How to verify

There is no test database and no test framework; everything is production. As with card #4: `npm run build`, each screen clicked through at phone width against an in-memory stand-in with made-up records, then the live site with a member signed in.

### Before the live check

- **Pull request 70 is live in all three parts,** checked on 2026-12-07: the site, the migration and the three functions. "Where it stands" has what was read back.
- **Two people, each a member of the same two charities.** Call the charities First and Second, and the people A and B. Each must be listed under Members in both. An account that can open any charity without belonging to it will not do: its notes open no approach.
- **The simplest way to make someone a member of a second charity.** As an admin: Admin, the second charity, Members, **Invite a new member**. Type the email address the person already signs in with, leave the role as Rep, and press Send invite. Because the account already exists, the person is added at once, with nothing to accept, and the charity appears in the switcher in their top bar the next time the app loads. The screen still shows a code; it is not needed. A line for them can stay under Pending invitations until they next sign in. To undo it afterwards: Members, the person, Deactivate, or Remove, which only a super admin is offered. Nobody is offered either on their own row, so an account added to a charity for this check needs another admin to take it out again.
- **A sponsor both charities keep, matched by EIN.** Add the same sponsor from Search under First, then switch charity and add it again under Second. A sponsor typed in by hand has no EIN and is not recognised across charities. A sponsor added only for this check can be removed afterwards with everything the check wrote: Archive & leave note in each charity, then **Delete permanently**, which only a super admin is offered. That deletes its notes, follow-ups and approaches too.
- **Nothing here needs a real phone call or a sent email.** Under Log a note, pick Call, type a few words and press Save note. Where a step opens the email composer or "Help donor send", read the line and close it.

### On the live site

1. **A, under First.** Open the sponsor and save a call note. A strip appears: "Account man: you, for First", since today. The Ledger row says Yours, with "Account man since" today, and Admin, First, Open approaches lists it.
2. **A, under Second.** Switch charity and open the same sponsor. The strip says "You are locked in here for First" and that the sponsor would hear two asks. Nothing is switched off.
   - Call asks "You are locked in with this sponsor for First. Call anyway?". Answer Cancel: nothing is dialled and no note is written.
   - Email opens the composer, which says the email still goes and the lock stays with First. Close it.
   - Under Donation, "Help donor send" can be picked and shows the same kind of line. Close it.
   - With Call picked, the note form says "This still saves, and the lock stays with First". Save a call note. It shows in History. The strip still says "You are locked in here for First", the Ledger row says Locked, and Admin, Second, Open approaches does not list the sponsor.
   - A follow-up can be added. Add one.
   - "Open it in First" goes back to the sponsor under First.
3. **B, under First.** Open the sponsor. The strip says "Account man: A, for First" and to talk to A first. Do this before step 4: once B is locked in for Second, B sees "You are locked in here for Second" on this page instead.
4. **B, under Second.** Open the sponsor. The strip says "Being approached for First by A", with A's name. The Ledger row says "Open to you" with "A for First" beside it, and the sponsor's row in Search says "Being approached for First by A". Save a call note. It saves, and the strip becomes "Account man: you, for Second".
5. **A, under First, presses They declined**, with a line of why. The "Account man" strip goes, and because B is now approaching for Second it is replaced by "Being approached for Second by B". "Approaches" on the page keeps A's line, with the reason. The Ledger row says Open to you. Admin, First, Open approaches no longer lists it.
6. **A, under Second, again.** A is no longer locked in for First. B holds the sponsor for Second, so the strip says "Account man: B, for Second", and with Call picked the note form says "Saved under your name. B stays the account man."
7. **Hand over.** B presses Hand over on the strip under Second and picks A. An admin of Second can do the same from Admin, Second, Open approaches. The strip and that list now name A, and "Approaches" shows B's as handed over.
8. **Leave a lock alone.** Nothing about it changes with time. There is nothing to wait for: no code reads the clock.
9. **Clear up.** Close the approach left open by step 7 (Withdraw). Archive the sponsor in each charity and Delete permanently. Take the test account out of both charities.

Gotchas already known:

- An account that can open a charity without being a member of it exists on the live site (found on 2026-12-06, card #4). Its call, email and meeting notes save and open no approach.
- Whoever is locked in elsewhere sees that first. A person who holds the sponsor for Second sees "You are locked in here for Second" under First, even when a teammate holds it there.
- A sponsor with no EIN cannot be matched across charities.
- The same sponsor can be in one charity's list twice if it was added by hand and again from Search. Rule 1 is per row, so check for doubles before leaning on it.
- A screen open since before the merge still shows the block. Reload it.
