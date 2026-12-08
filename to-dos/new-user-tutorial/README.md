---
name: "A tutorial for new users: what a person sees the first time they are let in"
number: 1
group: building
status: asked 2026-12-04 by the owner · built and merged as pull request 8, live since 2026-12-05 · checked on the live site from Settings as a charity admin · a fix for short screens merged as pull request 9 and checked live the same day · first run, Skip and five phone sizes checked live in a phone-sized browser · checked in the iPhone simulator in Safari and as the installed app · fixes for a phone held sideways and for the installed app's tab bar, and three changes for clarity, merged as pull request 15 · a true first run seen on the live site on 2026-12-06, on a browser the account had never been opened in · the last card's Calendar line changed to "Your follow-ups that are due" in pull request 26, merged the same day · card, mock-up and code checked against `main` on 2026-12-07 · the owner said on 2026-12-07 that the phone check is done in the iPhone simulator, not on a real phone · part 1 of it passed there on 2026-12-07 against the live site, in Safari and in the installed app, with the last card's new Calendar line seen on screen · on 2026-12-07 the owner found that the top bar and the tabs do nothing while the walk is up, which reads as a broken app, and asked for better · changed on `claude/card-1-retire-428c85` so that a tab turns the walk to its own card, checked against a stand-in API on this Mac, not yet merged or seen live · part 2 of the phone check passed on 2026-12-08 as a test account that is a Rep, signed in through Test device (card 12) on a simulator that had never seen it · not seen by a real new person, which the owner chose not to wait for
summary: >
  Since pull request 4 anyone can sign in with Google, wait for approval and be let in. The first
  thing they then see is the Ledger with no explanation of what the app is for or what the tabs do.
  The owner picked a short walk: a few cards over the app, one per tab, shown once to a new person
  and reopenable from Settings, with one extra card for a charity admin. No database or email change.
next: The owner says yes to merging pull request 95, the change to the two bars. A session then looks at it on the live site, in the simulator where the test rep is still signed in. Then this card is deleted.
size: M
blocker: The owner's yes to merge pull request 95.
---

# A tutorial for new users (#1)

## The ask

Typed by the owner on 2026-12-04, minutes after the first live test of Google sign-in with approval passed:

> next I'll want to make a toutorial for new users but we don't have enough tokens to make that work, can you help me add a punchlist card for this?

Nothing more was said about what the tutorial should hold. This card records the ask and what is true in the app today, so the work can start from the questions instead of from a reading of the code.

## What is true today

Read in the code on 2026-12-04, at commit `28f88cd`.

- **How a new person arrives.** They choose Continue with Google on `/sign-in`, land on the waiting screen at `/access`, and stay there until a super admin approves them under Admin → Sign-in requests. The waiting screen re-checks every 60 seconds and whenever the tab comes back into view. The moment the check answers "member" it sends them to `/ledger` (`src/routes/Access.tsx`).
- **What they see first.** The Ledger: a search box, filters and the charity's full list of records, with four tabs along the bottom (Update, Contact, Ledger, Search) and a fifth, Admin, for a charity admin. Nothing on the screen says what the app is for or where to start.
- **The other way in is the same.** A person invited by email or by code goes through `/welcome` (`src/routes/Welcome.tsx`), which only offers to set a password and then also sends them to `/ledger`.
- **A third way in passes neither screen.** Checked 2026-12-04 while answering the questions: the waiting screen tells a person they can close it, and the "You're in" email sends them to `/sign-in`, which goes straight to `/ledger`. A person who joins with a code at `/join` takes the same route. So the two moves above are not the only doors; the one place every member passes is the app shell (`src/components/Layout.tsx`, behind `src/auth/RequireAuth.tsx`).
- **There is no first-run state.** Nothing records that a person is new or has seen an introduction. The nearest thing is the `ct.access.<user id>` hint in the browser's storage (`src/state/accessRequests.ts`), which remembers the last access answer and nothing else.
- **They get one email.** On approval the `access-requests` function sends "You're in", with a button back to the sign-in screen and the line "Sign in the same way you did before." It says nothing about what to do once inside.

## The decision

The owner answered the five questions on 2026-12-04, taking the recommended option each time.

