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

- **A real account's sign-in is still the owner's.** A session never types a password or a code. The owner signs in inside the simulator, once in Safari and once in the installed app, which keeps its own storage. A test account is different since 2026-12-08: a session signs it in from the Admin page, with nothing typed: "Test accounts", below, says how.
- **The iOS 26.2 simulator's browser crashes under busy script, and Search set it off.** Seen on 2026-12-08, in Safari and in the installed app; the simulator then needs a restart. The fault is that simulator's and not the page's: a page with none of the app's code crashes it, and an iOS 26.4 simulator does not crash. For a check that touches Search, use an iOS 26.4 simulator, with a test account signed in afresh ("Test accounts", below), or the stand-in backend. "The stand-in, and the simulator that crashes", below, has both. A real iPhone has not been tried.
- **A person the app has never let in is still a person.** The simulator is a device, not a new member.
- **It has no phone number.** It cannot answer a call or receive a text, so proving a rep's phone and placing a real call (card #7) need a real phone.
- **Call opens no dialer there.** The check is that the app hands the number over, not that a call connects.

## Test accounts

This was card #12 until it was retired on 2026-12-10. Where another card says "card #12", it means this section.

A session never types a password or a sign-in code. A test account is signed in another way: a device asks, and a super admin approves it on the Admin page. It was built as pull request 98 and switched on on 2026-12-08.

**What exists.** Two small charities with no real members are marked as sandboxes; Admin shows "Sandbox" beside each. Two accounts are marked as test accounts, each a Rep in both. Their addresses are the owner's and never go in this repo. Several cards use them: leave each as it was found, and ask the owner before taking one out of a charity or changing its role.

**To sign a test account in:**

1. In the simulator, on the sign-in screen, press Test device, then "Ask to sign in". Read the label, such as `amber-falcon-42`.
2. In the owner's signed-in pane, Admin, Test sign-ins: the same label, with "iPhone, browser" or "iPhone, installed app". Pick the account and press "Sign in as ...".
3. The simulator is on the Ledger within a few seconds. Safari and the installed app keep separate storage, so they can hold two different test accounts at once.

An ask lasts five minutes and at most five devices wait at once. A session approves only a label it has just put on a screen itself, and never signs out in the pane. The pane stays the owner's; test accounts live in the simulator.

**What keeps it away from real accounts.** Only an account marked `is_test` can be picked, and the database lets such an account belong only to charities marked `is_sandbox`. It refuses the rest, whoever asks: marking a member of a real charity, adding a test account to a real charity, taking the sandbox mark off a charity with a test account in it, and a test account that is a super admin. The last of these to be tried on the live site was an invite of a test account to a real charity, on 2026-12-10: refused, and nothing was left behind. Every approval writes an `audit_log` row.

**To put a test account into a second sandbox charity:** Admin, Users, the account, add it to the charity. An invite to an account that has never signed in adds nothing until its first sign-in.

**A new sandbox charity or test account** is marked in the SQL editor only, on the owner's word, the charity first. The database refuses the other order, and no screen can set either mark.

```sql
update public.charities set is_sandbox = true where id = '<charity id>';
update public.profiles  set is_test    = true where id = '<account id>';
```

The account is made the usual way first: Admin, the sandbox charity, Invite a new member, at an address the owner controls. To switch the whole thing off, set `is_test = false` on every test account: the Test device page goes back to "Test sign-in is not switched on" and the Admin card hides.

**The Test device link stays on the public sign-in screen.** The owner said so on 2026-12-10. The app on the Home Screen has no address bar, so the way in has to be there. Nothing rests on the link being hidden: an ask gets nothing until a super admin approves it, and then only a test account in a sandbox charity. In Safari the page is also at `#/test-sign-in`.

**Where it lives:** `supabase/migrations/20261208010000_test_sign_ins.sql` (the two marks, the guards and the table of waiting devices), `supabase/functions/test-sign-in/`, `src/routes/TestSignIn.tsx`, `src/routes/admin/TestSignInsCard.tsx`, and `scripts/test-sign-in-replay.mjs`, which plays the function through with made-up rows: 14 checks.

