---
name: "Onboard the first rep: delete the test entries, let her in, and where every card stopped"
number: 5
group: gated
status: asked 2026-12-06 by the owner · on 2026-12-07 the owner chose card #8's standard-set button over adding the held entries by hand · the card-9 session had pressed it that day with the owner signed in, so fourteen FAQ answers, nine script steps and the "After a call" email are live and name the charity's facts · read back on the live site by this card's session the same day · three test entries are still there · the rep is not let in yet
summary: >
  The charity has hired its first rep, who will work through the sponsor list. On 2026-12-06 the
  FAQ, the call script and the email templates on the live site were close to empty. They are now
  filled, from card #8's standard set and the facts card #9 confirmed. This card holds what is
  left before she starts, all of it the owner's, and it is the pick-up point for the next session:
  it lists every open card and where each stopped.
next: The owner deletes the three test entries, lets the rep in as a Rep and tells her where in the list to start. She signs in, saves a signature and picks her queue order, and the owner says what she saw in this card's thread and in card #1's. Then this card is retired and its table moves to the README.
size: M
blocker: The owner's own steps on the live site, and the rep's first sign-in.
---

# Onboard the first rep (#5)

## Pick up here

### Where every card stopped on 2026-12-07

The sessions of 2026-12-07 were wound down that evening and archived. Nothing is half-built: every branch with work on it is merged or in one open pull request. This list is newer than the ordered list under it; where they differ, this one is right.

| Card | Left to do | Who |
|---|---|---|
| #8 charity facts | All five steps are merged and hidden, and `send-email` is confirmed to carry step 5. Run its two migrations in the SQL editor (card #10), put the first charity's facts into the form (card #9), then walk its "How to verify" with the owner signed in. | Owner, then a session |
| #5 this card | The FAQ, the script and the email are done, from card #8's button. Left: delete the three test entries, let the rep in and tell her where to start; she signs in, saves a signature and picks her queue order. Then retire this card. | Owner, then the rep |
| #1 tutorial | Part 1 of its phone check passed on 2026-12-07, in the iPhone simulator against the live site, in Safari and in the installed app. Only part 2 is left: the rep's first sign-in. Then delete the card. | The rep, with the owner reporting what she saw |
| #4 relationships | Eight of ten steps passed in the simulator, as an account that is not a member. Left: Mine and "Me" as a member, the hand-over to a teammate, one email sent, the 8am push, and the owner's word on seven answers. The made-up sponsors from that run are deleted. | Owner signs in as a member; a session walks it |
| #6 locked in | The owner answered the five on 2026-12-07 and changed two: warn instead of block, and name the charity and the rep. Both are merged as pull request 70 and switched on: the migration is run and the three functions are deployed. What is left is the live check, which needs a test account in the same two charities as the owner's: the owner gives its email address and types both sign-ins. | Owner, then a session |
| #7 calls and texts | Step 1 is merged and not switched on: migration, two Twilio secrets, two functions, a number, a phone proved, one real call. Twilio's compliance profile first. Step 4, the meeting link, is merged as pull request 65 and not switched on: it waits on one migration in the SQL editor. Steps 2 and 5 are not built. | Owner at Twilio; then a session |
| #2 research backfill | Find the answered website pass or answer it again; see that card's "Where this stopped". Nothing is loaded. | Owner's choice first |

Three things that are easy to lose:

- **Test data on the live site.** Three test entries in the FAQ and call script (this card). Only the owner can delete them through the app. Card #4's two made-up sponsors were deleted on 2026-12-07.
- **Phone checks are done in the iPhone simulator.** The rule, and what the simulator cannot stand in for, is in the to-dos README. The owner signs in inside the simulator each time; a session never types a password.
- **A session could not merge to `main` that evening.** The app refused it. The owner merges, or says so plainly at the start of the next session.

### The order, as written earlier

This is where the sessions of 2026-12-06 stopped. Everything both sessions built is on `main`: the second session's work is pull requests 19, 20 and 21, merged on the owner's word. Take the work in this order.

A session early on 2026-12-07 worked on card #2 only, and changed nothing on the live site or in the database. Later that day the repo was cloned fresh onto another Mac and each open card was given a session of its own. This card's session checked the list below against `main` as of pull request 38, the merged pull requests and the code: each line matched its card's own front matter, and no pull request was open. If a card has moved since, its own front matter is the one to believe. The owner's moves, shortest first: delete the three test entries and supply the facts on this card; say whether to load card #2's suggestions, a small batch first; finish Twilio's compliance profile for card #7.

