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

- **A real account's sign-in is still the owner's.** A session never types a password or a code. The owner signs in inside the simulator, once in Safari and once in the installed app, which keeps its own storage. A test account is different since 2026-12-08: a session signs it in from the Admin page, with nothing typed (card #12).
- **The iOS 26.2 simulator's browser crashes under busy script, and Search set it off.** Seen on 2026-12-08, in Safari and in the installed app; the simulator then needs a restart. Card #18 found on 2026-12-10 that the fault is that simulator's and not the page's: a page with none of the app's code crashes it, and an iOS 26.4 simulator does not crash. Search now opens there, and typing in it can still take the browser down. For a check that touches Search, use an iOS 26.4 simulator, with a test account signed in afresh (card #12), or the stand-in in card #18. A real iPhone has not been tried. Card #12 has the other things learned about driving the simulator.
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
| 7 | [Calls, texts and meetings from the app](calls-texts-and-history/README.md) | gated | L |
| 11 | [Users and their charities](users-and-charities.md) | building | M |
| 12 | [Test device: a super admin signs a test account in from the Admin page](test-device-sign-in.md) | gated | M |
| 13 | [MCP server: the first real sign-in, and a live check of the verbs](mcp-live-check.md) | gated | S |
| 15 | [MCP server: see and take back approved agents, and verbs for a rep's daily work](mcp-agents-and-verbs.md) | gated | L |
| 16 | [A verification record behind the 95% promise](verification-record.md) | gated | M |
| 17 | [The first donation and receipt, end to end](first-donation-and-receipt.md) | gated | S |
| 18 | [The Search page crashes the iPhone simulator's browser](search-page-crash.md) | gated | M |
| 19 | [Join two accounts into one](join-two-accounts.md) | parked | L |

Retired, so the numbers are not given out again: #3, fit on the sponsor record (pull requests 10 and 13); #9, facts for the three charities (pull requests 60, 76, 77, 78 and 80); #5, onboard the first rep (pull requests 17, 41 and 86; its FAQ, script and email came through cards #8 and #9); #10, switch on what is merged (pull requests 61, 83 and 90; what is left to switch on is card #7's phone calls, in that card); #8, charity facts (pull requests 48, 49, 50, 51, 53, 54, 67, 68 and 89; the live check passed on 2026-12-07, apart from the form as seen by a rep, which the owner chose to skip); #2, research backfill (pull requests 5, 11, 21, 85, 92 and 75; the website pass is loaded for every active sponsor, and bulk-accept saved the high-confidence websites and phones on 2026-12-07; people, fit and the lower-confidence website phones stay in the Suggested panel for reps); #4, relationships and my calendar (pull requests 18, 19, 20, 26, 27, 43, 71, 73 and 79); #6, locked in: one rep, one charity, one sponsor (pull requests 30, 31, 32, 42, 44, 55, 64, 70 and 87; the two-person live check passed on 2026-12-08, with two test accounts signed in through card #12 in the iPhone simulator, one in Safari and one in the installed app; the line on a Search result was read in a desktop browser, because the simulator's browser crashes on the Search page); #1, a tutorial for new users (pull requests 8, 9, 15, 26 and 95; both parts of its phone check passed, part 2 on 2026-12-08 as a test account that is a Rep, signed in through card #12 in the iPhone simulator, which the owner chose over waiting for a real new person's first sign-in; the top bar and the tabs answering a tap while the tutorial is up were seen on the live site the same day, on the phone and on a wide screen); #14, FAQ and call script (pull requests 121, 123, 126, 131 and 132; both migrations were run on 2026-12-10 and the live site was looked at the same day, signed in, in a sandbox charity, as the owner and as a test Rep signed in through card #12; the owner kept both recommended answers, so a rep still adds an FAQ entry and only an admin changes, deletes or reorders one, and the call script opens from a sponsor's page only; a Rep adding an entry, and an admin who is not a super admin, were not tried on the live site). The next new card is #20.

**Picking up cold?** Start at "Where every card stands", just below. For the phone work, card #7 has a "Pick up here" of its own.

### Where every card stands

This table was card #5's until that card was retired on 2026-12-07. Each open card's session keeps its own row and takes it out when the card is retired. Where a row and its card differ, the card's own front matter is right.

| Card | Left to do | Who |
|---|---|---|
| #7 calls and texts | Step 1 is merged and not switched on. Its migration was run and its two functions deployed on 2026-12-10. Twilio's compliance profile was approved the same day, and the first charity's number was bought in a sub-account of its own. The line is under a sandbox charity for the test call, the two Twilio secrets are set, and two real calls went through, each with its notice, recording and History note. Calls work end to end in the sandbox charity, with a ringing panel. Left: the transcript, which Twilio refuses until the account accepts its AI/ML addendum (the owner's to accept), then the line moved to the first charity. The card's "Start here, 2026-12-10 evening" is the hand-over. The owner also asked for calls spoken through the browser, and for live transcription to be researched, not built. Step 4, the meeting link, is switched on since the evening of 2026-12-07 and never used: the owner saves a link in Settings and one email goes out with it. Step 3, materials, waits on its first real link, file and email. Steps 2 and 5 are not built. | A session, to mend the transcript; then the owner's yes to move the line |
| #11 users and charities | Asked on 2026-12-07. The owner chose one account in several charities, set from Admin, Users, over linked accounts. Three small pull requests: charities on each row and a sheet to add or take out (pull request 97, merged and live); Add a user (pull request 100, merged and live); and a mend to the invite function (pull request 102, merged, and `invite-user` deployed on 2026-12-08). All three are live. The owner took the recommended answer to the card's four questions on 2026-12-08; the one that needs code, a filter for accounts in no charity, is pull request 109, merged and live. Everything the card set out to build is built. Nothing has been written or sent from the new screens on the live site yet. | The owner adds the first account and sends the first invite, then names which account each person keeps and which spare accounts to take out |
| #12 test device | Switched on on 2026-12-08, on the owner's word: migration run, function deployed, two small charities marked as sandboxes, two accounts marked as test accounts. The first live sign-ins passed, in the simulator's Safari and in the installed app, and card #6's live check was run with them. Live-run step 6 passed the same day: an ask dismissed from Admin and an ask left to run out each ended on the device with "Ask again". Left: step 7 (an invite of a test account to a real charity is refused), and the owner's answer about the Test device link on the public sign-in screen. | The owner's word for step 7, and the owner's answer about the link |
| #13 MCP live check | Asked on 2026-12-07: verbs for an agent, at mcp.charitytooling.com. Built as pull request 101, merged and switched on on 2026-12-08 on the owner's word: `admin-reset` and `test-sign-in` deployed, Supabase's OAuth server on, the Worker deployed. Every piece answers from outside. No agent has signed in yet, and no verb has been called on live data. Left: connect an agent, sign in, approve it, call `whoami`; then the card's check of the verbs and of what a rep's agent is refused. | A person with an account, for the sign-in; a session can do the rest beside them |
| #15 MCP agents and verbs | Written 2026-12-10 from card #13's "Seen and not built". Step 2 is merged as pull request 122 and live: five verbs that read sponsors, notes, follow-ups and donations. The Worker was deployed 2026-12-10 at version 0.3.0. Step 1 is merged as pull request 127 and live: Settings, Agents lists the agents a person approved, with Take back. It is hidden until a person has approved one, so nobody has seen it with a real agent. Step 3 is merged as pull request 130 and switched on: verbs that add a note, add a follow-up and mark one done. The owner said yes to them on 2026-12-10 and the Worker was deployed with them the same day. No agent has signed in, so no verb has been called on real data. Step 4 is merged as pull request 152 and live: `add_member` and `add_user`, card #11's two ways of adding a person. The Worker was deployed at version 0.4.0 the same day. Every step is built, and no verb has yet been called on real data. | Card #13's check is the first sight of Agents and of the reading verbs on real data; then the three writing verbs are tried in a sandbox charity, then `add_member` with a test account |
| #16 verification record | Written 2026-12-10. The home page promises a Form 990 check and a yearly re-check, and the app recorded neither. Built the same day and merged: a table of checks; a Verification card on the charity's admin page (pull request 128); one mark for each charity on Admin and on Admin, Charities, for a super admin (pull request 129); and a block in a super admin's activity digest naming each check that is due (pull request 133). The migration was run on the owner's word on 2026-12-10 and read back, and `activity-digest` was deployed the same day as version 7. The owner answered the four questions the same day, each as recommended and as built: flag only; the charity's admins see their latest check read-only; the home page's wording stays; no public roster for now. The card and the marks are live for a super admin, and a session read them on the live site on 2026-12-10, in the owner's sign-in: "Sandbox" on the two sandboxes, "Never checked" on the third, a card on each admin page. One made-up check was recorded on a sandbox charity the same day, on the owner's yes, and read back. No real check is recorded, and the card has not been read as a charity's own admin: both test accounts are reps. The one digest recipient switched on is not a super admin, so the block reaches nobody yet. | The owner: a yes to make a test account an admin of that sandbox for the look, the first real record, and a super admin as a digest recipient if the block is wanted |
| #17 first donation and receipt | Written 2026-12-10, and walked the same day. The path is read and written into the card; `node scripts/receipt-replay.mjs` renders a receipt from made-up records; what that found is fixed (pull request 124, merged, `send-receipt` deployed). The first gift on the live site was recorded and edited in a sandbox charity, two receipt emails went to an address the owner named, and the stored PDF read right on every line. The walk found three more faults, fixed in pull request 134, merged and live with `send-receipt` deployed again: a new gift read "edited", the PDF link opened as a pop-up, and untidy numbers inside the PDF. The migration `20261210170000_donation_edit_stamp.sql` was run and read back the same day, on the owner's word (pull request 150 mended the file first). The owner confirmed both emails arrived and their PDFs open, and answered the receipt questions the same day. The owner also asked for a dramatically better-looking receipt PDF. Left: building those answers and the new look (both in the card), and the look as a teammate and as a member of another charity. | "Pick up here" in the card: deploy `stripe-webhook` from `main` (it still runs the old receipt code), build the owner's answers smallest first, then a mock-up of the new receipt PDF; a session with a test account on a second device for the two looks |
| #18 Search page crash | Written 2026-12-10 from card #12's "Driving the simulator", and reproduced and narrowed the same day with nothing live. Two faults. The page's own is fixed in pull request 140: Search loaded and drew the whole result list by itself, without a scroll. The crash is the iOS 26.2 simulator's on the owner's Mac: a page with none of the app's code crashes it, and an iOS 26.4 simulator never did, in twenty opens with typing, scrolling and a swipe. Two things seen on the way are mended: the Ledger drew every row (pull request 149), and the search box on Search and the Ledger scrolled away instead of staying at the top (pull request 158). All three are merged and deployed; nothing is waiting on a session. Left: one try on a real iPhone, in Safari and in the installed app, in a sandbox charity: open Search, type, scroll, swipe a row, and check the search box stays at the top. | The owner tries a real iPhone; if it stays up the card is retired |
| #19 join two accounts | Written 2026-12-10 so the idea is not lost. Parked: nobody has asked for it, it rewrites history across every app on the shared project, and there is no copy of the database to try it on. | The owner says whether it is wanted |

Easy to lose, and not on any card:

- **The first rep is not let in yet.** Card #5 was retired on the owner's word before she was. The FAQ, the call script and the "After a call" email are ready for her. The owner lets her in as a Rep: Admin, the charity, Invite a new member; or she presses Continue with Google and the owner approves her under Admin, Sign-in requests. Her name and email never go in this repo.
- **No test data is left on the live site from card #5.** The two test entries in the first charity's FAQ and the test line in its call script were deleted on 2026-12-07, on the owner's word, and read back after a reload: fourteen answers and nine steps.
- **The first charity sends from the default sender, not from its own address.** On 2026-12-07 the mail service refused every email from it: its "Resend from email", under Settings on the charity's admin page, was at a domain the mail key is not allowed to send from. The owner had the box cleared the same evening, and a test email then went and was seen to arrive. Before the address is typed back, the domain is verified at the mail service and the key the functions hold is allowed to send from it; typed back sooner, every email from that charity fails again, receipts and the card and payment instructions included. On the same form, "Receipt signatory" and "Receipt disclaimer" still hold test wording, and "Resend from name" is a first name: the owner's to set before a real receipt goes out.
- **Where she starts.** The list has 1,079 sponsors. In the Ledger's Filters, the state TX gives 39 and the tag National gives 88. A filter is not saved for her; she turns it on herself.
- **What only she can set, in Settings.** Her name, under Account: an account that did not sign in with Google has none, and until one is saved "Your name" shows as "not filled in yet" wherever wording uses it. Her Email signature: until one is saved, an email from a template shows a marker and will not send. Her Contact queue order: it is "Last contacted - oldest first" until she changes it.
- **Two FAQ answers of the first charity read "not filled in yet":** the example, and "How big are you?". The owner left a story and the count of people helped empty. They are filled in on the charity's page, under Charity facts.
- **One real follow-up is overdue on the Calendar,** about 175 days, on a sponsor noted as a warm lead. It belongs to the charity's admin.
- **A rep's own name is saved in Settings, under Account, and nobody has saved one there yet.** `{{rep.name}}` ("Your name" under Insert a fact, and in the signature box) reads `profiles.full_name`, which is empty for anyone who did not sign in with Google. The box is new and has not been used on the live site: the first save is its proof. An empty name still shows as "not filled in yet", and the notice now points at Settings. Found by card #8's live check.
- **What card #5 saw and did not build** was card #14, built and retired on 2026-12-10: the FAQ also opens from the Me page, the tutorial names the FAQ and the call script, an admin sets the FAQ's order, and only an admin changes or deletes an entry or writes the script.

### Notes for any session

Learned on cards that are now retired, and true of this repo in general:

- **The app cannot run against a backend locally.** There is no `.env.local` and no test database. `npm ci`, then `npm run build`, is the check before a merge; the live site is the check after.
- **`npm run build` rewrites `tsconfig.app.tsbuildinfo` and `tsconfig.node.tsbuildinfo`**, which are tracked. Put them back with `git checkout --` before committing.
- **A session cannot sign in to a real account.** The owner signs in to charitytooling.com in the session's browser pane; the session then works as the owner. The pane's sign-in can be gone the next time it is looked at; the owner then signs in again. A test account, which lives only in a sandbox charity, is signed in on the simulator from Admin, Test sign-ins, with nothing typed: card #12 says how. A session approves only a label it has just put on a screen itself.
- **The site uses a hash router.** A page's address is `https://charitytooling.com/#/ledger`; without the `#` it is a GitHub Pages 404.
- **After a deploy, reload twice.** The first load can serve the old build.
- **The app asks its yes-or-no questions with a dialog of its own** since 2026-12-08: deletes, archives, and Clear on Fit when a scope or note would be lost. It is `askConfirm` in `src/components/ConfirmDialog.tsx`, and it shows in every browser, a session's pane included. A tap in its first third of a second does not count, so one tap that lands twice answers nothing: press, wait for the question, then answer. A session still deletes through the app only on the owner's plain word for those very records. It keeps a copy first of anything that is not plainly test data, outside the repo, because the app has no undo. Error messages still come up in the browser's own `alert()`, which a pane may not show.
- **Reading a row straight from the database with the owner's sign-in was refused** by the session's own permission check. What the page shows is what a session can verify; a database read needs the owner in the Supabase dashboard.
- **Opening a record on the Update or Contact page logs a visit** under the signed-in person, and it shows in the activity digest.
- **Migrations go through the SQL editor in the Supabase dashboard, with the owner's OK**, never `supabase db push`. The project is shared with CostTooling.
- **A signed-in member can write five columns of their own `profiles` row and no others:** `full_name`, `avatar_url`, `contact_queue_sort`, `email_signature` and `must_change_password`. A new column on `profiles` starts out closed. If a screen is to write it, its migration grants it: `grant update (<column>) on public.profiles to authenticated;`. Without that the save is refused with "permission denied". The functions write with the service role and are not held to this. The table is shared with CostTooling, which writes `full_name` and `must_change_password`.
- **A merge to `main` deploys the live site.** Ask the owner before merging.
- **A merge does not touch the database or the server functions.** A migration under `supabase/migrations/` does nothing until it is pasted whole into the SQL editor. A function under `supabase/functions/` runs the code it was last deployed with. New screens are written to hide until their tables or columns exist, so a merge before a migration is safe.
- **To deploy a function**, on the owner's word, from the repo's top folder on an up-to-date `main`: `supabase functions deploy <name> --project-ref <ref>`. A deploy from an old branch puts old code back. Whether a function checks for a sign-in comes from `supabase/config.toml`. `<ref>` is the id `supabase projects list` shows beside the project the live site uses; it is never written in this repo. `supabase functions list --project-ref <ref>` shows each function's version.
- **The SQL editor asks before a file that drops anything.** "Potential issue detected" comes up for `drop trigger if exists` and `drop policy if exists`, which the migrations here use so they can be run twice. Read what the file drops before pressing "Run query". The editor runs as the service role, so a statement typed by hand reaches everything: paste from the file, and check a run with a read-only count.
- **Whether a migration has run can be read without signing in.** Ask the live API for the new column or table with the site's public key, which is in the script the site serves. "Does not exist" or "not in the schema cache" means not run; an empty list means run.
- **When a send fails, the app says only "Edge Function returned a non-2xx status code".** The reason is in the function's answer, which the composer does not show, and the function's Logs page in the dashboard shows only the status. A 502 from `send-email` is the mail service refusing; the function passes its words on in the answer.
- **Every session's browser pane shares one sign-in and one remembered charity.** The charity in the top bar can change under a session while another one works. A page keeps its own copy until it is reloaded or another page is opened, so read the top bar right before any write. Sign out in the app ends the sign-in in that browser only, since 2026-12-08. Every session's pane is the same browser, so it still signs every pane out; the simulator and the owner's other devices stay signed in.
- **The repo is public.** No real person's name, email or live record goes in a card, a commit or a pull request.
