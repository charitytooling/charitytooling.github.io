---
name: "The Search page crashes the iPhone simulator's browser: find out whether a real iPhone does the same, and why"
number: 18
group: gated
status: seen 2026-12-08 by card #12's session · reproduced and narrowed 2026-12-10 with nothing live · the page's own fault is fixed in pull request 140 · the crash itself is the iOS 26.2 simulator's on the owner's Mac, not the page's · the Ledger's row drawing mended in pull request 149 and the search box made to stay at the top in pull request 158 · all three merged and deployed · the six steps were run on 2026-12-10 on the live site in an iOS 26.4 simulator, which the owner chose over a real iPhone · nothing crashed, in Safari or in the installed app · one step was wrong, Back from a sponsor in Safari landed at the top of the Ledger, and pull request PRNUM mends it and waits for the owner's yes
summary: >
  Two faults were found. The page's own: Search loaded and drew the whole result list by
  itself, page after page without a scroll, which is fixed. The crash: the iOS 26.2 simulator's
  JavaScript engine on the owner's Mac dies under any busy script, a page with none of the
  app's code included, and an iOS 26.4 simulator never crashed. Two things seen on the way are
  mended too: the Ledger drew every row (pull request 149), and the search box on Search and the
  Ledger scrolled away instead of staying at the top (pull request 158). The owner had the six
  steps run on a simulator, not a real iPhone. On the live site, iOS 26.4, nothing crashed.
  In Safari, Back from a sponsor did not land on the same sponsor, because the charity in view
  arrived one draw late; pull request PRNUM mends that and is not merged.
next: The owner says yes to merging pull request PRNUM. A session then does step 6 again on the live site in the iOS 26.4 simulator's Safari, and if Back lands on the same sponsor, retires the card.
size: M
blocker: The owner's yes to merging pull request PRNUM, which deploys the live site.
---

# The Search page crash (#18)

## Where it stands (read this first if you are picking the card up)

Last worked on 2026-12-10. Pull requests 140, 149 and 158 are merged to `main` and deployed to charitytooling.com. Pull request PRNUM is open and waits for the owner's yes: a merge deploys the live site. No migration is waiting. On the live site the only things written were ledger rows in a sandbox charity (see "The try on a simulator").

| Pull request | What it did | Checked | Not checked |
|---|---|---|---|
| 140 | Search draws only the rows near the screen, and asks for the next fifty only when the list is scrolled near its end. Adds the stand-in backend (`scripts/standin-backend.mjs`) and the stress page. | Lint, build; a desktop browser against the stand-in; the iOS 26.4 simulator, 20 scripted opens and one by touch | The live site signed in, the installed app, a real iPhone |
| 149 | The Ledger draws only the rows near the screen, and Back from a sponsor lands on the same row. The stand-in takes `LEDGER=<n>`. | Lint, build; a desktop browser against the stand-in with 3,000 sponsors, at a phone's width and a wide one; the iOS 26.4 simulator by touch | The live site signed in, a super admin's long-press delete, rows with an "account man" line, the installed app, a real iPhone |
| 158 | The search box on Search and the Ledger stays just under the top bar while the list scrolls, and lets go while Filters is open. Typing, the sort, Filters and Show archived go back to the top of the list. | Lint, build; a desktop browser against the stand-in at both widths; the iOS 26.4 simulator's Safari by touch | The live site signed in, the installed app, a real iPhone, dark mode looked at closely |

| PRNUM | The charity in view is known on a page's first draw, so the Ledger is drawn whole when Safari comes Back from a sponsor, and Back lands on the same sponsor. The stand-in no longer remembers a charity. | Lint, build; the iOS 26.4 simulator's Safari against the stand-in: the page as it was landed at the top, the fix landed on the sponsor, 2 of 2 | The live site, which needs the merge; the installed app with the fix; a desktop pass of the other pages; 3,000 sponsors; a real iPhone |