1. **Who is it for?** Both a rep and a charity admin, with a different ending: everyone sees the same cards and a charity admin gets one more, about the Admin tab. Rejected: reps only, admins only.
2. **What form?** A short step-by-step walk that points at each tab in turn. Rejected: one welcome screen (cannot explain four tabs), a Help page in Settings on its own (a new person has to find it), a guide outside the app linked from the email.
3. **What does it cover?** The four tabs: what Update, Contact, Ledger and Search are each for, and where to start. Rejected: one first task done end to end, because a practice run would write a real contact or follow-up into the charity's live records.
4. **Can it be seen again?** Yes, from Settings.
5. **Does the approval email change?** No. The walk shows itself inside the app, so the email stays as it is and no Edge Function is deployed.

Three choices followed from the answers. They were put to the owner with the mock-up, and the owner's "Yes, build it" on 2026-12-05 covered them:

- **Remembered per device, in the browser.** One key per person, `ct.tutorial.<user id>`. No table and no migration. The cost: a new person who signs in on a second device sees the walk there once more, and can skip it.
- **Who counts as new.** The walk shows by itself the first time a device sees an account answer "member" when that device had not seen it as a member before. The `ct.access.<user id>` hint already records that. An existing member on a device they already use has the hint and is left alone; anyone can still open the walk from Settings. The hint only exists since pull request 4 (2026-12-04), so a member who has not opened the app on a device since then gets the walk there once.
- **The order of the cards** follows the work, not the tab bar: Ledger (where they are standing), Search, Update, Contact, then Admin for a charity admin, then "Start in the Ledger".

## The mock-up

[`mock-up.html`](mock-up.html), beside this card. One self-contained file; open it in any browser. The phone in it works: Next, Back and Skip, a switch between a rep and a charity admin, a switch between a first run and a reopen from Settings (which shows the new Tutorial card), and light and dark. Under the phone is a row with every card in its finished state. `mock-up.html#admin,dark,5` opens it as a charity admin, in the dark theme, on card 5. The charity, the organizations and the people in it are made up.

This is the second drawing. The first put a card of text over a dimmed Ledger, a paragraph per tab. The owner's answer to it, on 2026-12-04:

> i think the mockup could do a much better job of showing instead of telling

So each card now plays a short example of its tab being used, and the text is cut to a title and one line.

What it fixes:

- The walk fills the space between the top bar and the tabs. Most of it is the example, marked "Example"; under that a title, one line, the dots, and Back and Next. The tab the card is about lights up in the bar, the others fade, and a marker points down at it. The tabs cannot be tapped while the walk is up. (Changed on 2026-12-07: a tab now turns the walk to its own card. See "The bars answer a tap".)
- **The examples are drawn by the walk, not read from the charity's records.** They look the same for a charity whose list is still empty, and nothing real is opened, changed or timed. Each plays in a loop of about seven seconds. Where the device asks for reduced motion, the finished picture shows instead.
- The seven cards and what each one plays:
  1. Welcome (all tabs): the four jobs light up in order, Find, Keep, Fill in, Call, each named with its tab.
  2. Ledger: "har" is typed in the search box, the list narrows to one row, a finger taps it.
  3. Search: a result is swiped to the right over "＋ Add to ledger" and comes back marked "✓ In ledger".
  4. Update: a phone number is typed into an empty field, the completeness bar goes from 60% to 80%, a finger taps Next.
  5. Contact: a finger taps Call, a note is typed, the note lands in History with a follow-up on it.
  6. Admin (charity admins only): an email is typed, Invite is tapped, the person appears under Members as Invited.
  7. You're set (Ledger): three places to know. Start in the Ledger; the calendar at the top for your follow-ups that are due; Settings at the top to see the walk again.
- Skip on every card but the last; Esc also skips. Closed part-way (the app is shut), it shows again next time; after Skip or Done it does not.
- Settings gains a Tutorial card with one button, "Show the tutorial".

## What was built

One change on `claude/new-user-tutorial-c4a521`, front end only. The wording and the examples are the ones in the mock-up.