1. **This card.** The FAQ and the email are done. Have the owner delete the test entries and let the rep in.
2. **Card #1, the tutorial.** The new rep is the "person the app has never let in" that card is waiting for. Her first sign-in is its last check; the phone half of that card is done in the iPhone simulator, by the owner's word on 2026-12-07. After it, delete card #1.
3. **Card #4, relationships and my calendar.** Step 1 is merged and checked live. Steps 2 to 5 are merged, built on the recommended answers. The migration is applied and `cron-digest` is deployed. What is left is the part of the card's live check that changes a record, done by a member. The card's "Built on 2026-12-06" says what was assumed.
4. **Card #2, research backfill.** The website pass was run again from the start on 2026-12-07, on a second Mac, and every active sponsor is answered, checked and collected. Nothing from it is loaded: the owner reads the dry-run counts and the reviewer notes, then says whether to load, a small batch first. Its working files are only on the Mac that ran that pass. It also carries the three fit-suggestion checks and the database read passed on from card #3, which was retired. The loader now holds back a fit suggestion for a sponsor a rep has judged.
5. **Card #6, locked in.** Built, merged as pull request 31 and live since 2026-12-06, with its migration applied. Nobody has an approach yet: each relationship gets one with its next call, email or meeting note. It waits on a rep who belongs to two charities to run its live check.
6. **Card #7, calls, texts and meetings from the app.** Designed with a mock-up on 2026-12-06. The owner chose Twilio. Step 3, the materials library, is live since 2026-12-06 (pull request 34, migration applied, `send-email` and `check-link` deployed). Nobody has added a material or sent one yet. For the phone steps, the owner opened the Twilio account on 2026-12-06 and no number is bought yet. That card has its own "Pick up here", which says how far the account got and what to do next.

One thing for the owner that is not a card: the Calendar now shows one real follow-up under Overdue, 174 days late, on a sponsor noted as a warm lead. It was hidden until pull request 18. Since the migration it belongs to the charity's admin and shows under Mine for them.

## The ask

Typed by the owner on 2026-12-06:

> great news! I just hired my first salesmen [...] and she is going to work through the list, what do you think we need to do to onboard her? do we do a good enough job offing FAQ about the charities she is speaking about?

The rep's name and email are left out of this card on purpose; the repo is public. The owner has them.

## What was found

On the live site on 2026-12-06, signed in as a charity admin:

