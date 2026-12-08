# To-dos

The punch list for CharityTooling: work that was asked for, discussed or partly built but cannot be finished right away. Any editor, a person or an agent session, can pick a card up cold.

Each to-do is one file here, `to-dos/<slug>.md`, or a folder `to-dos/<slug>/README.md` when it needs a mock-up or other files beside it. This folder is not part of the site build, so nothing here is published to charitytooling.com. The repo is public, so a card never carries a real person's details or live data.

## What a card leaves behind

Enough that the next session does not have to work the decision out again:

- **The ask, in the owner's words**: what was wanted and why.
- **The decision**: which option was picked, what was rejected, and the open questions.
- **The mock-up or spec**: a file beside the card, not only a chat link.
- **Where it plugs in**: the files, tables and functions already involved, and what is new.
- **The plan**: an ordered run of pull requests, smallest shippable first.
- **How to verify**: the live-test recipe and any gotchas met along the way.

## Phone checks

Where a card asks for a look "on a phone", that look is done in the iPhone simulator on the owner's Mac, against the live site, in Safari and in the app added to the Home Screen. The owner said so on 2026-12-07. A real phone is no longer what a card waits on.

The simulator does not stand in for everything, and a card says so where it matters:

- **A sign-in is still the owner's.** A session never types a password or a code. The owner signs in inside the simulator, once in Safari and once in the installed app, which keeps its own storage.
- **A person the app has never let in is still a person.** The simulator is a device, not a new member.
- **It has no phone number.** It cannot answer a call or receive a text, so proving a rep's phone and placing a real call (card #7) need a real phone.
- **Call opens no dialer there.** The check is that the app hands the number over, not that a call connects.

## Front matter

Every card opens with this block. Each key is written once.

```yaml
---
name: "One line saying what the work is"
number: 1
group: open
status: asked 2026-12-04 by the owner · not designed
summary: >
  Two or three sentences a reader can take in without opening the rest.
next: The one thing that has to happen next, and who does it.
size: M
blocker: What it waits on, or "none".
---
```

- `number` is one past the highest number ever given out, and is never reused once a card is retired, so "#1" always means the same work.
- `group` is one of `open` (ready to pick up), `gated` (waits on an answer or a look from a person), `building` (a branch is on it; put the branch name in `status`) or `parked` (set aside on purpose).
- `size` is S, M or L for the whole card. A card built as several pull requests says so: `L as a train of three (S · M · M)`.

## To add, change or retire a to-do

- **Add**: write the file with the next free number, in a pull request like any other.
- **Change**: edit the front matter (`status`, `next`, `group`) and the prose under it as the work moves.
- **Retire**: delete the file when the work has shipped. The pull requests carry the record from then on.

## Cards

| # | Card | Group | Size |
|---|------|-------|------|
| 1 | [A tutorial for new users](new-user-tutorial/README.md) | gated | M |
| 2 | [Research backfill](research-backfill.md) | gated | L |
| 4 | [Relationships and my calendar](relationships-and-my-calendar/README.md) | gated | L |
| 6 | [Locked in: one rep, one charity, one sponsor](locked-in-approach/README.md) | gated | L |
| 7 | [Calls, texts and meetings from the app](calls-texts-and-history/README.md) | gated | L |
| 8 | [Charity facts](charity-facts/README.md) | gated | L |
| 10 | [Switch on what is merged](switch-on-what-is-merged.md) | gated | S |

Retired, so the numbers are not given out again: #3, fit on the sponsor record (pull requests 10 and 13); #9, facts for the three charities (pull requests 60, 76, 77, 78 and 80); #5, onboard the first rep (pull requests 17, 41 and 86; its FAQ, script and email came through cards #8 and #9). The next new card is #11.

**Picking up cold?** Start at "Where every card stands", just below. For the phone work, card #7 has a "Pick up here" of its own.

### Where every card stands

This table was card #5's until that card was retired on 2026-12-07. Each open card's session keeps its own row and takes it out when the card is retired. Where a row and its card differ, the card's own front matter is right.

