---
name: "A sponsor's conversation: the one place a rep sees every call, text, email and note with a sponsor"
number: 23
phase: 2
title: Sponsor conversation
stage: Live checks
group: gated
status: asked 2026-12-11 by the owner · designed with a mock-up the same day · the owner kept all eight marked picks the same day · carriages 1 to 4 and 6 of the train are live · carriage 5 passed its third iPhone look on the simulator on 2026-12-11 and was made the default for everyone the same day, at the owner's word ("Yes, turn it on") · the browser walker's look at it on the live site found the details panel behind the top bar at a computer's width, mended and seen mended the same day (pull request 337) · the thread stopped 2026-12-12 with nothing open · the browser walker saw the tighter lines of pull request 323, a saved note with "More", and an archived sponsor on the live site on 2026-12-12 · the phone walker looked at carriage 5 on the live site on an iOS 26.4 simulator the same day, in Safari and in the installed app, the note box with the keyboard up included: it holds · the three small mends those looks left (Details and back, the band under the composer, the new line after "Save note") are built in pull request 355 on 2026-12-13, measured on the stand-in, and want a walker's look each once it is live
summary: >
  Every call, email, text, saved Google Mail and note with a sponsor is already kept and already
  merged into one list, History, on the sponsor's page. The owner does not see it as a central
  ledger, because it is the tenth block of eleven on the page and reads as rows of small grey
  words. This card is the design that turns that list into the page: three looks in one mock-up,
  each a step further than the last, the build as a train of eight small pull requests (the first
  seven need no migration and no deploy), and the calls for the owner to make.
next: Try the footer during a consenting test call on a phone. Check audio, draft text, keyboard and return to History.
size: L as a train of eight (S · M · M · M · M · S · M · M)
blocker: A physical iPhone and a signed-in rep for the remaining keyboard checks. Carriages 1 to 7 need no migration and no deploy. Carriage 8, read marks, is not to be built: the owner's pick was "not now".
---

# A sponsor's conversation (#23)

## Email and text · December 14, 2026

Run `npm run preview:meetings` and open **Reply by email or text**
(`/preview?case=channels`). The two people on this fictional sponsor make it
easy to check which person receives a reply.

- **Reply by email** keeps Alex and the volunteer schedule subject.
- **Reply by text** opens Lee’s number. The entire text is visible in History.
- **New email** and **New text** let you pick either person. Check **To** and
  **From** before writing. The charity’s sending address can differ from the
  connected Google inbox. A server-only email default appears as **Default
  sending address**.

The browser checks use fictional messages. No provider delivery is required.

## History cards · December 14, 2026

On `codex/ct-history-polish`, check the volunteer schedule in the fictional
two-inbox walkthrough. The saved subject sits above the preview. **View email**
loads the message in place and reveals who saved it. **Remove from History**
applies to the entire shared conversation and requires confirmation. Cancel it
and try **Reply by email** to check that the subject stays attached.

The [mailbox walkthrough](../../scripts/mailbox-walkthrough.mjs) covers
these steps, right alignment and touch targets at 320, 390 and 1280 pixels.
It uses fictional data and sends no email.

## Mobile footer · December 13, 2026

Update, Messages and Details stay on the same sponsor. Messages contains
History and the private inbox section. Details shows follow-ups and people
above the organization summary. Edit a person’s email or phone there or use
Update for the full form. Admin is under Settings.