**What is left:** the owner's yes to merging pull request PRNUM, then step 6 once more on the live site in the iOS 26.4 simulator's Safari. If Back lands on the same sponsor, retire the card. The owner chose the simulator over a real iPhone on 2026-12-10 ("do it on a simulator"), so a real iPhone is no longer waited for. It has still never been tried.

**What did not travel with the repo.** The work was done on the owner's Mac, and a few things stayed there:

- The simulator made for this card (an iPhone 17 Pro on iOS 26.4, with no sign-ins). On another computer, make one as "The way around" says.
- The scripts that drove a headless browser through the checks. They were throwaway. The checks are written out under "How to verify", and the stand-in backend they ran against is in the repo.
- The switches used for "Taking the page apart". They applied to the page as it was before pull request 140, so they no longer fit. The table below is the record of what each one showed.

## The try on a simulator (2026-12-10)

The owner was given the six steps for a real iPhone and answered: "do it on a simulator". They were run the same day on the live site, on a simulator made for this card (iPhone 17 Pro, iOS 26.4.1), as a test account that is a Rep, in a sandbox charity, once in Safari and once in the app added to the Home Screen from Safari. The test account was signed in through the Test device page, once for each.

| Step | Safari | The installed app |
|---|---|---|
| 1. Open Search, the list loads | Right. The first open showed a raw "canceling statement due to statement timeout" with no way to retry; the second open loaded. | Right, twice |
| 2. Type a few letters, clear | Right | Right, once the box had the keyboard: the count went from 569,594 to 331,807 to 72,858. A tap from the simulator's tool does not reliably give a box the keyboard there. |
| 3. Scroll past the first fifty and back | Right | Right: "100 of 331,807 shown" |
| 4. Swipe a row right | Right: the row reads "In ledger" | Right: the row reads "In ledger" and the Ledger went from 15 to 16 |
| 5. The search box stays under the top bar; typing goes back to the top | Right, both | The box stays, on Search and on the Ledger. Typing going back to the top is not settled: it did once, and twice it did not, both times when the keyboard came up on the same keypress, which a finger cannot do. |
| 6. Ledger, scroll, open a sponsor, Back | **Wrong, 2 of 2.** Back landed about 40 points down the Ledger, not on the sponsor. | Right, 2 of 2. Back there is a swipe from the left edge. |

**Nothing crashed**, in Safari or in the installed app, the app closed and reopened included.

**What was written on the live site:** 13 organizations swiped into one sandbox charity's ledger, which now has 16 rows. They are left there for the re-check after the merge, and are the owner's to archive or keep. Two approvals of a Test sign-in, one audit row each.

### Why Back landed at the top, and the fix

`useActiveCharity` (`src/state/activeCharity.ts`) kept the charity in view in each page's own state, read from the browser's storage. Storage holds one only after someone picks a charity in the top bar. For anyone who never has, every page was drawn once with no charity, and an effect then supplied the first of theirs. On the Ledger that first draw is an empty list on a short page. Coming Back, iOS Safari fixes where it will scroll to against the page as first drawn, about 40 points was as far as that page went, and applies it some 400 to 500 milliseconds later, by which time the list is drawn. A desktop browser restores correctly, which is why pull request 149's checks did not show it, and the stand-in's sign-in page stored the charity, which hid it on the simulator.

The fix works the charity out while the page is drawn: the remembered one if it is still one of the user's, otherwise the first. The effect stays, to hold that first choice while the page is up. The stand-in's sign-in page no longer stores a charity, so it now behaves as a person who never picked one.

Checked on the iOS 26.4 simulator's Safari against the stand-in, 14 sponsors, with a probe in the page: the page as it was, charity remembered, landed on the sponsor (the fault hidden); as it was, charity not remembered, landed at 40 points, as the live site does; the fix, charity not remembered, landed on the sponsor, 2 of 2. `npm run lint` and `npm run build` pass.