### Driving the simulator

Learned on 2026-12-08, on the iPhone 17 Pro simulator with iOS 26.2. The last four were learned on 2026-12-10, on iOS 26.4.

- **The Search page crashes that simulator's browser.** "The stand-in, and the simulator that crashes", below, has the cause and the way around. After a crash no web page starts on that simulator until it is restarted: `xcrun simctl shutdown <udid>`, `xcrun simctl boot <udid>`, `xcrun simctl bootstatus <udid> -b`. Sign-ins survive the restart.
- **After a restart, Safari reopens the tab that crashed.** Open another page first, such as `https://charitytooling.com/#/ledger`, or it crashes again.
- **A menu ignores a plain tap on one of its items.** The charity switcher and Safari's own menus are iOS menus. Tap to open the menu, then make one touch that presses on the first item, drags to the wanted one and lets go.
- **Long text arrives cut short.** Type in pieces of seven characters or fewer, and read the field before saving. Text can take several seconds to show.
- **A tap right after a scroll or an animation is often dropped.** Look, then tap once more. A second tap made without looking can land on the keyboard and type a letter.
- **The installed app can show an old Ledger when it is reopened.** Pressing another tab and coming back loads the current one.
- **For a signed-out page, use a Private Browsing tab in Safari.** Safari and the installed app each hold a test account, and a session never signs out. The Test device page sends a signed-in visitor to the Ledger, so a check of the page itself needs the private tab. A private tab that sits on its start page and never loads does load after the simulator is restarted.
- **To put the app on the Home Screen:** in Safari, the "•••" button, Share (a menu item, so press and drag to it), "Add to Home Screen", then Add once the sheet has stopped moving. The app opens on the public page, signed out: Sign in is in the top bar and in the footer, and Test device is on the sign-in screen.
- **In the installed app, make one tap, then look.** Taps are dropped more often than in Safari, and a second tap made blind lands on whatever has moved under it.
- **A box in the installed app may not show the keyboard after a tap.** Typed text can still arrive, and the first key sometimes only brings the keyboard up. Read the box after typing. A check that rests on typing is steadier in Safari.
- **Back in the installed app is a swipe from the left edge.** `xcrun simctl terminate <udid> com.apple.webapp` closes the app; the sign-in survives.

## The stand-in, and the simulator that crashes

This was card #18 until it was retired on 2026-12-10. Where the code or another card says "card #18", it means this section. Its work is pull requests 140, 149, 158 and 176.

**The crash is the iOS 26.2 simulator's, on the owner's Mac.** Its JavaScript engine dies under any busy script. `scripts/standin-stress.html`, thirty seconds of plain JavaScript with none of the app's code, took its browser down 2 times out of 2, and one of the simulator's own background services died in the same function. Every fault is a read inside the range the Mac keeps for the simulator's shared system libraries, a layout a real iPhone does not have. An iOS 26.4 simulator on the same Mac never crashed: twenty scripted opens of Search with typing, scrolling and a swipe, and the whole of Search and the Ledger by touch on the live site. Search opens on iOS 26.2 since pull request 140, and typing in it there can still take the browser down.

**For a phone check that touches Search, make an iOS 26.4 simulator.** It needs the iOS 26.4 runtime in Xcode:

```bash
xcrun simctl create "<a name>" "iPhone 17 Pro" com.apple.CoreSimulator.SimRuntime.iOS-26-4
```

A new simulator has no sign-ins: sign a test account in as "Test accounts" says, once in Safari and once in the installed app. Make one of your own for work that restarts it, so no other session loses its page.

**The stand-in backend runs the app with nothing live.** `scripts/standin-backend.mjs` serves a build of the site and answers as the backend would: 60,000 made-up organizations, one made-up charity and rep. No sign-in, no test account, no live read or write.

```bash
VITE_SUPABASE_URL=http://localhost:4318 VITE_SUPABASE_ANON_KEY=standin npm run build
node scripts/standin-backend.mjs
xcrun simctl openurl <udid> "http://localhost:4318/standin"
```

