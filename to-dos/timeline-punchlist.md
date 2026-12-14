---
name: "The sponsor's timeline: the looks nobody has made yet, and what is left to build"
number: 22
phase: 2
title: History and Activity
stage: Live checks
group: gated
status: asked 2026-12-11 by the owner, as a punchlist · everything built is merged and live (pull requests 230, 234, 239, 242, 243, 253, 255, 268) · delivery status is switched on and has not handled a real message · the same day the thread for card #22 built the drawn check of the next moves (291), three tie-ins (292, 294, 295, 302) and mended the walker's six faults (297, 298, 300, 301), all merged and live, and `activity-digest` was deployed for the digest's links · of that day's work the browser walker saw the six mends and a member's Activity link on the live site the same day, and the digest's links are not yet seen · look 5's archived sponsor was seen on 2026-12-12, with one small fault on the Activity page, mended the same day in pull request 347 and seen mended on the live site at 04:43 UTC · the "By" picker was seen the same hour · wound down 2026-12-12 with nothing owed · look 9 passed the same day on an iOS 26.4 simulator, in Safari and in the installed app
summary: >
  A sponsor's History is one list of every call, email, note, meeting and follow-up, with texts
  and saved Google Mail joining it; an Activity page shows the same across the charity; the
  newest call, email and text each offer a next move; emails say whether they were delivered.
  All of it is live and none of it was built against real activity: the checks use made-up rows.
  This card is the looks still to make, the one real send that proves delivery status, the twelve
  picks (kept by the owner on 2026-12-11), and what is left of three pieces that were named and
  not built: one is built, one waits by the owner's choice, and a sponsor's email replies go by
  route A, chosen by the owner, and wait on card #21's first real look.
next: Check live delivery outcomes with approval and review the local recipient fixes.
size: S for the looks · a sponsor's email replies are an L by either route
blocker: Looks 1, 2 and 10 are each a real email to a real address, so they wait on the owner's word. The email replies wait on the owner's first real look at real mail (card #21's look 1). Nothing else is blocked.
---

# The sponsor's timeline: the punchlist (#22)

## Local review with [#28](contact-rules.md) · December 13, 2026

On `codex/ct-22-history` from `96ef720`, History and Activity now use the [same recipient and matching rules](../docs/contact-rules.md#matching-email-in-history-and-activity). Duplicate provider records keep one outcome. A retry with a different message ID has its own row. No note carries that ID, so competing same-subject notes and all payment instruction notes remain separate. A receipt can offer Write again only to one current person matching its logged address. Tied newest entries offer no shortcut.

**Local evidence.** `node scripts/timeline-check.mjs` passed 598 checks, including rendered rep and admin views. `node scripts/email-webhook-replay.mjs` passed 19 simulated checks including repeated and out-of-order events. `npm run lint` and `npm run build` passed on Node 20. No real account, messages or database writes were used.

**One-minute review.** Run the two scripts above. In [the timeline fixtures](../scripts/timeline-check.mjs), find “Overlapping mail” and check that both notes survive, only the first send bounced and a successful retry offers its own action. Find “Activity links to the exact” to see the non-primary receipt link and the missing-person case.

**Still open.** Review the separate notes and suppressed shortcuts. The Activity contact join and the actual composer opening still need a connected walkthrough. With approval, verify provider delivery, bounce and the stored receipt in looks 1–3, then the digest links in look 10. Live call and text checks in looks 5–8 and the dependency on #21 remain. This local pass signs off none of those looks.

## Pick up here

Written 2026-12-11 by the session that built the timeline, at the owner's ask ("save this (what
we need to do) to a punchlist card in case we run out of tokens"). Tick an item in a pull request
when it is done, with the date and who saw it. Retire the card when the looks are made and each
piece under "Not built" is built or dropped. The picks are settled: the owner kept all twelve on
2026-12-11.

**On a phone, 2026-12-13, 17:37 to 17:44 UTC, the phone walker: look 9's gap and look 5 pass.** On an iPhone 17 Pro simulator (iOS 26.4.1, 402 points wide, the run's own macOS account), in the installed app as the second test account, first sandbox charity, dark, on the build the app loaded at about 17:36 UTC. *Look 9's one gap, the Activity page in dark in the installed app: passes.* Every chip and picker readable ("7 days", "30 days", "90 days", "Everyone", "Any outcome", "All 26", "Calls 18", "Emails 4", "Notes 4"), nothing runs off, and scrolled to its end the last line is whole above the bottom bar. *Look 5, an archived sponsor offered no next move: passes.* "Test sponsor, card 17" was archived at 17:42 UTC with "Archive & leave note" (a Research note, a test row). On Activity its note shows under Today and its receipt email of 7:57 PM offers no "Write again", while the other test sponsor's email still does. Its own page reads "Archived on 12/13/2026. Restore to edit." with Restore; History has five lines, no "Write again" and no composer. Restored at 17:43:41 UTC: the composer is back, "Write again" is back on the 7:57 PM email, and no window opens unasked. The note was deleted at 17:44:10 UTC, so the sponsor is as it was (All 4). *Look 3, "View the email" on the receipts already there:* each offers it, and it opens to "The app kept no copy of this email's words, only that it was sent.", as the browser walker found at a computer's width. *Not seen:* the new receipt of look 3 (one send to a real inbox, the owner's typed line), "Call again" in looks 5 and 6 (a real call nobody answered), looks 7 and 8 (a real text or voicemail and the texts switch).