| Card | Left to do | Who |
|---|---|---|
| #8 charity facts | Merged, switched on, and walked on the live site: everything that only reads passed. Three checks are left, under "The live check" in the card: the form as a rep, a saved signature, and one test email. | Owner, then a session |
| #1 tutorial | Part 1 of its phone check passed on 2026-12-07, in the iPhone simulator against the live site, in Safari and in the installed app. Only part 2 is left: the rep's first sign-in. Then delete the card. | The rep, with the owner reporting what she saw |
| #4 relationships | Eight of ten steps passed in the simulator, as an account that is not a member. Left: Mine and "Me" as a member, the hand-over to a teammate, one email sent, the 8am push, and the owner's word on seven answers. The made-up sponsors from that run are deleted. | Owner signs in as a member; a session walks it |
| #6 locked in | The owner answered the five on 2026-12-07 and changed two: warn instead of block, and name the charity and the rep. Both are merged as pull request 70 and switched on: the migration is run and the three functions are deployed. What is left is the live check, which needs two test accounts in the same two charities: the owner gives two email addresses and types each first sign-in. | Owner, then a session |
| #7 calls and texts | Step 1 is merged and not switched on: migration, two Twilio secrets, two functions, a number, a phone proved, one real call. Twilio's compliance profile first. Step 4, the meeting link, is switched on since the evening of 2026-12-07 and never used: the owner saves a link in Settings and one email goes out with it. Step 3, materials, waits on its first real link, file and email. Steps 2 and 5 are not built. | Owner at Twilio; then a session |
| #2 research backfill | The website pass is found, checked and loaded for its first 30 sponsors. Do the live checks on those 30 as the owner, then load the rest on the owner's word; see that card's "Where this stands". | Owner's sign-in, then the owner's OK |

Easy to lose, and not on any card:

- **The first rep is not let in yet.** Card #5 was retired on the owner's word before she was. The FAQ, the call script and the "After a call" email are ready for her. The owner lets her in as a Rep: Admin, the charity, Invite a new member; or she presses Continue with Google and the owner approves her under Admin, Sign-in requests. Her first sign-in is card #1's last check. Her name and email never go in this repo.
- **No test data is left on the live site from card #5.** The two test entries in the first charity's FAQ and the test line in its call script were deleted on 2026-12-07, on the owner's word, and read back after a reload: fourteen answers and nine steps.
- **Email from the first charity was refused by the mail service on 2026-12-07.** Card #10 has why and the owner's two choices. Her first email waits on that.
- **Where she starts.** The list has 1,079 sponsors. In the Ledger's Filters, the state TX gives 39 and the tag National gives 88. A filter is not saved for her; she turns it on herself.
- **What only she can set, in Settings.** Her Email signature: until one is saved, an email from a template shows a marker and will not send. Her Contact queue order: it is "Last contacted - oldest first" until she changes it.
- **Two FAQ answers of the first charity read "not filled in yet":** the example, and "How big are you?". The owner left a story and the count of people helped empty. They are filled in on the charity's page, under Charity facts.
- **One real follow-up is overdue on the Calendar,** about 175 days, on a sponsor noted as a warm lead. It belongs to the charity's admin.
- **Seen and not built, from card #5:** the FAQ and the call script open only from a sponsor's Contact page, and the tutorial never mentions them; the FAQ is one flat list, newest first; any rep can edit or delete any FAQ entry or script step.

### Notes for any session

Learned on cards that are now retired, and true of this repo in general:

- **The app cannot run against a backend locally.** There is no `.env.local` and no test database. `npm ci`, then `npm run build`, is the check before a merge; the live site is the check after.
- **`npm run build` rewrites `tsconfig.app.tsbuildinfo` and `tsconfig.node.tsbuildinfo`**, which are tracked. Put them back with `git checkout --` before committing.
- **A session cannot sign in.** The owner signs in to charitytooling.com in the session's browser pane; the session then works as the owner. The pane's sign-in can be gone the next time it is looked at; the owner then signs in again.
- **The site uses a hash router.** A page's address is `https://charitytooling.com/#/ledger`; without the `#` it is a GitHub Pages 404.
- **After a deploy, reload twice.** The first load can serve the old build.
- **The app asks its yes-or-no questions with the browser's own dialog** (deletes, and Clear on Fit when a scope or note would be lost). The desktop app's browser pane always answers Cancel. So a session deletes through the app only on the owner's plain word for those very records, by answering that one dialog from inside the page for that one press. It keeps a copy first of anything that is not plainly test data, outside the repo, because the app has no undo.
- **Reading a row straight from the database with the owner's sign-in was refused** by the session's own permission check. What the page shows is what a session can verify; a database read needs the owner in the Supabase dashboard.
- **Opening a record on the Update or Contact page logs a visit** under the signed-in person, and it shows in the activity digest.
- **Migrations go through the SQL editor in the Supabase dashboard, with the owner's OK**, never `supabase db push`. The project is shared with CostTooling.
- **A merge to `main` deploys the live site.** Ask the owner before merging.
- **The repo is public.** No real person's name, email or live record goes in a card, a commit or a pull request.
