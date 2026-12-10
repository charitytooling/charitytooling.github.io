---
name: "The Search page crashes the iPhone simulator's browser: find out whether a real iPhone does the same, and why"
number: 18
group: open
status: seen 2026-12-08 by card #12's session, five times in one morning · asked for as a card 2026-12-10 by the owner · not looked into
summary: >
  Opening the Search page in the iPhone simulator takes the browser down, in Safari and in the
  app on the Home Screen, with and without typing. The app is phone-first and Search is one of
  its four tabs, so it matters whether a real iPhone does the same. Nobody has tried one, and
  nobody has looked for the cause.
next: A session reproduces the crash in the simulator, narrows it to a part of the page, and says what a real iPhone should be tried with. The try on a real iPhone is the owner's.
size: M
blocker: none to start. Whether it is a fault in the app or in the simulator is settled only by a real iPhone, which the owner holds.
---

# The Search page crash (#18)

## The ask

There is no ask in the owner's own words for this piece. Card #12's session met the crash on 2026-12-08 while running card #6's live check, and wrote it down under "Driving the simulator". On 2026-12-10 the owner asked for cards for what was still open and said: "Write the cards and then open sessions to do them".

## What is known

From `to-dos/test-device-sign-in.md`, "Driving the simulator":

- **Where.** The iPhone 17 Pro simulator with iOS 26.2, in Safari and in the installed app.
- **How often.** Five times in one morning, with and without typing in the search box.
- **What crashes.** Each crash was inside the JavaScript engine's compiler threads, not in the page's own script.
- **Afterwards** no web page starts on that simulator until it is restarted: `xcrun simctl shutdown <udid>`, `xcrun simctl boot <udid>`, `xcrun simctl bootstatus <udid> -b`. Sign-ins survive. Safari then reopens the tab that crashed, so open another page first.
- **A desktop browser shows the same page without trouble.**
- **Not known:** whether a real iPhone crashes, and which part of the page sets it off.

The page:

- `src/routes/Search.tsx`, 754 lines. It draws its rows with `@tanstack/react-virtual`, and a row is swiped right, with pointer events, to add the organization to the ledger.
- `src/routes/search/OrgDetailModal.tsx`, the sheet a row opens.
- `src/state/orgs.ts`, which asks the database function `search_bmf` over about 700,000 organizations.

## The plan

1. **Reproduce it, and keep the crash report.** In the simulator, signed in as a test account (card #12), open Search. Crash reports land under `~/Library/Logs/DiagnosticReports/`; keep the thread that crashed and the frames above it. Note the iOS and Safari versions.
2. **See whether the page needs the backend to crash.** Run a build of the site on this Mac against a stand-in with made-up organizations and open it in the simulator's Safari. If it crashes there too, everything after this can be done with nothing live.
3. **Narrow it.** Take the page apart on a throwaway branch, one piece at a time, until it stops crashing: the virtual list, the swipe handlers, the row's own drawing, the filters. Then put pieces back until it starts again.
4. **Say what was found**, in this card: the smallest page that crashes, and whether another simulator (an older iOS, another iPhone) crashes too.
5. **A real iPhone.** The owner opens Search on a real iPhone, in Safari and in the installed app, and says whether it stays up. This settles whether a fix is needed for people or only for checks.
6. **Fix or note.** If a real iPhone crashes, or the cause is plainly the page's own code, fix it in a pull request. If only the simulator crashes, write the way around it here and in "Phone checks" in `to-dos/README.md`, and retire the card.

## How to verify

- The page is opened ten times in the simulator, typed in, scrolled and swiped, and stays up.
- `npm run lint` and `npm run build` pass, and Search behaves as before in a desktop browser: results, the filters, swipe to add, the sheet.
- The owner's real iPhone agrees.

Gotchas:

- **This session restarts the simulator, often.** Another session using it at the same time loses its page. Say so before starting, and use a simulator of your own if one can be made.
- **A test account is signed in from Admin, Test sign-ins**, in the owner's signed-in pane, with nothing typed: card #12 says how. A session never signs out there.
- **Long text typed into the simulator arrives cut short.** Type in pieces of seven characters or fewer.
- **Swipe right on a row writes to the live ledger.** In the simulator, against the live site, do it only in a sandbox charity.