- **`src/state/tutorial.ts`** (new): the list of cards, whether the walk is open and on which card, and the `ct.tutorial.<user id>` flag (`due`, then `seen`).
- **`src/components/Tutorial.tsx`** (new): the walk and the seven examples. The animation classes (`tut-*`) are at the end of `src/index.css`.
- **`src/state/accessRequests.ts`**: where the `ct.access.<user id>` hint is written, the walk is marked as due the first time the answer is "member" and the hint was not.
- **`src/components/Layout.tsx`**: renders the walk over the app shell, which every member passes whichever door they came in by, and holds the install banner back while the walk is up.
- **`src/components/BottomNav.tsx`**: lights the tab the card is about and fades the others. **`src/components/TopBar.tsx`**: only a marker so the walk can measure it. While the walk is up the top bar, the page and the tabs were set `inert`; since 2026-12-07 only the page and the left of the top bar are.
- **`src/routes/Settings.tsx`**: the Tutorial card, between Appearance and Password.
- **Not touched**: `src/routes/Access.tsx`, `src/routes/Welcome.tsx`, the database, and `supabase/functions/access-requests/index.ts`. Nothing to migrate and nothing to deploy by hand.

Four pull requests have changed the walk since, the fourth not merged yet, and nothing else has touched `src/components/Tutorial.tsx` or `src/state/tutorial.ts`:

- **Pull request 9**: each example fits a short screen. **Pull request 15**: a phone held sideways, the installed app's tab bar, and three changes for clarity. Both are told under "How to verify".
- **Pull request 26** (2026-12-06, from card #4): one line. Since follow-ups have owners the Calendar opens on Mine, so the last card's Calendar line went from "Follow-ups that are due" to "Your follow-ups that are due". The mock-up was brought level with it on 2026-12-07. Its type check passed, and the new line was seen on screen in the simulator on 2026-12-07.

- **Pull request 95, the bars answer a tap** (2026-12-07, on `claude/card-1-retire-428c85`, not merged yet). The owner, looking at the first card on a wide screen:

  > when in toutorial mode you can't click any of these sections and they are non reactive which is confusing for a user please help me improve this

  Both bars were switched off for as long as the walk was up, so a tap, a hover or a key did nothing at all. Now nothing behind the walk opens, and every part of the bars answers:
  - **A tab** turns the walk to that tab's card. It brightens under a pointer, and the tabs the card is not about fade to half, not to a third, so they no longer look switched off.
  - **The Calendar and Settings icons** turn the walk to the last card, which is the one about them.
  - **The mark and the charity's name** have no card. A tap there brings up one line for four seconds, "Press Skip to leave the tutorial and use the app." ("Press Done to start using the app." on the last card), and Skip turns blue for as long.

  In the code: `goToTutorialCard`, `nudgeTutorial` and `useTutorialNudge` in `src/state/tutorial.ts`; the tab bar and the two icons draw buttons in place of links while the walk is up (`src/components/BottomNav.tsx`, `src/components/TopBar.tsx`); the walk now holds only what carries `data-walk-hold`, the page and the left of the top bar (`src/components/Layout.tsx`, `src/components/TopBar.tsx`), and draws the line (`src/components/Tutorial.tsx`). A held part passes its tap to the box around it, which is how the top bar hears it. The mock-up's tabs and icons turn its walk the same way; it does not draw the line.

  Rejected: letting a tab open its page and end the walk (a new person loses the walk by one stray tap), and leaving the bars dead with a notice.

## The plan

1. Done: the owner's answers, the mock-up, the build, `npm run lint` and `npm run build`.
2. Done: pushed and opened as pull request 8 on the owner's word. Merging it to `main` deploys it.
3. "The phone check" at the end of this card is run, then this card is deleted: the folder goes, its row comes out of the table in `to-dos/README.md`, and #1 joins the retired numbers there.

## How to verify

A person who has never been let in is needed to see a first run. On 2026-12-04 the live test of sign-in with approval used a second Google account in Chrome whose membership had been removed for the test: signing in showed the waiting screen, and the owner's approval let it in. The same recipe shows a first run. So does an invite: Admin, the charity, Invite a new member. Every door ends at the app shell, which is where the walk is shown. A browser that had the site open before can serve the old build on its first load, so reload once before judging what a new person sees.

Checked on 2026-12-05 without touching production: the dev server was pointed at a stand-in API on this Mac and given a made-up signed-in person. Seen working there, on a phone-sized and a wide window, light and dark: the waiting screen, then "approved", then the Ledger with the walk up by itself; all six cards for a rep and all seven for a charity admin with the right tab lit; Back, Next, Skip, Esc and the arrow keys; Done leaving the `seen` flag, after which a reload does not show the walk; and Settings → Show the tutorial. Not checked: a real new person on the live site, a real phone (safe areas, the installed app), and a screen reader.

Checked on the live site on 2026-12-05, signed in as the owner (a charity admin), from Settings → Show the tutorial: all seven cards play and light the right tab, in the dark and the light theme, with no errors in the console. As designed, the walk did not open by itself for an account the device already knew. The first load after the deploy served the old build until the page was reloaded once.

That check found one fault, fixed in pull request 9: on a short screen (a small phone with the browser's bars showing, about 550 pixels of height) the bottom of an example was cut off, so the Admin card never showed the invited person and the Contact card lost its follow-up. Each example is now drawn in a box of its own height (`SCENE_REM` in `src/components/Tutorial.tsx`), shrunk to fit when the screen is short and centred when it is tall. An example that grows needs its number there raised.

The fix was checked on the live site on 2026-12-05, again as the owner from Settings: on a short phone screen (375 by 548) every example is whole (shrunk to between 76% and 90% of its size, the last card at full size), with the invited person and the follow-up both showing; on a tall one (375 by 812) every example is full size and centred in its box.

A wider check of the live site on 2026-12-05, in a browser set to behave like a phone (a phone's size, touch and an Android browser's name; not a real phone), signed in as the owner:

- Upright at 320 by 568, 360 by 640, 375 by 667, 390 by 844 and 430 by 932: all seven cards whole, nothing off the side, nothing under the bars, Done closes the walk.
- A first run: with the two keys below removed and the page reloaded, the walk opened by itself over the Ledger; Skip closed it and left `seen`; a reload did not bring it back.
- Two faults, fixed on `claude/tutorial-mobile-polish`. On a phone held sideways (667 by 375) the title, the line and Back and Next were below the bottom of the walk and had to be scrolled to; the example now sits on the left and the words and buttons on the right (the `flat` screen in `tailwind.config.ts`). And Skip was a 36 by 28 target; it is now 52 by 44 without making its row taller. Checked on this Mac against the stand-in API at 568 by 320, 667 by 375, 844 by 390 and 932 by 430 sideways, and again upright. At 568 by 320 the walk still scrolls by a few pixels when the "No charity selected" strip is showing.

Checked on 2026-12-05 in the iPhone simulator (iPhone 17 Pro, iOS 26.4), a build of `claude/tutorial-mobile-polish` pointed at the stand-in API with a made-up person, in Safari and added to the Home Screen as the installed app:

- The walk opens by itself on a first run. All seven cards are whole, the right tab is lit, and Back, Next, Skip and Done work by touch. In the installed app the top bar clears the camera cut-out, and Settings → Show the tutorial opens the walk.
- One fault, fixed on the same branch. In the installed app the tab bar rose about 60 points off the bottom of the screen for as long as the walk was open, leaving an empty band under it. The cause was `overflow: hidden` on the page, which the walk set to stop the page behind it scrolling. The walk now turns away the swipe or the wheel itself (the `hold` listener in `Walk`), except inside its own box when a card is taller than the screen. Checked there: the tab bar stays put, a swipe on the walk does not move the page behind it, and Skip leaves the page where it was.
- Sideways in Safari with its tab strip showing there are only about 155 points of height. The first sideways fix still cut the example and the buttons there; the layout was tightened and an example may now shrink to 40% of its size. Every card then fits without scrolling. The installed app is locked upright, so sideways only happens in a browser.

Three changes for clarity followed that check, asked for by the owner on 2026-12-05 and checked in a phone-sized browser against the stand-in API:

- An example's own main button (Next on the Update card, Donation, Invite) is drawn soft, so the walk's Next or Done is the only solid blue button on the screen.
- The "Example" label is hidden on the first and last cards, which are lists and not examples of a screen.
- While the last card is up, the Calendar and Settings icons in the top bar are lit the way the tab bar lights a card's tab (`src/components/TopBar.tsx`).

Seen in the simulator and left alone, because they are in the app's shell and not the walk: in the installed app every page has an empty band about 60 points tall under the top bar (`safe-top` on `main` in `src/components/Layout.tsx`, although the top bar already covers that area), and the top bar shows the "No charity selected" strip for a moment while the charities load.

A true first run on the live site, on 2026-12-06. A charity admin signed in, in a browser that had never opened the site with that account, set to a phone's size (375 by 812; not a real phone). Nothing was removed from storage to stage it:

- The walk opened by itself over the Ledger, with the `ct.tutorial` key at `due`. Until then only a staged first run had been seen live.
- All seven cards played whole with the right tab lit; the last card lit the Calendar and Settings icons. No errors in the console.
- Done closed the walk and left the key at `seen`. A reload did not bring it back.

This is the "second device" case from the decision: an existing member on a device that has not seen them gets the walk once. It is not a person the app has just let in, who comes through the waiting screen first.

Still not checked: a screen reader, and a person the app has never let in. The live site in the simulator was checked on 2026-12-07, as told at the end of this section. A real phone is not waited on: see "Phone checks" in the to-dos README.

Without a new person, two checks are still possible. Settings → Show the tutorial shows the walk to anyone. And on a device where you are already a member, removing the two keys `ct.access.<your user id>` and `ct.tutorial.<your user id>` from the site's local storage and reloading makes the device treat you as newly let in, which shows the walk by itself once.

Checked on 2026-12-07 against `main` at `d96da77`, by reading the code and building it; nothing was opened on the live site:

- `npm ci` and `npm run build` pass.
- The seven cards in `src/state/tutorial.ts` and the seven examples in `src/components/Tutorial.tsx` are the ones listed under "The mock-up", word for word, with the last card's Calendar line as pull request 26 left it. The mock-up still had the older line and was corrected.
- Pull requests 18 to 34 renamed nothing the walk shows. The tab bar is still Update, Contact, Ledger, Search, and Admin for a charity admin. The real screens still carry what the examples draw: Filters beside the Ledger's search box; "＋ Add to ledger" and "✓ In ledger" on Search; "% complete" and Next on Update; Call, Email, Donation, "Log a note" and History on Contact; "Invite a new member" and Members under Admin. Calendar and Settings are still the two icons at the top right, and Settings still has the Tutorial card between Appearance and Password.
- The Calendar does open on Mine for a member of the charity (`src/routes/Calendar.tsx`), so "Your follow-ups" is true for a rep.

Part 1 of "The phone check", run on 2026-12-07 in the iPhone simulator (iPhone 17, iOS 26.4) against the live site. The owner signed in, a charity admin, once in Safari and once in the app added to the Home Screen; a session did the rest by tap and screenshot. Every step passed in both places:

- **A first run, unstaged, twice.** Neither Safari nor the installed app on that simulator had seen the account, so in each the walk was already up over the Ledger after the sign-in, at "1 of 7". In Safari a reload with the walk part-way brought it back at card 1, as designed.
- **All seven cards whole**, each with its example played to the end: the list narrowed to one row and "Opens the record ›"; the middle result marked "✓ In ledger"; the completeness bar at 80% and the example's own Next drawn soft; the note in History with "Follow-up Friday" on it; the invited person under Members as "Invited". The card's tab was lit with the marker over it and the others faded. Nothing sat under the camera cut-out, Safari's bar or the Home indicator.
- **A finger on things.** Next and Back answered on the first tap. A swipe on the walk did not move the page behind it. The tabs and the gear did nothing while the walk was up.
- **The last card.** The Calendar line reads "Your follow-ups that are due", the first time pull request 26's line was seen on screen. The Calendar and Settings icons at the top were lit. No "Example" label and no Skip. Done closed the walk onto the Ledger; in Safari a reload did not bring it back, and the install banner, held back during the walk, showed only then.
- **From Settings.** The Tutorial card sits between Appearance and Password. "Show the tutorial" opened the walk at "1 of 7" in both places, and Skip or Done returned to Settings.
- **The installed app.** The tab bar stayed at the bottom of the screen the whole time, and the top bar cleared the camera cut-out.

Seen during that check and left alone, since none of it fails a step:

- On the last card the lit outlines around Calendar and Settings touch, with no gap between them, and the Calendar's red badge sits over its outline. They are lit as the step asks. Drawing the outline inside each icon's box (`ring-inset` on the span in `src/components/TopBar.tsx`) would part them; the owner has not asked for it.
- The installed app, opened signed out, shows the public page, not the sign-in screen. The only way on is the "Sign in" link in that page's footer, at the very bottom. On that page the top bar also runs under the clock and the camera cut-out (`TopNav` in `src/components/PublicLayout.tsx` has no safe-area padding). Both are the public layout, not the walk. They matter to a rep who adds the app to her Home Screen before signing in, which is card #5's ground.
- The empty band under the top bar in the installed app, recorded above, is still there.

The bars answer a tap, checked on 2026-12-07 on this Mac, not on the live site. The dev server ran against a stand-in API with a made-up person and charity, in a phone-sized browser (375 by 812), dark theme. The stand-in is a few lines of Node outside the repo: it answers `charity_access_state` with "member", gives one profile, one charity and one membership row, and an empty list for everything else; a made-up session is put in the browser's storage under `sb-localhost-auth-token`. Seen there:

- **As a charity admin**, a first run at "1 of 7". A tap on Search turned the walk to "3 of 7" with Search lit and the marker over it. A tap on Settings turned it to "7 of 7" with both icons lit. A tap on the charity's name brought up "Press Done to start using the app."
- **As a rep**, a first run at "1 of 6" with four tabs. A tap on Update turned the walk to "4 of 6". A tap on the mark brought up "Press Skip to leave the tutorial and use the app." with Skip in blue; the line was gone five seconds later. A tap on Calendar turned the walk to "6 of 6".
- **Nothing opened.** The address stayed on the Ledger throughout and the flag stayed `due`. After Done the flag was `seen`, the tabs and the icons were links again, and nothing was left held.
- `npm run lint` and `npm run build` pass.

- **On a wide window** (800 by 600), opened from Settings as a rep: a tap on Contact turned the walk to "5 of 6" with Contact lit, and the address stayed on Settings.

Not checked for this change: the live site, the iPhone simulator, the light theme, and a keyboard.

Part 2 of "The phone check", run on 2026-12-08 against the live site, with a test account in place of the first rep, as the owner asked. The account is one of the two marked for card #12, a Rep in the two sandbox charities and an admin of nothing. The simulator was an iPhone Air on iOS 26.4 that no session had booted before, in Safari. Nothing was typed: the simulator opened `#/test-sign-in`, pressed "Ask to sign in" and showed a label, and the same label was picked in the owner's signed-in pane under Admin, Test sign-ins. Every step passed:

- **The walk was already up.** About six seconds after the approval the simulator was on the Ledger with the walk over it, and nothing had been touched. This is the step that had never been seen.
- **"1 of 6", four tabs, no Admin card.** The six cards were Welcome, Ledger, Search, Update, Contact and "You're set".
- **Each card whole, the right tab lit.** With four tabs the marker sat over the card's own tab each time. The examples played to their ends: "Opens the record ›", "✓ In ledger", 80% complete, the note in History with "Follow-up Friday". Nothing sat under the camera cut-out or Safari's bar.
- **The last card.** "Your follow-ups that are due", the Calendar and Settings icons lit, no "Example" label and no Skip.
- **After Done** the Ledger showed, with the sandbox charity's one test sponsor, and the install banner came up only then. The site was opened again from a fresh address, which loads the page anew: the walk did not come back, and the gear opened Settings.
- **Settings, Tutorial, "Show the tutorial"** opened the walk at "1 of 6". Skip closed it.

What this run is and is not. The account had signed in before, on another simulator, so this was its first time on this device and not its first sign-in ever. The app decides the same way in both cases: the walk is due when a device first sees an account answer "member" (`writeAccessHint` in `src/state/accessRequests.ts`). An invited person's own first sign-in passes the welcome screen first, which this run did not. And a test account stops at nothing and asks nothing, which is the part only a real new person shows. The owner chose not to wait for that.

The live site still had the bars as they were before pull request 95, so the taps on a tab and on the top bar were not tried here.

Seen in passing and left alone:

- Settings has a "Your charities" card under Account since pull request 106. The Tutorial card is still directly above Password.
- The iPhone 17e simulator booted for this on 2026-12-07 was found signed in as an admin account with the walk up at "1 of 7". This session did not sign it in, and left it as it was.
- A plus-coded test account invited to the first sandbox charity on 2026-12-07 shows as "not signed in yet". It is not marked as a test account, so Test device cannot pick it, and it was not used.

## The phone check

What is left, written as a list to follow. By the owner's word on 2026-12-07 the phone is the iPhone simulator, against the live site. Part 1 passed there on 2026-12-07; what it showed is at the end of "How to verify", and its steps stay below because part 2 points at them. Part 2 is all that is left. It needs the first rep and is the same moment as card #5's "Have her make that first sign-in". Her own phone is fine for it and is not required: what part 2 checks is the new person, not the device.

**Part 1. The simulator, signed in as the owner. Passed on 2026-12-07.**

1. Open charitytooling.com in the simulator's Safari and sign in (the owner types this). Reload once, so it is not showing an old build.
2. Settings (the gear at the top right) → Tutorial → Show the tutorial.
3. Step through with Next. A charity admin gets seven cards, and the counter at the top says "1 of 7". On each card look for: the example whole, with nothing cut off at the bottom; the card's tab lit in the bar with the marker pointing at it and the other tabs faded; nothing hidden under the camera cut-out or the bar at the bottom of the screen.
4. Try a finger on things: Back and Next answer on the first tap, and a swipe on the walk does not move the page behind it. A tap on a tab opens nothing and turns the walk to that tab's card; a tap on Calendar or Settings turns it to the last card; a tap on the charity's name brings up a line saying how to leave. (When part 1 passed, the bars still did nothing; this step was rewritten the same day.)
5. On the last card, "You're set": the Calendar line reads "Your follow-ups that are due", and the Calendar and Settings icons at the top are lit. Done closes the walk.
6. If the app is on the Home Screen, do steps 2 to 5 there too. The tab bar should stay at the bottom of the screen the whole time.

**Part 2. The first rep's first sign-in.**

On 2026-12-07 the owner asked for this part to be run with a test account let in as a Rep, in place of waiting for her. That shows everything below except step 4's last clause, what a real new person stops at or asks about. It was run that way on 2026-12-08, once card #12's Test device could sign a test account in with nothing typed, and passed; what it showed is at the end of "How to verify". The steps stay below as they were written for her.

1. Let her in as a Rep by either door: Admin, the charity, Invite a new member; or she presses Continue with Google and the owner approves her under Admin → Sign-in requests. If she is on the waiting screen when she is approved, it moves on by itself within a minute.
2. She lands on the Ledger with the walk already up, without touching anything. This is the one thing never yet seen: the walk opening for a person the app has just let in.
3. The counter says "1 of 6". A rep gets six cards and no Admin card.
4. She goes through it herself. Watch for the same things as part 1, steps 3 to 5, and for anything she stops at or asks about.
5. After Done she is on the Ledger and can use it. She closes the site and opens it again: the walk does not come back.
6. Settings → Tutorial → Show the tutorial brings it back when asked.

Good to know while doing it:

- The walk is remembered per device. If her very first sign-in happens on a computer, the walk shows there, and still shows once on her phone.
- On an iPhone the app added to the Home Screen keeps its own storage, apart from Safari's. She signs in again there and should expect the walk once more. That is the design, not a fault.
- If she opens the Home Screen app before she has signed in there, it shows the public page. The "Sign in" link is at the very bottom of that page.
- In a private browsing window nothing is remembered, so do not use one for this.
- A screen reader has still not been tried. It does not hold the card open.

If something is off, note the phone, the browser and the card number, and a screenshot if possible; that is enough for a session to fix it. If nothing is, this card is deleted.

## To close this card

Rewritten on 2026-12-07, after the owner found the dead bars, and brought up to date on 2026-12-08. In this order:

1. **Part 1 of "The phone check".** Done on 2026-12-07, with no fault found.
2. **The bars answer a tap, pull request 95.** Built and checked against a stand-in API. Left: the owner's yes to merge it, then a look on the live site after two reloads, in the simulator and on a wide screen.
3. **Part 2, with a test account that is a Rep.** Done on 2026-12-08, with no fault found.
4. **A small pull request** from any session, once step 2 is done: delete `to-dos/new-user-tutorial/`, take row 1 out of both tables in `to-dos/README.md`, and add #1 to the "Retired" line there, naming pull requests 8, 9, 15, 26 and 95. The bullet there about the first rep stays, without its line about this card. If the look on the live site finds a fault, it is fixed first, in a pull request of its own.

Not needed to close it: a screen reader check.

Checked again on 2026-12-07, with `main` at `184508b` (through pull request 59): nothing merged since `d96da77` touched the walk's own files (`src/components/Tutorial.tsx`, `src/state/tutorial.ts`, `src/components/BottomNav.tsx`, `src/components/TopBar.tsx`), and every label its examples draw is still on the real screens. Settings gained an Email signature card at the bottom (pull request 51), and the shell gained a bar that shows only while a call is in progress (pull request 52). Neither moves anything the walk points at, so the phone check stands as written.
