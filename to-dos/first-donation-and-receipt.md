---
name: "The first donation and receipt, end to end: record a gift, and read the receipt a donor would get"
number: 17
group: gated
status: found 2026-12-09 by a review of the live backend · asked for as a card 2026-12-10 by the owner · the path read, a receipt rendered on this Mac, the faults fixed (pull request 124) and `send-receipt` deployed, all the same day · the first gift recorded and edited on the live site the same day, in a sandbox charity, and its PDF read line by line · three more faults the walk found are fixed in pull request 134, merged, with `send-receipt` deployed again · the migration `20261210170000_donation_edit_stamp.sql` run and read back the same day, on the owner's word · the owner confirmed both receipt emails arrived and their PDFs open, and answered the receipt questions, the same day · not run - what a teammate and a member of another charity see · the owner's answers, listed under "The owner's answers": date and method built and deployed (pull request 165), the day issued and "This replaces receipt" built and deployed (pull requests 167 and 168), a gift with no email saving while its receipt waits built, deployed and seen live (pull request 172), a gift's line in History built, deployed and seen live (pull request 174), the charity's phone, website, tax-exempt line and reply-to built, merged, migrated and deployed (pull request 178) · asked for by the owner the same day: a dramatically better-looking receipt PDF, built in the look the owner chose (C, Classic), merged and deployed (pull request 182), and one receipt in it sent to the owner and read back · asked for by the owner the same day: a review of the receipt before it is sent, built, merged and deployed (pull requests 185 and 186), and its edit boxes built and merged as pull request 196 on 2026-12-11, with both receipt functions deployed from `main` the same day · the second session stopped on 2026-12-10 at the hub's word · a third, on 2026-12-11, deployed the functions and wrote the walks · a walker the same day ran the migration and read it back, and walked all three: the edit boxes passed, the two looks as a test account passed, and the one send to an example.com address was refused by the mail service · the same day, on the owner's word, that one receipt went to the mail service's own test address and was sent · seven of the eight faults the walks found mended the same day in pull request 217, checked by lint, the build and the replay and not yet looked at on the live site or a phone · asked on 2026-12-11 what to do about a logo, the owner chose "Build the logo": built and merged the same day as pull requests 330 (the migration), 332 (the drawing) and 333 (the upload box) · the two functions deployed from `main` and the migration `20261211213000_receipt_logo.sql` run and read back the same day, by the main session on the owner's standing yes · the logo's looks on the live site not yet made
summary: >
  Donations and receipts were built in the first phases and had never carried a gift. On
  2026-12-10 the path was read and written down below, `node scripts/receipt-replay.mjs` rendered
  a receipt from made-up records, the faults that found were fixed, and one made-up gift was
  recorded and then edited in a sandbox charity on the live site: two receipt emails sent to an
  address the owner named, and the stored PDF read on every line. The owner confirmed both
  emails arrived and their PDFs open, and answered the receipt questions. Those answers are
  built and live, with a new look for the PDF and a review of the receipt before it is sent.
  The review's edit boxes are live and walked, and a teammate sees a gift where a member of
  another charity does not. A receipt has gone to an address typed on the review (the mail
  service's own test address, since it refuses example.com). On 2026-12-11 the owner said the $7 receipt arrived, that the test gifts stay for now, and
  to build a logo. A charity's logo on its receipt is built and merged (pull requests 330, 332
  and 333), its two functions are deployed and its migration is run and read back. Left: the
  walkers' looks at the logo (step 11), and a look at the mends of the faults the walks found
  (pull request 217).
next: Start at "Pick up here", under "Next, in order": step 11's nine looks at the logo, in a sandbox charity, and one look at the mends of pull request 217 on the live site and an iPhone. The logo's deploy and migration are done. An upload on the live site waits for the owner's word in the walker's thread.
size: S
blocker: The owner's word, in the walker's thread, for an upload on the live site.
---

# The first donation and receipt (#17)

## Pick up here

Where card #17 stood on 2026-12-11 at 06:50 UTC. Every step marked merged below is on `main` and live, and every step marked deployed runs on the project. Every pull request of this card is merged, every migration of it is run, and all three walks are walked; the mends of pull request 217 are not yet looked at. A session on another computer needs only this repo and the owner.

**Since then, on 2026-12-11 by 22:20 UTC: the logo.** The owner answered the three questions below, and a charity's logo on its receipt is built and merged as three pull requests (step 11). Its two functions are deployed and its migration is run and read back, by the main session on the owner's standing yes. Its looks on the live site are not yet made: the browser walker is making the ones that only look, and an upload waits for the owner's word in the walker's thread.

**Next, in order.** The owner has answered the first, third and fifth. What is left is the logo's looks (the third), and the fourth:

1. **Answered 2026-12-11: the $7 test receipt arrived** (#2612101957, step 8). Asked whether it had, the owner said "Yes, it arrived". Not asked: how it reads in a mail program, and whether its reply-to shows the sandbox charity's made-up "giving@sandbox.example", which nobody reads.
2. **Done 2026-12-11 at 06:43 UTC: walk B's one send, to the mail service's own test address.** The owner typed the yes in the walker's thread. On the $1 gift of "Test sponsor, card 17, no email", `delivered@resend.dev` was typed over the example.com address under "Send to", "Show my changes" pressed, the To line read as that address, and "Save & send receipt" pressed. The form closed with no error. After a fresh load the gift reads "#2612110043 - edited" with PDF, Edit and Delete; History has a third line, "Receipt #2612110043 sent for the gift of $1.", with no "This replaces"; the sponsor still reads "Never contacted" and its person still has no email. Not read back: the row in the email log, and the stored PDF. **Left to ask:** nothing here.
3. **Answered 2026-12-11: "Build the logo".** Asked "A logo on the receipt PDF would need an upload box, storage and a small migration ... What do you want?", the owner chose that. Earlier in the same run the pick had been no logo; this answer replaces it. Built and merged the same day: step 11. **Done the same day, by the main session on the owner's standing yes for the run:** `send-receipt` and `stripe-webhook` deployed from an exact copy of `main`, and `supabase/migrations/20261211213000_receipt_logo.sql` run in the SQL editor and read back (seven rows). Step 11 has the versions and what was read. **Left:** the looks listed in step 11.
4. **Look at the mends of the faults the walks found** ("Found on the walks", below, and "What to look at for pull request 217" under it). Faults 1 to 7 are mended in pull request 217, with no function or migration in it. It was checked by lint, the build and the replay, and by nobody's eyes: the three iPhone faults were mended from how iOS lays these things out, so they want a look on a simulator or a phone before they are called done. Fault 8 is left as found.
5. **Answered 2026-12-11: the sandbox charity's test gifts stay for now.** They are listed under "On the live site".

**A ninth fault, found 2026-12-11 by a walker as the owner on the live site at 375 wide, mended the same day, and seen mended at 18:26 UTC by the browser walker in a browser at 375 wide (the five kinds on one row, from 33 to 335 of a row that ends at 342, none cut, no sideways scroll; not an iPhone).** On a sponsor's page, under "Log a note", the row of kinds (Call, Email, Meeting, Research, Other) scrolled sideways and "Other" was cut by about 10 px. The row now fits at 375 wide and wraps on anything narrower or with larger text; it no longer scrolls. The site alone, in pull request 296. To look at: the five kinds on one row on a phone, none cut.

**The walks of 2026-12-11,** by a walker session, in the first sandbox charity, as the owner in the browser pane and as the first test account on an iOS 26.4 simulator made for the walk.

- **The migration, run at 06:15 UTC on the owner's standing yes for that run.** `20261211090000_donation_receipt_overrides.sql`, in the SQL editor. Before: a read-only query for the column returned no rows. The editor's text was set from the file on `origin/main` and its SHA-256 matched the file's before Run; the editor answered "Success. No rows returned". Read back with a read-only query: `donations.receipt_overrides` is `jsonb`, nullable, with no default, its check reads `(receipt_overrides IS NULL) OR (jsonb_typeof(receipt_overrides) = 'object')`, its comment is the file's, and `donations` has 18 columns. The site was then loaded afresh twice.
- **Walk A, the edit boxes with nothing sent: passed.** On "Test sponsor, card 17". Before: two gifts, and History's one line, "Gift of $7 by check, receipt #2612101957 sent.".
  - "Record a donation", Check, amount 3, "Review receipt": the PDF inside the form, "Open the receipt in its own tab", and the email's To (the owner's address), From (the charity, at receipts@charitytooling.com), "Replies to" giving@sandbox.example, Subject "Donation receipt #(given when sent) from …", and the message.
  - "Edit this receipt" opened five boxes, filled from the records: the donor's name, the address, "Send to", the subject, and an empty note.
  - With `Walk Test Name` typed, "Save & send receipt" greyed out and "Show my changes" appeared. Pressing it redrew the PDF with "Walk Test Name" under "Received with thanks from", and the send button came back.
  - "Back" kept the amount, 3. "Review receipt" again showed the boxes open with the typed name still in its box and on the PDF. "Back", then Cancel.
  - After a fresh load: still two gifts, and History unchanged. Nothing was saved and nothing sent.
  - In the browser pane, "Open the receipt in its own tab" opens no tab: the pane tries to save the PDF as a file. That is the pane's doing; the link is a plain link to the PDF.