Not checked: the fix on the live site, which needs the merge; the installed app with the fix; the other pages that use the hook, in a desktop browser; 3,000 sponsors; why the installed app's Back was right without the fix; a real iPhone.

## The ask

There is no ask in the owner's own words for this piece. Card #12's session met the crash on 2026-12-08 while running card #6's live check, and wrote it down under "Driving the simulator". On 2026-12-10 the owner asked for cards for what was still open and said: "Write the cards and then open sessions to do them".

## What was found

Worked on 2026-12-10, on two simulators made for this card, with a build of the site pointed at a stand-in backend on the Mac (`scripts/standin-backend.mjs`: 60,000 made-up organizations, a made-up charity and account). Nothing live was read or written, and no test account was needed. The crash came back on the first try, so the page does not need the real backend to crash.

There are two faults, and only the first is the page's.

### 1. The page's own: Search loaded the whole list by itself (fixed)

Search draws its rows with a virtual list, which is meant to draw only the rows near the screen and to ask for the next fifty when the last row comes into view. It measured "near the screen" against a box that never scrolls. The app's shell (`src/components/Layout.tsx`) grows with its content, so the page itself is what scrolls, and the box is as tall as the whole list. Every row counted as on screen. So:

- every loaded row was drawn, not the dozen or so in view;
- the last row was always "in view", so the next page was asked for the moment one arrived, without end and without a scroll.

Measured on the page as it was, opened and left alone: a desktop browser held 700 rows after 3 seconds, 2,150 after 8 and 4,200 after 18, all of them drawn. The iOS 26.4 simulator asked for 79 pages, about 3,950 rows, in its first minute. Each page is a call to `search_bmf`, which also counts its totals over the whole filtered set, on the database the other apps share. A rep who opened Search and put the phone down kept that going until the tab was closed.

The fix (pull request 140, `src/routes/Search.tsx`) places the rows against the page's own scroll, with `useWindowVirtualizer`. Nothing a rep sees changes. Measured after it: 50 rows loaded on open, 14 to 16 drawn, nothing more asked for while the page is left alone, and the next fifty arrive only when the list is scrolled near its end.

### 2. The crash: the iOS 26.2 simulator's JavaScript engine, on this Mac

The fix takes most of the work off the page, and the page now opens on the iOS 26.2 simulator where before it died within a second. It does not make that simulator safe: typing in the search box still took its browser down in six passes out of ten. What takes it down is busy JavaScript of any kind, not something Search does:

- **A page with none of the app's code crashes it.** `scripts/standin-stress.html` runs thirty seconds of plain JavaScript: objects, strings, compares, a sort. On iOS 26.2 the browser died 2 times out of 2. This is the smallest page that crashes.
- **A part of the simulator that is not a browser crashed the same way.** One of its own background services, which also runs JavaScript, died in the same function at the same offset, twice in the day, with the same build of the JavaScript engine as the iOS 26.2 browser's. No page of ours runs in that service.
- **Every crash reads a place it has no right to.** Each fault is a read of an address that the report puts in the range the Mac keeps for the simulator's shared system libraries. After a crash, each new page process dies at launch while reading that same shared library cache, which is why no page starts until the simulator is restarted.
- **An iOS 26.4 simulator never crashed.** Same Mac, same iPhone 17 Pro, same builds: 20 opens of the fixed page, 2 of the page as it was, and 2 of the stress page.
- **No one piece of the page is the trigger.** See "Taking the page apart" below.

### The crash report

- Simulator: iPhone 17 Pro, iOS 26.2 (23C54). Mobile Safari 26.2 (8623.1.14.10.9). The process that dies is `com.apple.WebKit.WebContent` 8623.1.14.10.9.
- Host: macOS 27.2.1 (26B131), Xcode 27.2 (27B52), an Apple silicon Mac.
- Exception: `EXC_BAD_ACCESS (SIGBUS)`, `KERN_PROTECTION_FAILURE`, at addresses from `0x404…` to `0x42d…`. The report says of each: "is in `0x27c244000-0xfc0000000`".