**Where this card stands, 2026-12-11 (the thread for card #22).**

- The twelve picks are kept as built. No code changed for them.
- The drawn check of the next moves on the sponsor's page is built and ticked under "Not built"
  (pull request 291).
  The drawing showed no layout fault in `src/routes/Contact.tsx`. It did show a fault in the
  check itself, mended with it: the made-up rows were pinned to noon UTC on 2026-12-11, so from
  three hours later `timeline-check` failed on `main` on a line that had nothing wrong with it.
- A sponsor's email replies: both routes are costed under "Not built". The owner chose route A
  on 2026-12-11 and that nothing of it is built until their first real look at real mail (card
  #21's look 1). Nothing of either route is built.
- The Activity page past 1,000 rows: the owner chose to wait until a charity sees the notice,
  and kept it held when asked again that evening.
- What only the owner can do for this card (the addresses and the word for looks 1, 2 and 10)
  is also on the Owner's list, card #24 (`to-dos/owners-list.md`). The card stays open for the
  walker's looks.
- Three tie-ins were asked for the same day and are listed under "Not built": the Activity
  page's filters in its address (built), a "By" picker on History (built), and links into
  Activity from members' rows (built) and the digest email (built, and its function deployed).
- The browser walker's six faults of 2026-12-11 are listed under "Not built", each with where
  it stands.
- All six are mended and merged (pull requests 297, 298, 300, and 301 for the chips under an
  outcome, which the owner answered). Each mend wants the walker's look.
- The owner answered the digest email's links the same day: rep names where a digest covers
  one charity, one link per charity where it covers several. It is built and merged, and
  `activity-digest` was deployed from `main` on the owner's yes the same day. No digest has
  been sent since, so look 10 is still to make. See tie-in 3.
- Next for whoever picks this up: route A for email replies, after card #21's look 1. The
  walker's looks at the mends and at the "By" picker were made on 2026-12-12 and pass.
- Wound down 2026-12-12 at 00:35 UTC. Nothing of this card is open, unmerged, unrun or
  undeployed: no branch with work on it, no migration, and `activity-digest` is live at version
  12, the same as `main` at 6c2edf6. The thread wrote nothing on the live site: no test row, no
  switch, no setting.
- For a session on another computer: `npm ci`, then `npm run lint`, `npm run build` (put the two
  `tsconfig.*.tsbuildinfo` files back afterwards), `node scripts/timeline-check.mjs` (503
  checks on `main` at f4b13b9) and `node scripts/verification-digest-replay.mjs` (10 checks).
  In a worktree made before a dependency was added, lint fails on a missing module until
  `npm ci` is run.
- 2026-12-12, a mend thread for this card: the one fault of look 5 (the Activity page offered
  an archived sponsor "Write again") is mended, merged and live (pull request 347), and the
  browser walker saw it mended the same day. It owed no migration and no deploy. What a new
  session should know of it:
  - the rule "an archived sponsor is offered no next move" is in one place, `followOns` in
    `src/lib/timeline.ts`. A page tells it which sponsors are archived (its second argument).
    A sponsor's page does so through History's `archived`; the Activity page from the
    `archived_at` its reads now bring with each sponsor's name. A new page that offers next
    moves passes the mark the same way and adds no check of its own;
  - on the Activity page a sponsor whose record is not in hand (still being read, or not the
    reader's to read) is offered nothing either;
  - archiving or restoring a sponsor refreshes the Activity page's reads
    (`invalidateAfterCustomerWrite` in `src/state/customers.ts`), so no reload is needed;
  - the thread wrote nothing on the live site and left no branch, server or simulator. The
    card's next step is unchanged: see `next` at the top.

**The ask, in the owner's words.** "a more proper CRM ... where we can see every attempted call,
email sent, and text message", and on 2026-12-11: "can we add to google email tools ... so we can
build the basis of a timeline in the app for all communication?"

**Where it stands.**

- **Live, no migration needed for any of it:**
  - A sponsor's **History** as one timeline: chips that add up to All, "Last tried / Last
    answered", recordings and transcripts on calls, "View the email" on emails (230, 234, 255).
  - **Delivery status** on emails the app sends: Delivered, Delayed, Bounced, Not sent, Marked as
    spam (239). The function `email-webhook` is deployed; the webhook is set at the mail service
    and its signing secret is a function secret, both since 2026-12-11.
  - The **Activity** page at `#/activity`, linked from My activity (242, 268), with its filters
    in its address since 2026-12-11.
  - A line's **next move**: Call again, Call back, Write again, Reply (253).
- **Other threads' work that shows on the timeline:** texts (card #7; hidden until a line's text
  switch is on) and saved Google Mail (card #21).
- **Checked:** `node scripts/timeline-check.mjs` (503 checks, made-up rows; History, the Activity
  page and the whole sponsor's page are drawn to text),
  `node scripts/email-webhook-replay.mjs` (19 checks, made-up signed messages),
  `node scripts/receipt-replay.mjs`, `npx tsc -b --noEmit`, `npm run build`.
- **Seen on the live site** by the browser walker on 2026-12-11, as the owner, in a sandbox
  charity: item 4 whole (ticked), and items 3, 5 and 6 in part. What is left of each is written
  under it, and the six faults it found are under "Found by the browser walker". Items 1, 2 and
  7 are with the owner as questions; 8 and 9 are other threads'.

**The rules that hold.** No real person's or organization's name, address or number goes in the
repo. The mail service's signing secret is a function secret the owner set; it is never asked
for, opened or written anywhere. A real send, a real call or a real text needs the owner's word.

## Looks to make

Each is built and live. Sandbox charity, phone and computer width, light and dark.

- [ ] **1. One real email proves delivery status.** From a sponsor's page, send an email to an
  address that accepts mail (the mail service refuses example.com). Reload the sponsor after
  about a minute: the email's line in History reads **Delivered**. The webhook's page at the mail
  service shows each message and the answer it got: `ok` means the status was written;
  `ok-unknown-email` means mail that is not one of this app's sponsor emails, which is expected;
  `invalid-signature` means the saved secret is not that webhook's. Emails sent before
  2026-12-11 stay at "Sent".
- [ ] **2. A bounce.** Send one to an address that does not exist at a real domain. The line
  reads "Bounced: it did not arrive", in red, with "Sent to (address). Check the address before
  writing again." and no "Write again" under it.
- [ ] **3. A receipt's email can be read.** Record a test donation and send its receipt. The
  receipt's line in History offers "View the email" and opens the receipt as it was sent.
  Receipts sent before 2026-12-11 have no words kept and offer nothing.
  Seen in part 2026-12-11 17:45 UTC by the browser walker, 1050 wide, light: the four receipts
  already there, the newest sent at 06:43 UTC that day, each do offer "View the email", and it
  opens to "The app kept no copy of this email's words, only that it was sent." So "offer
  nothing" above is not what the page does: the page or this line wants changing. The new
  receipt itself is not made: it is a row and a send, and waits on the owner's typed word.
  Read again 2026-12-13 at 17:13 UTC by the browser walker, as the owner, first sandbox
  charity, 1280 by 800, dark, on the build `index-D2GXRJjv.js`: "Test sponsor, card 17" holds
  three receipt emails, the newest sent on 2026-12-11 at 01:57 UTC, and its "View the email"
  still opens to "The app kept no copy of this email’s words, only that it was sent." No
  receipt in a sandbox charity was sent after the words began to be kept, so the look still
  needs one new receipt. That is a send to an address that takes mail (the mail service
  refuses example.com outright: card #17, 2026-12-13), so it waits on the owner's own typed
  line, which was not given this run.
- [x] **4. History reads right.** On a sponsor with calls, an email and notes: one list, newest
  first; an app call's own note is not a second line; the chips add up to All and each one
  filters; "Last tried" and "Last answered" name the right lines; times are to the minute; a
  rep's own note can be edited for a day and deleted; a call's or an email's line cannot be
  deleted, only a rep's words on it.
  Seen 2026-12-11 17:42 to 17:46 UTC by the browser walker, as the owner, first sandbox charity,
  on two test sponsors (18 calls; 3 emails and a note), at 1050 and 375 wide, light and dark:
  all of it holds. Edit and Delete on a note were seen and not pressed. At 375 nothing runs off
  and the bottom bar clears the last line (in a browser, not on an iPhone: item 9 stands).
- [ ] **5. A line's next move.** A sponsor whose newest app call was not answered shows "Call
  again" under that line and under no older one, and it behaves as the Call button at the top
  does. "Write again" under the newest app email opens the email window on that same person.
  After an answered call or a meeting, "Call again" is gone. An archived sponsor offers none.
  Look only: open a window and close it, place no call.
  Seen in part 2026-12-11 17:46 UTC by the browser walker, 1050 and 375 wide: "Write again" is
  under the newest app email only, opens the email window with To filled and Send greyed, and
  Cancel closes it; after an answered newest call there is no "Call again". Not seen, for want
  of a row in either sandbox charity: "Call again" under an unanswered newest call, and an
  archived sponsor. Each needs a test row made, which waits on the owner's typed word.
  Seen 2026-12-12 03:46 to 03:48 UTC by the browser walker, as the owner, first sandbox
  charity, 1050 wide, light, on the owner's typed yes for test rows there: the test sponsor
  with three receipt emails was archived with a note. Its own page then offers no "Write
  again" and has no composer. Restored, "Write again" is back under the newest email and no
  window opens unasked. **One small fault, not mended:** while the sponsor was archived, the
  Activity page (`?days=30`) still showed "Write again" on its newest email. The link carries
  `?compose=primary`; pressed, it opens the archived sponsor's page with no window, and the
  mark drops out of the address. So Activity offers an archived sponsor a move that leads
  nowhere, where this look says it offers none. The sponsor was restored and the archive
  note deleted. Still not seen: "Call again" under an unanswered newest app call, which needs
  a real call that nobody answers, on the owner's own line.
  **The fault is mended, 2026-12-12, pull request 347, and was seen mended on the live site the same day** (the paragraph that ends this look). The
  Activity page never read the archived mark, and the rule lived only in the sponsor's own
  page. Now `followOns` in `src/lib/timeline.ts` holds it for both: each page says which
  sponsors are archived, and those are offered no call, email or text move. It was true of
  "Open to call again", "Open to call back" and "Open to reply" too, not only "Write again".
  The Activity page's reads ask for `archived_at` beside the sponsor's name; archiving or
  restoring refreshes them, so the page need not be reloaded. Client only: no migration, no
  function. `timeline-check` tries the archived case on the rule and on the drawn Activity
  page. **The look:** as the owner, first sandbox charity, 1050 wide, light, on the build
  after `index-DJJKlmli.js`. Archive the test sponsor with three receipt emails, with a note,
  and open `#/activity?days=30` by the app's own links. A pass: none of its lines carries
  "Write again" or "Open to ...", none has an empty row, each is still listed and links to
  the sponsor, other sponsors keep their moves, and its own page still offers none. Restored,
  "Write again" is back on Activity and opens the sponsor's page with the email window.
  **Seen mended 2026-12-12, 04:42 to 04:45 UTC,** by the browser walker, as the owner, first
  sandbox charity, 1050 wide, light, on the build `index-DTY3sFLH.js` (the deploy of `dde3726`
  had ended; loaded twice). The test sponsor with three receipt emails was archived with a
  note, and the Activity page opened by the top bar's link and "30 days", with no reload. All
  six of that sponsor's lines are listed, each links to the sponsor, none carries "Write
  again" or an "Open to …", and none has an empty row (each is 81 to 85 px tall, as its
  neighbours are). The other test sponsor keeps its "Write again". Opened from its own line,
  the archived sponsor's page shows History with six lines, no "Write again" and no composer.
  Restored there, then back on Activity by the same links with no reload: "Write again" is
  back on its newest email, and it opens the sponsor's page with the email window, To filled
  and Send off. Cancel; nothing was sent. The archive note was deleted and the sponsor is as
  it was, with the phone walker's note left in place.
  **Seen again at phone width and dark, 2026-12-13, 01:43 to 01:45 UTC,** by the browser
  walker, as the owner, first sandbox charity, 375 by 812 as a touch device, dark, on the
  build `index-5huNYszU.js`, on the owner's typed line for test rows: it passes. The test sponsor with
  three receipt emails (it has four lines now: the test account's note is gone) was archived
  with a note. On Activity, opened by the top bar's link and "30 days" with no reload, its
  five lines are listed, each links to it, none carries "Write again" or an "Open to …", and
  each is 84 or 101 px tall with no empty row; the other test sponsor keeps its "Write
  again" (its line is 129 px tall). Nothing runs off sideways. Its own page shows "Archived
  on …. Restore to edit.", Restore and "Delete permanently", and no "Write again". Restored,
  "Write again" is back on its page and, with no reload, on Activity. The archive note was
  deleted, and after a reload the sponsor reads as found: All 4, Emails 3, Notes 1.
  **Seen a third time, at a computer's width and dark, 2026-12-13, 17:14 to 17:16 UTC,** by
  the browser walker, as the owner, first sandbox charity, 1280 by 800, dark, on the build
  `index-D2GXRJjv.js`, on the owner's line for test rows: it passes. Before: Activity over 30
  days reads All 27, with "Write again" on that sponsor's newest email (its line 109 tall)
  and on the other test sponsor's. Archived with a TEST note (kind Other), and Activity
  opened by the top bar's link and "30 days" with no reload: All 28; the sponsor's five lines
  are listed, each links to it, none carries a move, and each is 81 or 84 tall (the line that
  had "Write again" went from 109 to 84, so no empty row); the other test sponsor keeps its
  "Write again". Its own page reads "Archived on 12/13/2026. Restore to edit.", with Restore
  and "Delete permanently", no "Write again" and no composer. Restored, "Write again" is back
  on its page and, with no reload, on Activity, where it opens the sponsor's page with the
  email window, To filled and Send off. Cancel; nothing was sent. The TEST note was deleted,
  and after a reload the sponsor reads as found: All 4, Emails 3, Notes 1, "Last tried: 3
  days ago (email, sent)". Still not seen: "Call again" under an unanswered newest app call,
  which needs a real call that nobody answers.
- [ ] **6. The Activity page.** From My activity, "The charity's activity" opens `#/activity`.
  7, 30 and 90 days; Everyone and Me for a rep, plus each teammate for an admin; the outcome
  picker; day headings; each line links to its sponsor. On a computer the range chips and both
  pickers share one row. "Write again" lands on the sponsor with the email window open; "Open to
  call again" is on a row of its own under the sponsor's name and opens the sponsor.
  Seen in part 2026-12-11 17:46 to 17:49 UTC by the browser walker, as the owner, 1050 and 375
  wide, light and dark, on the build before pull request 292: everything named here holds but
  "Open to call again", which no row in a sandbox charity shows (the newest calls are answered).
  At 375 the chips and pickers stack and nothing runs off. Four faults came of it: see "Found by
  the browser walker" below.
  Seen again 2026-12-13 at 01:45 UTC by the browser walker, as the owner, first sandbox
  charity, 1280 by 800, dark, on the build `index-5huNYszU.js`: the three range chips (26 px tall),
  "Everyone" (136 by 33, four choices) and "Any outcome" (266 by 33) share one row; the
  chips read All 26, Calls 18, Emails 4, Notes 4 over seven days; the day headings and each
  line's link to its sponsor are there; dark draws; nothing runs off. "Open to call again" is
  still not seen: no row shows it, and it needs a real call that nobody answers.
  Seen again 2026-12-13 at 17:14 UTC by the browser walker, the same charity, width and
  theme, on the build `index-D2GXRJjv.js`, over 30 days: the three range chips (26 tall),
  "Everyone" (136 by 33, four choices) and "Any outcome" (266 by 33, four choices) share one
  row; All 27, Calls 18, Emails 4, Notes 5; the day headings read "Yesterday", "Fri, Dec 11"
  and "Thu, Dec 10"; nothing runs off. No line anywhere carries an "Open to …": every newest
  call in the charity was answered. Looks 7 and 8 were not made either: 7 needs a voicemail
  or a text from a number on file (the only text is the one real text, unfiled), and 8 needs
  a line's texts switch on.
- [ ] **7. A call back and a reply go to the number that rang.** With a voicemail or a text in
  from a number that is on file for that person, "Call back" or "Reply" shows. Change the
  person's number on file to another one: it is no longer offered.
- [ ] **8. Texts on the timeline**, once a line's text switch is on (card #7): a text out and a
  text in show in History under a Texts chip, and the newest text in offers "Reply".
- [x] **9. On an iPhone**, in Safari and in the installed app: History and the Activity page at
  phone width, with the bottom bar not covering the last line.
  Seen 2026-12-12, 04:24 to 04:26 UTC, by the phone walker on an iPhone 17 Pro simulator, iOS
  26.4, light, on the build `index-DJJKlmli.js`, in the first sandbox charity, Safari as the
  first test account and the installed app as the second: it holds in both. The Activity page
  fits (the range chips, "Everyone", "Any outcome", and the chips All 27, Calls 18, Emails 4,
  Notes 5), nothing runs off, and scrolled to its end its last line is whole above the bottom
  bar. A sponsor's History ends with its newest line whole above the composer and the bottom
  bar. A name on Activity opens that sponsor's page at its foot.
  Dark theme seen 2026-12-13, 01:46 to 01:50 UTC, by the phone walker on the same simulator, on
  the build `index-5huNYszU.js`, in the first sandbox charity: it holds. In Safari the Activity
  page draws in dark with every chip and picker readable, and scrolled to its end the last line
  is whole, the list's card ending 51 px (28 points) above the bottom bar. A sponsor's History
  in dark, in Safari and in the installed app, ends with its newest line whole above the folded
  composer. The Activity page in dark in the installed app was seen on 2026-12-13 at 17:37 UTC by the phone walker, on a second iPhone 17 Pro simulator (iOS 26.4.1), as the second test account: it holds (the paragraph "On a phone, 2026-12-13, 17:37 to 17:44 UTC" near the top).
- [ ] **10. The digest email's links.** On Admin, Activity digests, "Send test" on a
  recipient's row sends that recipient their digest at once. It is a send to a real inbox, so
  it is the owner's word at the time. Over one charity, each name under "People contacted" opens Activity for
  that rep, last 7 days; over several, the names are plain and one "Open Activity" line has a
  link for each charity, which moves the top bar to that charity first.

## Found by the browser walker, 2026-12-11

Looked at only, nothing mended by the walker. Each is small. Where each stands is under "The
walker's faults, 2026-12-11" below: 1, 2, 4, 5 and 6 were mended the same day (pull requests
297, 298 and 300) and 3 on the owner's answer (pull request 301), and each mend was seen by
the walker that evening.

1. **"Write again" on the Activity page, for a sponsor with no email on file, opens nothing, and
   then opens the next sponsor's email window unasked.** Pressed: Activity, "Write again" under
   the newest email of a test sponsor whose only email was a receipt sent to a typed address.
   Expected: no "Write again" there (the sponsor's own History offers none), or a window, or
   words saying why not. Came: the sponsor's page with nothing opened. Then, without leaving the
   Contact page, another sponsor's address typed in the address bar: that sponsor's email window
   opened by itself with To filled. Twice. Through the Ledger it does not happen. In
   `src/routes/Contact.tsx` the `compose` word in the address sets the window open before it is
   known that there is an address to write to, and it stays set while the page stays mounted.
2. **The "Whose activity" picker names a teammate with no saved name twice**: the first part of
   the address, then the same in brackets (`src/routes/Activity.tsx`, where the option is drawn).
3. **With an outcome picked on the Activity page, the chips still count every line** ("All 26"
   over a list of 10). With a teammate picked they follow. It may be meant; it reads as a fault.
4. **At 375 wide, in History, "Last answered" breaks over two lines** beside a one-line "Last
   tried", and its value wraps.

5. **A rep's id in the Activity page's address that is nobody in the charity stays in the
   address** while the page shows Everyone, also after another filter is pressed, so the address
   no longer says what is on screen (pull request 292).
6. **The "Activity" link on a member's row is 44 by 24 px at phone width,** with no wider press
   area around it (pull request 295). The other small links of the app take 44.

Faults 2 and 3 were still there on the build of 18:09 UTC.

Seen and not counted as faults: "My email with this sponsor" shows on a sponsor with no email
address; History's chips are 26 px tall at phone width.

## The twelve picks, kept by the owner

**Kept on 2026-12-11.** The run's main session put all twelve to the owner on one sheet, marked
"keep all twelve as built", and the owner said to go ahead with the marked picks. So each of
these stands as it was built, and none is waiting on a word any more. A change of mind later is
still a small pull request.

1. A call note typed by hand counts as a try, never as "answered". Only what the app knows was
   answered counts, plus a meeting note.
2. Follow-ups show in History, under Notes, dated when they were made.
3. A call in that nobody took sits in History by its time, not in a box at the top.
4. A call's or an email's line cannot be deleted, because it happened. Only a rep's own words on
   it can be.
5. Opens and clicks are not tracked.
6. A receipt's words are kept in the email log, like every other email's, so it can be read back.
7. A bounce is a red line that names the address. It raises no task and no flag on the sponsor.
8. The Activity page is its own page linked from My activity, with no button in the bottom bar.
9. Every member sees everyone's lines there, or their own; only an admin picks out one teammate.
10. Follow-ups are not on the Activity page; the Calendar has them.
11. Only the newest call, email and text of a sponsor offer a next move, and a bounce offers none.
12. Nothing is called or sent from the Activity page; its next moves are links to the sponsor.

Changed by the owner on 2026-12-11: every line counts under exactly one chip ("make the chip
counts sum"), so a typed call note is under Calls and not under Notes as well.

## Not built

- [x] **A drawn check of the next-move buttons on the sponsor's page (S).** Built 2026-12-11 by
  the thread for card #22 (pull request 291), as the last part of `node scripts/timeline-check.mjs`. It draws the
  whole sponsor's page (`ContactPage` in `src/routes/Contact.tsx`) to text for a made-up sponsor
  and reads the moves off History's lines, 39 checks over 15 drawings:
  - the newest call, email and text each end in their move, and the older ones in none;
  - each move is a row of its own at the end of its line, holding one control, drawn as a link
    in the accent colour and never as one of the big buttons at the top;
  - "Call again" and "Call back" are a button that rings the rep's proved phone, or a link to
    the rep's own dialer where there is no proved phone, no line, or a number the line cannot
    ring;
  - "Reply" is not offered where the charity has no line, the line's text switch is off, or the
    number on file is not the one that texted; "Call back" only at the number that rang, the
    sponsor's front door included;
  - "Write again" goes by the address of the person the email was to, and by the primary
    person's for an email to nobody in particular; a bounce on top offers none;
  - nothing is offered for a person no longer on the sponsor, for a sponsor with nothing on
    file, or for an archived sponsor, and none of these leaves an empty row;
  - React says nothing about any of the drawings.

  **What it found.** No layout fault on the sponsor's page. Each rule above was also broken on
  purpose once (the archived check taken out; the link look swapped for a big button) and the
  check caught it. It found one fault in itself, mended in the same pull request: see "Where
  this card stands". **What it cannot show:** where a move lands at a phone's width, and what a
  press opens. Those are the walkers' item 5.
- **The Activity page past 1,000 rows (M, needs a migration). Waiting, by the owner's choice on
  2026-12-11: nothing is built until a charity sees the notice.** Each table is read to its
  newest 1,000 rows for the chosen range, and the page says so when it cuts off. When a charity
  sees that notice on 7 days, the page needs one database view (`union all` over calls, emails,
  notes and texts with one `order by ... limit`, `security_invoker` on) and paging over it.
- **A sponsor's email replies on the timeline. Route A, chosen by the owner on 2026-12-11;
  nothing is built, and nothing is to be built until the owner's first real look at real mail,
  which is card #21's look 1.** The owner's answer was to the main session's sheet, where the
  marked pick read "A, not built until your first real look at real mail". The biggest gap. A reply shows only if a rep saves the Google Mail
  conversation (card #21), so "Last answered" can understate. The two routes are costed below.

### Three tie-ins, asked 2026-12-11

The owner asked how the Activity page and a sponsor's History should be tied into the app, so
that one rep's calls, texts and emails with one sponsor can be seen. The run's main session put
three small pull requests on a sheet, in this order, and the owner answered "Yes, build them".
A tab in the bottom bar was not asked for and is not to be built (pick 8 stands).

- [x] **1. The Activity page's filters in its address (S).** Built 2026-12-11 (pull request 292) by the thread for
  card #22. Whose lines, how far back and which outcome are read from the address and written
  to it: `#/activity?rep=me&days=30&outcome=unanswered`. What the page starts on (everyone, 7
  days, any outcome) is left out, so the plain address is unchanged. A change of filter takes
  the place of the address as it was, so Back leaves the page. Nothing else visible changes:
  the chip (All, Calls, Emails...) is still the page's own. A teammate's id in the address is
  honoured for an admin alone, as the picker is (pick 9); for anyone else, and for an id that is
  nobody in the charity, the page shows everyone. The rules are `activityFilters`,
  `activityQuery` and `activityAddress` in `src/lib/timeline.ts`; a link to a filtered view is
  made with `activityAddress`. `timeline-check` tries the rules and draws the page at five
  addresses (23 checks).
  Seen on the live site 2026-12-11 18:11 to 18:13 UTC by the browser walker, as the owner, first
  sandbox charity, 1050 wide light and 375 wide dark: pressing 30 days, then Me, then "Calls not
  answered" writes `?days=30`, `&rep=me`, `&outcome=unanswered` in turn; a sponsor opened and
  Back returns to the same view, and Back again leaves the page; a pasted address with a
  teammate's id and `days=90` opens on that teammate and 90 days; a made-up id shows Everyone;
  each filter put back to where the page starts leaves the address; the plain address is
  unchanged. Small: a made-up id stays in the address while the page shows Everyone (fault 5).
- [x] **2. A "By" picker on a sponsor's History (S).** Built 2026-12-11 (pull request 294) by
  the thread for card #22. Everyone, Me, and for an admin each teammate, by the Activity page's own rule for who
  may pick out a teammate (pick 9): both pages now ask the one function, `pickedRep` in
  `src/lib/timeline.ts`. What was built on a pick of the thread's own, each a small change:
  - the picker shows only where somebody other than the reader has a line on the sponsor, and
    names only the teammates who have one, so a sponsor one rep works alone looks as before;
  - the chips count the lines listed, so they add up to All for whoever is picked;
  - a call or a text that came in and nobody took is nobody's: it is under Everyone alone;
  - "Last tried" and "Last answered" are still said of the sponsor, whoever is picked, and a
    line's next move is still worked out over everyone's lines, as on the Activity page;
  - Me with no line here says "Nothing here is by you yet." and keeps the picker;
  - the choice is the page's own and starts on Everyone at each visit. It is not in the
    address, so nothing links to "this rep on this sponsor" yet (`startBy` is the way in).
  `timeline-check` tries the rule and draws History for a rep, an admin, a teammate and a rep
  with no line here (23 checks).
  Seen in part 2026-12-11 18:13 UTC by the browser walker, as the owner, 1050 wide, light, on
  the build that holds it: on the three test sponsors of the first sandbox charity there is no
  picker and History reads as before, which is right, since every line on them is the reader's
  own. Not seen: the picker itself, where it sits beside the chips at either width, and the
  chips adding up for someone picked. No sponsor in a sandbox charity has a line by anybody
  else; one note on a test sponsor from a test account would show it, and that is a write.
  Seen again 2026-12-13 at 17:19 UTC by the browser walker, as the owner, first sandbox
  charity, 1280 by 800, dark, on the build `index-D2GXRJjv.js`, on the phone walker's
  archived test sponsor "Zz walk" (one Research note by the first test account): it passes.
  "By" is a picker, 136 by 33, on the chips' row (its top at 346, the chips' at 349), with
  Everyone, Me and the test account. Me: "Nothing here is by you yet.", the picker stays and
  no chips are drawn. The test account: All 1, Calls 0, Emails 0, Notes 1, and its one line.
  "Last tried: never" whoever is picked. Set back to Everyone. The sponsor was then deleted
  for good ("Easy to lose" in `to-dos/README.md`), so no sandbox sponsor has a line by
  anybody else now, and the three test sponsors show no picker.
- **3. Links into Activity from where people are named (S).** In two halves:
  - [x] **Each member's row on the charity's admin page.** Built 2026-12-11 (pull request 295)
    by the thread for card #22. For an admin of the charity, each member's row in Members has an "Activity" link
    under the name: their own row opens Activity on Me, a teammate's row on that teammate. A
    deactivated member has no link, because the Activity page lists only current members, and a
    member who is no admin sees none, because they could not pick out a teammate there. The
    link names the charity (`charity=`), since the Activity page shows the charity in the top
    bar and an admin's page may be about another: the page moves the top bar to the named
    charity where the reader has it (not during a call, when it says so instead) and then
    drops the name from the address. `timeline-check` draws the Members list and reads the
    links (10 checks).
    Seen on the live site 2026-12-11 18:14 UTC by the browser walker, as the owner, 1050 wide
    light and 375 wide dark, from the second sandbox charity's admin page with the first in the
    top bar: the two current members' rows have the link and the deactivated one has none;
    pressed, it opens Activity on that member, the top bar moves to the second sandbox charity,
    and the address drops the charity's name; the first sandbox charity then picked in the top
    bar stays. The pane was left on the first sandbox charity. Small: the link is a 24 px press
    at phone width (fault 6).
  - [x] **The super admin's activity digest email.** Built 2026-12-11 (pull request 302) by
    the thread for card #22. `activity-digest` was deployed from `main` at 6c2edf6 on
    2026-12-11, twice over: the owner said yes in two threads within two minutes, so the main
    session made version 11 at 18:49:26 UTC and the thread for card #22 made version 12 at
    18:50:52 UTC. Both were from the same commit, and each was downloaded and read back the
    same as `main`'s, file for file. Nobody has seen the links in a real email yet: that is
    look 10. The sheet's words, "each day heading ... opens that day", had nothing to hang on: the
    email has no day headings, only a row for each user under trailing windows. So it was put
    to the owner, who took the marked pick the same day: where a digest covers one charity,
    each name under "People contacted" opens Activity for that rep, last 7 days; where it
    covers several, the names stay plain, since a rep may be in several, and the email gains
    one "Open Activity" line with a link for each charity. The function cannot ask the app's
    own `activityAddress`, so `activityLink` in `supabase/functions/_shared/activity_report.ts`
    is a copy of the rule, and `timeline-check` holds the two to the same answer (10 checks).
    A rep named by their own id in an address is read by the Activity page as Me. A reader who
    is no admin of the charity sees everyone, as with any link to a teammate (pick 9).
    `activity-digest` is the one function that imports the file.

### The walker's faults, 2026-12-11

Seen by the browser walker on the live site as the owner, at 1050 and 375 wide, on build
`cb2c1d2`, and sent to the thread for card #22 by the main session.

- [x] **1. "Write again" on a sponsor with no email on file** opened nothing, then opened the
  next sponsor's email window unasked (`src/routes/Contact.tsx`, `compose` in the address).
  Mended 2026-12-11. The page had marked the window as open, drew nothing because there was
  nobody to write to, and kept the mark when the sponsor changed. Now the window opens only
  where the page would draw it (`composeFromAddress` in `src/lib/timeline.ts`); with no address
  the page says so, above Reach out, and asks for one to be added; and whatever window was open
  or asked for is put away when the sponsor in the address changes, the text window too. The
  same mark could open the window unasked when an archived sponsor was restored; that is gone
  with it. A drawing to text cannot move from one sponsor to the next, so the check tries the
  rule only; the walker's same two presses prove the rest.
  Seen mended 2026-12-11 18:27 UTC by the browser walker, 1050 wide, light: the same press
  lands on the sponsor's page with "There is no email address on file for (the sponsor), so
  there is nobody to write to. Add one under People, then press Email." above Reach out and no
  window; the next sponsor typed in the address opens with no window; "Write again" for a
  sponsor with an address still opens the window with To filled, and it is put away when the
  sponsor in the address changes.
- [x] **2. Activity's "Whose activity" picker named a teammate with no saved name twice**
  ("rep.two (rep.two)"). Mended 2026-12-11; History's "By" picker had the same fault and is
  mended with it. Both ask `teammatePickerName` in `src/lib/relationships.ts`. The drawn check
  had drawn the fault and passed it; it now asks for the name once.
  Seen mended 2026-12-11 18:27 UTC by the browser walker on the Activity page: both teammates
  are named once. History's picker is not seen (see the foot of this list).
- [x] **3. With an outcome picked, Activity's chips still counted every line** ("All 26" over
  10 shown). It was as first built (pull request 242), and nothing said it was meant, so it
  was put to the owner. Their answer on 2026-12-11, to the main session's sheet where "count
  what is listed" was the marked pick: take the picks. Mended the same day: the chips count
  the picked rep's lines of the picked outcome, and add up to All for what is listed. The drawn
  check had asserted the old count; it now asks for the new one, under two outcomes.
  Seen mended 2026-12-11 18:30 UTC by the browser walker, 1050 wide, light, on the build with
  pull request 301: with Answered picked, "All 10" over 10 lines (Calls 10); with "Calls not
  answered" over 30 days, "All 6" over 6 lines; with no outcome, "All 26" as before.
- [x] **4. At 375 wide, History's "Last answered" broke over two lines** beside a one-line
  "Last tried". Mended 2026-12-11: each label keeps to one line and a long answer wraps under
  itself. A drawing to text cannot show a width, so the check only reads that both labels
  carry the rule; it wants the walker's look again.
  Seen mended 2026-12-11 18:26 UTC by the browser walker at 375 wide, light: both labels on
  one line, and the long answer beside "Last answered" wraps under itself.
- [x] **5. A rep id in the address that is nobody in the charity stayed in the address** while
  the page showed Everyone (from pull request 292). Mended 2026-12-11: once the page knows who
  is in the charity and whether the reader is an admin, an id it will not honour comes out of
  the address. The rule is `standingChoice` in `src/lib/timeline.ts`, tried by the check; the
  rewrite itself happens in a browser and wants a look.
  Seen mended 2026-12-11 18:27 UTC by the browser walker: a pasted address with a made-up id
  and `days=30` becomes `#/activity?days=30` once the page has loaded, on Everyone.
- [x] **6. The "Activity" link on a member's row was a 44 by 24 px press** at a phone's width
  (from pull request 295); the app's rule elsewhere is 44 px each way. Mended 2026-12-11: the
  link is 32 px tall of its own and has an unseen 12 px more below it, over the row's empty
  foot, as the row's "More" has its unseen part; and it is never narrower than 44 px. Each row
  is 8 px taller for it. The check reads the link's rules; the size wants the walker's ruler.
  Seen mended 2026-12-11 18:28 UTC by the browser walker at 375 wide, light, on the build with
  pull request 300: the link is 44 by 32 with a 44 by 44 press area, and a press 42 px below
  its top still lands on it.

**The "By" picker of pull request 294 was seen 2026-12-12, 04:45 to 04:46 UTC,** by the browser walker, as the owner, first sandbox charity, on the build `index-DTY3sFLH.js`, on the test sponsor where a test account had logged one note.
It passes. On History it is a "By" label and a box of three, "Everyone", "Me" and the test
account's name, shown only now that a second person has a line. At 1050 wide, light, it sits
on the chips' row, to their left, 136 by 33. At 375 wide, dark, it has a row of its own above
the chips, 287 by 47, and nothing runs off. "Me" lists the owner's four lines and the chips
count them ("All 4"); the test account lists its one note ("All 1 … Notes 1"); with a chip on
top that has none, "Nothing under this yet."; "Everyone" brings back all five. The address
does not change. On the Activity page the same pick is "Whose activity", with both test
accounts in it: the first lists its one note of 27 and puts `rep=` and its id in the address,
the second says "Nothing matches these filters.", "Me" lists 26, and "Everyone" takes `rep`
out again. The picker was left on "Everyone" in both places.
On 2026-12-13 at 01:44 UTC the picker has no row left to be seen on: the test account's note
is no longer on that sponsor, every line on the first sandbox charity's three test sponsors
is the owner's, and History shows no "By" box there, which is the rule (it shows only when a
second person has a line). The look at 375 wide, dark, was made on 2026-12-12, above. A new
row needs a test account signed in on the simulator to write one note.

**Seen again with three people's lines, 2026-12-13, 02:09 to 02:11 UTC,** by the browser
walker, as the owner, first sandbox charity, on the build `index-ihhv2qI6.js`, on the test
sponsor with 18 calls, where the phone walker's two test accounts had left five test notes.
Read only: nothing was made or deleted. **It passes at 375 by 812 as a touch device and at
1050 by 800, light and dark.** The box holds four choices, "Everyone", "Me" and each test
account. "Everyone" lists 23 lines (All 23, Calls 20, Notes 3); "Me" 18 (Calls 18); the first
test account 3 (Calls 1, Notes 2); the second 2 (Calls 1, Notes 1); 18, 3 and 2 make the 23,
and the chips count what is listed each time. Back on "Everyone" all 23 return. The address
does not change. At 375 the box is 287 by 47 on a row of its own above the chips; at 1050 it
is 136 by 33 on the chips' row. Nothing runs off sideways. The choices were set through the
box's own change, by script, not by a finger or a mouse on the open list.

### A sponsor's email replies: the two routes, costed

Costed 2026-12-11 by the thread for card #22, from the code on `main` and the mail service's
own documentation for receiving mail. Nothing was tried against a real mailbox or the mail
service's account.

**Where a reply goes today.** `send-email`, `send-payment-instructions` and
`send-card-instructions` set no reply address, so a sponsor who presses Reply writes to the
address the email came from: the charity's own sending address where it has one, else the
app's default sending address. The app reads neither. Whether a person reads either one is not
something the code can say; the owner knows. A receipt can carry its own reply address already.

**Route A: save matching Google Mail without being asked. The route the owner chose on
2026-12-11. It waits on card #21's look 1.**

- *What it is.* Once an hour the app looks in the mailbox of each rep who has switched it on,
  finds mail to or from the addresses of that rep's charities' sponsors since the last look, and
  saves those conversations as a rep's own Save does today. So that replies to the app's own
  emails are in a mailbox it can read, the three senders above set the reply address to the rep
  who sent the email.
- *What it needs from the owner.* Nothing new at Google for the one Workspace that is set up:
  it is the same read-only access. Four words: (1) each rep switches it on for themselves, off
  to begin with (the pick), since mail saved this way is read by every member of the charity;
  (2) replies to the app's emails come to the rep who sent them, not to the charity's address;
  (3) the migration run in the SQL editor; (4) the function deploys. Any other organization's
  Workspace needs its own administrator to grant the same access, as card #21 says.
- *Tables and migrations.* One migration: a row per rep and charity with the switch and the
  time of the last look; a mark on `sponsor_mail_threads` for "saved by the app" beside "saved
  by a rep", so the page can say which; an hourly job, made as the two digest jobs are.
- *Functions.* `sponsor-mail` gains the sweep (an action only the scheduled job may call) and
  the switch, with the rule in `_shared/sponsor_mail.ts`, which only `sponsor-mail` imports: one
  deploy. `send-email`, `send-payment-instructions` and `send-card-instructions` gain the reply
  address: three deploys. The timeline needs no new source: saved mail already shows under the
  Gmail chip and already counts for "Last answered". The switch goes in Settings under Google
  mailboxes, beside the rep's switch that turns mail reading off (card #21's item 16, pull
  request 290); a rep who has reading off is never looked at. The sweep does what card #21's
  item 15 asks for and more.
- *Size.* L, as three pull requests: the switch and the migration (S), the sweep with its
  replay checks against made-up Gmail answers (M), the reply address (S).
- *What it cannot do.* It sees nothing for a rep whose mailbox the app cannot read: a personal
  address, or a Workspace that has not granted access, which today is every one but one. It is
  up to an hour behind. It knows a sponsor only by the addresses on file, so a reply from a new
  address at the sponsor is missed (it shows as unfiled mail on the Calls page instead). It
  reads real mailboxes with nobody watching, so it can be proved only with made-up answers and
  by the owner's own look. A reply to an email sent before the reply address changed still
  goes where it goes today.

**Route B: receive replies through the mail service's inbound mail.**

- *What it is.* Each email the app sends carries a reply address at a domain the mail service
  receives for, with a code in it that names the email. The mail service tells a function when
  a reply arrives; the function fetches its words, finds the email and so the sponsor, keeps
  the reply, and sends it on to the rep who wrote, because it no longer reaches any mailbox by
  itself.
- *What it needs from the owner.* At the mail service: switch on receiving for a subdomain (its
  documentation says to use a subdomain where the domain already receives mail elsewhere, and
  that it then receives for every address at it); a webhook for the "received" event and its
  signing secret set as a function secret, as was done for delivery status; a look at whether
  the plan covers receiving, which the documentation read does not say; and whether the
  function's key may read received mail. At the DNS provider: one MX record for that subdomain.
  Then the migration run and the deploys. And one word: every reply to an app email goes through
  the app first, for every charity, including a charity that sends from its own domain.
- *Tables and migrations.* One migration: a table of replies (the charity, the sponsor, the
  person, the email answered, who wrote, when, the subject, the plain words, attachment names,
  the mail service's id kept unique so a message sent twice is kept once), read by the
  charity's members and written only by the function; and a reply code on `email_log`.
- *Functions.* A new `email-inbound` (signed messages only, as `email-webhook`), the three
  senders above for the reply address and code, and a new timeline source for "Email in" under
  the Emails chip. The page's read of a sponsor's emails grows by the replies.
- *Size.* L, and the larger of the two: about four pull requests (the table, the function with
  a replay check, the senders, the timeline source and the hand-on to the rep), plus the
  owner's set-up, and a real reply from a sandbox charity to prove it.
- *What it cannot do.* It sees only replies to emails the app sent: nothing a rep writes from
  their own mailbox, and nothing a sponsor writes afresh. It changes where replies go, so a
  fault in the function or the mail service is a reply the rep never sees in their mailbox;
  today that cannot happen. Mail to any address at the subdomain arrives, so anything without
  a good code is dropped, and the documentation read says nothing of spam filtering or size
  limits. Attachments would be names only to begin with. Emails sent before it is switched on
  are not followed.

**Why A.** It only adds: it reads, and a fault in it loses nothing a rep has today. It covers
mail in both directions, including mail that never went through the app, which is what the
owner asked the timeline to hold. It needs no new account set-up. B reaches every charity
whatever its mail, and that is its one real advantage: if most reps turn out to be outside a
Workspace the app can read, B is the route and A does little. The reply address to the rep is
worth having by either route, and is the smallest first step.

## Where it plugs in

- `src/lib/timeline.ts`: the one item shape, the merge, the de-duplication of a call's or an
  email's own note, the chips, "Last tried / Last answered", the next-move rules.
- `src/routes/contact/timeline/`: `Timeline.tsx` (History), `source.ts` and `sources.ts` (the
  slot a new channel joins through), `textSource.tsx` (card #7), `gmailSource.tsx` (card #21).
- `src/routes/Activity.tsx`, `src/state/timeline.ts`.
- `src/routes/Contact.tsx`: `renderFollowOn` draws a line's next move with the page's own call
  button and its two windows. `scripts/timeline-check.mjs` draws it, in its last part.
- `supabase/functions/email-webhook/`, `supabase/functions/_shared/email_status.ts`,
  `docs/email-delivery-status.md` (how it was switched on, and how to switch it off).
- Tables read: `calls`, `email_log`, `notes`, `follow_ups`. Table written: `email_log.status`,
  by the webhook only.