- **Walk B, one send to an example.com address: everything passed but the send, which the mail service refused.** On "Test sponsor, card 17, no email", the $1 gift.
  - "Send receipt", then "Review receipt": "The primary person on this sponsor has no email address. The gift will be saved, and its receipt will wait until there is one.", then "To send this one receipt somewhere, type an address under "Send to" and show the changes.", with "Save gift". The five boxes were already open: the review opens them by itself when no receipt would go, so there is no "Edit this receipt" to press.
  - With `card17-walk@example.com` typed under "Send to", "Save gift" greyed out. "Show my changes" drew the PDF, with no email printed for the donor, and the email's To read `card17-walk@example.com`. The button now read "Save & send receipt".
  - Pressed. The form stayed open and said, in red: "The gift is saved as #2612110018, but its receipt was not emailed. What came back: resend-failed: {"message":"Invalid `to` field. Please use our testing email address instead of domains like `example.com`. See our documentation for more information.","name":"validation_error","statusCode":422}".
  - So no email went, to anyone. The gift got a new number and reads "#2612110018 - edited - receipt not sent". History still has its two lines, as it should: a later try that fails leaves none. The sponsor still reads "Never contacted" and its person still has no email.
  - The typed address is kept on the gift: after a fresh load, "Send receipt" and "Review receipt" showed it under "Send to" and on the To line, unasked.
  - In the database, by a read-only query in the SQL editor: the gift's `receipt_overrides` is `{"to_email":"card17-walk@example.com"}` and nothing else; it is not marked sent and has no PDF path; the email log has no row for that sponsor or that address. One PDF for the gift sits in storage, written before the send was tried; the gift does not point at it, and the next send writes over it.
  - What was wrong was the plan, not the app: this card said example.com "takes no mail, so the mail service logs a bounce". The mail service turns such an address away before it tries.
- **Walk C, step 9's two looks: both passed.** The simulator's Safari asked from Test device; the pane's Admin showed that one label, and the first test account was picked. Signed in within seconds.
  - **A teammate sees the gift.** In the card-17 sandbox, "Test sponsor, card 17" showed "$37.00 total", the $7 gift with #2612101957 and the $30 gift with #2612100147, each with PDF, Edit and Delete. The $7 PDF opened in the same tab and read right: look C, receipt No. 2612101957, $7.00, Check.
  - **A member of another charity does not.** The first test account was deactivated in the card-17 sandbox from Admin, its members, "More", "Deactivate"; the confirm read "Deactivate this member? They lose access but their notes and donations stay.". On the simulator, after a fresh load, the top bar showed the other sandbox alone, with no switcher, so the card-17 sandbox is not offered. Its Ledger read "0 of 0", so there was nothing to search. The sponsor's own address, opened directly, showed no sponsor: only "Cannot coerce the result to a single JSON object" in red.
  - **Put back.** "Reactivate", then both sandboxes' member lists read after a fresh load: the first test account is "Rep · joined 12/8/2026" in each, as found. On the simulator the card-17 sandbox and its switcher came back.
  - **The receipt review on a phone,** as the test account, on "Test sponsor, card 17", amount 3 by check, nothing saved: the review opens, and the email's lines, its message, "Edit this receipt", "Back" and "Save & send receipt" all show and fit. The receipt itself does not fit; see the first fault below. Not seen on a phone: the five edit boxes open, because the simulator's typing stopped arriving, and the link that opens the receipt in its own tab.
  - The simulator, "walker card 17", is kept, shut down, with the first test account signed in to its Safari.

**Found on the walks.** Faults 1 to 7 are mended in pull request 217 (2026-12-11), each marked below; none of the mends has been looked at yet. Fault 8 is left as found.

1. **On an iPhone the receipt inside the review is drawn about twice the size of its frame.** Only the top left quarter shows: the charity's name is cut off in the middle of a word, and so is the amount. It can be dragged about inside the frame, and "Open the receipt in its own tab" is under it. It is the first `<iframe>` in the review, in `src/routes/contact/DonationModal.tsx`. On a computer the same frame shows the whole page. *Mended:* the frame is laid out at the page's own size, 612 by 792, and scaled whole to the width there is (`ReceiptFrame` in that file), on every browser.
2. **On an iPhone the "Date received" box runs past the right edge of the donation form,** in the new-gift form and with the keyboard up or down. It is the `type="date"` input beside the amount in the same file. *Mended:* the box drops the system's look, which on iOS gives a date box a width of its own. Since pull request 222, asked for by the owner the same day, one rule in `src/index.css` does this for every date and time box that is a `field`: this one, a follow-up's "Pick a date" and its time, a meeting's day and time, and Admin's three verification dates. None of them has been looked at on a phone. Pull request 228, the same day, makes these boxes as tall as the text boxes beside them on a computer: a browser there pads the date's own parts by a pixel above and below, which made each 52 px tall beside boxes of 50, before these pull requests as well as after. Measured in headless Chrome at 50 after; not measured in Safari or on an iPhone.
3. **On an iPhone a gift's line is cut short when it is long:** "2026-12-10 - check - #2612100147 - …" hides the word "edited". A gift that reads "edited - receipt not sent" would lose both. *Mended:* the line wraps.
4. **The form's title keeps the old number after a save that gives a new one.** After walk B's try it still read "Edit donation #2612101521" above "The gift is saved as #2612110018". Closing and opening it again shows the new number. *Mended:* the title follows the number the save gave.
5. **What the mail service said is shown as it came, braces and all.** It is accurate and it names the cause, and a charity's rep would not know what to do with it. *Mended:* the form says "The gift is saved as #N. Its receipt was not emailed: the mail service would not send to that address. Check the address, or type another under "Send to" on the review, then send the receipt again.", and what the service answered is under a small "Details". A service that is busy, at fault itself, or not set up for the sender gets its own words. `send-receipt` is unchanged: the words are made in the form from the reason it passes on.
6. **The five edit boxes have labels that are not tied to them,** so a screen reader reads five boxes with no names. Each is a `<label className="label">` beside its input with no `htmlFor`. *Mended:* each has an id its label names, and so do the donation form's four boxes.
7. **A sponsor the reader may not see answers with the database library's own words,** "Cannot coerce the result to a single JSON object", on the Contact page. The rule held; only the wording is raw. This is the Contact page's, not this card's. *Mended:* the page says "There is no sponsor here that you can open. It may belong to a charity you are not a member of, or it may have been deleted." with "Go to the Ledger"; a load that failed for another reason says "This sponsor did not load. Check your connection, then try again." with "Try again".
8. **In the donation form on the simulator, the first tap on a method (Check, Cash) and on "Back" only shaded the button;** a second tap at another spot on it pressed it. "Record a donation", "Review receipt" and "PDF" took the first tap. It may be the simulator, which drops taps: try it on a real iPhone before calling it a fault. *Not mended:* nothing in the form's code explains it; both are plain buttons with a plain press.
9. **In the installed app on an iPhone the receipt sat low in its frame and its foot was cut off** (found 2026-12-11 on an iPhone 17 Pro simulator, iOS 26.4; Safari on the same phone was right). There the iPhone pads the page it draws inside the frame by the screen's safe areas, 62 px above and 34 below, though the frame is nowhere near them. *Mended:* the frame is made that much bigger and moved back by as much before it is scaled (`.receipt-frame` in `src/index.css`); where the safe areas are nothing, which is Safari and every computer, it is as it was.

**What to look at for pull request 217.** In the first sandbox charity, on the two test sponsors of this card. Only the fifth look saves anything.

- **The receipt in the review (fault 1). iPhone, then a computer.** "Test sponsor, card 17", "Record a donation", Check, amount 3, "Review receipt". The whole page shows inside its frame, small: the ruled border on all four sides, the charity's name whole, the amount whole. Nothing to drag. On a computer the page fills the frame as before. Then "Back" and Cancel: nothing is saved.
- **The date box (fault 2). iPhone.** The same form before the review: "Amount (USD)" and "Date received" are two boxes of one width, the date box ending where "Reference" ends under it, keyboard up or down. A tap on it still opens the date picker, and the date reads from the left.
- **The other date and time boxes (pull request 222). iPhone.** The same rule now sizes them, so one look at each. On any test sponsor, a follow-up's "Pick a date": the date box fills its row and stops at the row's end, and the time box beside "No time" is at least as wide as before and does not run off. In Admin, the verification card: "Checked on" and "Next check due" each fill their row. "When is the video call?", with "Day" and "Time (optional)" side by side, shows only after an email carrying the meeting link has been sent, so it wants a send to an address that takes mail, on the owner's word: the two boxes are one width and end with the buttons under them. Each still opens its picker on a tap, reads from the left, and is as tall as a text box. On a computer none of them should look different.
- **A long gift line (fault 3). iPhone.** "Test sponsor, card 17, no email": the $5 and $30 gifts, whose receipts have not been sent, each read to the end of "… - receipt not sent", over two lines if they must, with "Send receipt" and "Delete" beside them. The $1 gift reads to "edited".
- **The labels (fault 6). A computer.** On the review, "Edit this receipt": a click on each of the five labels puts the cursor in its box. The same for the form's four.
- **The title and the refusal (faults 4 and 5). A computer.** These show only when the mail service refuses a send, which it does for any example.com address. On "Test sponsor, card 17, no email", the $5 gift: "Send receipt", "Review receipt", an example.com address typed under "Send to", "Show my changes", read the To line, "Save & send receipt". Expect, in red: "The gift is saved as #(a new number). Its receipt was not emailed: the mail service would not send to that address. Check the address, or type another under "Send to" on the review, then send the receipt again."; under it a small "Details" that opens to the service's own sentence, with no braces; and the title reading "Edit donation #" and that same new number. No email goes. It leaves the $5 gift with a new number, "edited", and the typed address kept as its "Send to".
- **A sponsor you may not open (fault 7). A computer or iPhone.** As a test account, open `/#/contact/` followed by the id of a sponsor in a charity that account is not a member of (a made-up id does the same): the plain words and "Go to the Ledger", after a few seconds of "Loading...". No "Cannot coerce".