- `/standin` signs the browser in as the made-up rep and lands on Search. `/standin?to=/ledger` lands on the Ledger, and `LEDGER=3000` before `node` starts it with that many made-up sponsors. The top of the script lists the rest: a heartbeat that shows a page has died, a pass that uses Search by itself, and the stress page.
- It remembers no charity, as a person who has never picked one in the top bar. Until pull request 176 it stored one, and that hid a fault the live site had.
- The app's service worker keeps its own copy of the page, so after a rebuild use another port.
- Put the two `tsconfig.*.tsbuildinfo` files back after the build, and never deploy or commit that `dist`.
- A desktop browser works against it too, at `http://localhost:4318/standin`.

**What the four pull requests left in the code,** for anyone changing these pages:

- Search and the Ledger place their rows against the page's own scroll (`useWindowVirtualizer`). The shell's `<main>` grows with its content and never scrolls, so a list measured against it draws every row, and Search then asked for page after page by itself.
- The Ledger keeps its row heights while a sponsor's page is open, so Back lands on the same row. Since 2026-12-11 it also keeps how far down it was, for each entry in the browser's history (`keptScroll`), and on Back the list is given that place to start from (`initialOffset`), so it is there on the first paint. The browser's own restoring still follows and lands on the same spot; `history.scrollRestoration` is not touched.
- A sponsor's page goes to its top when it is opened and is held there for 1.3 seconds against any scroll the person did not make, and on an iPhone nudged a pixel down and back a few times in that second, which brings Safari's own view into line with the page (`useStartAtTop` in `src/lib/scrollToTop.ts`); a touch, the wheel, a key or a click ends the hold. Not on Back or Forward.
- Every other page inside the shell goes to its top when its path changes by a link or by an address typed over the app's own (`useTopOnNewPage` in `src/lib/scrollToTop.ts`, called from `Layout.tsx`, since 2026-12-11). The router loads nothing, so without it a page opened from a scrolled one started partway down. Not on Back or Forward, and not when only what follows the `?` changes. It is not held there and is not nudged: only a sponsor's page is.
- The search box on both pages sticks under the top bar (`.sticky-under-top-bar` and the `main:has([data-sticky-header])` rule in `src/index.css`), and lets go while Filters is open. Typing, the sort, Filters and Show archived go back to the top of the list (`src/lib/scrollToTop.ts`).
- The Ledger keeps its search, its filters and the archived view for each charity while the app stays open (`keptViews` in `src/routes/Ledger.tsx`), so Back from a sponsor lands on the same list as well as the same row. Its sort is kept per device (`ct.ledger.sort`). The rules for the filters and the sort are in `src/lib/ledgerView.ts`, and `node scripts/ledger-view-check.mjs` checks them without a browser. A filter changed inside the open panel leaves the page where it is, because on a phone the panel is taller than the screen; the sort, Done, and taking a filter's chip off beside the count go back to the top.
- `useActiveCharity` works the charity out while a page is drawn. Before, anyone who had never picked a charity got a first draw with none. On the Ledger that was an empty list on a short page, and iPhone Safari fixes where Back will scroll to against the page as first drawn. A desktop browser does not show this: check Back on a simulator.

