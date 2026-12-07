---
name: "Locked in: a rep approaching a sponsor for one charity is tied to that charity there, and other reps are told the sponsor is still open to them"
number: 6
group: gated
status: asked 2026-12-06 by the owner · the reading and the "never releases by itself" rule confirmed by the owner the same day · designed with a mock-up · the owner looked at it and said to build it all · all three steps built the same day on the five recommended answers and merged as pull request 31 · the migration was applied through the SQL editor on 2026-12-06 with the owner signed in, and checked · the live site was looked at the same day, signed in, without changing a record · pull request 34 (card #7) made the email composer's send check the lock · read against the code again on 2026-12-07: one gap found and fixed in pull request 42, merged the same day on the owner's word · the two functions that pull request changed were deployed on 2026-12-07 on the owner's word · the five answers were not confirmed one by one
summary: >
  A rep can work for more than one charity, and the same donor-advised fund sponsor sits in each
  charity's own list. When a rep starts approaching a sponsor for one charity, that rep is locked in
  for that charity at that sponsor until the sponsor declines. Other reps can still approach the
  sponsor for other charities, and are told an approach is open. The lock never ends by itself: a
  relationship can be a campaign that runs for years.
next: The owner confirms or changes the five answers under "Questions for the owner". Then the owner and one other person, each a member of the same two charities, run the steps under "How to verify" on the live site. Then a session retires the card. "Pick up here" has all three.
size: L as a train of three (M · M · S)
blocker: Two people who are each a listed member of the same two charities. A call note is enough; nobody has to make a real call. When the live site was last looked at, on 2026-12-06, nobody had an approach yet: each relationship gets one with its next call, email or meeting note.
---

# Locked in (#6)

## Pick up here: what closes this card

Written 2026-12-07. Everything that can be built is built, merged and deployed: the code, the migration, the Donation fix (pull request 42) and its two functions. Three things are left, and the first two are the owner's.

1. **The owner confirms or changes the five answers** under "Questions for the owner". Each has a "Built" line saying what the site does today. "All five as built" is enough. A changed answer is new work, done before step 2.
2. **The owner and one other person run the live check** under "How to verify". Both must be listed members of the same two charities, with one sponsor added from Search under both. No real phone call is needed, only call notes. This is the only part nobody has seen on the live site. It leaves real notes and approaches on that sponsor; "Before the live check" says how to remove a sponsor added only for the check.
3. **A session retires the card,** once the owner says the check passed. One pull request: delete `to-dos/locked-in-approach/`, take card 6's row out of the table in `to-dos/README.md`, and add #6 to the "Retired" line there, with its pull requests (30, 31, 32, 42, 44, 55). Do not merge it without the owner's word.

A session cannot do steps 1 or 2: it cannot sign in, and the answers are the owner's. If the live check finds something wrong, fix it on a branch with a pull request, then run the affected step again.

Not this card's to do: pull request 43 (card #4) was merged after the two payment-instruction functions were deployed and changes them and `send-email`. None of the three has been redeployed since. That redeploy belongs to card #4; a deploy from `main` keeps the lock check.

## Where it stands

Built, merged and live on 2026-12-06.

- **Pull request 31** carries all three steps: the sponsor page, the blocks, the Ledger chip and filter, the line on Search results, and the admin's list.
- **The migration** `supabase/migrations/20261206180000_approaches.sql` is applied. It was read back afterwards: the table, its two rules, the three triggers and the three functions are there, and signed-out visitors can reach none of it.
- **Checked before it shipped.** The migration ran against a throwaway local database with made-up rows, as each kind of person, twice over. Every screen was clicked through at phone width against a stand-in with made-up records, including with the table missing.
- **Checked after.** A self-test on the real database saved a research note, a call note and a follow-up, saw the call open one approach for the right rep, and rolled all of it back. The live site shows the new filter and an empty admin list, and nothing else changed.
- **Not checked.** Nobody has logged a real call since. The first one is the first real approach.
- **Read again on 2026-12-07**, against `main` after pull request 38. `npm ci` and `npm run build` pass. The migration file, the screens and the admin's list match this card. Pull request 34 (card #7, the materials library) rewrote the email composer and `send-email`: the send still writes its email note as the rep, so it still opens an approach, and the function now refuses a rep who is locked in elsewhere before the email goes. A session cannot sign in, so nothing on the live site was looked at this time.
- **One gap found in that read, fixed in pull request 42, merged on 2026-12-07 on the owner's word.** The Donation button's "Help donor send" still emailed the sponsor for a rep locked in elsewhere. The screen change went out with the merge, and the live site serves it. Its two functions, `send-payment-instructions` and `send-card-instructions`, were deployed the same day on the owner's word, as version 5 of each, from `main`. Each answers a browser's preflight from its own code, so it starts. Nothing past that was checked: a real request needs a signed-in member, and no instructions were sent. The lines added to them were not type-checked, because the machine had no Deno; they are a copy of the ones live in `send-email`. The only other thing the deploy carried was a helper in `_shared/supabase.ts` that `send-email` already runs with.

### Decided while building, and easy to change

- **Nothing was made for relationships that already exist.** A sponsor already being worked gets its approach with the next call, email or meeting note, for whoever writes it. If the wrong rep gets there first, Hand over fixes it.
- **A note by someone who is not a member opens no approach.** The account that can open a charity without belonging to it logs notes as before.
- **The Ledger shows a chip only where there is something to say.** A sponsor nobody has ever approached shows no "Nobody" chip, so the list does not fill with them. The "Nobody's" filter still finds them.
- **The Calendar blocks too.** Call and Email on a Calendar row are off for a rep locked in elsewhere.
- **An approach follows its sponsor's EIN.** If a sponsor added by hand gets its EIN later, the open approach takes it and the lock starts to reach across charities.
- **If the lock check itself fails, the note saves.** Only a lock that was found refuses a note. People use the site while it changes, so the check fails open.
- **An "Other" note is treated like a research note.** It opens no approach and is not blocked.
- **A receipt for a recorded gift is not an approach.** A rep locked in elsewhere can still record a gift that came in, and its receipt still goes.

### Known gaps

- **`stripe-connect` does not check the lock.** A charity with no card email template sends its card invoice through it, and Stripe emails the sponsor. "Help donor send" is off on the screen for a rep locked in elsewhere, which is the only way to reach it; the function itself would not refuse.
- **A phone number or email address shown as a link still opens the dialer or the mail app.** The Call and Email buttons are off for a rep locked in elsewhere, but the links in the sponsor's header, under People and in the company overview are plain links, and nothing is logged when one is tapped. Not changed.
- **A rep can hold the same real sponsor for two charities in one narrow case:** both sponsor rows had no EIN when the approaches opened. When the EINs arrive, the second approach keeps no EIN rather than break the rule. The admin's list shows both.
- **The top bar does not follow a switch of charity until a screen is reopened.** "Open it in the other charity" reloads the page for that reason. It was like this before this card.

## The ask

Typed by the owner on 2026-12-06:

> I would like to work through what might need to happen if someone is approaching a DAF fund as one charity and until that person has been rejected we need to signal that others could contact them with other charities but that person needs to be listed as locked in for that charity

Asked whether the lock should go stale after a quiet stretch, the owner answered:

> the lock should not automatically release for example we may have someone who us managing their relationship with the charity in a multi year campaign

A note on words. The owner's "DAF fund" is what the app calls a sponsor (the `customers` table). The owner's second "charity", the one the relationship is managed with, is the sponsor too. This card keeps "charity" for the organization a rep works for.

## The reading, confirmed by the owner

- **The rep is the one locked.** A rep who starts approaching a sponsor for Charity A does not approach the same sponsor for Charity B until A's approach is closed.
- **The sponsor stays open to everyone else.** Another rep can approach it for another charity, and sees that an approach is already under way.
- **A decline releases the lock.** Nothing else does by itself. No timer, no quiet-period rule.

## What exists today

Read in the code on 2026-12-06.

- **Each charity has its own list of sponsors.** A sponsor is a `customers` row with a `charity_id`. The same real sponsor is a separate row in each charity that keeps it, and the rows share an `ein` when they came from Search.
- **A charity's rows are closed to every other charity.** The database lets a member read only their own charity's sponsors, notes, people and follow-ups. Nothing today tells Charity B that Charity A is talking to a sponsor.
- **A rep can belong to more than one charity** (`charity_members`, `useMyCharities`), and switches between them in the top bar.
- **Nothing ties a sponsor to a rep.** Card #4 gave a follow-up an owner and parked "an owner on the sponsor" as its question 3. This card is that idea, taken across charities.
- **Nothing records a decline.** A rep can set fit to "not a fit" or archive a sponsor. Neither means "we asked and they said no".

## The design

The mock-up is [mock-up.html](mock-up.html): one made-up sponsor as four different people see it, and the Ledger.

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
2. **One open approach per sponsor per rep.** A rep is tied to one charity at a sponsor. This is the lock the owner asked for.

Rule 2 needs the sponsor to be recognised across charities, which is by EIN. A sponsor added by hand with no EIN gets rule 1 and not rule 2.

### What each person sees

On the sponsor's Contact page, above the note form, and as a chip on its Ledger row.

| Who is looking | What they see | What they can do |
|---|---|---|
| The rep who holds it | "Locked in: you, for this charity", since when, last contact | Everything, plus They declined, Withdraw, Hand over |
| A teammate in the same charity | "Locked in: a teammate's name" | Read everything. Log a note, with a notice (question 2) |
| The same rep, under another of their charities | "You are locked in here for the other charity" | Research notes only. No call, email or meeting, no follow-up |
| Another rep, another charity | "Being approached for another charity. You can still approach for yours." | Everything. Their first spoken note locks them in for their charity |

The last row is the signal the owner asked for. It says an approach is open and nothing more: not which charity, not which rep, not a note (question 3).

### The Ledger

A chip on each row: Yours, a teammate's name, "Open to you" where only another charity is approaching, or Nobody. A filter: Locked in: mine, A teammate's, Nobody's.

### For an admin

A list of the charity's open approaches with the rep and the last contact, oldest contact first. It is where an admin sees a lock held by someone who has left, and hands it over. It nags nobody and releases nothing (question 4).

### What this does not do

- **Release a lock by itself.** The owner's rule.
- **Show one charity's notes, people or follow-ups to another.** Only "an approach is open" crosses the line between charities.
- **Stop another charity's approach.** A sponsor can be approached for several charities at once, by different reps.
- **Change who owns a follow-up.** Card #4's rules stand: a follow-up belongs to whoever made it.

## Questions for the owner

Each has a recommendation. The design above assumes the recommendation, and so does what was built. The owner said to build it all after looking at the mock-up, and did not answer these one by one. Each can still be changed.

1. **Block the locked rep, or only warn?** Recommended: block. Under their other charity the rep cannot save a call, email or meeting note or make a follow-up on that sponsor. A warning would be ignored on a busy day, and the point is that the sponsor hears one ask from one person.
   - *Built:* a block, on the screen and in the database. Call and Email are off on the sponsor's page and on Calendar rows, the note form will not save a call, email or meeting, and the ways to add a follow-up are gone. The database refuses the same note or follow-up with "You are locked in with this sponsor for (the charity). Close that approach first." Research and Other notes still save. The strip offers "Open it in (the other charity)".
2. **Can a teammate in the same charity still log a call?** Recommended: yes, with a notice that it is someone else's. Reps cover for each other, and a block would stop a returned phone call being written down.
   - *Built:* yes. The strip says "Locked in: (name), for (charity)" and "Talk to (name) before you contact (sponsor)". The note saves, with the line "Saved under your name. The lock stays (name)'s." under the form. Only the holder and an admin get They declined, Withdraw and Hand over.
3. **What does another charity see?** Recommended: "another charity", with no charity or rep named. Naming them tells one charity who another is courting.
   - *Built:* "Being approached for another charity. You can still approach (sponsor) for (your charity)." on the sponsor's page, an "Open to you" chip in the Ledger and a line on Search rows. The one function that looks across charities, `approach_signals`, answers yes or no and nothing else: no charity, no rep, no date, no note. The only charity it ever names is one the person asking belongs to, when they hold the lock there themselves.
4. **A lock held by a rep who has left or gone quiet?** Recommended: it stays, and shows in the admin's list for an admin to hand over. No reminder is sent to anyone.
   - *Built:* it stays. Admin, the charity, **Open approaches** lists every open one with the longest-quiet first and a Hand over button on each row. A holder who is no longer a member shows as "a former teammate" with a red "No longer on the team" mark. Nothing reads the clock, and nothing is sent to anyone.
5. **Does it start by itself?** Recommended: yes, on the first call, email or meeting note. The other choice is a "Start an approach" button, which reps will forget.
   - *Built:* yes, by a trigger on the note, so it does not matter which screen wrote it: the note form, the Call button (which logs "Initiated call"), the email composer, or payment instructions sent from Donation. There is no "Start an approach" button. A note by someone who is not a listed member of the charity opens nothing.

Decided by the owner: the rep is the one locked; the lock never releases by itself.

Decided in the design without asking, and easy to change: a gift does not close an approach; a research note neither opens one nor is blocked; a declined sponsor can be approached again; the holder and any admin can close or hand over.

## Where it plugs in

- **Database.** One new table, `approaches`: the sponsor row, its EIN, the charity, the rep, opened and closed days, and the outcome. Two unique rules over the open ones: one per sponsor row, and one per EIN per rep. Members read their own charity's approaches. Applied through the SQL editor with the owner's OK, like every migration here.
- **The window between charities.** A function that takes EINs and answers two things for each: whether the person asking holds an open approach there and for which of their charities, and whether any other charity has one open. It answers nothing else. This is the only place one charity learns anything about another, so it gets read twice before it is applied.
- **Opening one.** Where a note is saved: `useCreateNote` in `src/state/notes.ts`, or a trigger on `notes` so the two cannot disagree.
- **Blocking.** `src/routes/contact/NoteForm.tsx`, the follow-up form in `src/components/FollowUpParts.tsx`, and the same check in the database so the block does not rest on the screen.
- **Showing it.** A strip on `src/routes/Contact.tsx`, a chip and a filter in `src/routes/Ledger.tsx`, and the result rows in Search, where a rep first meets a sponsor.
- **Admin.** A list on the Admin page.
- **Types.** `src/lib/database.types.ts`, edited by hand like the rest of that file.

As with card #4, each screen hides its new parts until the table exists, so a pull request can merge before the migration is applied.

## The plan

All three steps shipped together in pull request 31.

1. **The lock inside one charity (M).** The table. An approach opens on the first spoken note. The strip on the Contact page with They declined, Withdraw and Hand over. The chip and filter on the Ledger. The history on the sponsor. Useful by itself: it is the sponsor owner card #4 parked.
2. **Across charities (M).** The window function. The block for the same rep under another charity. The "being approached for another charity" notice. Search rows.
3. **The admin's list (S).** Open approaches by last contact, with Hand over.

## How to verify

There is no test database and no test framework; everything is production. As with card #4: `npm run build`, each screen clicked through at phone width against an in-memory stand-in with made-up records, then the live site with a member signed in.

### Before the live check

- **Two people, each a member of the same two charities.** Call the charities First and Second, and the people A and B. Each must be listed under Members in both. An account that can open any charity without belonging to it will not do: its notes open no approach.
- **The simplest way to make someone a member of a second charity.** As an admin: Admin, the second charity, Members, **Invite a new member**. Type the email address the person already signs in with, leave the role as Rep, and press Send invite. Because the account already exists, the person is added at once, with nothing to accept, and the charity appears in the switcher in their top bar the next time the app loads. The screen still shows a code; it is not needed. A line for them can stay under Pending invitations until they next sign in. To undo it afterwards: Members, the person, Deactivate, or Remove, which only a super admin is offered. Nobody is offered either on their own row, so an account added to a charity for this check needs another admin to take it out again.
- **A sponsor both charities keep, matched by EIN.** Add the same sponsor from Search under First, then switch charity and add it again under Second. A sponsor typed in by hand has no EIN and is not recognised across charities. A sponsor added only for this check can be removed afterwards with everything the check wrote: Archive & leave note in each charity, then **Delete permanently**, which only a super admin is offered. That deletes its notes, follow-ups and approaches too.
- **Nothing here needs a real phone call.** Under Log a note, pick Call, type a few words and press Save note.

### On the live site

1. **A, under First.** Open the sponsor and save a call note. A strip appears: "Locked in: you, for First", since today. The Ledger row says Yours, and Admin, First, Open approaches lists it.
2. **A, under Second.** Switch charity and open the same sponsor. The strip says "You are locked in here for First". Call and Email are off. With Call picked, Save note stays off; a Research note saves. There is no way to add a follow-up. Under Donation, "Help donor send" is off. "Open it in First" goes back to the sponsor under First.
3. **B, under First.** Open the sponsor. The strip says "Locked in: A, for First" and to talk to A first. Do this before step 4: once B is locked in for Second, B sees "You are locked in here for Second" on this page instead.
4. **B, under Second.** Open the sponsor. The strip says "Being approached for another charity" and names nobody. Save a call note. It saves, and the strip becomes "Locked in: you, for Second".
5. **A, under First, presses They declined**, with a line of why. The "Locked in" strip goes, and because B is now approaching for Second it is replaced by "Being approached for another charity". "Approaches" on the page keeps A's line, with the reason. The Ledger row says Open to you. Admin, First, Open approaches no longer lists it.
6. **A, under Second, again.** A is no longer locked in for First, so Call and Email are back. B holds the sponsor for Second, so the strip says "Locked in: B, for Second", and with Call picked the note form says "Saved under your name. The lock stays B's."
7. **Hand over.** B presses Hand over on the strip under Second and picks A. An admin of Second can do the same from Admin, Second, Open approaches. The strip and that list now name A, and "Approaches" shows B's as handed over.
8. **Leave a lock alone.** Nothing about it changes with time. There is nothing to wait for: no code reads the clock.

Gotchas already known:

- An account that can open a charity without being a member of it exists on the live site (found on 2026-12-06, card #4). Its call, email and meeting notes save and open no approach. If that account also holds an approach somewhere as a listed member, it is still blocked like anyone else.
- Whoever is locked in elsewhere sees that first. A person who holds the sponsor for Second sees "You are locked in here for Second" under First, even when a teammate holds it there.
- A sponsor with no EIN cannot be matched across charities.
- The same sponsor can be in one charity's list twice if it was added by hand and again from Search. Rule 1 is per row, so check for doubles before leaning on it.