**Seen on a computer, 2026-12-11 17:54 to 17:58 UTC,** by the browser walker, as the owner, in the first sandbox charity, 1050 wide, light. Nothing was saved or sent.

- **Fault 1, on a computer: passes.** The review shows the whole page in its frame (612 wide, drawn at 0.68), the ruled border on all four sides, the charity's name and "$3.00" whole. "Back" and Cancel: the sponsor's Donations still read as before. The iPhone half is not this look.
- **Fault 6: passes.** A click on each of the review's five labels and on each of the form's four puts the cursor in its own box.
- **Fault 7, as the owner with a made-up id: passes.** "There is no sponsor here that you can open…" and "Go to the Ledger"; the Update page says the same and adds "Next in the queue". Not seen as a test account.
- **Faults 2 and 3 and pull requests 222 and 228, in a browser only:** on a computer the Amount and Date boxes are 204 by 50 each and the date ends where Reference ends; a follow-up's date box fills its row and its time box sits beside "No time", each 50 tall like the text boxes. At 375 wide the three long gift lines wrap and read to their ends beside their buttons. None of this is the iPhone look.
- **Faults 4 and 5: not made.** The look saves a gift, so it waits on the owner's typed word.
- **Small, at 375 wide:** on "Log a note" the row of kinds scrolls sideways and "Other" is cut by about 10 px at the right edge.

**Also looked at on 2026-12-11, for pull request 177: the install card.**

This look, at 06:13 UTC, was of the build before a change merged at 06:28 UTC the same day ("Phone fixes: … and the install card"). That change makes the card on a computer a row under the top bar, in the page's own flow, for the very overlap found below. The new build has not been looked at.

- **The browser pane never shows it by itself.** The pane's browser cannot register the site's service worker ("Failed to register a ServiceWorker … An unknown error occurred when fetching the script", though `sw.js` is served), so it never offers an install. In Chrome or Edge on a computer it shows when the browser offers one.
- **Drawn in the pane with a made-up browser event, 1440 wide, signed in, on the Ledger:** a card 352 pixels wide in the bottom right corner, 16 from the right edge, above the tabs, with the app's icon, "Install CharityTooling", "Faster launch and offline access.", "Not now" and a blue "Install" with a download glyph. "Not now" hid it at once and it stayed hidden. "Install" was not pressed: a made-up event has no install to offer.
- **At 1440 wide it still covers the right 32 pixels of the list,** which is where the dollar figures are, on the bottom two rows. The list ends at 1,104 and the card starts at 1,072. It is clear of the list only from about 1,504 wide, not from 1,400 as the pull request said.
- **On the iPhone simulator, signed in, in Safari:** the same card across the screen above the tabs, with "Tap (the share glyph) in Safari, then Add to Home Screen, for the best experience, offline support and notifications." and "Not now" alone. It covered about two rows of the Ledger until "Not now" was pressed, and then it was gone.

**Done and live:**

- The donation and receipt path is read and written down ("The path, as read"). Its faults are fixed: pull requests 124 and 134. `send-receipt` was deployed from `main` after each and runs the current code.
- One made-up gift was recorded and edited on the live site, in a sandbox charity, as the owner. Both receipt emails arrived and their PDFs open ("The live walk").
- The migration `20261210170000_donation_edit_stamp.sql` is run and read back: a gift is stamped "edited" only when the gift itself changes (pull requests 150 and 151).
- The owner answered the receipt questions and asked for a much better-looking PDF ("The owner's answers").

**The steps, in the order they were built.** Each is its own pull request. After any change under `supabase/functions/`: run `node scripts/receipt-replay.mjs`, open the PDFs it writes and read them at full size, merge, then deploy the changed functions from an up-to-date `main`.