Use `PORT=49611 npm run preview:meetings` and open the
[silent practice call](http://127.0.0.1:49611/preview?case=call).
Choose Call, then Call here. Type in FAQ, minimize the call and mute it.
Start a note and an email. Visit Details and Update, then return to Messages.
Check that the subject, body, note and mute state survived. Reopen the call
to see the same FAQ search. Hang up only when finished.

The [browser test](../../scripts/contact-footer-walkthrough.mjs) exercises
this flow at 320 and 390 pixels with fictional data and a simulated voice
device. It also checks desktop layout and blocks sending after a contact
address changes. Run it with `PORT=49611 node scripts/contact-footer-walkthrough.mjs`
and repeat with `BROWSER=webkit`. See [testing](../../docs/testing.md) for setup.

The three views keep unfinished work in memory for the current sponsor.
Switching sponsors or charities, signing out and reloading are outside that
guarantee. Standard email and text draft recovery still applies. A phone’s
own dialer controls its audio independently. Check real audio continuity
on a phone before accepting this change.

## Messaging review · December 13, 2026

Use the [local sponsor example](http://127.0.0.1:49582/preview?sponsor=1)
with `PORT=49582 npm run preview:meetings`. This revision replaces the
earlier email and text tabs. It is awaiting owner review.

- **New email** and **New text** open the existing draft directly. **Add note**
  and **Call** expand in place. An unfinished note stays mounted while writing.
- **Email Alex** on the latest logged call opens a new email addressed to Alex.
- **Reply to Alex** on a saved incoming Gmail message keeps its subject and
  recipient and opens a separate draft for that message. The service rechecks
  the selected contact, sponsor and charity, then sets In-Reply-To and References
  from the saved Message-ID. It sends from the charity's usual address. If the
  original is removed, sending stops. The latest message without threading
  information can still offer **Email Alex** to start a separate conversation.
  Check conversation grouping with a consenting test recipient before acceptance.
- [Jo’s incoming text](http://127.0.0.1:49582/preview?case=gift) shows **Reply**
  for the matching number. [Sam’s opt-out](http://127.0.0.1:49582/preview?stop=1)
  keeps **New text** disabled and explains why. No message sends on opening.
- The local browser check covered desktop and 320 and 390 pixel widths, focus
  return, retained note text and fictional delivery in History. All 37 app
  suites passed, including 620 timeline checks. Physical iPhone keyboard and
  VoiceOver review remain open.


**The mock-up is [mock-up.html](mock-up.html)**, beside this file. Open it in any browser. It has
a Light and Dark switch, and a tick box that marks in dashed amber everything drawn that the app
cannot show from what it keeps today. Every name, address, number and word in it is made up.

## Pick up here

- **2026-12-13, local desktop Brave, dark, simulated 320 CSS px.** In the
  [fictional walkthrough](../../docs/meeting-preview.md#check-a-narrow-conversation),
  Jamie opened at note 130 with 100 rows drawn. With Email expanded, Details
  took scroll from 16,349 to 0 and Conversation returned to 16,349. Show 30
  earlier drew 130 rows and note 31 moved from 458 to 457 px below the top.
  Saving a practice note at the foot drew row 131, its bottom 33 px above the
  folded composer. Reset restored All 130 at 402 px.
- **Heading corrected in #33.** The long sample name originally left the page
  213, 158 and 131 px too wide at 320, 375 and 402 respectively. The heading
  now wraps with zero horizontal overflow in Chromium and WebKit at all three
  widths. The shared email dialog also fits at all three widths.
  Repeat with the software keyboard up and down
  on a physical iPhone in Safari and the installed app. Check typing, the tab
  bar gap, Save note and returning from Details. This run used no live site.

- **On the live site on an iPhone, 2026-12-13, 17:42 UTC,** by the phone walker, on an iPhone 17 Pro simulator (iOS 26.4.1, 402 points wide, the run's own macOS account), in the installed app as the second test account, first sandbox charity, dark: after "Archive & leave note" on "Test sponsor, card 17" the next sponsor in the queue ("Test sponsor, card 17, no email") opened at its foot, its newest line whole above the folded composer: passes, once of once. The archived sponsor was restored at 17:43 UTC and the test note deleted.
- **On an iPhone simulator, on the stand-in, 2026-12-13, 17:19 to 17:25 UTC,** by the phone walker:
  the stand-in on port 4341 serving a build of `fbbf81c` (`index--HdHPf20.js`), on
  an iPhone 17 Pro simulator (iOS 26.4.1, 402 points wide, Safari, the run's own macOS account, a simulator no walker had used before),
  dark, the stand-in's yellow probe line on. The stand-in's made-up sponsors have no History, so a
  scratch copy of it gave each one made-up notes (`to-dos/README.md`, "Easy to lose", "For a
  mender", the third thing).
  - *"Show earlier": passes, seen for the first time.* A sponsor with 130 made-up lines opens at
    its foot (the page at 13473) with the newest hundred drawn. At the top, under the chips ("All
    130"), a link reads "Show 30 earlier". One tap (17:24:45.121 UTC): the thirty are drawn above
    and 24 ms later the page is at 4017, so the day heading that stood under the link (863 px down
    the screen) stands at the same place after, with the older lines above it. The link is gone.
    Not seen: the live site (no test sponsor has more than a hundred lines), light.
  - *After "Archive & leave note" the next sponsor opens at its foot: twice of twice.* Sponsors
    with fourteen made-up notes. From Details with the page at 0: the note typed, the dialog's
    button pressed; the dialog is gone 1.7 and 1.9 s later, the keyboard down about 1.3 s after
    that, and 0.4 s on the page is at 1847 on the next sponsor in the queue, on Conversation, the
    newest line whole above the composer and the composer resting on the tab bar. The composer is
    open on Email because the app keeps the rep's last kind and whether it was open
    (`ct.composer.tab`, `ct.composer.open`): the app's, by design. "The page not at its foot", seen
    in passing on the live site earlier that day, was not brought up again, so it is not shown to
    be the app's; the live site answers slower than the stand-in's 120 ms, and that is the one
    difference known.
  - *Text typed in the first second after a tap is lost: the simulator's.* Seven letters sent 1 s
    after the tap that opened the archive dialog (its box focused at once, the keyboard up 7 s
    later) never showed; six sent once the keyboard was up all did. A person cannot type before
    the keyboard is on the screen.
  - *Still waiting, and on what:* the text box with an iPhone's keyboard up waits for a text line
    (the stand-in's composer has no Text either); carriage 7 waits for texts to be live or for
    route A; dark on the live site, and anything else there, waits on a test sign-in:
    no test account is signed in on that simulator (the earlier walkers' simulators belong to another macOS account), so every look on the live site waits on the owner's typed block in the walker's thread and one approval in Admin, Test sign-ins.
- **Pull request 368 seen in a browser, 2026-12-13, 03:01 to 03:05 UTC,** by the browser walker:
  the pane, as the owner, first sandbox charity, build `index-D_Zkoyeo.js`, "Test sponsor, card 7",
  light, at 375 by 812 as a touch device, 1050 by 800 and 1512 by 860. The console line of its
  body (`gap`, `clear`). *All pass.* **How the presses were made:** by the pane's press tool, by
  element reference, never by script; a log of `scroll` and `pointerdown` events in the page tells
  the tool's scroll (the press lands with `scrollY` already changed) from the page's (after the
  press). At 375 the tool moved nothing before most presses; at 1050 and 1512 it scrolled 25 to
  140 down before many of them, and the numbers say which.
  - *Look 1, Other at the foot.* 375: Other from Call, the composer 485 to 384 and the page
    after it (2136 to 2037): gap 1, clear 33, and the same 5 s on; the Next bar is under the tab
    bar, not seen. 1050: gap 1, clear 33, 5 s on. 1512: Other pressed when it was already the
    kind (no change of height) left the tool's own 140; Call to Research (the same height as
    Other) gave gap 1, clear 33.
  - *Look 2, Call, then Meeting, Research, Email, Call.* After every change of height (to Call
    or Email 485/449, to Research or Other 384/364) gap 1 and clear 33 at all three widths.
    Where the height did not change (Call to Meeting, Email to Call) the page did not move after
    the press: gap 0 or 1 at 375; at 1050 and 1512 it kept the tool's 25 or 55 (gap 26, 56),
    with clear 33.
  - *Look 3, scrolled up 800 by the wheel.* 375: Other `scrollY` 1336 before and after; Call:
    the tool scrolled to 1436 before the press, and 1436 after; Other 1435 and 1435. 1050:
    Other 1260 and 1260, Call 1370 and 1370 (both after the tool's own scroll). The fold button
    scrolled up: 1453 and 1453.
  - *Look 4, saves at the foot.* 375: Other saved: folded, 1 above the tab bar, clear 33, 5 s
    on. Call saved: the question with the new line 33 clear, gap 1; "No follow-up needed": folded,
    gap 1, clear 33, 5 s on. 1050: Other saved: the same. 1512: Call saved and the question passed
    over: the same.
  - *Look 5, Details then Conversation* (375): at the foot, gap 1, clear 33, 5 s on.
  - *Seen once, not again:* at 1050, right after the pane was resized from 375 and the tool had
    scrolled to the very end, the fold button opened the composer and the page stayed: clear
    -137. Done again with the wheel to the very end, the open went to the foot, gap 1, clear 33.
  - Four test notes ("bw 368 a" to "d") were saved and deleted; none is left after a reload. The
    phone walker's "pw 368 …" notes were left alone.
- **Seen as a Rep at a computer's width, in Chrome, 2026-12-13, 02:27 to 02:34 UTC,** by the
  Chrome walker: the owner's Chrome on a Mac, signed in as the second test account (a Rep), first
  sandbox charity, 1512 wide (the window would not go to 1280 or 1050). Numbers are from pull
  request 361's console line: `gap` is composer to tab bar, `clear` the newest line's foot to
  the composer's top.
  - *Before pull request 361 (build `index-BygadvjO.js`), "Test sponsor, card 17", dark and
    light: passes.* The conversation and the details sit side by side (details from 949 across);
    the composer's four tabs read Note, Email, Text (greyed: "Texts start when the phone company
    approves the charity's number.") and Call; History's lines sit under "Thu, Dec 10" and
    "Today". In light the folded composer is stuck on the tab bar (736 to 838, the tab bar at
    838) with the newest line 37 above it. The composer opened on the tab last used on the
    device (Call) on a fresh page.
  - *Pull request 361 (build `index-D_6BnAXk.js`), "Test sponsor, card 7", light, its six looks
    for a browser: all pass.* (1) Fresh open folded: gap 1, clear 33; the fold button open, shut,
    then the Note, Email and Note tabs: gap 1, clear 33 after each. (2) At the foot, kind Other,
    "Save note": folded within two seconds, gap 1, clear 33, the same five seconds on. (3) Scrolled
    up 800 by the mouse wheel, save Other: `scrollY` 516 at every tenth of a second through the
    save, folded; scrolled down by hand, the new note is the last line. (4) Scrolled up, the fold
    button open and shut: `scrollY` 516 throughout. (5) At the foot, kind Call, save: "Saved. When
    do you speak to Test next?" with the new line 33 clear, gap 1; "No follow-up needed": folded,
    gap 1, clear 33. (6) Reload after the walker's last fold-button press was "open": the
    composer starts open, gap 1, clear 33. Dark, once: opened and folded at the foot, gap 1 and
    clear 33 each time.
  - *Fault, small, for a mender: picking the kind Call in an open note at the foot covers the
    newest line.* The "With" row and the account-man line come in and the composer grows from 364
    to 449; the page does not move, so `clear` goes from 33 to -51 (the newest note's words under
    the composer, only its heading showing) and stays so 4.5 s on. Picking Other again gives 33.
    Pull request 361 sends the page to its foot when the composer opens, folds, changes tab or
    saves; a change of kind is not among them. Made with presses at a place on the screen. (A
    press by element reference first gave a gap of 176: the tool scrolls the button into view,
    so that number is the tool's, not the page's.)
  - *Seen, not judged:* deleting the newest note at the foot leaves the composer a little off
    the tab bar with the edge of the Next bar showing, until the page is scrolled.
  - Three test notes were saved and deleted ("cw o1", "cw o2", "cw c1"); none is left, read back
    after a reload. The other walkers' notes on the same sponsor ("bw 361 …", "pw 361 …") were
    left alone.
- **Pull request 361 seen in a browser, 2026-12-13, 02:30 to 02:36 UTC,** by the browser walker:
  the pane, as the owner, first sandbox charity, build `index-D_6BnAXk.js`, "Test sponsor, card
  7", at 375 by 812 as a touch device light and dark, and at 1050 by 800 light and dark. The same
  console line (`gap`, `clear`). All pass; the two findings it was built for are gone.
  - *375 light.* Fresh open folded: gap 1, clear 33. Opened by its button at the foot: gap 1,
    clear 33 (it was the newest line 129 under the composer). Folded again: gap 1, clear 33 (it
    was the composer 176 over the tab bar). Note, Email, Note tabs: gap 1, clear 33 each, no
    dialog. Kind Other saved at the foot: folded within 0.2 s, gap 1, clear 33.
  - *375 dark.* Opened at the foot: gap 1, clear 33. Kind Call saved at the foot: "Saved. When do
    you speak to … next?" with the new line 33 clear and gap 1; "No follow-up needed" (writes
    nothing): folded, gap 1, clear 33.
  - *1050 light.* After a reload the composer started open, as the walker's last fold-button
    press had left it: gap 1, clear 33. Folded and opened at the foot: gap 1, clear 33 each time.
  - *1050 dark.* Kind Other and then kind Call saved at the foot: gap 1, clear 33 after each, the
    same five seconds on; the Call question shows, and "No follow-up needed" folds it, gap 1,
    clear 33.
  - *The place of a rep reading an older line, when they save: it is kept.* At 1050 dark, the
    page scrolled up to 900 with a line read 230 from the top, the composer open with a note in
    it: "Save note" folded the composer and `scrollY` stayed 900 and the line stayed at 230 at
    every tenth of a second for four seconds; the new note is the last line, below, for the rep
    to scroll to. The fold button opened and shut twice there, and at 375 light four times
    scrolled up to 1000: `scrollY` and the read line did not move. These presses were made by
    script (`click()` on the button). Presses by element reference in the pane moved the page
    (for example at 375 light, scrolled up to 1235, opening moved it to 1531 and the read line
    from 156 to -140): the press tool scrolls the button into view first, as the Chrome walker
    also found, so those numbers are the tool's. A finger tap on an iPhone would settle it.
  - *Kind Call in an open composer at the foot* (the Chrome walker's fault above), read again at
    02:39 to 02:40 UTC, light, every press by script: *it does not show at 375 or 1050.* At 375
    picking Call grows the composer from 384 to 485 and the page follows it (`scrollY` 2037 to
    2137): gap 1, clear 33 at 0.4 s and at 4.5 s. At 1050 it grows from 364 to 449 and the page
    follows (1491 to 1575): gap 1, clear 33 at 0.4 s and 4.5 s. *The reverse is small and new:*
    picking Other again shrinks the composer and the page stays where it is, so the composer
    rests 101 above the tab bar at 375 and 85 at 1050 (the Next bar shows under it), the same
    five seconds on, until the page is scrolled; `clear` stays 33. Why the Chrome walker saw
    -51 at 1512 and not this is not known: they pressed at a place on the screen, in Chrome.
  - Seven test notes ("bw 361 a" to "bw 361 g") were saved and deleted, each from its own Delete
    and the app's "Delete this note?" dialog; none is left, read back after a reload. The other
    walkers' notes were left alone.
- **Seen on an iPhone on the live site, 2026-12-13, 01:46 to 01:51 UTC, before pull request 355
  is merged,** by the phone walker: iPhone 17 Pro simulator, iOS 26.4, dark, build
  `index-5huNYszU.js`, first sandbox charity, on the test sponsor for card 17, Safari as the
  first test account and the installed app as the second. Positions are read off screenshots
  (721 px for 402 points). These are the numbers pull request 355's three mends start from;
  the same looks were made again on the mended build, 01:58 to 02:07 UTC: read "Seen on the live site on an iPhone" under "Where it stands".
  - *Carriage 5 holds in dark.* Opened from a Ledger row or from the Contact tab the page
    rests at its foot within a second, the newest line whole above the folded composer.
  - *Details and then Conversation leaves the page at its top* (Safari): the header and
    "History" at the top, the folded composer stuck on the tab bar. As the card says.
  - *The composer's band.* With the page at its foot the folded composer's edge is 50 px
    (28 points) above the tab bar in Safari with its bars large; in the installed app about 3
    points. With the page higher up it sticks on the tab bar, 2 px off.
  - *Opening the composer covers the newest lines.* Note or Email pressed with the page at
    its foot: the page stays put and the composer grows upward over the last lines. Open it
    is about 381 points tall with the kind "Other" and 441 with "Call" (the "With" row).
  - *After "Save note" the new line is under the open composer: seen once in five saves.*
    Safari, the keyboard up, Save pressed above it: the keyboard goes, the page is at its
    foot with the composer stuck on the tab bar, and the new line arrives under it: its top
    at 519 px, the composer's top at 580, so its heading shows and its words do not. A
    200-point drag shows it. The other four ended with the new line whole above the
    composer: the installed app with the keyboard up (the page ends at its foot, composer
    below the line), the installed app twice with the keyboard down, and Safari with the
    keyboard down (the page was not at its foot, so the line pushed the composer down 138 px).
  - *Seen and left, the installed app with the keyboard up:* the composer's top row runs
    under the status bar's clock, and the page's "Next" button and "Order" line show in a
    strip between the app's tab bar and the keyboard. After a save the note box's faint
    "What happened?" is drawn cut to about the width of the text just cleared ("What ha")
    until the box is next pressed or the page drawn again; in Safari too.
  - Not seen: light theme this time, a text, a call, "Show earlier", `?foot=0`. Every note
    the walker saved is deleted, and the earlier walker's note on this sponsor is gone too.

Written 2026-12-11 by the thread for card #23. **The owner answered the same day: "Yes, marked
picks".** That was typed in this card's own thread. The main session then put the eight calls to
the owner one by one, each with its pick, and the answer, also on 2026-12-11, was **"all eight
picks"**. The two agree. So all eight calls under "The calls to make" stand as marked: Look 2, built as
carriages 1 to 5; then carriage 6; carriage 7 (the inbox) best once texts are live or route A is
built; carriage 8 (read marks) not now. Build "The train" in order, one pull request a carriage,
and tick each here with its number.

- **Where it stands, 2026-12-13, for a new session:** carriages 1 to 6 are live. The three
  small mends the walkers' looks left are built in **pull request 355** (no migration, no
  deploy, nothing written on the live site). If it is merged, each mend wants a walker's look
  on the live site; if it is not, it is the one thing of this card's that is open.
  1. **Details and then Conversation returns the page to its foot.** The switch coming back
     to Conversation counts (`footAgain` in `src/routes/Contact.tsx`), and the count is part
     of `useStartAtFoot`'s key, so the page goes to its foot as when the sponsor is opened.
  2. **The band under the composer is closed.** The mark the page opens at
     (`data-part="foot"`) stopped 80 points above the foot of the screen with a 16-point gap
     of its own; it now stops where the composer sticks (`.rests-above-tabs` in
     `src/index.css`, the same sum as `.above-tabs`, an iPhone's safe area included) with no
     gap of its own. At rest and stuck are the same place.
  3. **After "Save note" the new line is in view.** The note form tells the page (`onSaved`),
     the same count goes up, and the page goes to its foot, where the new line arrives, with
     the composer left open. The card had named two ways, this or folding the composer; this
     one was built as the smaller, and it is the owner's to overrule. It does so at every
     width: a rep reading an old line while saving is taken to the new one.
  **Measured 2026-12-13 on the stand-in,** made-up rows, headless Chrome, the branch beside
  `main`, at 375 by 812 as a touch device and at 1050 by 800 (the stand-in's tab bar is 69
  tall, so stuck is 0 there, not 5). At rest the composer is 1 to 2 points over the tab bar
  (28 to 29 on `main`) and the newest line 33 clear of it, as before. A note saved with the
  composer open and the page scrolled up 400: the new line is 33 clear above the composer
  2.5 and 7 seconds on (on `main`, 432 to 767 below the composer's top, the page not moved).
  Details and then Conversation from the page's top: at the foot within a second and 5
  seconds on (on `main`, `scrollY` 0); a scroll to the top by hand afterwards stays.
  **Seen on the live site in a browser, 2026-12-13, 01:57 to 02:01 UTC,** by the browser
  walker, as the owner, first sandbox charity, on the build `index-ihhv2qI6.js` (pull request
  355 merged as `0daa823`, loaded twice), on the test sponsor with 18 calls, on the owner's
  typed line for test rows. **All three mends pass.** The live tab bar is 69 tall here, so
  stuck is 0. The iPhone looks are the phone walker's and are not these.
  - **Mend 1, 375 by 812 as a touch device, light: passes.** Wheeled to the top (`scrollY`
    0), Details, then Conversation: one second on and five seconds on the page is at 1547 of
    1722, the newest line 33 clear above the composer and the composer 1 over the tab bar.
    Straight from the foot, the same. A wheel up afterwards went from 1547 to 1047 in one
    step and stayed there, read every tenth of a second for 3.5 s: not pulled back.
  - **Mend 2: passes.** Composer to tab bar at rest, and the newest line clear of the
    composer: 375 light, by a tap from the Ledger, folded, 1 and 33; by address, folded, 1 and
    33; stuck, 0. 1050 by 800 light, by address, composer open (it opens as it was left), 1
    and 33; by a tap, folded, 1 and 33. Each the same three to five seconds on.
  - **Mend 3: passes at both widths, both kinds, both themes.** Composer open, page wheeled
    up, a note typed, "Save note". 375 light, Other: from `scrollY` 1133, the newest line 658
    under the composer's top, to the foot (1939 of 2114) with the new line 33 clear, 0.3 s
    after the press, and the same 7 s on. 375 dark, Call: from 810 to the foot (2150 of 2325)
    in 0.6 s, the composer turned to "Saved. When do you speak to … next?" and the new line 33
    clear above it. 1050 dark, Other: from 915 to 1617 of 1792 in 0.4 s. 1050 light, Call: from
    1053 to 1756 of 1931 in 0.8 s, the same prompt, 33 clear. Nothing runs off sideways. The
    follow-up prompt was left unanswered. The four test notes were deleted, and after a fresh
    load none is on the page.
  - **How going to the foot feels when the rep was reading an older line.** It is a jump, not
    a glide: the page moves 700 to 1,300 points in under a second with nothing drawn in
    between, and the line being read is gone. Nothing says the page moved or offers a way
    back; the rep wheels up again to find the place. At 375 with the follow-up prompt up the
    composer is 512 of the 812 points, so about 130 points of the conversation show: the new
    line and the foot of the one before. What it buys is plain: the saved line is seen at
    once, where before it was under the composer. Folding the composer instead would keep the
    place and still hide nothing. The walker's view: right for a note written at the foot,
    which is the usual case; abrupt for the rep who scrolled up to copy from an older line.
  - **Seen while measuring, not these mends.** Opening the composer by its button with the
    page at its foot leaves the newest line 129 under the composer's top at 375 (`scrollY`
    1723 of 2061) until a scroll: the page does not follow the composer as it grows. Folding
    an open composer at the foot leaves it 176 over the tab bar at 1050, the thing the pull
    request names as left as it is. And while the notes were being deleted the phone walker's
    own test notes arrived on the same sponsor; they were left alone.
  **Seen on the live site on an iPhone, 2026-12-13, 01:58 to 02:07 UTC,** by the phone walker:
  iPhone 17 Pro simulator, iOS 26.4, light, first sandbox charity, on the test sponsor for
  card 7 (21 lines), Safari as the first test account and the installed app as the second, on
  the owner's typed line for test rows. The phone shows no build name; the build is taken to
  be `index-ihhv2qI6.js` from how the page behaves. Positions are read off screenshots (721 px
  for 402 points). **Mends 1 and 2 pass in both. Mend 3 passes in the installed app and with
  kind Call in Safari, and fails in Safari with kind Other, twice in two tries.**
  - **Getting the new build onto the phone took more than the usual.** Safari showed the old
    gap after two reloads and the new one after a third. The installed app still left the
    page at its top after Details and Conversation with another tab pressed and back, twice,
    and again after it was closed from the app switcher and opened once; closed and opened a
    second time it had the mend. A rep's installed app may run the old build for a while.
  - **Mend 1: passes.** Dragged to the top, Details, then Conversation. Safari: 0.6 s on and
    4 s on the page is at its foot, the newest line whole above the folded composer; a drag
    up of 500 px afterwards stayed where it was put, read 4 s on. The installed app: the
    same, at 0.6 s and 4 s, and the same drag stayed.
  - **Mend 2: passes, Safari with its bars large and the installed app.** The composer's
    foot to the tab bar's top, and the newest line's foot to the composer's top: Safari,
    opened from the Contact tab, folded, 2 px (1 point) and 70 px (39 points); open, 2 px and
    69 px. The installed app, by a tap on a Ledger row and from the Contact tab, folded, 5 px
    (3 points) and 70 px; open, 5 px. On the tab bar and not under it each time, Edit and
    Delete in view. Safari with its bars small: see the last bullet but one.
  - **Mend 3 in Safari, kind Other: fails, at 02:00 and 02:02 UTC.** Composer open (687 px,
    383 points, tall), the page dragged up a screen, the note box pressed, a few letters
    typed, "Save note" pressed above the keyboard. The keyboard goes with the press and the
    page ends at its very end, past the foot: the composer is off the tab bar, its top at
    265 px and its foot at 952, the Next bar, the "Order" line and "Time on card" under it
    down to about 1190, then empty page to the tab bar at 1269. The top bar ends at 212 and
    the History card's lower edge is at 235, so the new line is wholly under the top bar:
    nothing of it shows. The same 4 s on. A drag down of 180 px shows it. The place it
    should rest was seen by hand afterwards: the new line at 388 to 512 px and the
    composer's top at 580, stuck on the tab bar. For a mender, the walker's guess and no
    more: the going-to-the-foot runs while the keyboard is still leaving, the room is
    measured short, and Safari settles the page at the document's end; the installed app,
    same steps, does not.
  - **Mend 3 in Safari, kind Call: passes, at 02:01 UTC.** The same steps. The composer turns
    to "Saved. When do you speak to Test next?" (380 to 1267 px, on the tab bar) and the new
    line is whole above it, 212 to 325 px, its upper edge at the top bar's edge. "No
    follow-up needed" was pressed.
  - **Mend 3 in the installed app: passes, both kinds, at 02:06 UTC.** Other: one second
    after the press the new line is at 518 to 641 px and the composer's top at 710, on the
    tab bar. Call: the prompt's top at 510 and the new line at 308 to 440.
  - **With the keyboard still up the line cannot be read:** in all five saves the keyboard
    left with the press of "Save note".
  - *Still there, seen and left:* in the installed app with the keyboard up the composer's
    top row runs under the status bar's clock.
  - No press needed two taps. The walker's five test notes were deleted at 02:11 to 02:12
    UTC, after the browser walker's look at "By", each by the account that wrote it; after a
    reload at 02:13 the conversation ends again at the 7:16 PM call, nothing under "Today".
  - **Safari with its bars small, 02:13 UTC: the composer is on the tab bar, folded and
    open.** A short drag down partway through the page makes the bars small (a drag down at
    the page's very end did it earlier too). Open and stuck: its foot 3 px over the tab bar's
    top. Folded at the conversation's end: the same, and the newest line whole, 15 px (8
    points) clear of it, not the 33 at rest. A fresh open with the bars small could not be
    made: going to another page brings Safari's bars back large.
  **The looks owed, once it is live,** each on a test sponsor with a dozen lines or more:
  - Mend 1, at 375 as a touch device, and on an iPhone in Safari and the installed app:
    scroll to the top, Details, then Conversation. The newest line is whole above the
    composer within a second and four seconds on, and a scroll up by hand is not pulled back.
  - Mend 2, at 375 and 1050, Safari with its bars large and small, and the installed app:
    opened by a tap and by address, the composer rests as close to the tab bar as when stuck
    (5 on the live site), folded and open, on the tab bar and not under it, and the newest
    line is still whole and about 33 clear with its Edit and Delete in view.
  - Mend 3, a test note, deleted after: with the composer open and the page scrolled up a
    screen, "Save note" on kind Other brings the new line whole above the open composer
    within two seconds with nothing pressed; the same on kind Call, where the composer turns
    to "When do you speak to … next?". On an iPhone, read whether the line is in view while
    the keyboard is still up.
  **Seen while measuring, left as it is:** under the conversation, at the page's very end,
  is the queue's Previous / Next bar. Folding an open composer while the page is at its foot
  leaves the composer above that bar, up to about 177 points over the tab bar, until the page
  is scrolled or opened again. The same on `main`.
  **The Safari fault of mend 3 is mended in pull request 359** (2026-12-13; no migration, no
  deploy), and wants the phone walker's look. Read from the code and the walker's numbers,
  not seen on a phone: the press of Save takes the keyboard away, and the page was sent to
  its foot while the keyboard was still going. The composer is then stuck above the
  keyboard, over the newest lines, so the hook's own rule sent the page further down to
  clear them, as far as its end; when the keyboard had gone nothing looked again. (The
  composer 176 points over the tab bar is where it sits at the page's very end.) Now, while
  the page is being kept at its foot, each change of the screen's size sends it there again,
  and once more 350 ms after the last (`resized` in `useStartAtFoot`, `src/lib/scrollToTop.ts`).
  On the stand-in in headless Chrome the wiring holds and the three mends measure as before;
  a headless browser has no keyboard. **The look owed:** Safari, bars large, kind Other,
  composer open, page dragged up a screen, a note typed and saved above the keyboard, three
  times: 2 s and 4 s on the new line is whole above the open composer and the composer is on
  the tab bar. Then kind Call, the installed app, mends 1 and 2 once each, and a drag by
  hand after a save is not pulled back. If it still fails, the stand-in with `&probe=1`
  says whether the view's height changes after the press and whether the scroll moves after
  the last change.
  **Seen on the live site on an iPhone, 2026-12-13, 02:16 to 02:24 UTC: pull request 359
  passes.** iOS 26.4 simulator, light, first sandbox charity, the test sponsor for card 7;
  Safari as the first test account, the installed app as the second. Live script
  `index-BygadvjO.js` (three reloads in Safari; the installed app closed and opened twice).
  Numbers are pixels on the 1568 px screenshot (about 1.79 to a point).
  - **Safari, bars large, kind Other, keyboard up: 3 of 3 pass** (02:19:05, 02:19:25,
    02:19:46). At 2 s and 4 s alike the new line whole at 388 to 512, the open composer's top
    at 580 (37 points clear), its foot on the tab bar (1267 against 1269), the Next bar out of
    view. Last time's place by hand, as the pull request asked.
  - **Two saves before those failed to save at all** (02:17:08 and 02:17:52): "TypeError:
    Load failed" under the box, no line written, the page not moved. Safari's words for a
    request with no answer. The backend answered the simulator's Safari at 02:18, a save with
    no keyboard up worked at 02:18:46, and every save after it worked. Read as a passing
    network fault on the first saves after three reloads, not this pull request; not seen
    again. A mender who sees it twice more should look at the first request after a reload.
  - **Safari, kind Call: passes** (02:20:08). The prompt "When do you speak to Test next?"
    shows; the new line's text and Edit/Delete in view, its head about 4 points under the top
    bar. **A drag by hand 100 px down about 2.5 s after the save was not pulled back** (read at
    5 s).
  - **Mend 1, Safari: passes** (02:20). Details, then Conversation: at the foot by 0.7 s and
    still at 4 s.
  - **Mend 2, Safari: passes.** A fresh open at 02:16, folded: the composer 2 px over the tab
    bar, the newest line about 38 points clear.
  - **Safari's bars changing size: no pull.** After that fresh open, five seconds, then drags
    down and up; the page followed the finger, the bars went small, nothing pulled back.
  - **The installed app, Other and Call: pass** (02:22:31, 02:22:54). Other: the new line whole
    about 37 points above the open composer, the composer on the tab bar. Call: the line whole
    above the prompt. The app opened at the foot with the composer on the tab bar (mend 2).
  - The stand-in with `&probe=1` was not needed. The seven test notes ("pw 359 o1" to "o4",
    "pw 359 c", "pw 359 app o", "pw 359 app c") were deleted by the accounts that wrote them;
    after a reload at 02:24:28 the conversation ends at the 7:16 PM call, nothing under
    "Today".
  **The owner's word on the two calls left open, 2026-12-13: "Fold the composer, and build the
  foot mend".** Built in **pull request 361** (no migration, no deploy); it wants a look from
  both walkers once it is live, and the looks are written in it.
  - *After "Save note" the composer folds,* in place of the page being sent to its foot with
    the composer left open (item 3 above, as pull request 355 built it). A note that asks
    "When next?" keeps the composer open on the question and folds when it is answered or
    passed over. The fold is not kept on the device (`foldCount` in
    `src/routes/contact/Composer.tsx`; `onDone` in `NoteForm.tsx`).
  - *The foot mend:* when the composer opens, folds, shows another tab or saves a note with
    the page at its foot, the page goes to its foot again (`keepFoot` in
    `src/routes/Contact.tsx`). Opening no longer leaves the newest line under the composer
    (129 points at 375) and folding no longer leaves it about 176 over the tab bar.
  - *A rep's place:* "at its foot" is the end of History no more than 120 points under where
    the composer sticks (`useAtFoot` in `src/lib/scrollToTop.ts`). Anywhere higher the page
    does not move at all, on a save or on opening or folding: the rep who went up to read
    keeps the line, and the jump the browser walker found abrupt is gone.
  - *On an iPhone* the answer is noted as a box takes the focus and stands until a second
    after the keyboard has gone, because with the keyboard up Safari draws the composer
    above it. One edge left: a page dragged with the keyboard up is judged by where it was
    when the box was pressed. Pull request 359's handling of the screen's size stays.
  - *Measured on the stand-in,* headless Chrome, 375 by 812 as a touch device and 1050 by
    800: opened and folded at the foot, the composer is 1 to 2 over the tab bar and the
    newest line 33 clear each time; a note of kind Other saved at the foot folds the
    composer with the new line 33 clear, 2.5 and 6.5 seconds on; saved or opened while
    scrolled up 400, `scrollY` does not change; kind Call shows the question with the new
    line clear, and passed over, folds at the foot. Never seen with an iPhone's keyboard.
  **Seen on the live site on an iPhone, 2026-12-13, 02:30 to 02:37 UTC: pull request 361 passes
  three of its four phone looks; the fourth fails in Safari and the installed app.** By the
  phone walker: iPhone 17 Pro simulator, iOS 26.4, light, build `index-D_6BnAXk.js` (Safari
  reloaded three times; the installed app closed and opened twice), first sandbox charity,
  "Test sponsor, card 7", Safari as the first test account with its bars large and the
  installed app as the second. Positions are read off screenshots (721 px for 402 points);
  in Safari the tab bar's top is at 1269 px, in the installed app about 1398.
  - *Look 1, open and fold from a fresh open: passes* (Safari, 02:30:54). Opened by its button
    at the foot: the composer on the tab bar, the newest line whole and about 38 points above
    it. Folded: on the tab bar, the Next bar out of view. The installed app opened on the
    composer left open (kind Call, the tab kept on the device), on the tab bar, the newest
    line clear.
  - *Look 2, kind Other saved at the foot with the keyboard up: passes 3 of 3 in Safari*
    (02:31:29, 02:31:50, 02:32:09) *and once in the installed app* (02:34:54). Each time the
    composer folded on the tab bar with the new line whole about 39 points above it, the
    same at 2 and at 4 seconds.
  - *Look 3, kind Call: passes* in Safari (02:32:33) and the installed app (02:35:47): the
    question shows with the new line above it (its heading about 4 points under the top bar,
    as with pull request 359); "No follow-up needed" folds the composer at the foot.
  - *Look 4, dragged up a screen with the composer open, then the box pressed, typed and
    Other saved: fails, 2 of 2 in Safari and 1 of 1 in the installed app.* The page does not
    stay where it was dragged. Safari 02:33:24: the page at its very end, the folded
    composer's foot at 952 px against the tab bar's 1269 (about 177 points short), with the
    Next bar, the order line and "Time on card" in view. Safari 02:33:56: just past the foot,
    the composer's foot at 1193 (about 42 points short), half the Next bar showing, steady
    from 1 to 4 seconds. Installed app 02:35:21: the very end again, the composer's foot at
    1128 against about 1398 (about 151 points short). The new line was whole each time. A
    likely start for a mender, read from what was seen and not from the code: pressing the
    box makes the phone scroll it above the keyboard, so the page is near the end when the
    box takes the focus, and the save is judged from there ("the edge left" above); when the
    keyboard goes the page is left past its foot and nothing brings it back. Opening the
    composer from there does bring the page back to its foot.
  - *The kind-change gap the Chrome walker found shows on the phone too.* Picking Call in an
    open composer at the foot grew it over the newest line, half of whose words went under it
    (Safari, 02:32); picking Other in the installed app shrank it and the Next bar and order
    line came into view (02:34).
  - Nine test notes were made ("pw 361 o1" to "o3", "c", "d", "d2" in Safari; "a1", "a4",
    "ac" in the installed app) and deleted by the account that wrote each, 02:36 to 02:37;
    read back after a reload at 02:37:42, the conversation ends at the 7:16 PM call.
  **Three faults the walkers found in pull request 361 (live as `index-D_6BnAXk.js`) are
  mended in pull request 368** (2026-12-13; no migration, no deploy), and want both walkers'
  looks, written in it. (1) On an iPhone, a note saved after the page was dragged up a screen
  left the page past its foot, the folded composer 42 to 177 points over the tab bar, the
  Next bar in view, 3 of 3: pressing the box lets iOS move the page above the keyboard, and
  nothing put it back. (2) Picking Call at the foot grows the composer and the newest line
  was covered (-26 on the stand-in at 1512; half a line on the iPhone). (3) Picking Other
  shrinks it, and the composer was left 62 to 101 over the tab bar. 361's `onBeforeResize`
  was never called by the kind buttons.
  - *One rule now,* `useAtFoot` in `src/lib/scrollToTop.ts`: where the page stands is read
    each time it scrolls; the composer's own height is watched, whatever changes it, and a
    page that was at its foot is sent there again; anywhere higher it is left alone.
  - *On iOS* the page's place is noted as a box in the composer takes the focus, and once the
    box has lost it the page is put back (350, 700 and 1200 ms): at its foot if it was there,
    else where the rep had dragged it, unless that is past the shorter page's end. A touch
    after the box lost the focus ends it.
  - *After a save:* at the foot, the composer folds and the page stays at its foot with the
    new line above it; dragged up, the composer folds and the page stays where the rep put it.
  - *Measured on the stand-in with real presses* (touch at 375, mouse at 1050 and 1512),
    361 beside 368: (3) gap 62 before, 2 after; (2) newest line -26 before, 33 clear after.
    Fault (1) only on a second build with the iOS test forced on, the keyboard's lift played
    by a scroll: dragged up to 793, lifted to 1213, saved, back at 793 with the composer
    stuck; pressed at the foot and lifted past it, saved, at the foot. Never run on an iPhone.
  **Seen on the live site on an iPhone, 2026-12-13, 03:00 to 03:06 UTC: pull request 368
  passes every look tried, in Safari and the installed app.** Build `index-D_Zkoyeo.js`,
  iPhone 17 Pro simulator (402 points wide, 721 px), iOS 26.4, light, hardware keyboard off,
  first sandbox charity, sponsor "Test sponsor, card 7"; Safari as the first test account
  (bars large, tab bar at 1269 px), the installed app as the second (tab bar at about 1398).
  - *Dragged up a screen, box pressed, typed, Other saved (the look that failed 3 of 3 on
    361): passes 3 of 3 in Safari* (03:01:35, 03:01:58, 03:02:27) *and once in the installed
    app* (03:05:02). Each time the composer folds onto the tab bar (its foot at 1267 against
    1269 in Safari), the page stays where it was dragged (a call's heading at y=313 px before
    and after in Safari; at 236 before and after in the app), the Next bar is out of view, and
    nothing moves between 2 s and 4 s.
  - *Pressed at the foot, Other saved: passes* (03:03:03): folded on the tab bar, the new
    line whole about 38 points above it, the same at 2 s and 4 s.
  - *Composer open at the foot, Other, Call, Other: passes* (03:00:56): the newest line about
    38 points clear each time, the composer never off the tab bar.
  - *A drag by hand right after Save is not pulled back: passes* (03:03:48; the drag began
    about 0.4 s after the Save tap returned and lasted 0.8 s): the page moved up with the
    finger and was still there in six frames over the next 2.2 s and a look 3 s on. A first
    try at 03:03:25 (drag at once, 0.5 s) left the page at its foot; whether that drag was
    taken back or fell while the keyboard was closing could not be told.
  - *Has iOS finished moving its view by 1.2 s?* Yes on this simulator: frames taken from
    0.5 s after the Save tap returned (03:01:58) every 0.4 s to 3.2 s show the composer
    folded and the page in place from the first; nothing in the page moved after it (the one
    later change was the clock in the status bar).
  - *Keyboard put away without a save, page back where it was:* not looked at on purpose.
    Once by chance: a save at 03:01:17 failed ("TypeError: Load failed", nothing written; the
    second try worked), the keyboard went, and the page was back where it was dragged (the
    heading at 313 px before and after).
    **Looked at on purpose, 2026-12-13 05:44 UTC: passes.** Build `index-D2GXRJjv.js`
    (pull request 372 live), Safari as the first test account, light, first sandbox
    charity, the same sponsor; the composer open at the foot. The box pressed, "abc" typed,
    the three letters deleted, the keyboard put away with its tick: the page came back where
    it was, the composer's heading at 516 px before the keyboard and after it went, "Save
    note" grey and whole above the tab bar. Nothing was saved.
  - Seven test notes were made ("pw 368 d1" to "d3", "f1", "g1", "g2" in Safari; "app1" in
    the installed app) and deleted by the account that wrote each, 03:05 to 03:06; read back
    after a reload at 03:06:26, the conversation ends at the 7:16 PM call.
  What else could be picked up, each at the owner's word:
  4. The text box with an iPhone's keyboard up is still never seen: it waits for a text line.
  5. Carriage 7, the inbox, once texts are live or route A is built.
  To see any of it without the live site: `scripts/standin-backend.mjs` (its head says how to
  build for it and start it; `LEDGER=40` gives the made-up charity sponsors to open), and
  `node scripts/timeline-check.mjs` draws the page and runs the card's 504 checks.
- Carriages 1 to 4 and 6 are built and live (pull requests 314 to 317, 318 for the rest of 4,
  and 319 for 6). See their ticks under "The train".
- **Carriage 5 is how a sponsor's page is for everyone**, since 2026-12-11, at the owner's
  word ("Yes, turn it on", typed in the card's thread after the third iPhone look passed):
  History runs down to its newest line and the composer rests at the foot of the screen. The
  switch it was built behind is kept as the way back. `?foot=0` on the end of a sponsor's
  address (`…/#/contact/<id>?foot=0`) gives that device the page as it was, the composer first
  and History newest first, for every sponsor; `?foot=1` puts the device back with everyone.
  **For a walker: `?foot=0` is kept on the device** (`ct.conversation.foot` in its storage),
  so every sponsor's page there stays composer-first, with nothing asked, until an address
  with `?foot=1` is opened. After any look at `?foot=0`, open one sponsor's page with
  `?foot=1` before leaving, and check `ct.conversation.foot` is gone. In the browser pane
  this is every session's, since all panes are one browser.
  To put everyone back, make `kept()` in `src/lib/footFirst.ts` answer true only where the
  device kept `'1'`, as it did before, and swap the two addresses in the check's `page()`.
  The note box with an iPhone's keyboard up was seen on 2026-12-12 (the phone walker's look,
  below). Not yet seen anywhere: the text box.
- **The owner's first look, 2026-12-11, in their words:** "I like the idea of what you've
  built, but I think we have a lot of poor use of space. I think the amount of signal is low
  and the amount of noise is high. If we can tighten up how cards look and what's in email and
  what's a text and get the details of that email and text like when it arrived and who it
  arrived from up front with the ability for user to dig in, we could really improve this
  section." Answered the same day (pull request 323): every line of History now says on its
  first row what it is, who it was with, how it ended and when; its words follow, cut to three
  lines with "More"; and the rest takes no room until asked for ("View the email", a text's
  "Details", a call's transcript and recording). The time, the rep and the next move no longer
  have rows of their own. A line that took five or six rows takes two or three.
- Each carriage that moves things on the screen wants a walker's look once it is live.
  **Carriages 1 to 4 and 6 had one on 2026-12-11, 20:01 to 20:05 UTC,** by the browser walker,
  as the owner, in the first sandbox charity, read-only, on the build `index-DY6ckfDi.js`, at
  375 by 812 as a touch device and at 1050 wide, light and dark. Nothing fails.
  - **Seen, on two test sponsors:** History right under the composer; each line under its day
    ("Yesterday") with a mark for its channel; the charity's calls and emails on the right, a
    note as a quiet band across; the rep's initials beside a line a rep made. A line no rep made
    (a call the rep did not pick up, a receipt the app sent) has no initials, which is the rule.
  - **The composer:** Note, Email and Call each show their own panel; Text is switched off, with
    the line about the phone company under it. Two words typed in the note box were still there
    after Email, Call and back, the page asked the backend for nothing, and the box was cleared;
    nothing was saved. The tab last pressed is kept (`ct.composer.tab`). "+ Follow-up" opens the
    form in the details (on a phone it switches to Details first) and Cancel puts it away.
  - **Widths:** at 1050 the conversation is on the left and the details on the right, with no
    switch; at 375 the Conversation / Details switch, and Details opens with "About this
    sponsor": Last tried, Last answered, then the overview. Nothing runs off at either width.
  - **Inside a card:** a transcript opens in its card, speaker and time on each line, and hides
    again; "View the email" opens in its card and hides again (an old receipt, so the words that
    the app kept no copy).
  - **Activity:** `?days=30` and `&outcome=unanswered` still narrow it, the chips count what is
    listed (26, then 6), and a pressed chip narrows the list.
  - **Not seen, for want of a row:** a sponsor's own line on the left (no test sponsor has one);
    the "By" picker (one person's lines only); an archived sponsor (the sandbox charity has
    none); a text or a saved Google Mail conversation on Activity (none exists there). **Not
    pressed:** "Play the recording", which fetches a file and waits on the owner's typed word in
    the walker's thread; the two Call buttons; Save. Carriage 5's switch was left off.
  **Carriage 5, as the default, had one on 2026-12-11, 22:16 to 22:22 UTC,** by the browser
  walker, as the owner, in the first sandbox charity, read-only, on the build
  `index-F4l3Zlk-.js`, at 375 by 812 as a touch device and at 1024 wide, light and dark.
  **One fault, at a computer's width; the rest passes.**
  - **The fault: at a computer's width the top bar covers the head of the details panel.** With
    the page at its foot the panel sticks 8 points from the top of the window
    (`lg:top-2`, `src/routes/Contact.tsx`), and the app's top bar is 57 points tall and sticks
    there too. The heading "About this sponsor" sits under the bar, and the first thing read is
    "Last tried". The panel is as tall as its words, so it does not scroll on its own, and the
    heading is seen only by scrolling the page to its top. Expected: the panel's top just under
    the top bar.
    **Mended the same day:** the panel now sticks under the top bar, at the bar's height
    (`--top-bar-height`, kept by `TopBar.tsx`) and 8 points more, and is no taller than the room
    between the top bar and the tab bar. On a stand-in with made-up records, in headless Chrome
    at 1024 and at 1440 wide: the top bar ends at 57, the panel starts at 65 and its heading at
    82, with the page at its foot and halfway up; at the page's top the panel is where the page
    puts it. Two checks hold it. The band under the composer and Details-and-back, below, are
    left as they are.
    **Seen mended on the live site, 2026-12-11, 22:28 to 22:29 UTC,** by the browser walker, on
    the build `index-DJJKlmli.js`, light, the long test sponsor opened by address after two
    reloads. At 1024 by 768: the top bar ends at 57, the panel runs 65 to 688 and its heading
    is in view at 82, with the page at its foot and halfway up; the tab bar starts at 704; the
    panel is 623 tall, holds 655 and scrolls on its own. At the page's top the heading is in
    view at 200. At 1440 by 900: panel 65 to 720, heading at 82, tab bar at 831. At 375 as a
    touch device the Conversation / Details switch is as it was.
  - **Seen on a phone:** the long sponsor (18 lines) and a short one (4) rest with the newest
    line whole and 33 points clear of the composer, opened by address, from a Ledger row and
    from a name on Activity. Back puts the Ledger where it was (656); Forward comes to the same
    foot with the top bar and the four tabs drawn. A scroll up by hand stayed where it was put,
    three seconds on, and the composer then sticks. The lines run oldest first, newest last.
  - **The band under the composer, measured:** at rest the composer sits 32 points above the
    tab bar; stuck, 5. That is the 28 points of looseness written under the third iPhone look.
    Here it was the same on every way in, a first open after two reloads among them, at both
    widths.
  - **Details and back, on a phone:** Details shows the details and no composer; Conversation
    again leaves the page at its top, where the switch is, and not at the foot, four seconds
    on. The composer is stuck at the foot of the screen there. Written down, not judged.
  - **The way back:** `?foot=0` gave the page as it was (composer first, History newest first,
    at its top) and kept it for another sponsor opened with nothing asked; `?foot=1` put it
    back, and the device keeps nothing. Left on the default.
  - **Not seen:** "Show earlier" (no test sponsor has more than a hundred lines); a finger's
    drag (the pane scrolls by wheel); a width over 1024.
  **The tighter lines (pull request 323), Save, "More" and an archived sponsor had one on
  2026-12-12, 03:30 to 03:48 UTC,** by the browser walker, as the owner, in the first sandbox
  charity, on the build `index-DJJKlmli.js`. The writes were on the owner's typed yes, in the
  walker's thread, for test rows in a sandbox charity.
  - **The lines:** at 1050 wide light and 375 wide dark, on the test sponsor with 18 calls and
    the one with three emails and a note. Each line's first row says what it is, with whom,
    how it ended and when. A line is 55 to 77 px tall at 1050. At 375 an email's head takes
    three rows and nothing runs off; on a fresh load the composer is folded and the newest
    line is whole above the tab bar.
  - **Save and "More":** a test note of 329 letters, kind Other (the "With" row goes away for
    Other), saved from the composer at 1050. The box emptied; a "Today" heading and the note
    came at History's foot; the chips went from "All 18" to "All 19" with "Notes 1". The note
    was cut to three lines, with Edit, Delete and "More". "More" showed it to its last word
    and became "Less". Delete asked "Delete this note? This cannot be undone."; Delete left
    History at 18 lines again.
  - **An archived sponsor:** "Archive & leave note" opens a form with the five kinds and a
    note box, its button off until a note is typed. Archiving sent the page on to the next
    sponsor in the queue. Opened again, the archived sponsor's page shows "Archived" beside
    the name, "Archived on (the day). Restore to edit." with Restore and "Delete permanently"
    (not pressed), no composer, and History with the archive note as its newest line and no
    "Write again" under the newest email. Notes still carry Edit and Delete, and gifts PDF,
    Edit and Delete. Nothing runs off. Restore brought the composer and "Write again" back,
    and no window opened unasked. The archive note was then deleted: four lines, as before.
  - **On Activity, while it was archived:** the sponsor's lines were still listed, and its
    newest email still offered "Write again". That is the one fault of this look, small, and
    card #22's (its look 5 has it).
  - **Not a fault, to know:** with the composer open at 1050 it stands 364 px tall at the foot
    of the screen, and a line scrolled to mid-screen sits under it. At the page's foot, or
    with the composer folded, every line's buttons are clear.
  - **The "By" picker, seen 2026-12-12, 04:45 to 04:46 UTC,** on the live build
    `index-DTY3sFLH.js`, once a test account had a note on a test sponsor: a "By" box beside
    the chips at 1050 wide and on a row of its own at 375, narrowing History to one person's
    lines with the chips counting what is listed. Card #22 has the whole look, at the end
    of "The walker's faults".
  - **Still not seen:** a sponsor's own line on the left; a text or a saved
    Google Mail conversation on Activity; "Show earlier". **Still not pressed:** "Play the
    recording" and the two Call buttons.
  **The live site on an iPhone simulator, 2026-12-12, 04:09 to 04:26 UTC,** by the phone
  walker: iPhone 17 Pro, iOS 26.4, light, on the build `index-DJJKlmli.js`, in the first
  sandbox charity, Safari signed in as the first test account and the installed app as the
  second, both reps. The three iPhone looks before this were on the stand-in. One note was
  saved, on the owner's typed yes in the walker's thread; nothing else was written.
  - **Where the page rests: holds.** In Safari with its bars large and with them small, and in
    the installed app, by a tap from the Ledger and by a name on Activity, on the test sponsor
    with 18 calls and the one with emails and notes: the page is at its foot within a second,
    the newest line whole with its Edit and Delete where it has them, the composer on the tab
    bar, the app's top bar drawn. In the installed app the newest line stood about 37 points
    clear of the composer. A scroll by hand five seconds after arriving went to the top and
    was not pulled back in eight seconds.
  - **Back and Forward: hold.** Back shows the Ledger at its kept place in the first frame;
    Forward rests at the sponsor's foot again.
  - **The way back:** `?foot=0` on a sponsor's address gave the page as it was, at its top
    with the composer above History; `?foot=1` put the device back. Left on the default.
  - **The note box with the keyboard up, Safari: holds.** The keyboard did show on this
    simulator. The box and "Save note" are whole above the keyboard and typed words show. The
    five kinds sit on one row. The app's tab bar rides up above the keyboard, partly under
    Safari's small address pill.
  - **Save, and one small thing.** A note of kind Other, "phone walker note, for By", was
    saved by the first test account on "Test sponsor, card 17": the chips went to "All 5" and
    "Notes 2". After Save the page stays where it was and the composer stays open, so the new
    line is under the composer; it took folding the composer and a scroll to see it. The
    second test account, in the installed app, sees the note as "by" the first, with no Edit
    or Delete. The note is kept for the browser walker's look at the "By" picker and is the
    phone walker's to delete after it.
  - **The band under the composer:** at the foot with the composer open, about 29 points
    between it and the tab bar; folded, about 3. The same looseness as written under the
    third iPhone look.
  - **Seen again, known:** Details and then Conversation leaves the page at its top. And
    "+ Follow-up", pressed from the Conversation composer, switches the page to Details, and
    Cancel leaves it on Details.
  - **Seen, not judged, installed app:** scrolled lines show faintly, blurred, in the
    status-bar zone above the top bar.
  - **Not seen:** a call going; "Show earlier"; the text box; dark theme. History's tighter
    lines (pull request 323) were seen in passing and not measured.
  - **Dark theme and the tighter lines, seen 2026-12-13 at 01:44 UTC** by the browser walker,
    as the owner, first sandbox charity, on the build `index-5huNYszU.js`, on the test sponsor with 18
    calls: both pass. At 375 by 812 as a touch device, dark: the page rests at its foot with
    the newest call whole above the composer and the bottom bar, the ground, the words and the
    lines' borders all draw dark, nothing runs off sideways, and a call's line is 80 to 118 px
    tall (80 with one row under its head, 118 with three). At 1280 by 800, dark: the
    conversation's lines are 686 wide and 47 to 85 px tall, the details panel stands beside
    them, and nothing runs off. Still not seen: a call going, "Show earlier" (no test sponsor
    has more than a hundred lines) and a sponsor's own line on the left.
- `TIMELINE_DRAW_TO=<folder> node scripts/timeline-check.mjs` keeps History and a sponsor's
  whole page as HTML. With the site's stylesheet beside them
  (`npx tailwindcss -i src/index.css -o <folder>/site.css`) they can be looked at in a browser at
  any width, with made-up rows and no backend. Nothing in them can be pressed.

## The ask, in the owner's words

2026-12-11: "we recently worked on adding functionality to add Google mail messages, SMS, and
phone calls to the app, but I don't see in the graphical user interface a central ledger for all
the communication we've had with a customer yet, What do we need to do to add this? And if part
of it is added, what do we need to do to make it beautiful and look great like a real CRM like
intercom or Zendesk?"

Earlier, from card #22: "a more proper CRM ... where we can see every attempted call, email
sent, and text message".

**The short answer.** It is added. It is not seen. The data and the merge are done and live
(card #22). What is missing is the drawing and the place on the page, and two channels that are
nearly empty for reasons outside this card.

## What exists

- **One list, already.** A sponsor's page has a block headed History: every call, email, note,
  meeting and follow-up, with texts and saved Google Mail joining it, newest first. Chips filter
  it and add up to All. "Last tried" and "Last answered" sit above it. The newest call, email and
  text each offer a next move. Emails say whether they were delivered. A "By" picker shows one
  person's lines.
- **The rules** are plain functions in `src/lib/timeline.ts`. Every channel is turned into one
  shape, a `TimelineItem`: its channel, when, `direction` ('out', 'in' or neither), who did it,
  who it was with, a label, an outcome and its tone, the words. A new channel joins through
  `src/routes/contact/timeline/source.ts`.
- **The drawing** is `src/routes/contact/timeline/Timeline.tsx`, with `textSource.tsx` and
  `gmailSource.tsx` for the two newer channels.
- **The charity-wide page** is `src/routes/Activity.tsx`: the same lines for every sponsor, under
  day headings, each linked to its sponsor.
- **The check** is `node scripts/timeline-check.mjs`: the rules over made-up rows, then History,
  the Activity page and a whole sponsor's page drawn to text and read back.
- **No card covers this.** Card #22 is the looks at what is built and the email replies. Card #7
  is calls and texts themselves. Card #21 is Google Mail.

## Why it does not read as a central ledger

The run's main session gave three reasons. Each was checked against `main`.

**1. "It is one section far down a long page under a quiet heading." Right, and further down
than was said.** The page's blocks, in the order `src/routes/Contact.tsx` draws them:

1. the sponsor's name, address and phone
2. who is approaching
3. Reach out, For the call, Record
4. People
5. Follow-ups
6. Donations
7. Log a note
8. Approach history
9. My email with this sponsor
10. **History**
11. Previous and Next

The reading was that History sits above People. It does not: People is block 4. Only Previous
and Next are under History. And at a computer's width the page is still one column 768 px wide
(`max-w-3xl`), so a wide screen shows the same long page with empty space either side.

**2. "It reads as log lines, not as a conversation." Right.** `Line` in `Timeline.tsx` draws each
entry as a row of small grey words: the label in capitals, the first part of the rep's address,
the outcome, the date and time. Nothing shows which side spoke: the item's `direction` is used
only to choose between "From" and "With". There are no day headings on a sponsor's page, though
`dayHeading` exists and the Activity page uses it. And the list is newest first, with the box a
rep writes in three blocks above it and the buttons seven blocks above.

**3. "Three channels are nearly empty on the live site." Right for two, partly wrong for the
third.**

- *Texts: right.* They show only where a line's text switch is on, which waits on the phone
  company. And the Texts chip is not drawn at zero, so nothing on the page says texts belong here.
- *Google Mail: right, and it is in two places.* Only conversations a rep saved show in History,
  under a chip of their own, "Gmail", apart from "Emails". The rep's unsaved mail is a separate
  block above History.
- *Calls: partly wrong.* Calls placed through the app are few. But every press of Call that opens
  the rep's own dialer writes an "Initiated call" note, and a call note typed by hand is filed
  under Calls. So Calls is not empty where reps are working. What is missing is how those calls
  ended, which the app cannot know.

**What the three reasons miss.**

- **The sponsor's side is the thin one.** A line from the sponsor can only be a call in, a
  voicemail, a text in, or a saved Google Mail. A reply to an email the app sent is not kept at
  all (card #22's route A, chosen and not built). So however well the list is drawn, most of it
  will be the charity's side until texts are live and route A is built. The looks below are drawn
  with both sides full, and once more as the live site would show them today.
- **The Activity page is not the whole ledger.** The text and Google Mail sources answer a
  sponsor's page only, so Activity shows calls, emails and notes and nothing else.
- **Writing is in three places.** The buttons are in block 3, the note box is block 7, the next
  moves are on lines in block 10, and an email or a text is written in a window over the page.

## The three looks

One mock-up, [mock-up.html](mock-up.html), draws all three from one list of made-up rows written
in the timeline's own shape. Each look is a whole sponsor's page, at a phone's width and a
computer's. They nest: Look 1 is the first carriage of Look 2, and Look 2 is the middle of
Look 3. So picking a later look does not throw an earlier one away.

### Look 1 · History first

The list moves up to sit right under Reach out and the note box. Each line gains a mark for its
channel, a day it belongs to, the rep's initials, and a tag where the sponsor was the one who
called or wrote. It stays one list, newest first, in one column.

- **Reuses, unchanged:** all of `src/lib/timeline.ts`. `dayHeading` already exists. The folds
  (transcript, recording, View the email, Read the mail) as they are.
- **New drawing only:** where two blocks sit in `Contact.tsx`; in `Timeline.tsx`, the mark, the
  day dividers, the time without the date, initials, the "From them" tag.
- **Needs data the app does not keep:** nothing.
- **What it does not do:** it is still a log. It does nothing for a wide screen.

### Look 2 · The conversation

The list becomes the page. What the sponsor said is on the left and what the charity said on the
right. A text is a bubble with its delivery state. A call is a card with its length, its outcome
and its recording. An email is a card that opens in place. A rep's notes and follow-ups run down
the middle as quiet lines. The newest is at the foot, beside one composer with a tab each for
Note, Email, Text and Call. On a computer the sponsor's facts sit in a panel beside the
conversation. On a phone they are behind a Details switch.

- **Reuses, unchanged:** everything Look 1 reuses. The outcome and its colour are the item's
  `outcome` and `tone`. "Reply", "Call back" and "Write again" are `followOns`. The note form,
  the email window, the text box and both call buttons are today's own, moved under tabs.
- **New drawing only:** the bubble, the two cards and the quiet line; oldest first with "Show
  earlier" at the top; the composer; the two-column page and the phone's switch. One small rule
  is new, and plain enough for `timeline-check`: which side an item sits on. It is the item's
  `direction`, with one case to settle: a call or email note typed by hand has no direction and
  records a try by the charity, so it sits on the charity's side.
- **Needs data the app does not keep:**
  - *A line of what was said, on a call's card.* The transcript is read only when its fold is
    opened, and `calls.summary` is a column no function fills. Until one does, the card shows
    the length, the outcome and the two folds, as now. Filling it is a change to `phone-webhook`
    and a deploy, and it waits on transcripts, which card #7 is still waiting on.
  - *An email the sponsor wrote.* It shows only where a rep saved that Google Mail conversation.
    Route A (card #22) is the mend and is not part of this card.
- **What it risks:** a composer fixed to the foot of an iPhone's screen, above the tab bar and
  the call bar, with the keyboard up. This app has had several iPhone scroll faults. So that step
  is a carriage of its own, late in the train, with a fallback.

### Look 3 · The inbox

Look 2, and the Activity page turned from a list of lines into a list of sponsors: each sponsor
once, with its newest line, newest first. Pressing one opens its conversation beside the list.

- **Reuses, unchanged:** everything Look 2 reuses, and the Activity page's read, its filters in
  its address, its By rule and its days. "They wrote last" is the newest item's `direction`.
  "Did not arrive" is today's `hasOutcome`.
- **New drawing only:** grouping by sponsor (one more plain rule), the row, the three panes.
  Texts and saved Google Mail join the Activity read. Members may already read both tables for
  their charity, so that needs no migration.
- **Needs data the app does not keep:**
  - *Who has read what*: the dot, the bold name, the count. Nothing records that a rep has seen
    a line. It needs a small table and a migration.
  - *Sponsors beyond the days read.* The list holds only sponsors with a line in the chosen 7,
    30 or 90 days, and each table is read to its newest 1,000 rows. A full list needs the
    database view card #22 describes, which the owner chose to leave until a charity needs it.
- **What it changes that the owner already decided:** pick 12 of card #22's twelve, kept on
  2026-12-11, is that nothing is called or sent from the Activity page. An inbox whose middle
  pane cannot reply is half an inbox. It is one of the calls below.

## The train

Eight pull requests, smallest first. Each is shippable alone and leaves the page better than it
found it. Carriage 1 is Look 1. Carriages 1 to 5 are Look 2. All eight are Look 3. None of the
first seven needs a migration or a deploy: they are the site's own code, live on merge.

Every carriage keeps `node scripts/timeline-check.mjs` passing as it stands (its 378 checks,
the next moves among them), and adds its own checks to it. A drawing to text shows what is
written and inside what. It cannot show where a thing lands on a screen, so the carriages that
move things also name a look.

- [x] **1. History first, with days and marks (S).** Built 2026-12-11. `Contact.tsx`: History,
  with Log a note above it, moves up under Reach out, and People, Follow-ups, Donations,
  Approach history and My email follow it. `Timeline.tsx`: day dividers from `dayHeading` (a day
  in another year now names the year), the time without the date, a mark for each channel,
  the rep's initials down the right edge with "by" and their name in words, a "From them" tag.
  *Checked by* `timeline-check`, 18 checks added (396 in all): History's heading comes before
  People's and Donations', once; an archived sponsor keeps its History; each day's heading is
  drawn once and in order; every line carries the mark of its own channel and the marks count
  what the chips count; "From them" is on the lines the sponsor began and no other.
  *Looked at* as drawn by the check with the site's stylesheet, at 375 and 1280 wide, light and
  dark, in headless Chrome: made-up rows, nothing pressed. *Not looked at:* the live site.
- [x] **2. Sides, bubbles and cards (M).** Built 2026-12-11. One rule added to `timeline.ts`,
  `sideOf`: the sponsor's side, the charity's, or neither. `Timeline.tsx` draws by it: what the
  sponsor did on the left beside the person's initials, what the charity did on the right beside
  the rep's, and a note, a meeting and a follow-up down the middle as quiet blocks. A text is a
  bubble. A call, an email and a saved mail are cards, each with its folds inside. Still newest
  first. Edit and Delete are offered by the same gates as before. A card has a red edge only for
  an email that did not arrive and a call from the sponsor that nobody took; a call out that was
  not answered keeps its red outcome and a plain edge. The "From them" tag of carriage 1 is
  gone: the side says it.
  *Checked by* `timeline-check`, 6 more checks (402 in all): every line is drawn on the side
  the rule gives; a typed call or email note is on the charity's side; a note and a follow-up
  on neither; Edit is offered once, on the note its writer may still change.
  *Looked at* as drawn by the check with the site's stylesheet, at 375 and 1280 wide, light and
  dark. *Not looked at:* the live site; an open transcript, recording or email inside a card.
- [x] **3. One composer (M).** Built 2026-12-11. New `src/routes/contact/Composer.tsx`: a row
  of tabs, Note, Email, Text and Call, in place of the Reach out, For the call and Log a note
  blocks. Each tab holds the page's own parts, moved and not rewritten: Note holds `NoteForm`
  whole with "+ Follow-up"; Email the button that opens `EmailComposer`; Text the button that
  opens `TextComposer`; Call holds `CallButton`, `TalkButton`, the line about which number
  rings, Call script and FAQ. Every panel stays on the page while another shows, so a note half
  typed survives a look at the Call tab. It opens on the tab last pressed on that device
  (`localStorage`, key `ct.composer.tab`), Note at first. Text is a greyed tab with one line of
  why where the charity has a line whose text switch is off, and no tab where it has no line.
  Record a donation moved to sit over the Donations block. An archived sponsor has no composer.
  *Checked by* `timeline-check`, 20 more checks (422 in all): one composer; its tabs in each of
  the three text states; every part it holds; one panel shown at a time; the three old blocks
  gone; Record a donation between People and Donations.
  *Looked at* as drawn by the check, at 375 and 1280 wide, light and dark, with each panel
  shown. *Not looked at:* the live site; a press on a tab (the check draws without a browser).
- [x] **4. A computer's width: the facts beside the conversation (M).** Built 2026-12-11.
  `Contact.tsx`: from `lg` (1024 px) the page widens to `max-w-6xl` and becomes two columns.
  The left one, the conversation, holds the composer and History. The right one, the details,
  is 24rem wide and holds Follow-ups, People, Record a donation with Donations, Approach
  history and My email. Below `lg` a switch under the header shows one side at a time,
  Conversation first, and its Details button says how many follow-ups are open. Both sides stay
  on the page, so a note half typed is kept. "+ Follow-up" in the Note tab shows the Details
  side, where the follow-up form is. The next sponsor opens on its conversation.
  *The rest of it, the same day (pull request 318):* pull request 317 left Last tried, Last
  answered and the sponsor's overview where they were. Pick 3 and the mock-up put them in the
  panel, so they are there now: the panel starts with a card, "About this sponsor", holding the
  two facts (`LastReached`, which reads the lines History reads), what the header card's lower
  half held (phone on their website, giving to date, fit, last contacted) and Archive. The
  header is the sponsor's name and how to reach them, so the conversation starts higher.
  *Checked by* `timeline-check`, 27 more checks (449 in all): two regions and no other; each
  block drawn once and in its region; Follow-ups before People; the switch and what it starts
  on; an archived sponsor keeps both regions; the two facts said once, in the panel; the
  header slim.
  *Looked at* as drawn by the check, at 375, 768, 1024 and 1280 wide, light, and 1280 dark, and
  the Details side at 375. *Not looked at:* the live site; a press on the switch.
- [x] **5. Newest at the foot, with the composer fixed there (M).** Built 2026-12-11 behind a
  switch kept on the device (`src/lib/footFirst.ts`), off for everyone; not ticked until an
  iPhone has been looked at and the switch's default is turned. With the switch on:
  - History runs oldest first, its newest line at the foot (`newestLast` on `SponsorTimeline`).
    It shows its newest hundred lines; "Show 100 earlier" is at the top, and the page is moved
    down by as much as it grew, so the line being read stays put.
  - The composer comes after History and sticks to the foot of the screen, just over the tab
    bar (`sticky`, not `fixed`: where a browser will not stick it, it rests at the foot of the
    list, which is the fallback this card named). It names the sponsor over its tabs, since the
    header has scrolled away. It folds down to its row of tabs: a press on the tab that is
    showing, or on the arrow, folds it; any tab opens it. It starts folded on a phone and open
    on a computer, and after that as the device left it.
  - While a call is going the composer does not stick, since the call's own bar sits in the
    same place.
  - The page opens at the conversation's foot (`useStartAtFoot` in `src/lib/scrollToTop.ts`),
    however it was reached, and is sent there again for four seconds whenever the page grows
    as lines arrive. A touch, the wheel, a key or a click ends that. Any hold at the top is
    ended first.
  - On a computer the details panel stays in view beside the conversation and scrolls on its
    own.
  *Checked by* `timeline-check`, 19 more checks (485 in all): the order of the lines and of the
  days; the newest hundred of a long History and what "Show earlier" says; the composer after
  History, sticking, named and foldable; the mark the page opens at; none of it on the page
  with the switch off.
  *Pressed in headless Chrome on throwaway pages:* the page goes to the foot when the sponsor
  loads and stays there as the thread grows; nothing pulls it back to the top; a move by the
  person ends it; the composer folds, opens and keeps a half-typed note.
  *Looked at* as drawn by the check inside a stand-in for the app's shell, at a phone's width
  folded and open, scrolled to the foot and half way, and at 1280.
  **Still to look at, on an iPhone, by the phone walker, with the switch on:** where the page
  comes to rest when a sponsor opens (Safari's bars large and small; the installed app); the
  note box and the text box with the keyboard up; a call going; Back from a sponsor to the
  Ledger and forward again; "Show earlier" on a sponsor with more than a hundred lines; the
  Details switch and back.
  **First iPhone look, 2026-12-11, on the simulator through the stand-in backend: not passed.**
  Two faults, in Safari and in the Home Screen copy alike. (A) The page rested at its top,
  never its foot, however it was reached, Forward included. (B) The composer did not stay above
  the tab bar: it scrolled away with the page. Passed: the composer folds and opens; a saved
  note lands as the last line with no jump and no zoom; "Show earlier" keeps the line being
  read at the same height to the pixel; Back puts the Ledger where it was; Details and back.
  Not seen: the boxes with the keyboard up (the simulator showed no on-screen keyboard).
  **Both mended the same day (pull request 324), and wanting a second iPhone look.** (A) The
  page was sent to its foot again only when `<body>` changed size, and the shell holds the body
  to the screen's height, so it never did; now the shell's `<main>` is watched, and lines
  arriving are watched for directly as well. (B) `position: sticky` holds to the nearest box
  that scrolls, and the shell writes `<main>` as one though it is the page that scrolls; while
  a sponsor's page is open with the switch on, `<main>` is told it does not scroll, and is put
  back when the page is left. Seen in headless Chrome in the app's own shell on the stand-in,
  390 by 760: a sponsor with 130 lines and one with 5 each come to rest with the foot mark 81
  points above the screen's bottom, seven openings of seven; and the composer sits right above
  the tab bar at the foot, a third of the way down and at the top. The drawings of the check
  could not have shown either fault: they are not in the shell, and nothing in them scrolls.
  **Second iPhone look, 2026-12-11: (B) passed; (A) passed only for a sponsor not loaded
  before.** A sponsor loaded earlier in the visit and opened by a tap inside the app (a Ledger
  row, a name on Activity) still rested at its top. On Forward it rested at its top with the
  app's top bar and the composer not drawn until the page was touched. And at rest the composer
  lay over about a third of the newest line. No sideways scroll; the Ledger and Activity
  scrolled as before after a sponsor. The keyboard was again not seen.
  **Mended the same day (pull request 325), and wanting a third iPhone look.** A sponsor
  loaded before is drawn whole at once, so the page was sent to its foot first and the shell's
  own send to the top, with its hold there on iOS, came after it in the same draw. Now, while a
  conversation is being kept at its foot, the shell does not send the page to its top and no
  hold at the top starts (`footPins` in `src/lib/scrollToTop.ts`). The browser is told not to
  put a sponsor's page back where it was on Back or Forward (`history.scrollRestoration`, which
  is kept per page of the history, so the Ledger is still put back). If the composer has come
  to rest over the end of History, the page goes down by as much as it covers. And the page is
  kept at its foot a little longer after each arrival, up to twelve seconds, for a slow phone.
  Seen in headless Chrome in the app's own shell on the stand-in, 390 by 760, with the iOS
  holds turned on: before this change a sponsor loaded before and tapped from the Ledger rested
  at its top, the fault as the walker saw it; after it, the long and the short sponsor rest at
  their foot by address, by a tap loaded before or not, and on Forward; the Ledger is at its
  top after a sponsor and where it was on Back; and with the composer raised 71 points, as an
  iPhone's bars raise it, History ends 8 points above it. The missing bars on Forward could not
  be made to happen in Chrome, so that one is mended by reasoning alone until it is looked at.
  **Third iPhone look, 2026-12-11: passed.** The long and the short sponsor rest at their
  foot by address, by a tap from the Ledger or from Activity whether loaded before or not, and
  on Forward, within a second and the same eight seconds on. On Forward the app's top bar and
  the composer are drawn with no touch. The newest line is whole, with its Edit and Delete,
  30 to 38 points clear of the composer. A scroll by hand is not pulled back in sixteen
  seconds. Back puts the Ledger where it was; the Ledger and Activity open at their top after
  a sponsor, bars in place. **Two things left.** (1) The note box and the text box with the
  keyboard up were not seen in any of the three looks: the simulator showed no on-screen
  keyboard. That wants a real iPhone, and is the thing to try first on one. (2) A small
  looseness, left as it is: a sponsor loaded before rests about 28 points further down than
  one seen for the first time, so the composer sits that far above the tab bar with an empty
  band under it. Nothing is cut or hidden. If it is to be mended, the likely way is to send
  the page to its foot once more a moment after it is first drawn, as the lines arriving do
  for a sponsor seen for the first time; it would want an iPhone's look again. The walker's
  three notes are `walker-phone-card23-results.md`, `-second-look.md` and `-third-look.md`
  in the run's shared notes folder, which is outside this repository.
  **Made the default, 2026-12-11, at the owner's word.** `useFootFirst` answers yes unless
  the device asked for the page as it was (`?foot=0`). The check draws both pages: with
  nothing asked, the page for everyone; with `?foot=0`, the page as it was, which every check
  written for carriages 1 to 4 still reads. Seen in headless Chrome in the app's own shell on
  the stand-in, on a device that had kept nothing: a sponsor opened with nothing asked rests
  at its foot with the composer after History; `?foot=0` gives the page as it was, at its top,
  and it stays so with nothing asked; `?foot=1` puts it back.
- [x] **6. Activity reads every channel (S).** Built 2026-12-11. `textSource` and `gmailSource`
  answer the charity-wide scope as well as a sponsor's: the charity's texts since the day asked
  for (`useCharityTexts`) and the mail saved on any of its sponsors since then
  (`useCharitySavedMail`), each up to 1,000 rows, after which the page says there is more than
  it shows. No migration: a member may already read both tables for their charity. A text filed
  on no sponsor yet is left out, since every line of the page links to its sponsor. A sponsor
  that no note, email or call of the range names has its name asked for (`useSponsorNames`).
  The page's drawing is unchanged: a text or a saved mail is a line like any other, and its
  words are read on the sponsor's page.
  *Checked by* `timeline-check`, 17 more checks (466 in all), in its drawing of the Activity
  page with made-up texts and saved mail: both chips appear and the chips add up; each line
  links to its sponsor, by name; under Me a rep sees the text they sent and none of a
  teammate's saved mail; with neither table the page is as it was.
  *Not looked at:* the live site, where there are no texts yet and saved mail only where a rep
  has saved some.
- [ ] **7. The inbox (M).** One rule added to `timeline.ts`: one row for each sponsor, with its
  newest item. `Activity.tsx` draws two panes from `lg` up, the list and the sponsor's
  conversation, and the list alone below it. "They wrote last" is a filter beside the others.
  *Checked by* `timeline-check`: the rule over made-up rows for several sponsors; each sponsor
  drawn once, newest first; a row links to its sponsor. *And a look* at 375 and 1280.
- [ ] **8. Read marks (M, a migration).** A small table: one row for a rep and a sponsor, with
  the time they last opened it. A rep reads and writes only their own rows. The inbox shows a
  dot and a count from it. The migration is run in the SQL editor on the owner's word.
  *Checked by* a script of its own on a throwaway database, as `scripts/phone-line-admin-check.sh`
  does: who may read and write what. And `timeline-check` for the count's rule.

**Not in this train, and where they live.** A line of what was said on a call's card: a change
to `phone-webhook` to fill `calls.summary`, and a deploy, once card #7's transcripts are on.
A sponsor's email replies: card #22's route A, after card #21's first real look at real mail.
The Activity page past 1,000 rows: card #22, waiting by the owner's choice.

## The calls to make

Each has a pick marked. The first five were asked for. The last three turned up in the design.

**Answered 2026-12-11 by the owner: every pick below is kept** ("Yes, marked picks" in the
card's thread; "all eight picks" to the main session, asked one by one).

1. **Which look?**
   **Pick: Look 2**, the conversation, built as carriages 1 to 5, so Look 1 is live after the
   first pull request. Look 3 after that, and best once texts are live or route A is built: a
   list of sponsors sorted by who wrote last earns its place when sponsors write back.
   Others: Look 1 alone (one small pull request, and it is still a log); all of Look 3 now.
2. **Where does the conversation sit on the page?**
   **Pick: right under the sponsor's name, as the main column.** On a computer the facts are a
   panel on its right. On a phone they are behind a Details switch beside Conversation.
   Other: one long page as now, with History moved up (Look 1's place).
3. **What happens to "Log a note", Reach out and the chips?**
   **Pick: Log a note and Reach out fold into one composer** with four tabs: Note, Email, Text,
   Call. It opens on the tab the rep used last on that device, so someone calling down a list
   finds the call buttons already showing. **The chips and the "By" picker stay**, as one slim
   row above the conversation. "Last tried" and "Last answered" move to the facts panel.
   Other: keep Reach out as it is at the top of the page, and put only the note box in the
   composer.
4. **Do notes sit in the thread or apart?**
   **Pick: in the thread**, as quiet lines down the middle, follow-ups with them (pick 2 of card
   #22's twelve stays as it is). The Notes chip shows them alone.
   Other: a Notes tab of their own beside Conversation and Details.
5. **What do the empty channels show until texts and Google Mail are live?**
   **Pick: nothing in the thread** (no empty bubbles, and a chip is still hidden at zero).
   **The composer's Text tab is shown greyed, with one line of why, only where the charity has a
   phone line whose text switch is off.** Where there is no line there is no Text tab. Nothing
   is said of Google Mail until route A is built.
   Other: hide everything that is not live, as today.
6. **Newest at the foot, or at the top?**
   **Pick: at the foot, with the composer fixed there** (carriage 5). It is built last of the
   sponsor's page carriages because it is the one an iPhone may fight. Until it lands, and if it
   is dropped, the newest stays on top with the composer just above it.
7. **Look 3 only: may a rep call or write from the inbox's middle pane?** It changes pick 12 of
   the twelve kept on 2026-12-11.
   **Pick: yes, on a computer.** The pane is the sponsor's own conversation with its composer.
   The list's rows still call and send nothing, which was the worry behind pick 12.
   Other: the pane is read-only, with an "Open the sponsor" link.
8. **Read marks (carriage 8, a migration)?**
   **Pick: not now.** "They wrote last" needs no new data and answers most of "what needs me".
   Build the marks if reps ask for them.

## Where it plugs in

- `src/lib/timeline.ts`: the item, the merge, the chips, "Last tried" and "Last answered", the
  next moves, `dayHeading`. Two rules to add: the side an item sits on (carriage 2), one row for
  each sponsor (carriage 7).
- `src/routes/contact/timeline/Timeline.tsx`: `SponsorTimeline` and `Line`, where every line is
  drawn. `textSource.tsx` and `gmailSource.tsx`: each channel's own fold, and the scope each
  answers (carriage 6).
- `src/routes/Contact.tsx`: the order of the page's blocks, `renderFollowOn`, the Reach out
  group, the windows for an email and a text. `src/routes/contact/NoteForm.tsx`,
  `EmailComposer.tsx`, `TextComposer.tsx`, and `src/components/CallButton.tsx` and
  `TalkButton.tsx`: what the composer's tabs hold.
- `src/routes/Activity.tsx` and `src/state/timeline.ts` (`useCharityActivity`): carriages 6
  and 7.
- `src/components/Layout.tsx`, `BottomNav.tsx`, `ActiveCallBar.tsx`: what a fixed composer
  shares the foot of the screen with. `src/lib/scrollToTop.ts` (`useStartAtTop`): the rule
  carriage 5 has to live with.
- `scripts/timeline-check.mjs`: where each carriage's checks go.

## The rules that hold

No real person's or organization's name, address or number goes in the repo, the mock-up
included. Ideas are taken from support and sales tools (a thread, a composer, an inbox). No
product's artwork, icons or wording is copied. A migration, a deploy and anything written on the
live site wait on the owner's word.
