---
name: "Onboard the first rep: finish the FAQ and the email, let her in, and where the 2026-12-06 session stopped"
number: 5
group: gated
status: asked 2026-12-06 by the owner · six FAQ entries and a nine-step call script are live · eight FAQ entries and one email template are held for facts only the owner has · the rep is not invited yet · three test entries are still on the live site · checked against the repo on 2026-12-07, and nothing in it has moved this card · the live site was not looked at that day · the held entries were written out again with blanks, because the first draft is on another Mac
summary: >
  The charity has hired its first rep, who will work through the sponsor list. On 2026-12-06 the
  FAQ, the call script and the email templates on the live site were close to empty. A starter set
  was drafted and the part with no blanks was added. This card holds what is left before she
  starts, and it is the pick-up point for the next session: it lists every open card in the order
  to take them.
next: The owner deletes the three test entries and picks a route for the ten facts under "What the owner is asked for": type them into card #8's Charity facts form once that card is switched on, or give them to a session, which adds the held FAQ entries and the email template by hand with the owner signed in. Then the owner lets the rep in.
size: M
blocker: Facts about the charity that only the owner has, and the owner's own sign-in.
---

# Onboard the first rep (#5)

## Pick up here

### Where every card stopped on 2026-12-07

The sessions of 2026-12-07 were wound down that evening and archived. Nothing is half-built: every branch with work on it is merged or in one open pull request. This list is newer than the ordered list under it; where they differ, this one is right.

| Card | Left to do | Who |
|---|---|---|
| #8 charity facts | All five steps are merged and hidden, and `send-email` is confirmed to carry step 5. Run its two migrations in the SQL editor (card #10), put the first charity's facts into the form (card #9), then walk its "How to verify" with the owner signed in. | Owner, then a session |
| #5 this card | Delete the three test entries. Put the ten facts in, through card #8's form or by hand. Let the rep in, give her a slice of the list, turn on a digest. | Owner |
| #1 tutorial | Part 1 of its phone check passed on 2026-12-07, in the iPhone simulator against the live site, in Safari and in the installed app. Only part 2 is left: the rep's first sign-in. Then delete the card. | The rep, with the owner reporting what she saw |
| #4 relationships | Eight of ten steps passed in the simulator, as an account that is not a member. Left: Mine and "Me" as a member, the hand-over to a teammate, one email sent, the 8am push, and the owner's word on seven answers. The made-up sponsors from that run are deleted. | Owner signs in as a member; a session walks it |
| #6 locked in | The owner answered the five on 2026-12-07 and changed two: warn instead of block, and name the charity and the rep. Both are built as pull request 70, which waits on the owner's yes to merge it, run its migration and deploy three functions. Then the live check with a second account in the same two charities. | Owner, then a session |
| #7 calls and texts | Step 1 is merged and not switched on: migration, two Twilio secrets, two functions, a number, a phone proved, one real call. Twilio's compliance profile first. Step 4, the meeting link, is merged as pull request 65 and not switched on: it waits on one migration in the SQL editor. Steps 2 and 5 are not built. | Owner at Twilio; then a session |
| #2 research backfill | Find the answered website pass or answer it again; see that card's "Where this stopped". Nothing is loaded. | Owner's choice first |

Three things that are easy to lose:

- **Test data on the live site.** Three test entries in the FAQ and call script (this card). Only the owner can delete them through the app. Card #4's two made-up sponsors were deleted on 2026-12-07.
- **Phone checks are done in the iPhone simulator.** The rule, and what the simulator cannot stand in for, is in the to-dos README. The owner signs in inside the simulator each time; a session never types a password.
- **A session could not merge to `main` that evening.** The app refused it. The owner merges, or says so plainly at the start of the next session.

### The order, as written earlier

This is where the sessions of 2026-12-06 stopped. Everything both sessions built is on `main`: the second session's work is pull requests 19, 20 and 21, merged on the owner's word. Take the work in this order.

A session early on 2026-12-07 worked on card #2 only, and changed nothing on the live site or in the database. Later that day the repo was cloned fresh onto another Mac and each open card was given a session of its own. This card's session checked the list below against `main` as of pull request 38, the merged pull requests and the code: each line matched its card's own front matter, and no pull request was open. If a card has moved since, its own front matter is the one to believe. The owner's moves, shortest first: delete the three test entries and supply the facts on this card; say whether to load card #2's suggestions, a small batch first; finish Twilio's compliance profile for card #7.

1. **This card.** Get the owner's facts, add the held FAQ entries and the email template, and have the owner delete the test entries. Then the owner lets the rep in.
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

Added on the live site through the app, as the owner, and read back after a reload:

- **Six FAQ entries**: what the charity does; how much of a donation reaches people; what we are asking for; "our donors decide where grants go"; how did you get this number; please do not call us again.
- **Nine call script steps**: read the record; ask for the right person; add them under People; say what we do; ask where their funds can go; ask how donors find charities; ask what they need on file; set Fit; log a note with a follow-up. They sit after the old test line.