Two threads were seen to crash. On the main thread, under a timer or a finished promise:

```
JavaScriptCore  JSC::JSRopeString::resolveToBuffer<unsigned char>(...) + 1012
JavaScriptCore  JSC::JSRopeString::resolveRope(JSC::JSGlobalObject*) const + 784
JavaScriptCore  operationCompareStringEq + 180
                (the page's compiled script)
JavaScriptCore  jsc_llint_commonCallOp...
```

Once the same two top frames were reached through `WebCore::valueToByteString` from setting a header on a `fetch`. And on a compiler thread, "JIT Worklist Helper Thread", which is what card #12's session saw:

```
JavaScriptCore  JSC::CodeOrigin::approximateHash(JSC::InlineCallFrame*) const + 88
JavaScriptCore  JSC::ICStatusContext::get(JSC::CodeOrigin) const + 68
JavaScriptCore  JSC::GetByStatus::computeFor(...) / JSC::CallLinkStatus::computeFor(...)
JavaScriptCore  JSC::DFG::ByteCodeParser::parseBlock(unsigned int)
JavaScriptCore  JSC::DFG::ByteCodeParser::parseCodeBlock()
JavaScriptCore  JSC::DFG::ByteCodeParser::handleCallVariant(...)
```

The simulator's own service died in `JSC::JSRopeString::resolveToBuffer + 1012` as well, called once from `JSON.stringify` and once from reading a property. After any of these, each new `WebContent` process dies in `dyld_sim`, `DyldSharedCache::getUUID`, before it runs a line of a page.

Two things in the same folder are not this crash. `ExcUserFault_MobileSafari` is written at every launch of Safari in the simulator, crash or no crash. And macOS stops writing a report for a crash it has just written several times, so a missing report does not mean the page stayed up: look at the screen.

### Taking the page apart

On a throwaway branch, one switch for each piece, each build opened on the iOS 26.2 simulator after a fresh restart and left for 22 seconds. The filters panel and the sheet (`OrgDetailModal.tsx`) are not drawn until they are opened, so they play no part in a crash on open.

| The page | iOS 26.2 simulator |
|---|---|
| As it was | died every time, 8 of 8, within about a second |
| Rows drawn plainly, no virtual list | died |
| A row drawn as one line of text | died, after 40 pages had loaded |
| Rows not measured after drawing | died |
| No swipe handlers | died |
| No "locked in" lines on the rows | died |
| The next page not asked for by itself (50 rows, old virtual list) | died 1 time, stayed up 2 |
| That, and no virtual list | stayed up, 4 of 4 |
| The fix | stayed up, 5 of 5 |
| The Ledger page | stayed up, 2 of 2 |
| The stress page, plain JavaScript, none of the app's code | died, 2 of 2 |
| The stress page adding rows to the page and little else | stayed up, 2 of 2 |

Taking any one piece out did not stop it. What separated the pages that died from the ones that stayed up was how much script they ran.

Then the fixed page was used, not just opened. A script in the page typed "maple", cleared it, scrolled the list fourteen times and swiped a row into the ledger:

| | Opens | What happened |
|---|---|---|
| Fixed, iOS 26.2, a fresh restart each time | 10 | All 10 opened. 3 finished the whole pass. 6 died just after the typing. 1 was slow and alive. |
| As it was, iOS 26.2 | 3 | Died on opening, 3 of 3. |
| Fixed, iOS 26.4, no restarts | 20 | No crash. 14 whole passes, each adding one row to the stand-in ledger. In 4 the only thing missing was a row left to swipe, and 2 were cut short by a slow start of Safari. |
| As it was, iOS 26.4, no restarts | 2 | No crash, and both passes finished. About 72 calls to `search_bmf` in a pass, against 5 with the fix. |
| The stress page, iOS 26.4, no restarts | 2 | No crash, 2 of 2. |

