---
name: "Onboard the first rep: finish the FAQ and the email, let her in, and where the 2026-12-06 session stopped"
number: 5
group: gated
status: asked 2026-12-06 by the owner · six FAQ entries and a nine-step call script are live · eight FAQ entries and one email template are held for facts only the owner has · the rep is not invited yet · three test entries are still on the live site
summary: >
  The charity has hired its first rep, who will work through the sponsor list. On 2026-12-06 the
  FAQ, the call script and the email templates on the live site were close to empty. A starter set
  was drafted and the part with no blanks was added. This card holds what is left before she
  starts, and it is the pick-up point for the next session: it lists every open card in the order
  to take them.
next: The owner supplies the facts listed under "Held for the owner's facts" and deletes the three test entries. A session then adds the held FAQ entries and the email template, with the owner signed in.
size: M
blocker: Facts about the charity that only the owner has, and the owner's own sign-in.
---

# Onboard the first rep (#5)

## Pick up here

This is where the sessions of 2026-12-06 stopped. Everything both sessions built is on `main`: the second session's work is pull requests 19, 20 and 21, merged on the owner's word. Take the work in this order.

A session on 2026-12-07 worked on card #2 only, and changed nothing on the live site or in the database. The cards below were not touched that night, so each one's "next" line still holds. The owner's moves, shortest first: delete the three test entries and supply the facts on this card; say whether to load card #2's suggestions, a small batch first; finish Twilio's compliance profile for card #7.

1. **This card.** Get the owner's facts, add the held FAQ entries and the email template, and have the owner delete the test entries. Then the owner lets the rep in.
2. **Card #1, the tutorial.** The new rep is the "person the app has never let in" that card is waiting for. Her first sign-in, on her phone, is its last check. After it, delete card #1.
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

One email template, kind Follow-up, name "After a call". It needs the legal name, the EIN, the mailing address for grants, a link to the latest Form 990, and how a rep signs (the app adds no signature). The body, with the app's own fill-in field for the contact's first name:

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

The full draft, with the answers worded, is in a file on the owner's Mac that is not in the repo (`drafts/first-rep-faq-and-call-script.md` in the clone). If it is gone, the table above is enough to write the answers again.

## Still to do before she starts

For the owner:

- **Delete three test entries.** In the FAQ: "contact-us-drop" and the test entry. In the Call script, under Edit: the test line at the top. A session cannot do this; see "Notes for the next session".
- **Supply the facts** above, in chat or by editing the draft file.
- **Let her in as a Rep.** Either Admin, the charity, Invite a new member; or she presses Continue with Google and the owner approves her under Admin, Sign-in requests.
- **Have her make that first sign-in on her phone**, and watch the tutorial open by itself. That closes card #1.
- **Give her a starting slice**, not all 1,078: a tag or a state in the Ledger's Filters.
- **Check Donation instructions** are filled in, and pick her queue order in Settings.
- **Turn on an activity digest** under Admin, Activity digests, to see her calls and notes.

For a session, once the facts are in: add the eight FAQ entries (newest shows first, so add them in reverse of the order wanted) and the email template, then read them back after a reload.

## Not cards yet

Seen along the way and not built. Each is small; make a card if the owner wants it.

- The FAQ and the call script open only from a sponsor's Contact page, and the tutorial never mentions them.
- The FAQ is one flat list, newest first, with no order or pinning.
- Any rep can edit or delete any FAQ entry or script step.
- On a sponsor's Contact page, +7d on a follow-up still counts from the old date. Fixed by pull request 19: the button is now Later, and it counts from today.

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