**Never tried:** a real iPhone, an iOS older than 26.2, another model of iPhone, another Mac. In the installed app, whether typing in the search box takes the list back to the top was not settled: the simulator's typing there is not steady.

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
| 13 | [MCP server: the first real sign-in, and a live check of the verbs](mcp-live-check.md) | gated | S |
| 15 | [MCP server: see and take back approved agents, and verbs for a rep's daily work](mcp-agents-and-verbs.md) | gated | L |
| 16 | [A verification record behind the 95% promise](verification-record.md) | gated | M |
| 17 | [The first donation and receipt, end to end](first-donation-and-receipt.md) | gated | S |
| 19 | [Join two accounts into one](join-two-accounts.md) | gated | L |
| 21 | [My email with a sponsor: the looks nobody has made yet, and what is left to build](gmail-punchlist.md) | gated | M |
| 22 | [The sponsor's timeline: the looks nobody has made yet, and what is left to build](timeline-punchlist.md) | gated | S |

Retired, so the numbers are not given out again: #3, fit on the sponsor record (pull requests 10 and 13); #9, facts for the three charities (pull requests 60, 76, 77, 78 and 80); #5, onboard the first rep (pull requests 17, 41 and 86; its FAQ, script and email came through cards #8 and #9); #10, switch on what is merged (pull requests 61, 83 and 90; what is left to switch on is card #7's phone calls, in that card); #8, charity facts (pull requests 48, 49, 50, 51, 53, 54, 67, 68 and 89; the live check passed on 2026-12-07, apart from the form as seen by a rep, which the owner chose to skip); #2, research backfill (pull requests 5, 11, 21, 85, 92 and 75; the website pass is loaded for every active sponsor, and bulk-accept saved the high-confidence websites and phones on 2026-12-07; people, fit and the lower-confidence website phones stay in the Suggested panel for reps); #4, relationships and my calendar (pull requests 18, 19, 20, 26, 27, 43, 71, 73 and 79); #6, locked in: one rep, one charity, one sponsor (pull requests 30, 31, 32, 42, 44, 55, 64, 70 and 87; the two-person live check passed on 2026-12-08, with two test accounts signed in through card #12 in the iPhone simulator, one in Safari and one in the installed app; the line on a Search result was read in a desktop browser, because the simulator's browser crashes on the Search page); #1, a tutorial for new users (pull requests 8, 9, 15, 26 and 95; both parts of its phone check passed, part 2 on 2026-12-08 as a test account that is a Rep, signed in through card #12 in the iPhone simulator, which the owner chose over waiting for a real new person's first sign-in; the top bar and the tabs answering a tap while the tutorial is up were seen on the live site the same day, on the phone and on a wide screen); #14, FAQ and call script (pull requests 121, 123, 126, 131 and 132; both migrations were run on 2026-12-10 and the live site was looked at the same day, signed in, in a sandbox charity, as the owner and as a test Rep signed in through card #12; the owner kept both recommended answers, so a rep still adds an FAQ entry and only an admin changes, deletes or reorders one, and the call script opens from a sponsor's page only; a Rep adding an entry, and an admin who is not a super admin, were not tried on the live site); #12, test device (pull requests 98 and 169; switched on on 2026-12-08, and all seven steps of its live run passed, the last on 2026-12-10, when an invite of a test account to a real charity was refused by the database's guard; the owner kept the Test device link on the public sign-in screen; how to sign a test account in and how to drive the simulator are now under "Test accounts" in this file); #18, the Search page crash (pull requests 140, 149, 158, 176 and 181; Search loaded its whole list by itself, the Ledger drew every row, the search box scrolled away, and Back from a sponsor landed at the top of the Ledger in iPhone Safari: all four are mended and live; the crash was the iOS 26.2 simulator's, not the page's; the owner had the six steps run on an iOS 26.4 simulator on 2026-12-10, not on a real iPhone, on the live site in Safari and in the installed app, and nothing crashed; Back was seen right on the live site after pull request 176, 2 of 2; what the card learned is now under "The stand-in, and the simulator that crashes" in this file). The next new card is #20.

**Picking up cold?** Start at "Where every card stands", just below. For the phone work, card #7 has a "Pick up here" of its own.

### Where every card stands

This table was card #5's until that card was retired on 2026-12-07. Each open card's session keeps its own row and takes it out when the card is retired. Where a row and its card differ, the card's own front matter is right.

| Card | Left to do | Who |
|---|---|---|
| #7 calls and texts | Step 1 is merged and not switched on. Its migration was run and its two functions deployed on 2026-12-10. Twilio's compliance profile was approved the same day, and the first charity's number was bought in a sub-account of its own. The line is under a sandbox charity for the test call, the two Twilio secrets are set, and two real calls went through, each with its notice, recording and History note. Calls work end to end in the sandbox charity, with a ringing panel. Left: the transcript, which Twilio refuses until the account accepts its AI/ML addendum (the owner's to accept), then the line moved to the first charity. The card's "Start here, 2026-12-10 evening" is the hand-over. Calls spoken through the browser, "Talk here", are merged in pull request 166 and switched on in the sandbox charity since 2026-12-10: migration run, functions deployed, the charity's API key made and saved, the line's switch on. Its first call connected and the sponsor heard nothing, because the browser gave the page a silent microphone; pull request 179, merged the same day, is the fix. Left: one real call from a computer with both sides heard. Pull request 180, merged the same evening and not yet tried with a real call, gives every call one screen with the call script and the FAQ on it and lets Talk here run on a phone. The owner also asked whether the spoken notice can be turned off and has not chosen. The owner accepted Twilio's AI/ML addendum in the charity's sub-account that night; no call since, so no transcript is proven yet. Pull request 184, merged the same night and not yet tried with a real microphone, adds "Test my microphone": a rep hears themselves played back and picks the microphone calls use. The owner also asked for live transcription to be researched, not built. The owner's first full test that night proved Call here and the microphone fix, and found three things, fixed in pull request 188, merged that night with its two functions deployed; the transcript was refused again on the next call; pull request 189 sent the request as Twilio's own example does, and Twilio then took it; the transcript it sent back was misread as a failure because its status came in capitals, which pull request 190 fixed; the first transcript was filed on 2026-12-11: the top bar did not follow a sponsor opened by a link from another charity, a phone that silences unknown callers never rang (now a "My phone is not ringing" button and what to try), and Twilio refuses the transcript request as malformed. Step 4, the meeting link, is switched on since the evening of 2026-12-07 and never used: the owner saves a link in Settings and one email goes out with it. Step 3, materials, waits on its first real link, file and email. Step 2, calls coming in, is built and hidden (pull request 213). Step 5, texts, is built and hidden behind a switch on the line (pull requests 229, 235 and 236, merged 2026-12-11, the two functions deployed, the migration not yet run when this was written): sending waits on the texting registration at Twilio. | The owner, to accept Twilio's addendum and to say yes to switching Talk here on; then the owner's yes to move the line |
| #11 users and charities | Asked on 2026-12-07. The owner chose one account in several charities, set from Admin, Users, over linked accounts. Three small pull requests: charities on each row and a sheet to add or take out (pull request 97, merged and live); Add a user (pull request 100, merged and live); and a mend to the invite function (pull request 102, merged, and `invite-user` deployed on 2026-12-08). All three are live. The owner took the recommended answer to the card's four questions on 2026-12-08; the one that needs code, a filter for accounts in no charity, is pull request 109, merged and live. Everything the card set out to build is built. First use began on 2026-12-10: the first add from the sheet and the first take out passed in a sandbox charity. No invite has been sent yet. | The owner gives an address for the first invite from Add a user and names an account for the first invite through the mended function, then names which account each person keeps and which spare accounts to take out |
| #13 MCP live check | Asked on 2026-12-07: verbs for an agent, at mcp.charitytooling.com. Built as pull request 101, merged and switched on on 2026-12-08 on the owner's word: `admin-reset` and `test-sign-in` deployed, Supabase's OAuth server on, the Worker deployed. Every piece answers from outside. No agent has signed in yet, and no verb has been called on live data. Left: connect an agent, sign in, approve it, call `whoami`; then the card's check of the verbs and of what a rep's agent is refused. | A person with an account, for the sign-in; a session can do the rest beside them |
| #15 MCP agents and verbs | Written 2026-12-10 from card #13's "Seen and not built". Step 2 is merged as pull request 122 and live: five verbs that read sponsors, notes, follow-ups and donations. The Worker was deployed 2026-12-10 at version 0.3.0. Step 1 is merged as pull request 127 and live: Settings, Agents lists the agents a person approved, with Take back. It is hidden until a person has approved one, so nobody has seen it with a real agent. Step 3 is merged as pull request 130 and switched on: verbs that add a note, add a follow-up and mark one done. The owner said yes to them on 2026-12-10 and the Worker was deployed with them the same day. No agent has signed in, so no verb has been called on real data. Step 4 is merged as pull request 152 and live: `add_member` and `add_user`, card #11's two ways of adding a person. The Worker was deployed at version 0.4.0 the same day. Every step is built, and no verb has yet been called on real data. | Card #13's check is the first sight of Agents and of the reading verbs on real data; then the three writing verbs are tried in a sandbox charity, then `add_member` with a test account |
| #16 verification record | Written 2026-12-10. The home page promises a Form 990 check and a yearly re-check, and the app recorded neither. Built the same day and merged: a table of checks; a Verification card on the charity's admin page (pull request 128); one mark for each charity on Admin and on Admin, Charities, for a super admin (pull request 129); and a block in a super admin's activity digest naming each check that is due (pull request 133). The migration was run on the owner's word on 2026-12-10 and read back, and `activity-digest` was deployed the same day as version 7. The owner answered the four questions the same day, each as recommended and as built: flag only; the charity's admins see their latest check read-only; the home page's wording stays; no public roster for now. The card and the marks are live for a super admin, and a session read them on the live site on 2026-12-10, in the owner's sign-in: "Sandbox" on the two sandboxes, "Never checked" on the third, a card on each admin page. One made-up check was recorded on a sandbox charity the same day, on the owner's yes, and read back; that sandbox's card was then read as its own admin, a test account in the simulator: no form, and "by CharityTooling". No real check is recorded. The one digest recipient switched on is not a super admin, so the block reaches nobody yet. | The owner: the first real record, and a super admin as a digest recipient if the block is wanted |
| #17 first donation and receipt | Written 2026-12-10, and walked the same day. The path is read and written into the card; `node scripts/receipt-replay.mjs` renders a receipt from made-up records; what that found is fixed (pull request 124, merged, `send-receipt` deployed). The first gift on the live site was recorded and edited in a sandbox charity, two receipt emails went to an address the owner named, and the stored PDF read right on every line. The walk found three more faults, fixed in pull request 134, merged and live with `send-receipt` deployed again: a new gift read "edited", the PDF link opened as a pop-up, and untidy numbers inside the PDF. The migration `20261210170000_donation_edit_stamp.sql` was run and read back the same day, on the owner's word (pull request 150 mended the file first). The owner confirmed both emails arrived and their PDFs open, and answered the receipt questions the same day. The owner also asked for a dramatically better-looking receipt PDF and a review of the receipt before it is sent; both are built and live, with the owner's answers. On 2026-12-11 the review's edit boxes went live (pull request 196, its migration run and read back) and a walker walked all three walks: the edit boxes passed; a teammate sees a gift and a member of another charity does not, both passed with a test account on a simulator; the one send to an example.com address was refused by the mail service, and went instead, on the owner's word, to the mail service's own test address, where it was sent. The walks found eight small faults, three of them on an iPhone; seven are mended in pull request 217 the same day, and the date box's mend was spread to every date and time box in pull request 222; the mends are not yet looked at. The one test send was made the same day, to the mail service's own test address. | "Pick up here" in the card: a look at the mends on the live site and an iPhone, and three things to ask the owner |
| #19 join two accounts | Written 2026-12-10 so the idea is not lost, and the owner said the same day that it is wanted: it will rarely be needed, but the tool has to be there when it is. Nothing is designed or built. The card now holds a draft list of every column that points at an account, 48 of them, each with a rule: move, keep, or refuse the join. It was drafted from the migrations in this repo, not from the live schema, and CaseTooling's columns are missing. On 2026-12-11 the list was checked on a throwaway database built from those migrations, a first pass: the same 48 columns, with one line mended (an account that wrote a note cannot be deleted). The card's read-only query ran there and was widened; it has not been run on the live schema. The card also lists five ways to make a copy of the database, with what each needs from the owner. Still true: it rewrites history across every app on the shared project, and there is no copy of the database to try it on. | The owner pastes the card's read-only query into the SQL editor and gives a session the result, to check the list against the live schema; the owner also reads the draft rules, tells the other apps' owners, and picks how a copy of the database is made |
| #21 my email with a sponsor | Written 2026-12-11 as a punchlist, at the owner's ask. Everything built is merged and live (pull requests 232 to 282, listed in the card): the function, its tables, the fold on a sponsor's page, a charity's mail domains, connecting a Google mailbox on Settings. Proved only against made-up Gmail answers. Left: eleven looks, the first of them the first real look at real mail; one question about the domains Settings names; and five pieces offered and not built. | The owner makes the first real look. A session ticks the list and builds what the owner picks from "Not built". |
| #22 the sponsor's timeline | Written 2026-12-11 as a punchlist, at the owner's ask. Everything built is merged and live (pull requests 230, 234, 239, 242, 243, 253, 255, 268): a sponsor's History as one list, the Activity page, a line's next move, and email delivery status, which was switched on the same day. None of it was built against real activity. Left: nine looks, the first being one real send to prove delivery status; twelve picks the owner has not confirmed; three pieces named and not built, the largest being a sponsor's email replies. | The owner's word for the one real send; any session or the walker for the read-only looks |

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
- **Card #18 left 13 organizations in one sandbox charity's ledger,** swiped in from Search on 2026-12-10 while its steps were run. They are test rows in a sandbox, and the owner's to archive or keep.
- **What card #18 saw and did not build,** all on the iOS 26.4 simulator on 2026-12-10. All five were mended on 2026-12-11, and none has yet been seen on a phone. The last two were mended without a simulator to show the fault first, so they are the ones to look at hardest. In the installed app: the public page's top bar now keeps clear of the iPhone's status bar and carries a Sign in link (`src/components/PublicLayout.tsx`), and the blank band of about 62 points between the top bar and the page is gone, `safe-top` now being on the top bar alone and not on `<main>` as well (`src/components/Layout.tsx`). In Safari: a search that fails (it had shown the database's own words, "canceling statement due to statement timeout") now says so in plain words with a Try again button (`src/routes/Search.tsx`), and the query that timed out is as slow as it was; after Back the Ledger had shown its top for about half a second before Safari jumped to the kept place, and now starts at that place itself (`keptScroll` in `src/routes/Ledger.tsx`); and a sponsor's page opened from the middle of the Ledger had started a little way down, its heading partly under the top bar, and is now sent to its top and held there for a moment (`useStartAtTop` in `src/lib/scrollToTop.ts`). If either of the last two still shows, read `window.scrollY` and `visualViewport.offsetTop` on the page as it stands and put the numbers in the report.

### Notes for any session

Learned on cards that are now retired, and true of this repo in general:

- **The app cannot run against a backend locally.** There is no `.env.local` and no test database. `npm ci`, then `npm run build`, is the check before a merge; the live site is the check after.
- **`npm run build` rewrites `tsconfig.app.tsbuildinfo` and `tsconfig.node.tsbuildinfo`**, which are tracked. Put them back with `git checkout --` before committing.
- **A session cannot sign in to a real account.** The owner signs in to charitytooling.com in the session's browser pane; the session then works as the owner. The pane's sign-in can be gone the next time it is looked at; the owner then signs in again. A test account, which lives only in a sandbox charity, is signed in on the simulator from Admin, Test sign-ins, with nothing typed: "Test accounts", near the top of this file, says how. A session approves only a label it has just put on a screen itself.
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
- **When a send fails, the app says only "Edge Function returned a non-2xx status code".** The reason is in the function's answer, which the composer does not show, and the function's Logs page in the dashboard shows only the status. A 502 from `send-email` is the mail service refusing; the function passes its words on in the answer. When the database refuses, with a `raise exception` in a trigger, its words are in the Postgres log, under Logs in the dashboard: a read that changes nothing. A session's browser pane recorded no network requests on 2026-12-10, so the answer could not be read there.
- **Every session's browser pane shares one sign-in and one remembered charity.** The charity in the top bar can change under a session while another one works. A page keeps its own copy until it is reloaded or another page is opened, so read the top bar right before any write. Sign out in the app ends the sign-in in that browser only, since 2026-12-08. Every session's pane is the same browser, so it still signs every pane out; the simulator and the owner's other devices stay signed in.
- **The repo is public.** No real person's name, email or live record goes in a card, a commit or a pull request.