1. **Done 2026-12-10: `stripe-webhook` deployed from `main`,** on the owner's word, so a gift paid by card now gets the same receipt code as `send-receipt`. It shares `_shared/receipt.ts` and `_shared/pdf.ts` with `send-receipt`, so every later step that touches `_shared/` must deploy both functions. From outside it answers a request with `stripe-not-configured`: the Stripe secrets (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) have never been set on the project, so no card gift can arrive until the owner connects Stripe. That is the Stripe walk's, not this card's.
2. **Done 2026-12-10, merged as pull request 165 and deployed: plain-words date and method,** "December 10, 2026" and "Check no. 1042". In `_shared/pdf.ts`, and in the email's fallback body in `_shared/receipt.ts`, which printed neither line before. Any other method with a reference reads "ACH / wire, reference 88-A"; that wording is the pull request's, not the owner's. The replay passes 16 of 16. On the owner's word, `send-receipt` and `stripe-webhook` were both deployed the same day from an exact copy of `main` at that merge: `send-receipt` went from version 11 to 12, `stripe-webhook` from 10 to 11. Asked with no sign-in, the first answers 401 and the second `stripe-not-configured`. No gift has been saved since, so no live receipt with the plain-words lines has been read.
3. **Done 2026-12-10, merged as pull request 167 and deployed: the day issued,** as its own line under "Date received": "Date issued: December 10, 2026". It is the day the receipt was made, on the charity's own clock (`charities.default_tz`), the clock its receipt number is made from: `dayOnClock` in `_shared/pdf.ts`, called from `issueReceipt`. An edit or a second send makes a new receipt, so it carries its own day. It is on the PDF only; the email is not changed. The replay passes 18 of 18. Deployed with step 4.
4. **Done 2026-12-10, merged as pull request 168 and deployed: an edited receipt names the one it replaces,** "This replaces receipt #2612101005.", as a line under the receipt number in the PDF and a sentence in the email. `issueReceipt` reads the gift's row before the edit (`replacesNote` in `_shared/receipt.ts`). Three cases:
   - **The donor was sent the receipt the row holds:** it is named by number.
   - **No receipt for this gift ever went** (a first send that failed and is tried again, and step 5's gift that waits): nothing is said, because nothing is replaced.
   - **The last edit's own email failed:** its number reached nobody and the number that did is no longer on the row, so the sentence reads "This replaces the receipt sent earlier for this gift." and names none. It is told apart by the edit stamp being later than the last send.

   A charity that wrote its own receipt email under Donation instructions, Cash, gets the sentence as a first paragraph above its own words. The replay passes 20 of 20. On the owner's word, `send-receipt` and `stripe-webhook` were both deployed the same day from an exact copy of `main` at that merge, which carries steps 3 and 4: `send-receipt` went from version 12 to 13, `stripe-webhook` from 11 to 12. The deployed `send-receipt` was downloaded back and its three files are `main`'s. Asked with no sign-in, the first answers 401 and the second `stripe-not-configured`. No gift has been saved or edited since, so no live receipt with the day issued or the "This replaces" line has been read.
5. **Done 2026-12-10, merged as pull request 172, deployed and seen on the live site: no email, so the gift saves and its receipt waits.** `issueReceipt` no longer turns the gift away. It writes the row, makes no PDF and sends nothing, and `send-receipt` answers 409 with `receipt-not-sent`, `cause: 'no-email'` and which gift was saved. The form keeps that gift and says why; under Donations the gift reads "receipt not sent" and its button reads "Send receipt", which opens the same form with "Save & send receipt". Sending is an edit of the gift: a new receipt number, the day issued is the day it goes, and nothing is said to be replaced, because no receipt went before.
   - **The answer is one an older copy of the app already understands.** A phone that still holds the app from before this step keeps the gift too, and shows the reason in the function's own plain words. The other way round, the new app with the function from before this step, the gift is refused as it was and nothing is saved.
   - **An edit of a gift whose person has since lost their address** is saved too, and its receipt waits. When it goes it reads "This replaces the receipt sent earlier for this gift."
   - **A card gift for a sponsor with no email is now saved** and no longer lost, since `stripe-webhook` runs the same code. It still answers Stripe with an error; that is the Stripe walk's.
   - **Not built:** a teammate is not told of a gift whose receipt did not go ("New donation" is pushed only after a receipt is sent). No device is subscribed, so nobody misses it today.

   The replay passes 22 of 22. On the owner's word, `send-receipt` and `stripe-webhook` were both deployed the same day from an exact copy of `main`: `send-receipt` went from version 13 to 14, `stripe-webhook` from 12 to 13. Both were downloaded back and every file is `main`'s.

   **Seen on the live site the same day,** in the sandbox charity, as the owner: a made-up sponsor, "Test sponsor, card 17, no email", with one made-up person and no email, and a $5 gift by cash. The form stayed open and read "The gift is saved as #…. Its receipt has not been sent, because the primary person on this sponsor has no email address. Add one, then open the gift under Donations and send the receipt.", with Close and "Send receipt again". Behind it and after a reload: "Giving to date $5", "Never contacted", and under Donations the amount, the date, "cash", the number and "receipt not sent", with a "Send receipt" button, no PDF link and no "edited". That button opens the gift with "The receipt for this gift has not been sent. Saving gives it a new receipt # and emails the donor the PDF." and "Save & send receipt"; it was not pressed. No email was sent. Not seen: the receipt going once an address is added, which takes an address the owner names.
6. **Done 2026-12-10, merged as pull request 174, deployed and seen on the live site: a gift line in the sponsor's History.** The function writes it, where `send-email` writes an email's line: `logGift` in `_shared/receipt.ts`.
   - **When a gift is first saved:** "Gift of $30 by check, receipt #… sent.", or "Gift of $30 by check, receipt not sent." when the receipt waits or the send failed.
   - **Each time a receipt goes later:** "Receipt #… sent for the gift of $30 by check.", with "This replaces receipt #…." after it on an edited one. A later try that fails leaves no line.
   - **It does not count as contact.** The line is a note of kind `other` with no person on it. Read on 2026-12-10 in the migrations and in the live database's own definitions: of the four triggers on `notes`, only `notes_open_approach` looks at the kind, and it opens an approach only for a call, an email or a meeting. The app stamps "last contacted" and "last spoke" for the same three, and the activity digest counts the same three. The function does not touch the sponsor's row, so "Never contacted" stays.
   - **In History it reads "OTHER"** above the line, as any note of that kind does. A kind of its own, "gift", would need the `notes_kind_check` constraint changed, which is a migration; it could ride in step 7's if the owner wants the label.
   - **A note the database refuses does not hold up the gift or its receipt.**
   - Like any note, the person who saved it can change or delete it for a day, and an admin can delete it at any time.

   The replay passes 26 of 26. On the owner's word, `send-receipt` and `stripe-webhook` were both deployed the same day from an exact copy of `main`: `send-receipt` went from version 14 to 15, `stripe-webhook` from 13 to 14. Both were downloaded back and every file is `main`'s.

   **Seen on the live site the same day,** in the sandbox charity, as the owner, on "Test sponsor, card 17, no email". A $30 gift by check left "Gift of $30 by check, receipt not sent." in History, and a $1 gift made some other way left "Gift of $1, receipt not sent.". Each line sits under "OTHER" with the name of who saved it. The sponsor still reads "Never contacted" and its person "Never spoken to". Read from the database for that one sponsor: no approach, no "last contacted", both notes of kind `other` with no person on them. No email was sent. Not seen: the line a sent receipt leaves, and the one that names the receipt it replaces; both take an address the owner names.

   Two things the look turned up. History showed the first line only after the page was opened again, because the browser pane was still running the site's build from before the merge; with the new build the second line appeared by itself, with the form still open. And opening another page of the app does not load a new build: the address has to be loaded afresh.
7. **Built 2026-12-10, merged as pull request 178, its migration run and the functions deployed, and a receipt with the new lines sent and read back in step 8: the charity's phone, website, tax-exempt line and reply-to.**
   - **The owner chose a box per charity for the tax-exempt line** (2026-12-10), over a fixed sentence with the EIN: a receipt prints the charity's own sentence, and nothing when the box is empty.
   - **The migration** is `supabase/migrations/20261210210000_charity_contact_and_receipt_lines.sql`: four new columns on `charities` (`phone`, `website`, `receipt_tax_exempt_line`, `receipt_reply_to_email`), each empty and with no default. It replaces and drops nothing. Read from the live database first: the table has none of these columns, no column-level grants, no view built on it, and one trigger, which guards `is_sandbox` only. It runs only on the owner's OK, in the SQL editor.
   - **Tried on a throwaway Postgres 15 on this Mac,** on the table as the migrations build it (65 columns, as the live table had): the file ran clean twice; the second run skipped all four columns and kept what had been typed into them; every older column of every row was unchanged; row security stayed on.
   - **On the receipt:** the phone and website print on one line under the address, "(555) 010-0100 · brightside.example", or one alone. The tax-exempt line prints under the disclaimer. A charity that has filled in none of them gets the PDF it got before, byte for byte.
   - **On the email:** a reply goes to the charity's reply-to address when the box holds one address. Anything else typed there is left out, so a receipt is never refused by the mail service over that box.
   - **Under Settings on the charity's admin page:** Phone, Website, "Reply-to for receipts" and "Tax-exempt line". The boxes show only once the columns exist, and an emptied box is saved as nothing.
   - **Any order works.** The functions read the whole charity row, so they run the same before and after the migration; the site hides the boxes until the columns are there.
   - **No logo column.** A logo needs a storage bucket and its rules as well as a column, and the look is not chosen yet (step 8). If the chosen look has a logo, that is a second small migration. (It came on 2026-12-11: step 11.)

   The replay passes 29 of 29.

   **The migration ran on 2026-12-10, on the owner's word,** in the Supabase SQL editor. The text in the editor was checked against the file on `main` line for line before Run, and the editor answered "Success. No rows returned". Read back from the live database: the table went from 65 columns to 69; the four new ones are text, empty, with no default and a comment each; all three charities' older columns are unchanged (the same fingerprint before and after); row security, the three policies and the one trigger are as they were. The editor kept the query as a private saved query on the owner's dashboard.

   **Seen on the live site the same day:** before the migration Settings showed none of the four boxes; after it, all four, each with its line of help. In the sandbox charity the four were filled with made-up values and saved: "(555) 010-0100", "sandbox.example", "giving@sandbox.example" and "Sandbox test line: this charity is a 501(c)(3) tax-exempt organization.". Read back from the database, that row holds them, no other charity has any, and no older column of any charity changed.

   **Deployed the same day, on the owner's word,** from an exact copy of `main` at `f8fd949`: `send-receipt` is at version 17 and `stripe-webhook` at 16. Both were downloaded back and every file is `main`'s. Each had gone up by one more version than this card's own deploys account for (they stood at 16 and 15 before this deploy, and this card's last deploy left them at 15 and 14), so someone else deployed both in between; from which commit is not known, and it no longer matters, since what runs now is `main`'s.

   Done in step 8: one receipt from the sandbox charity, #2612101957, read back line by line with the phone, website and tax-exempt line on it. Its email's reply-to is the owner's to confirm.
8. **The new look of the PDF: built as look C, merged as pull request 182, and deployed.** The owner chose C, Classic, on 2026-12-10. See "The look of the PDF".
   - **What was built:** `_shared/pdf.ts` draws the chosen look by hand: three built-in Times faces, a two-rule border, four rules, everything centred. The replay reads it back in 30 checks. Every PDF it writes was drawn by Ghostscript and read, page by page, and a strict reader took each without complaint; sample receipts were also read as Poppler and macOS's own reader draw them.
   - **Deployed 2026-12-10** with step 10's preview: `send-receipt` at version 18 and `stripe-webhook` at 17, from an exact copy of `main` at `78872a5`, each downloaded back and matching `main` file for file. The new look was then seen on the live site in step 10's review, with step 7's phone, website and tax-exempt line on it. **Sent for real 2026-12-10, on the owner's yes:** a $7 gift by check on "Test sponsor, card 17", receipt #2612101957, through the review's own send button. The stored PDF was read back line by line: the three Times faces, the border, the charity's phone, website and EIN on one line, the tax-exempt line, and no signatory lines because the sandbox charity has none. The database shows the gift sent with its PDF, one more row in the email log, and one History line of kind `other` with no person and no approach opened. Whether the email arrived, how it looks in a mail program, and where a reply goes are the owner's to say: the first item under "Next, in order".
   - **Not in it: a logo.** It came on 2026-12-11, on the owner's word: step 11.
   - **The mock-ups, drawn 2026-12-10:** [three looks on one page](first-donation-and-receipt/mock-up.html), each a US Letter page with made-up records. **A, Letterhead:** black and white, the charity across the top, the gift as a ruled list. **B, Banner:** one colour, a dark band with the charity and the receipt number, the amount alone in a tinted panel. **C, Classic:** centred, in Times, inside a ruled border.
   - All three carry the same lines, with the charity's phone, website and tax-exempt line from step 7, and use only what `_shared/pdf.ts` can draw by hand: the built-in Helvetica and Times fonts, straight rules, filled boxes and one image. So none of them needs a PDF library.
   - A and B put the donor where a window envelope shows them; C centres the donor and does not.
   - **A logo was a choice of its own,** made on 2026-12-11: step 11. Each look works with one or without.