- **FAQ** (the FAQ button on a sponsor's Contact page): one real entry, named "contact-us-drop", holding the charity's pitch paragraph pasted twice, and one test entry.
- **Call script** (the button beside it): one test line. The script is a checklist ticked per sponsor, not text to read out.
- **Email templates** (Admin, the charity, Email templates): none, so Email opens a blank message.
- **The list**: 1,078 active sponsors, 1,057 never contacted. The three records opened were 40 to 50% complete, and the one opened on the Contact page had no person, so Call and Email were off. How many are like that was not counted.
- **Fit**: no sponsor judged yet.

The FAQ is about the charity: what a sponsor asks the rep. What the rep knows about the sponsor she is calling is on the Contact page itself.

## What was done

Added on the live site through the app on 2026-12-06, as the owner, and read back after a reload:

- **Six FAQ entries**: what the charity does; how much of a donation reaches people; what we are asking for; "our donors decide where grants go"; how did you get this number; please do not call us again.
- **Nine call script steps**: read the record; ask for the right person; add them under People; say what we do; ask where their funds can go; ask how donors find charities; ask what they need on file; set Fit; log a note with a follow-up. They sit after the old test line.

## The decision: card #8's button, not by hand

Eight more FAQ entries and one email were drafted on 2026-12-06 and held, because each needed a fact only the owner had. On 2026-12-07 this card's session put the choice to the owner: add them by hand as drafted, or from card #8's "Standard FAQ, script and email" button, whose wording names a fact instead of repeating it. The owner's answer: "Use the button".

Why the button:

- **No fact is asked for twice.** Card #9 confirmed the charity's facts with the owner and typed them into card #8's Charity facts form. The button's entries read them from there.
- **An empty fact cannot be read out or sent.** The FAQ marks it "not filled in yet", and an email with a gap will not send.
- **The next charity gets the same set from one press.**

Rejected: adding the held entries by hand. The facts would sit inside the wording, once per entry, and be typed again for each charity. The first draft's file was never on this Mac, and it is no longer needed.

By the time the owner answered, the card-9 session had pressed the button on this charity, with the owner signed in and on the owner's word (card #9, retired in pull request 82). So this card's session added nothing. It read the result on the live site instead.

## What is live, read on 2026-12-07

Read by this card's session after a reload, signed in as the owner, on a sponsor's Contact page of the first charity (card #9's "family-assistance charity"). No value is copied here.

- **FAQ: sixteen entries.** From the top: the eight that were held (who we serve, an example, 501(c)(3) and EIN, how big, who runs it, what we need for a grant, tax receipt, reporting back), then the six from 2026-12-06, then the two test entries.
- **Two answers show "needs a fact":** the example, because no story is saved, and "How big are you?", because people helped is not saved. The owner left both empty on purpose. Each tells the rep to say she will send it today and to log a follow-up.
- **"Who runs the organization?" names nobody.** The owner's answer to card #9 was that a sponsor usually speaks to another rep next, so the answer says a colleague will follow up.
- **The 99% question is settled.** Card #9 put it to the owner against the filing. The charity is a private foundation and files a Form 990-PF, so the two live answers, one script step and the email now give the filing's own figure "per our most recent Form 990-PF", and the 501(c)(3) answer says what kind of foundation it is. The app's email footer no longer claims a Form 990 check (pull request 76).
- **The tax-receipt answer is the owner's, not this card's draft.** The draft said no receipt. The owner's answer is that a written receipt goes out for every gift.
- **Call script: ten lines.** The old test line, then the nine steps from 2026-12-06. The standard nine were not added on top, because the charity already had its own.
- **Email templates: one, "After a call".** Opened in the composer on a sponsor and not sent. The legal name, EIN, grant address, filing link and what-we-do sentence are filled in. Two markers are left and Send is off until they are typed over: the person's first name, because that sponsor's person has no name, and the signature, because the signed-in person has not saved one.
- **Charity facts form: 12 of 16 filled.** Empty: a story, people helped, and the name and title of who a sponsor speaks to next.
- **Donation instructions:** the check payee and mailing address are filled in and Check is on. The form reports ACH as taken.
- **Activity digests:** one recipient is already set, daily, for all charities.
- **The list:** 1,079 active sponsors, 1,057 never contacted. In the Ledger's Filters, the state TX gives 39 and the tag National gives 88.
- **Sign-in requests:** nobody is waiting.

Two things the card had wrong:

- **The queue order is the rep's own.** Settings saves it on the signed-in person (`profiles.contact_queue_sort`, "Last contacted - oldest first" until changed). The owner cannot pick it for her.
- **A signature is each rep's own too.** She saves hers under Settings, Email signature, before her first email, or types over the marker each time.

## Still to do before she starts

For the owner. A session walks each step and reads the result on screen; it cannot do them.

- **Delete three test entries.** In the FAQ, the last two: "contact-us-drop" and the one-word test entry under it. In the Call script, under Edit: the test line at the top. The app asks with the browser's own dialog, which a session's browser pane answers Cancel.
- **Let her in as a Rep.** Either Admin, the charity, Invite a new member; or she presses Continue with Google and the owner approves her under Admin, Sign-in requests.
- **Tell her where to start**, not all 1,079: a tag or a state in the Ledger's Filters. The filter is not saved for her; she turns it on herself.
- **Have her make that first sign-in**, on her phone or a computer, and watch the tutorial open by itself. That closes card #1. The owner reports what she saw in this card's thread and in card #1's.
- **Have her save a signature and pick her queue order** in Settings.
- **Check the digest's recipient** is an address the owner reads.

When those are done this card is retired. The table at the top then moves into the to-dos README, so it is not lost while other cards are open.

## Not cards yet

Seen along the way and not built. Each is small; make a card if the owner wants it.

- The FAQ and the call script open only from a sponsor's Contact page, and the tutorial never mentions them.
- The FAQ is one flat list, newest first, with no order or pinning.
- Any rep can edit or delete any FAQ entry or script step.

## Notes for the next session

Learned on 2026-12-06, and true of this repo in general:

- **The app cannot run against a backend locally.** There is no `.env.local` and no test database. `npm ci`, then `npm run build`, is the check before a merge; the live site is the check after.
- **`npm run build` rewrites `tsconfig.app.tsbuildinfo`**, which is tracked. Put it back with `git checkout -- tsconfig.app.tsbuildinfo` before committing.
- **A session cannot sign in.** The owner signs in to charitytooling.com in the session's browser; the session then works as the owner.
- **After a deploy, reload twice.** The first load can serve the old build.
- **The app asks its yes-or-no questions with the browser's own dialog** (deletes, and Clear on Fit when a scope or note would be lost). The desktop app's browser pane always answers Cancel, so a session cannot delete through the app.
- **Reading a row straight from the database with the owner's sign-in was refused** by the session's own permission check. What the page shows is what a session can verify; a database read needs the owner in the Supabase dashboard.
- **Opening a record on the Update or Contact page logs a visit** under the signed-in person, and it shows in the activity digest.
- **Migrations go through the SQL editor in the Supabase dashboard, with the owner's OK**, never `supabase db push`. The project is shared with CostTooling.
- **A merge to `main` deploys the live site.** Ask the owner before merging anything that changes `src/`.
- **The repo is public.** No real person's name, email or live record goes in a card, a commit or a pull request.