And once by touch on the fixed page, on iOS 26.4: typing "maple" in the box narrowed the list to 50 of 3,185, the list scrolled under a finger, and a row swiped right turned to "In ledger" with one more row in the stand-in ledger. The page stayed up. By touch on iOS 26.2 the first open stayed up for two minutes, typing included, and a second open died before Search drew.

### What is believed, and how sure

- **The page's runaway loading was a real fault and is fixed.** Sure: it was measured in a desktop browser and on both simulators, before and after.
- **The crash is the iOS 26.2 simulator's on this Mac, not the page's.** Fairly sure. A page with none of the app's code crashes it, a service of the simulator's own crashes the same way, and iOS 26.4 does not crash at all.
- **Why that simulator does it** is less sure. The addresses point at the way this version of macOS lays out the simulator's shared system libraries for iOS 26.2. That layout does not exist on a real iPhone, so a real iPhone is not expected to crash. It is still an expectation: no real iPhone has opened the page.
- **Not tried:** a real iPhone, an older iOS than 26.2, another model of iPhone, another Mac.

## The way around, for phone checks

- **Use an iOS 26.4 simulator for anything that touches Search.** It needs the iOS 26.4 runtime in Xcode, then `xcrun simctl create "<a name>" "iPhone 17 Pro" com.apple.CoreSimulator.SimRuntime.iOS-26-4`. A new simulator has no sign-ins: a test account is signed in there from Admin, Test sign-ins, as card #12 says.
- **On the iOS 26.2 simulator, Search now opens, and typing may still take the browser down.** Restart it as before: `xcrun simctl shutdown <udid>`, `xcrun simctl boot <udid>`, `xcrun simctl bootstatus <udid> -b`, and open another page first, because Safari reopens the tab that crashed.
- **Or use the stand-in**, which needs no sign-in at all: see "How to verify".

## What the owner tries on a real iPhone

In a sandbox charity, because a swipe writes to the ledger. Once in Safari at charitytooling.com, and once in the app on the Home Screen:

1. Open Search and wait for the list.
2. Type a few letters in the box, then clear it.
3. Scroll down a long way, past the first fifty, and back up.
4. Swipe a row right, to add it to the ledger.
5. While scrolled down, check that the search box stays just under the top bar, then type in it: the list goes back to the top.
6. Open the Ledger, scroll down, open a sponsor and go Back: it lands on the same sponsor, with the search box at the top.

**These were run on a simulator on 2026-12-10, on the owner's word, not on a real iPhone:** see "The try on a simulator". The steps stay here for anyone who does try a real one.

**What settles the card.** "It stayed up, both times" retires it: the crash was the simulator's. Steps 5 and 6 check pull requests 149 and 158 on a real phone; if one of them is wrong, say which step and what you saw, and that is a fault of its own, not the crash. A page that goes blank, reloads by itself, or shows Safari's "A problem repeatedly occurred" reopens it: say which step, which iPhone and which iOS, and a session picks it up from "Taking the page apart".

## How to verify

Done on 2026-12-10, on the fix:

- `npm run lint` and `npm run build` pass.
- **A desktop browser, against the stand-in**, at a wide and at a phone's width: Search opens with 50 of 51,316; typing narrows it; Filters, a state, a preset and "Clear all filters"; the sort; the sheet opens on a tap and closes; a short drag springs back; a long drag shows "Release to add", the row then reads "In ledger" and the stand-in ledger holds the row.
- **Opened ten times in the simulator, typed in, scrolled and swiped:** passed on iOS 26.4 in Safari, twenty opens by a script in the page and one by touch, and no crash. Not passed on iOS 26.2, for the reason above.
- **Not checked:** the live site signed in, the installed app on the Home Screen (the stand-in was opened in Safari only), and a real iPhone.