9. **Done 2026-12-11, both passed: the two looks.** A teammate in the same charity sees the gift, and a member of another charity does not. Walked with the first test account on a simulator; it was deactivated in the card-17 sandbox for the second look and reactivated after, so both test accounts are again in both sandboxes. See walk C under "The walks of 2026-12-11".
10. **Review a receipt before it is sent, and edit parts of it.** Asked for by the owner on 2026-12-10, and the way to build it agreed the same day: a review step between the form and the send that shows the real PDF and the email. Three pull requests:
    - **The function's preview: merged as pull request 185, and deployed 2026-12-10** (see step 8's deploy). `send-receipt` asked with `{ preview: { ...the gift's fields } }` answers with the PDF and the email a save would send, and writes nothing: no gift, no number, no file, no email, no line in History. The number on a preview reads "(given when sent)", because it is made from the minute the gift is saved. A copy of the function from before this refuses a preview with `missing-fields` and saves nothing, so the site and the function can be deployed in either order. Nothing on the site asks for a preview yet.
    - **The review step on the site: merged as pull request 186, and seen live 2026-12-10.** Before the functions were deployed, "Review receipt" on the live form said the receipt cannot be shown and offered the old send button, and nothing was written. After the deploy, on "Test sponsor, card 17" in the sandbox charity, it showed the PDF inside the form, the email's to, from, reply-to and subject, and "Back" returned to the form with the amount still typed. The form was then cancelled: the sponsor's gifts, History and email log were read before and after and had not changed. The review's send button was then used for the $7 test receipt in step 8: the form closed, and the gift, its PDF link and its History line showed at once. In `src/routes/contact/DonationModal.tsx` the form's button is "Review receipt". The review shows the PDF inside the form, a link that opens it in its own tab (the only way to see it in a browser that shows no PDF inside a page, Chrome on Android among them), and the email's to, from, reply-to, subject and message; then "Back" and the send. For a sponsor whose person has no email it says the receipt will wait, with "Save gift". When the function answers `missing-fields` to a preview, the form says the receipt cannot be shown and sends as it did before. Seen running on this Mac in a throwaway page that mounted the form alone with the function's answers canned from a real preview: the review, the send, "Back", no email, an older function, a refusal, and a send that fails and is tried again without a second gift. Not seen on the live site, and not on a phone.
    - **The edit boxes: merged as pull request 196 on 2026-12-11, deployed, the migration run, and seen on the live site.** On the review, "Edit this receipt" opens five boxes, for this gift's receipt only: the donor's name and address as printed, who the email goes to, its subject, and a note above its message. "Show my changes" redraws the real receipt and email, and the send button is off until what is typed is what is shown. The edits are kept on the gift in a new column, `donations.receipt_overrides`, so a later edit or resend prints the same words; they never change the sponsor's record. A sponsor whose person has no email can have one receipt sent to an address typed there. The email's own message is not rewritten, only added to. Amount, date and method are changed in the form, by "Back", and the edits are still there on the next review. The charity's own lines stay under Settings. A card gift through Stripe goes as it does now, and keeps a gift's edits. **The migration** is `supabase/migrations/20261211090000_donation_receipt_overrides.sql`: one empty column with a check that it holds an object, tried twice on a throwaway Postgres 15 with every older column of every row unchanged. It ran in the SQL editor on 2026-12-11 at 06:15 UTC, on the owner's yes, and was read back. **Any order is safe:** the function names the column only for a save that carries edits and tells the app whether the column is there, and the app shows the boxes only then; a function from before edits shows the review with no boxes. **Checked:** the replay passes 41 of 41, the seven new checks fail against the function as deployed, and a receipt with no edits is byte for byte the deployed one. The form was run on this Mac against the function's real code and a stand-in database: edits shown and sent, a refused address, Back and a second review, no email, and a database with no column. **Seen on the live site 2026-12-11,** on a computer and, without the boxes open, on a phone: walks A, B and C above. A receipt going to an address typed under "Send to" was seen the same day, to the mail service's own test address, after it refused example.com. **To know:** "Send to" changes where the email goes, and the PDF still prints the email address on the donor's record.

      **Deployed 2026-12-11 at 03:21 UTC, on the owner's yes for that run,** from an exact copy of `main` at `a260508`: `send-receipt` from version 18 to 19, and `stripe-webhook` from 17 to 18. Both were downloaded back, and every file of each is `main`'s, byte for byte. Asked with no sign-in, the first answers 401 and the second `stripe-not-configured`. The migration was run at 06:15 UTC the same day, and the walks followed.