Two of those say "99%, per our most recent Form 990". That figure is from the charity's own earlier entry, which said both 99.9% and 99%. The owner has not confirmed it against the filing.

## Held for the owner's facts

Not added, because each needs something only the owner knows. The wording is drafted; the blanks are the facts.

FAQ entries:

| Question | What it needs |
|---|---|
| Can you give me an example? | One or two short, true stories. No names without permission. |
| Who do you serve, and where? | The area served, and who qualifies. This answer decides Fit for a sponsor that only funds its own region. |
| Are you a 501(c)(3)? What is your EIN? | The EIN. |
| How big are you? What is your annual budget? | Last year's revenue and roughly how many people were helped, as the Form 990 shows them. |
| Who runs the organization? | The name and title of the person a sponsor should speak to next. |
| What do you need from us to receive a grant? | The exact name checks are payable to, the mailing address, and whether ACH is taken. It must match Admin, the charity, Donation instructions. |
| Will you send the donor a tax receipt? | The owner's confirmation. Drafted answer: no, a donor gets the deduction when they give to the fund, so a grant from a donor-advised fund gets an acknowledgment to the sponsor and a thank-you, not a tax receipt. |
| Do you report back on how a grant was used? | What the charity can promise. |

One email template, kind "Follow up" as the app spells it, name "After a call", subject "Our details for your files" (the form will not save without a subject). It needs the legal name, the EIN, the mailing address for grants, a link to the latest Form 990, and how a rep signs (the app adds no signature). The body, with the app's own fill-in field for the contact's first name:

```
Hi {{contact.first_name}},

Thank you for taking my call today.

As promised, here are our details for your files:

Legal name: ...
EIN: ...
Mailing address for grants: ...
Our most recent Form 990: ...

In short: we are a volunteer-run 501(c)(3). We buy the specific equipment or tools a person
with special needs requires to return to work, and 99% of what we receive goes to that.

If one of your donors would like to recommend a grant, or if there is a list or portal where
we should be, I would be glad to send whatever you need.

Thank you,
...
```

Two things about that email, read in the code on 2026-12-07:

- **The app adds its own footer under every email a rep sends**: "Sent via CharityTooling - we only work with charities that spend 95%+ of revenue on charitable programs, verified against their IRS Form 990." The body above says 99%, so the sponsor reads both.
- **The Form 990 link can also be a material.** Since pull request 34 an admin can keep links under Admin, the charity, Materials. If the address in the template is also in that library, the History note for each sent email names it as a material sent. It would be the library's first real link, which card #7's step 3 is waiting for.

The full draft, with the answers worded, was first written to a file that is not in the repo (`drafts/first-rep-faq-and-call-script.md` in the clone on the Mac the 2026-12-06 sessions ran on). It is not on the Mac the repo was cloned onto on 2026-12-07: `~/Documents` and `~/Downloads` were searched. So the eight answers and the email were written out again that day from the table above, each fact left as a blank marked `[[OWNER: ...]]`, in `card-5-first-rep-faq-and-email-draft.md` in that day's shared notes folder for the sessions, outside the repo. If that is gone too, the table above is still enough to write them again.

### What the owner is asked for

Asked in the session on 2026-12-07. No answer goes in this card: the repo is public.

1. Who the charity serves and where: who qualifies, and the area.
2. One or two short true stories, with no names unless the person agreed.
3. The legal name and the EIN.
4. From the latest Form 990: the year, the revenue, and roughly how many people were helped.
5. The name and title of the person a sponsor should speak to next.
6. For grants: the exact name checks are payable to, the mailing address, and whether ACH is taken. It must match Admin, the charity, Donation instructions.
7. Yes or no: is the drafted tax-receipt answer right?
8. What the charity can promise about reporting back on a grant.
9. A link to the latest Form 990.
10. How the rep signs an email: name, title, phone.

Not a held entry, but the same kind of fact: whether "99%" matches the filing. It is live in two FAQ entries and it is in the email above.

## Still to do before she starts

For the owner:

- **Delete three test entries.** In the FAQ: "contact-us-drop" and the test entry. In the Call script, under Edit: the test line at the top. A session cannot do this; see "Notes for the next session".
- **Supply the facts** above, in chat or by editing the draft file.
- **Let her in as a Rep.** Either Admin, the charity, Invite a new member; or she presses Continue with Google and the owner approves her under Admin, Sign-in requests.
- **Have her make that first sign-in**, on her phone or a computer, and watch the tutorial open by itself. That closes card #1, whose phone check is otherwise done in the iPhone simulator.
- **Give her a starting slice**, not all 1,078: a tag or a state in the Ledger's Filters.
- **Check Donation instructions** are filled in, and pick her queue order in Settings.
- **Turn on an activity digest** under Admin, Activity digests, to see her calls and notes.

For a session, once the facts are in and the owner is signed in: add the eight FAQ entries and the email template, then read them back after a reload. The FAQ shows the newest entry first, and the order wanted from the top is the order of the table above. So add them from the table's last row up: reporting back, tax receipt, what we need for a grant, who runs it, how big, 501(c)(3) and EIN, who we serve, and the example last. The six entries already live stay underneath.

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