To run the page with nothing live:

```bash
VITE_SUPABASE_URL=http://localhost:4318 VITE_SUPABASE_ANON_KEY=standin npm run build
node scripts/standin-backend.mjs
xcrun simctl openurl <udid> "http://localhost:4318/standin"
```

`/standin` signs the browser in as a made-up rep with nothing typed and lands on Search. It remembers no charity, as a person who has never picked one in the top bar (pull request PRNUM; before it, the stand-in stored one and hid a fault). `/standin?to=/ledger` lands on the Ledger, and `LEDGER=3000` before `node` starts it with that many made-up sponsors. The top of the script lists the rest: a heartbeat that shows a page has died, a pass that uses Search by itself, and the stress page. The app's service worker keeps its own copy of the page, so after a rebuild use another port. Put the two `tsconfig.*.tsbuildinfo` files back after the build, and do not deploy that `dist`.

Gotchas:

- **This work restarts the simulator, often.** Make a simulator of your own for it, so no other session loses its page.
- **Long text typed into the simulator arrives cut short**, and a tap is often dropped. A script in the page is steadier than touches for a pass that has to be repeated.
- **Swipe right on a row writes to the live ledger.** Against the live site, do it only in a sandbox charity.

## Seen and not built

- **The Ledger drew every row too, and is mended in pull request 149.** `src/routes/Ledger.tsx` measured its virtual list against a box that never scrolls, the same way. It did not run away, because the ledger loads once, but a ledger of a few thousand sponsors was drawn whole. It now follows the page's scroll as Search does, and keeps its row heights while a sponsor's page is open, so Back lands on the same row. Checked against the stand-in with 3,000 made-up sponsors (`LEDGER=3000`, opened at `/standin?to=/ledger`), in a desktop browser and in the iOS 26.4 simulator's Safari; not on the live site signed in.
- **The search box did not stay at the top, and does since pull request 158.** It was written to stick while the list scrolls and scrolled away with the page: the shell's `<main>` is a scroll box that never scrolls, and anything that sticks inside it sticks to that box. On Search and on the Ledger the box now stays just under the top bar (`.sticky-under-top-bar` and the `main:has([data-sticky-header])` rule in `src/index.css`; the top bar keeps its height in `--top-bar-height`). It lets go while the filters are open, because that panel is taller than a phone's screen. Typing, the sort, opening the filters and the archived view go back to the top of the list. Other pages keep the old `<main>`. Checked against the stand-in in a desktop browser at phone and wide widths and in the iOS 26.4 simulator's Safari; not on the live site signed in, not in the installed app.
- **`src/lib/scrollToTop.ts`** said in its comment that `<main>` is what scrolls. The page is, and the comment now says so (pull request 158).
- **Card #12's "Driving the simulator"** now points here for the crash.
- **Seen on the simulator try of 2026-12-10, in the installed app, and not built:**
  - On the public page, the top bar sits under the iPhone's status bar, so the clock overlaps "CharityTooling". The public top bar (`src/components/PublicLayout.tsx`) has no `safe-top`. Sign in is only in the footer there.
  - Signed in, there is a blank band of about 62 points between the top bar and the page on the Ledger and on Search. `safe-top` is applied twice: on the top bar (`src/components/TopBar.tsx`) and on `<main>` (`src/components/Layout.tsx`). The band scrolls away, and the search box then sits right under the top bar.
  - With the keyboard up, scrolling the list slides the top bar and the search box off the screen and leaves the tab bar in the middle of it, until the next keypress. That is how iOS moves a page under its keyboard, in Safari too.
- **Seen in Safari on the same try, and not built:**
  - The first open of Search showed the database's own words, "canceling statement due to statement timeout", with no button to try again.
  - After Back, the Ledger shows its top for about half a second before Safari jumps to the kept place. If the sponsors were dropped from memory while a sponsor's page was open, Back would meet a short page again and land at the top.
