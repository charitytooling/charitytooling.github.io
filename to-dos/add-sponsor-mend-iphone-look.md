# The phone walker's look at the add-a-sponsor mend (pull request 351), 2026-12-12

Kept apart from to-dos/README.md, whose paragraph on this fault pull request 351 changes. Fold it into that paragraph once 351 is merged.

Looks only, on local stand-ins with made-up rows (no test account, no sign-in, nothing live). iPhone 17
Pro simulator, iOS 26.4, Safari, light. Save never pressed. Times are UTC; the probe logs hold the rest.

**4611, `main` as it is: the fault shows, and the log says what it is.**
- Step 1: "40 of 40", sy=0. The install prompt was put away with "Not now".
- Step 2: one swipe, sy=577 at 17:49:58, settling to 590.
- Step 3, first tap 17:50:04.68: on screen, no dialog at 1 s or at 3 s; "+ Add" left underlined. The log:
  CLICK on "+ Add" 17:50:04.785, focus in the first box :04.806, DIALOG UP :04.809. The keyboard
  (view resized) came only at 17:50:11.986, 7.2 s later, and the page moved sy 590 to 711.
- Second tap 17:50:15.27: still no dialog on screen. The finger landed in the dialog on the "Display
  name" label (the page now 121 px lower); iOS sent mousedown and the click 12 px higher, onto "×"
  (Close); DIALOG GONE at :15.343. **So the "two taps": the first opens a dialog not yet drawn, the
  second lands on its "×". What closes it: "×", hit by the finger meant for "+ Add".**
- Third tap 17:50:42: DIALOG UP at :42.324; not drawn at 1.4 s, drawn with the keyboard by 7 s
  (keyboard 17:50:49.009, sy 711 to 832). One tap does open it, given time.
- Step 4: drag on the dim strip 17:50:58: nothing moved, sy=832, dialog up. Cancel was under the
  keyboard, so the tick first (17:51:08): keyboard down, dialog up, sy=832. Cancel 17:51:17: gone,
  sy=832, so the Ledger is left 121 px from where it was.
- Step 5: "+ Add" 17:51:27 (DIALOG UP :27.311, keyboard :33.632, sy 832 to 953); tap in "Display
  name" 17:51:43; tick 17:51:47 (keyboard down, dialog up, sy=953); "×" 17:51:59 (gone, sy=953).
  Each opening left the Ledger 121 px further down: 590, 711, 832, 953.
- After Cancel the "Contact" tab is left dark (sticky hover where the finger was).

**4612, the mend: pass, in Safari.**
- Step 2: sy=608 at 17:52:22.
- Step 3, tap 17:52:29.62: DIALOG UP :29.742, on screen within 1 s, no keyboard, focus BODY, sy=608.
- Step 4: drag on the dim area 17:52:38: nothing moved, sy=608. Cancel 17:52:44: gone, sy=608.
- Step 5: "+ Add" 17:52:51 (up, sy=608); tap in "Display name" 17:52:58 (focus :58.280, keyboard
  17:53:05.571, sy 608 to 729, as expected); tick 17:53:12 (keyboard down :13.850, dialog stays up,
  put back to sy=608 at :14.290, one-pixel nudge :15.689 to :15.722); "×" 17:53:21 (gone :21.976,
  sy=608, the same as step 2 to the pixel). A swipe then scrolls freely (sy 1070 at 17:53:33).
- Same sticky dark "Contact" tab after Cancel.

**Seen on both, the simulator's own:** the keyboard takes 6 to 7 s to come after a box takes the
focus, and on 4611 the dialog is not drawn until it does. On a quicker phone the gap may be shorter;
the mend takes the gap away for the dialog by not focusing a box as it opens.

**Not made:** the installed-app way (`&hold=1`): it adds a second stand-in icon to the simulator's
Home Screen, which would then have to come off. Dark theme. Save.
## On the live site after the merge: 2026-12-12, 18:24 to 18:29 UTC: the mend on the live site, and the held test gift (live-write slot held, handed back)

Build `index-5huNYszU.js` (PR 351 merged as 6a55c69; PR 349 is notes only and the script name did
not change). Safari, as the first test account, first sandbox charity, light.

- **Safari kept the old build through one reload.** After the first reload its cache held
  `index-5huNYszU.js`, yet "+ Add" (18:24:44) still drew late with the cursor in "Display name" and
  the keyboard, and closing it left the page scrolled: the old fault, from the old build. A second
  reload (18:25:22) brought the new build. A rep may need two reloads, or "Check for updates &
  reload" in the installed app.
- **Case at the top of the Ledger, large bars: PASS.** One tap (about 18:25:23): the dialog is up
  within 1.3 s, no keyboard, the Ledger in place. A drag on the dim area moved nothing; Cancel
  (18:25:33) left the Ledger at its top.
- **Case scrolled part way: PASS.** One tap (18:25:48): up within about 1 s, no keyboard, the list
  where it was. A tap in "Display name" brought the keyboard; the tick (18:26:06) put it down, the
  dialog stayed up and the list was back in place; "×" (18:26:14) left the list exactly as it was
  before "+ Add".
- **The installed app: NOT MADE** (context window; it would first need "Check for updates & reload").
- **The gift form draws late in the same way: SEEN.** "+ Record a donation" draws at once (its first
  step is a method choice, no box). After "Check" (18:27:15) the next step, which puts the cursor in
  "Amount (USD)", was not drawn at 1.5 s and was drawn, with the keypad, by 10 s.
- **Card 22 look 3, the test gift and receipt send: STOPPED, nothing saved, nothing sent.** On "Test
  sponsor, card 17, no email" (three gifts, $36.00 before), Check chosen; then typed text did not land
  where the screen said (a "2" meant for Amount showed in Notes) and the screen ran many seconds behind
  the page, so I could not read the fields before saving, as the rules ask. Cancel, then "×": the form
  closed with nothing saved; still three gifts, $36.00. "Review receipt" and Save were never pressed.
  Address for the send, from card 17 on main: `delivered@resend.dev`, typed under "Send to".

Left on the live site by this sitting: nothing. The live-write slot is handed back.