11. **A charity's logo on the receipt. Asked on 2026-12-11, the owner chose "Build the logo". Built and merged the same day as three pull requests, its two functions deployed and its migration run and read back. Not yet looked at on the live site.**
    - **What a receipt looks like.** With a logo: the logo at the head of the first page, centred above the charity's name, inside a box 200 points wide and 60 high (about 2.8 by 0.83 inches), in its own shape. The lines from the name down to the disclaimer move down by the logo's height and a gap, 47 points at most; the signatory stays at the foot of the page. With no logo: the file sent before there were logos, byte for byte.
    - **The migration: merged as pull request 330, and run 2026-12-11.** `supabase/migrations/20261211213000_receipt_logo.sql` adds one empty column, `charities.receipt_logo_path`, with a check that the path is under the charity's own id; a private bucket, `receipt-logos`, that takes only JPEGs of up to 512 KB; and three rules on its files: a member of the charity reads, an admin of it adds and removes, and nobody changes a file in place. It drops nothing, and has no `drop` in it at all, so the SQL editor has nothing to ask about. Tried twice on a throwaway Postgres 15 with stand-ins for the storage schema: the second run made nothing new, every older column of every row was unchanged, and the rules were tried as an admin, a rep, an admin of another charity and someone not signed in. The query to read it back with is at the foot of the file and should answer seven rows: one column, one check, one bucket, three rules, and 0 charities with a logo.
    - **The drawing: merged as pull request 332, and deployed 2026-12-11.** `_shared/receipt.ts` reads the logo from the charity's own folder with the caller's own sign-in, and `_shared/pdf.ts` puts it in the PDF. The file is a JPEG, because a PDF holds a JPEG's own bytes with nothing to unpack, so the page is still drawn by hand with no library. It is checked where it is read: a whole JPEG of ordinary make, no more than 512 KB and 2,000 dots each way.
    - **A logo never holds a receipt up.** The receipt goes as it would with none when the charity has no logo, the database has no such column, the file is gone, empty, a PNG, a JPEG cut short, a four-colour JPEG, too large, in another charity's folder, or when storage refuses, fails or has not answered in four seconds.
    - **The upload box: merged as pull request 333.** Under Settings on the charity's admin page, below Save: "Logo on receipts", with "Choose a picture", or the logo on white with "Replace logo" and "Remove logo". An admin picks a PNG or a JPEG of up to 10 MB; the browser turns it into one JPEG of at most 800 by 240 dots, on white, and uploads that. A new logo is a new file: the charity's row is pointed at it, then the old file is removed. Remove asks first. Both save at once, without the form's Save. The box is drawn only once the column exists. The admin page is closed to a rep, so a rep sees no box; the bucket's rules say the same on the server.
    - **What it owed, now done, in this order:** a deploy of `send-receipt` and `stripe-webhook` from an exact copy of `main`, then the migration. In that order the box appeared only once a receipt could carry what is uploaded. The other order was safe too: the functions read the whole charity row and run the same before and after the migration.
    - **Deployed 2026-12-11, by the main session on the owner's standing yes for the run,** from an exact copy of `main` at `55dd43f`: `send-receipt` from version 22 to 23 at 22:13:55 UTC, and `stripe-webhook` from 21 to 22 at 22:13:58 UTC. Both were downloaded again, and all eight files match `main`. Asked with no sign-in, `send-receipt` answers 401; asked with the site's public key and no sign-in, it answers its own 400, `missing-fields`, so it starts. `stripe-webhook` answers 500, `stripe-not-configured`, to a request with no signature. That is as it was before this step, and expected: its own file is unchanged here, the project has no Stripe secret set, and the function says so before it reads anything. Step 10's deploy on the same day read the same answer.
    - **The migration ran 2026-12-11 at about 22:16 UTC, by the main session on the owner's standing yes for the run,** in the SQL editor. The editor's text was the file at `55dd43f`, its SHA-256 matched before Run, and the editor answered "Success. No rows returned". Read back with the query at the foot of the file, which gave its seven rows: the column, `receipt_logo_path text, nullable YES, default none`; the check, `charities_receipt_logo_path_own_folder`; the bucket, `receipt-logos, public false, limit 524288, kinds image/jpeg`; the three rules, one each for SELECT, INSERT and DELETE, each to `authenticated`; and 0 charities with a logo.
    - **Checked.** `node scripts/receipt-replay.mjs` passes 46 of 46; five checks are new. They make receipts with and without a made-up logo and compare them: every line (the charity's details, the donor, the amount, the days, the method, the disclaimer, the tax-exempt line, the signatory) is word for word the same, in the same face, size and place across, and the picture in the file is the logo's own bytes. The eleven receipts the replay wrote before the change and after it are the same files. Receipts with the logo were drawn and looked at in Ghostscript, Poppler and macOS's own reader, with a progressive and a grey JPEG as well. The box was run on this Mac against `scripts/standin-backend.mjs`, which now has a bucket held in memory that follows the real one's rules (`/standin?role=admin&logo=1`): choosing, replacing, four refusals, an upload the bucket turns away, Remove with Cancel and with Remove, 375 wide, a rep, and an admin before the migration. The JPEG the browser made was given to the receipt's own drawing code and drawn.
    - **Not checked:** the live bucket's rules with a real file, Safari, and an iPhone. The browser used was Chromium. The function was not run in Deno before the deploy (it is not installed on this Mac); it now starts on the project, and no receipt has been made by it yet.
    - **The looks for the walkers,** none made yet, all in a sandbox charity, with a made-up picture only: `scripts/receipt-replay/made-up-logo.jpg`, or the PNG that `node scripts/receipt-replay/make-logo.mjs out.png` draws. No real organization's mark.
      1. **The box.** As an admin, on the sandbox charity's admin page, open Settings: under Save, "Logo on receipts" reads "None." with "Choose a picture". Before the migration is run it is not there at all.
      2. **Upload.** Choose the made-up picture. The box shows it on white, with "Replace logo" and "Remove logo", and still does after a fresh load. A name typed in the form and not saved is still typed.
      3. **A test receipt.** On "Test sponsor, card 17, no email", "Send receipt" and "Review receipt": the PDF in the form carries the logo above the charity's name, and reads otherwise as before. The review sends nothing. A send, if one is wanted, goes as walk B's did: the mail service refuses an example.com address, so it is its own test address, on the owner's word.
      4. **The PDF on an iPhone.** Open a receipt's PDF in Safari on the simulator: the logo is drawn, sharp and centred, inside the border.
      5. **Replace.** Choose another made-up picture: the box shows the new one, and the next review prints the new one.
      6. **Remove.** "Remove logo" asks "Remove the logo? Receipts made from now on print without it."; Cancel changes nothing; Remove leaves "None.", and the next review prints no logo.
      7. **A non-admin.** As the first test account, a rep in the sandbox: Admin says "You do not have admin access to any charity.", with no Settings and no box. A review of a receipt by that rep still carries the logo, since a member may read it.
      8. **A refusal.** Choose a GIF, or a file over 10 MB: the box says why, in words, and nothing changes.
      9. **The box on an iPhone, if a test account is made an admin of the sandbox for it and put back:** the box at a phone's width, a picture chosen from Files or Photos, and the receipt it then prints. This is the one look at what Safari makes of the picture.
    - **To know.** Receipts already sent keep the look they had: a stored PDF is not redrawn. A logo left on a sandbox charity stays until it is removed there. If removing an old file fails after a new one is saved, the old file is left in the bucket, unused.

**On the live site,** all in the sandbox charity (the one the browser pane remembers; `is_sandbox` is true on it), all test data, kept on the owner's word for step 9 and to be deleted through the app only on the owner's word. Find the sponsors by searching for their names.

- **"Test sponsor, card 17":** one made-up person with the owner's own address, and two gifts: the first, $30, edited in the first walk, and the $7 gift of step 8, #2612101957, with its PDF and one line in History. Three receipt emails have gone to the owner from it in all. Any further receipt from it goes to the owner: ask before each send. A walk's send goes on "Test sponsor, card 17, no email" instead, to an address typed under "Send to": that sponsor's person has no address, so a box left empty sends nothing. Not an example.com address: the mail service refuses those.
- **"Test sponsor, card 17, no email":** three gifts ($5, $30 and $1) whose receipts have not been sent, and two lines in its History. The $1 gift was given a new number twice on 2026-12-11: #2612110018 by walk B's refused send, then #2612110043 when its receipt went to `delivered@resend.dev`, which it now holds as its "Send to". It reads "edited" and has its PDF. History has three lines.
- **The sandbox charity's Settings** hold step 7's four made-up values: "(555) 010-0100", "sandbox.example", "giving@sandbox.example", and the tax-exempt line that starts "Sandbox test line".
- **The first test account** was deactivated in this sandbox for a minute on 2026-12-11 and reactivated: it is a Rep in both sandboxes, as before. Each change left an audit row.
- **Outside the sandbox charity** this card wrote no rows. Its migrations changed the live schema, as recorded above, and the SQL editor kept step 7's as a private saved query on the owner's dashboard.

**Ways of working that held up:**

- **Before running a migration, read the live definition of what it replaces.** The edit-stamp file as first written would have dropped a pinned `search_path`, because `create or replace function` drops settings it does not repeat.
- **Try a migration first on a throwaway Postgres:** `initdb` into a temporary folder and start it on a socket. Load just the tables and functions it touches, cut from `supabase/migrations/20260522000000_init.sql` and any later file that changed them, with `auth.uid()` stubbed from a setting. Then run the file twice and check rows before and after.
- **Deploy a function from `main` exactly:** `git archive origin/main` into an empty temporary folder, then `supabase functions deploy <name> --project-ref <ref> --use-api` from there. `--use-api` bundles on Supabase's side, so Docker is not needed and the Mac does little work. The project ref is in the script the live site serves, and in `supabase projects list`; it is not written in this repo. To read a deploy back, run `supabase functions download <name> --project-ref <ref> --use-api` from another empty folder, then `cmp` each file it writes against `git show origin/main:<path>`.
- **The browser pane blocks a window the page opens from a session's click.** On the PDF link, the page now falls back to opening the PDF in the same tab, so the PDF still shows.
- **To see a form run with nothing live:** mount it alone in a throwaway page in the repo, with `window.fetch` patched before the component is imported, and serve the function's real code from a throwaway Node script built on the stand-in database in `scripts/receipt-replay.mjs`. Delete both afterwards; neither is committed.
- **`gh pr merge` can answer with a 504 and still merge.** Read the pull request's state before trying again.
- **A new build of the site needs a fresh address in the browser pane,** such as `?fresh=2` before the `#`.
- **The mail service refuses an example.com address** with a 422, before it tries to send: "Invalid `to` field. Please use our testing email address instead of domains like `example.com`." A test send that must reach nobody goes to one of its own test addresses, such as `delivered@resend.dev`, on the owner's word.
- **The SQL editor's text can be set and checked without typing.** In the pane, `window.monaco.editor.getModels()[0].setValue(<the file>)` puts the whole file in, and a SHA-256 of `getValue()` against `git show origin/main:<path> | shasum -a 256` proves it is the file, byte for byte, before Run.
- **A preview's PDF can be read in the pane:** fetch the `blob:` address of the review's first frame and read the strings drawn with `Tj`.
- **The pane's PDF viewer gives no text.** To read a stored receipt, fetch its signed address from the tab that shows it and read the strings drawn with `Tj`.

## The ask

There is no ask in the owner's own words for this piece. A session reviewing the live backend on 2026-12-09 found that nothing had ever run. On 2026-12-10 the owner asked for cards for what was still open and said: "Write the cards and then open sessions to do them".

## What exists today

- **Recording a gift** is `src/routes/contact/DonationModal.tsx`, opened from a sponsor's Contact page. "Save & send receipt" writes a row in `donations`, gives it a receipt number, and emails the donor a PDF. Editing a gift gives it a new number and sends again.
- **The receipt** is made by `supabase/functions/send-receipt`, with `_shared/receipt.ts` and `_shared/pdf.ts`. The PDF is kept in storage, and `src/routes/contact/DonationsSection.tsx` opens it from the sponsor's page.
- **What the receipt prints comes from the charity's row:** its name, EIN and address, "Receipt signatory", "Receipt disclaimer", and the sender name and address. They are set under Settings on the charity's admin page.
- **Other ways to give** have their own emails: `send-payment-instructions` (check, ACH, wire) and `send-card-instructions`, with the card path going through `stripe-connect` and `stripe-webhook`.
- **Never run for real.** On 2026-12-10: no row in `donations`, none in `stripe_events`, no charity with a Stripe account, no device subscribed to push.

Known before starting, from `to-dos/README.md`:

- **Every charity sends from the default sender.** The first charity's own address was cleared on 2026-12-07 because its domain is not verified at the mail service. Typed back before that, every email from the charity fails, receipts included.
- **The first charity's "Receipt signatory" and "Receipt disclaimer" still hold test wording**, and its sender name is a first name. They are the owner's to set before a real receipt goes out.
- **When a send fails, the app says only "Edge Function returned a non-2xx status code".** The reason is in the function's answer.

## The plan

One walk, and a pull request only for what it finds.

1. **Read the path** from the modal to the PDF, and write down what each line of the receipt reads from. Done on 2026-12-10: "The path, as read" below.
2. **Render a receipt on this Mac**, with made-up records and nothing live: bundle `_shared/receipt.ts` and `_shared/pdf.ts` the way `scripts/phone-replay.mjs` runs the phone functions, and open the PDF. Done on 2026-12-10: `scripts/receipt-replay.mjs`, in pull request 124.
3. **The live walk, in a sandbox charity** (card #12 has the two), with the owner signed in. Run on 2026-12-10, all but the last line: "The live walk" below.
   - a made-up sponsor with one person whose email is an address the owner holds;
   - one gift by check, a small round amount, dated today, "Save & send receipt";
   - the email arrives, the PDF opens, and every line is read: charity name, EIN, address, donor, amount, date, receipt number, signatory, disclaimer. Check too whether it says anything about goods or services given in return: a quick search of `_shared/receipt.ts` found no such sentence apart from the charity's own disclaimer, and whether one is needed is a question for the owner;
   - the gift shows under Donations on the sponsor's page with its number, and its PDF opens from there;
   - edit the amount: a new number and a second email, and note which PDF the sponsor's page then opens;
   - a teammate in the same charity sees the gift; a member of another charity does not.
4. **Write down what is wrong** in this card, fix what is the code's, and list for the owner what is theirs: the receipt wording on each real charity. Done, below.

Not in this walk, unless the owner says so:

- **A card gift through Stripe.** No charity has connected an account, and connecting one is the owner's. It is a second walk.
- **A real gift in a real charity.**

## The path, as read

Read on 2026-12-10, from the form to the PDF. What is said here of the code is true since pull request 168, which is merged and deployed.

**Saving.** "Save & send receipt" in `DonationModal.tsx` sends the amount, method, date, reference and notes to the function `send-receipt`. The function checks the caller is a member of the charity, then `issueReceipt` in `_shared/receipt.ts` does the rest in this order, as the signed-in person and under the database's own rules:

1. reads the charity, the sponsor and the sponsor's primary person. No primary person with an email: since step 5 of "Pick up here" the gift is still saved (steps 2 and 3 here), and the function stops there and answers that the receipt waits;
2. asks the database for a receipt number;
3. writes the row in `donations`, or changes it when it is an edit;
4. makes the PDF and stores it in the private bucket `receipts` at `<charity id>/<donation id>.pdf`;
5. emails the PDF through the mail service;
6. writes a row in `email_log`, and stamps the gift with where its PDF is and when it was sent. Since step 6 of "Pick up here" it also writes one line in the sponsor's History;
7. for a new gift, pushes "New donation" to teammates who asked for it. No device is subscribed, so this has never run.

**What each line of the PDF reads from.** One page, in Times, centred inside a ruled border, top to bottom. (This is the look built in step 8 of "Pick up here". Until that is deployed a live receipt is the older one: the same facts as plain `Label: value` lines in Helvetica.)

| Line | Reads from |
|---|---|
| The charity's name, large and bold | `charities.name` |
| Its address, one line | `charities.address_line1`, `address_line2`, `city`, `state`, `postal_code`. Settings on the charity's admin page has no box for the second line |
| Its phone, website and `EIN ...`, one line | `charities.phone`, `charities.website` and `charities.ein`, as typed, with a dot between them. Each is left out when empty, and the line with them when all three are |
| `OFFICIAL DONATION RECEIPT` | Fixed wording in `_shared/pdf.ts` |
| `No. ...` | `donations.receipt_number`: `YYMMDDHHMM` on the charity's own clock (`charities.default_tz`) at the minute the gift was saved, not the day it was received |
| `This replaces receipt #...` | Only on an edited receipt whose donor was sent one before: the number the gift's row held before the edit. See step 4 of "Pick up here" |
| `Received with thanks from`, then a name in bold | `customers.display_name`, the sponsor. The primary person's name is used only when the sponsor has none |
| The donor's address | The sponsor's `address_line1`, `address_line2`, `city`, `state`, `postal_code` |
| The donor's email | The primary person's email, which is also where the receipt is sent |
| `the sum of`, then `$250.00`, the largest thing on the page | `donations.amount_cents`, in US dollars |
| `DATE RECEIVED`, the first of three columns | `donations.received_date`, the date typed in the form, printed as "December 10, 2026" |
| `DATE ISSUED` | Not stored: the day the receipt is made, on the charity's own clock (`charities.default_tz`) |
| `METHOD` | `donations.method` in the form's own words (Check, Cash, Card, ACH / wire, Stock, Other), then the reference when one was typed: "no. 1042" for a check, ", reference 88-A" for anything else. A long one breaks inside its own column |
| The disclaimer | `charities.receipt_disclaimer`, whatever it says, each paragraph typed kept apart. The column starts out as "No goods or services were provided in exchange for this contribution." |
| The tax-exempt line | `charities.receipt_tax_exempt_line`, the charity's own sentence. Since step 7 of "Pick up here"; left out when it is empty |
| A rule, the signatory, then `Acknowledged for` the charity | `charities.receipt_signatory_name`. All three are left out when it is empty |

Wording too long for the page runs on to a second one, with its own border, and the signatory closes it.

Not on the PDF: the form's Notes, and who recorded the gift.

**What the email reads from.** From: the charity's "Resend from name", or its name when that is empty, at its "Resend from email", or the default sender when that is empty. To: the primary person. Reply-to: the charity's "Reply-to for receipts" box since step 7 of "Pick up here"; when it is empty no reply-to is set, so a donor's reply goes to the sender's address. The subject and body come from the charity's Cash tab under Donation instructions when one is written there, whatever the gift's method; otherwise the subject is "Donation receipt #N from the charity" and the body is a thank-you, the number, the amount and the disclaimer. The CharityTooling footer with the 95% promise is always added. The PDF is attached as `receipt-N.pdf`.

**The receipt number, and two gifts in one minute.** The second gift saved in the same minute for one charity gets `2612101005-2`, the third `-3`. The database also refuses a number used twice in one charity. Two people saving at the very same moment could both be handed the same number, because it is handed out in one request and the row is written in the next; the later save was then refused with the database's error. It now asks for the next number and goes through. One gap is left: a gift saved and then edited inside the same minute gives its first number up, and another gift saved in that minute can be handed it, so two donors hold a PDF with one number. Closing it needs the numbers to come from a counter the database keeps, which is a migration.

**What an edit does to the old PDF.** An edit keeps the gift's row, gives it a new number, writes the new PDF over the old one at the same place in storage, and emails the new one. Afterwards the first PDF exists only in the donor's first email, and its number is on no gift: only the audit log still has it. Since step 4 of "Pick up here", the second PDF and its email say which receipt they replace. The sponsor's page shows the gift once, with the new number and "edited", and its PDF link opens the new one.

**Goods or services.** The PDF says nothing about goods or services given in return except through the charity's own disclaimer. A charity that has rewritten its disclaimer prints its own words and no such sentence, and one that has emptied the box prints nothing there at all: the fixed sentence is used only when the column was never set. Whether a receipt must always carry such a sentence, apart from the disclaimer, is the owner's to say.

**Who can see a gift.** By the database's rules as written in the migrations, every member of the charity, rep or admin, can read, edit and delete every gift of that charity and open its PDF; a member of another charity can do none of it. The live walk checks this on the real thing.

## The live walk

Run on 2026-12-10 in the session's browser pane, with the owner signed in as a super admin, in one of the two sandbox charities. `send-receipt` was the version deployed that day.

What the sandbox charity had under Settings before the gift: a name, an EIN and an address, the disclaimer the column starts with, and no signatory, no sender name and no sender address of its own.

1. **A made-up sponsor,** "Test sponsor, card 17", with one made-up person and no email. A $25 gift by check was refused with "The primary person on this sponsor has no email address, so there is nowhere to send the receipt. Add one, then record the gift." After a reload the sponsor showed $0 and no Donations.
2. **The address the owner named was put on the person,** and a made-up street address on the sponsor.
3. **One gift: $25, by check, reference 1042, dated that day.** "Save & send receipt" closed the form with no error. The sponsor's page showed "Giving to date $25" and, under Donations, the amount, the date, "check", and a receipt number made from the minute it was saved, on the charity's own clock.
4. **The stored PDF, read on every line:** the charity's name; its address as "street, city, TX ZIP"; `EIN:`; `Official Donation Receipt`; `Receipt #` with the number the page showed; `Date received: 2026-12-10`; `Donor`; the sponsor's name; the sponsor's address; `Email:` with the person's address; `Amount: $25.00`; `Method: check (1042)`; the disclaimer. No "Acknowledged by" line, because the charity has no signatory. It was also opened at full size, and a strict PDF reader took it without complaint.
5. **The edit: $25 to $30.** Still one gift. A new number, one minute later than the first. "Giving to date $30". The PDF link opened the new PDF, with the new number and `Amount: $30.00`, at the same place in storage: the first PDF is no longer there.
6. **With no sign-in,** asked of the live API with the site's public key: the list of gifts is empty, the email log is empty, and the PDF's address answers "not found".

**The two emails arrived.** The owner said so on 2026-12-10: both receipt emails are in the inbox and each PDF opens and reads right.

Not run:

- **A teammate in the same charity sees the gift; a member of another charity does not.** Both need a test account signed in on a second device, and the pane is one browser with one sign-in. The second look also needs a test account that is in one sandbox charity and not the other; today both test accounts are in both. What was seen: the owner, a super admin and not a member, sees the gift and opens its PDF; and nobody without a sign-in sees either.
- **The PDF link on a phone.** See the pop-up fault below.

The test sponsor and its one gift are still in the sandbox charity, and the owner said on 2026-12-10 to keep them for the two looks still to come. They are deleted through the app only on the owner's word.

What the walk found, fixed in pull request 134, which is merged and live:

- **A gift read "edited" the moment it was saved.** The database stamped "edited" on every change to a gift, and saving one ends with a change of its own, when the function writes where the PDF is and when it went. The migration `20261210170000_donation_edit_stamp.sql` stamps only when the gift itself changes: its amount, currency, method, date, reference, notes or receipt number.
  - **It was run on 2026-12-10, on the owner's word ("do the migration"),** as the file stands on `main`, whole, as raw SQL through the Supabase connector, which does what the SQL editor does and leaves the project's migration list alone.
  - **Reading the live function first found a fault in the file.** The function has its `search_path` pinned by `20260523000000_advisor_fixes.sql`, and `create or replace` drops such a setting unless it is said again. The file did not say it. Pull request 150 put it in before anything was run.
  - **Tried first on a throwaway Postgres 15 on this Mac,** starting from the function as the live database held it: the file ran clean twice; a gift that is only saved is not stamped; a real edit is stamped, with who made it; a gift stamped earlier keeps its stamp.
  - **Read back from the live database:** the function is the new one, its `search_path` is still pinned, both triggers on `donations` are on, and the one gift there kept its stamp.
  - **Not seen:** a newly saved gift on the live site not reading "edited". That takes another gift, and another email. The page's stopgap, which ignored a stamp made in a gift's first minute, is taken out again in pull request 151.
- **The PDF link opened its window after a wait,** which a browser treats as a pop-up. The session's pane blocked it, and Safari on a phone blocks the same thing. The tab is now opened inside the tap and sent to the PDF when its address is back; where even that tab is refused, the page itself goes to the PDF. Seen on the live site after the merge: the session's press, which the pane never lets open a tab, took the page to the PDF, and the browser's own viewer showed it. Not yet seen: a person's own tap opening the new tab, on a desktop or a phone.
- **Positions in the PDF were written as `636.8000000000001`.** Valid, and untidy. Two decimals now. `send-receipt` was deployed again from `main` after the merge, on the owner's word. No gift has been saved since, so no PDF with the tidy numbers has been read.

Seen, and the owner's to weigh:

- **A gift leaves no line in the sponsor's History,** and the sponsor still reads "Never contacted". An email sent from the composer is logged there; a receipt is not. The owner chose to show the gift; that is step 6 of "Pick up here".

## Found by reading and by the local render

`node scripts/receipt-replay.mjs` runs `send-receipt` as it is against a stand-in database and a stand-in mail service, records gifts the way the app does, and writes the PDFs to a folder to be opened: 15 checks. It proves the function's own logic and what the PDF says. It cannot prove the live database's rules, the storage bucket or the mail service.

Fixed in pull request 124, each one seen failing first:

- **A letter outside plain ASCII came out garbled, and broke the file's own bookkeeping.** "André’s" printed with stray marks where the accent and the apostrophe belong, and a strict PDF reader could refuse the file. An accent, a curly apostrophe or a long dash in a charity's name, a sponsor's name, a signatory or a disclaimer did it. They now print as themselves.
- **A long disclaimer ran off the right edge of the page** and was cut mid-word; a line break typed in it was swallowed. Long lines now wrap between the margins, a typed line break starts a new line, and very long wording runs on to a second page.
- **A failed email left the gift saved and the form open, and a second press recorded the gift twice.** The function now answers with which gift was saved; the form keeps it, its button becomes "Send receipt again", and the second press sends for the same gift. A gift whose receipt never went shows "receipt not sent" under Donations.
- **The form showed "Edge Function returned a non-2xx status code" for every failure.** It now shows why: no email on the primary person, the mail service's own words, a sign-in that has ended.
- **A refusal from the database reached the app as "[object Object]".**
- **An edit of a gift that was gone still made and emailed a receipt** for a row that did not change. It is refused now. So is an edit that names a gift of another charity, and a gift for another charity's sponsor: a person who is a member of both could have crossed them.
- **An edit made in the app wiped a card gift's link to its Stripe payment.**
- **"Date received" started on tomorrow's date in the evening,** because the form took today from the UTC clock. It takes it from the device now.
- **A "Resend from name" saved empty sent with no name at all.** The charity's name is used.
- **The plain email body put the charity's name and disclaimer in as HTML, unescaped.**
- **The address read "Springfield, TX, 75001"** and dropped a second address line. It reads "Springfield, TX 75001" and keeps the line.

`send-receipt` was deployed from `main` on 2026-12-10, on the owner's word, and answers from outside: a body with nothing in it gets `missing-fields`, and a request with no sign-in gets `unauthorized`. No gift has been through it yet. `stripe-webhook` shares the same code and was deployed from `main` the same evening; it has never run, and answers `stripe-not-configured` until the Stripe secrets are set.

Seen and left alone:

- **A paid card gift can be lost.** `stripe-webhook` records that it has seen an event before it does the work. If the receipt then fails, or the sponsor's primary person has no email, it answers with an error, Stripe sends the event again, and the second time it is answered "already seen": the gift is never recorded. It also dates a card gift by the UTC clock. Both belong to the Stripe walk, which is not this card's.
- **The receipt number's one gap,** above: a counter in the database, by migration.
- **A sender name with a comma in it** ("Helping Hands, Inc.") is put in the From line as typed. Whether the mail service takes that is not proved; the live walk's sandbox charity is a place to try it.
- **A stored PDF is never deleted.** Deleting a gift under Donations leaves its PDF in storage.
- **The delete question on a gift says "The audit log keeps a record".** True of the row; the receipt the donor holds is not called back.

## The owner's answers

Asked and answered on 2026-12-10. "Build" means a change is owed; none is built yet.

| Question | Answer | What it means |
|---|---|---|
| Goods or services | **Keep as now.** | A receipt prints the charity's own disclaimer, whatever it says. An emptied box prints nothing. No change. |
| No email on the primary person | **Save the gift; the receipt waits.** | Build: the gift saves and shows "receipt not sent". The receipt goes when an address is added and someone presses "Send receipt again". The refusal today is in `issueReceipt` before the row is written; it has to move after it. |
| An edited receipt | **Name the one it replaces.** | Build: the new PDF and its email carry "This replaces receipt #…". The old number is in hand when the edit is made. |
| Date and method | **Plain words.** | Build: "Date received: December 10, 2026" and "Method: Check no. 1042". In `_shared/pdf.ts`, and in the email's fallback body. |
| A gift in the sponsor's History | **Show the gift.** | Build: a line such as "Gift of $30 by check, receipt #… sent" in History. "Never contacted" stays as it is: a gift does not count as contact. |
| "Other" and "Stock" | **Leave as now.** | The receipt prints the dollar amount entered. No change. |
| Lines a receipt does not print | **Add all three:** the day it was issued, the charity's phone and website, and its tax-exempt status. | Build: phone, website and the tax-exempt line need new boxes under the charity's Settings, so one migration (the owner's OK, as always). The day issued needs none. |
| A reply-to for each charity | **Yes, a box under Settings.** | Build: one more column in the same migration; replies to a receipt go there when it is set. |

Asked and answered on 2026-12-11:

| Question | Answer | What it means |
|---|---|---|
| Did the $7 test receipt arrive? | **"Yes, it arrived".** | Nothing to build. |
| A logo on the receipt PDF | **"Build the logo".** It replaces an earlier pick of no logo. | Built the same day: step 11. The two functions are deployed and the migration is run. Owed: the walkers' looks. |
| The sandbox charity's test gifts | **They stay for now.** | Nothing is deleted. |

### The look of the PDF

**Asked for by the owner on 2026-12-10: make the receipt look dramatically better when it arrives.** It was plain lines of Helvetica, top to bottom: no rules or boxes, the gift's details as loose `Label: value` lines, and nothing at the foot of the page.

**Chosen by the owner on 2026-12-10, from [three mock-ups](first-donation-and-receipt/mock-up.html): look C, Classic.** Centred, in Times, inside a ruled border, like a certificate. It is built in `_shared/pdf.ts`; "What each line of the PDF reads from" above is its lines.

How it is made, for whoever changes it next:

- **Still drawn by hand, with no PDF library.** Times, Times Bold and Times Italic are built into every PDF reader, so nothing is embedded and the file stays about 3 KB. Rules and the border are plain drawing commands in the page.
- **Centring needs each letter's width,** so `pdf.ts` carries the three fonts' width tables. They were read out of Ghostscript's copies of the fonts, whose Helvetica widths matched Adobe's number for number. The replay carries the same tables and checks that every line is centred and inside the border.
- **Readers draw Times differently.** Ghostscript, Poppler and macOS's own reader each use their own stand-in font. The page was read in all three; the letters' shapes differ a little and the layout holds.
- **The donor is centred, so the page does not fit a window envelope.** Looks A and B did. The owner chose C knowing this.
- **`node scripts/receipt-replay.mjs` reads the PDF's text line by line** and writes eight receipts to open, one of them two pages long.

**The logo, settled 2026-12-11: the owner chose to build it.** Step 11 is what was built. For whoever changes it next:

- **The logo is a JPEG, kept whole in the file.** A PDF reader unpacks a JPEG itself, so `pdf.ts` only reads its size from its header (`readLogo`) and writes its bytes in as the last object, so every other object keeps its number. A PNG would have to be unpacked and packed again, which needs a library or a good deal more code.
- **A file with a logo is no longer plain text.** Its second line says so, and it is turned into bytes one character to the byte. A file with no logo goes the old way and is the old file.
- **The box and the place are three numbers** at the head of the logo's part of `pdf.ts`: 200 points wide, 60 high, its top edge at 738. The app's side of it is `src/lib/logoImage.ts`, which makes the picture at most 800 by 240 dots: four to the point.
- **A picture is never drawn larger than one dot to the point,** so a small one prints small and sharp instead of large and blurred.

Still each charity's own, under Settings on its admin page, not asked here:

- **"Receipt signatory" and "Receipt disclaimer" on each real charity.** The first charity's still hold test wording, and its "Resend from name" is a first name. A receipt prints them exactly as typed.
- **The sender.** Every charity sends from the default sender. A charity's own address goes back in only after its domain is verified at the mail service and the functions' key may send from it.

## How to verify

The walk is the verification. It passes when the PDF a donor would get reads right on every line, and the gift, its number and its PDF agree on the sponsor's page.

Before the walk, and after any change to `_shared/receipt.ts`, `_shared/pdf.ts` or `send-receipt`: `node scripts/receipt-replay.mjs`, then open the PDFs it names. Three of them carry the made-up logo.

Gotchas:

- **A receipt email is a real email.** It goes only to an address the owner named in chat for this walk. The address never goes in this repo.
- **The made-up sponsor and its gift stay in the sandbox charity.** If they are deleted afterwards, it is through the app on the owner's word, as `to-dos/README.md` says.
- **Every session's browser pane shares one sign-in and one remembered charity.** Read the top bar right before any write.
- **A receipt number is made from the time**, as `YYMMDDHHMM`. Two gifts saved in the same minute for one charity is worth one look: the second should end in `-2`.
- **Which charity is a sandbox is not marked in the app.** A test account can belong only to sandbox charities, so the charities named beside a test account under Admin, Test sign-ins, are sandboxes. Ask the owner when in doubt.
- **A sandbox charity may have no signatory, disclaimer, EIN or address saved.** The receipt then leaves those lines out; that is the charity's settings, not a fault. Read them under Settings on its admin page before the gift, and say in the write-up what was there.
