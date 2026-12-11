---
name: "The first donation and receipt, end to end: record a gift, and read the receipt a donor would get"
number: 17
group: gated
status: found 2026-12-09 by a review of the live backend · asked for as a card 2026-12-10 by the owner · the path read, a receipt rendered on this Mac, the faults fixed (pull request 124) and `send-receipt` deployed, all the same day · the first gift recorded and edited on the live site the same day, in a sandbox charity, and its PDF read line by line · three more faults the walk found are fixed in pull request 134, merged, with `send-receipt` deployed again · the migration `20261210170000_donation_edit_stamp.sql` run and read back the same day, on the owner's word · the owner confirmed both receipt emails arrived and their PDFs open, and answered the receipt questions, the same day · not run - what a teammate and a member of another charity see · the owner's answers, listed under "The owner's answers": date and method built and deployed (pull request 165), the day issued and "This replaces receipt" built and deployed (pull requests 167 and 168), a gift with no email saving while its receipt waits built, deployed and seen live (pull request 172), a gift's line in History built, deployed and seen live (pull request 174), the charity's phone, website, tax-exempt line and reply-to built, merged, migrated and deployed (pull request 178) · asked for by the owner the same day: a dramatically better-looking receipt PDF, built in the look the owner chose (C, Classic), merged and deployed (pull request 182), and one receipt in it sent to the owner and read back · asked for by the owner the same day: a review of the receipt before it is sent, built, merged and deployed (pull requests 185 and 186), and its edit boxes built and merged as pull request 196 on 2026-12-11, with both receipt functions deployed from `main` the same day and its migration not yet run · the second session stopped on 2026-12-10 at the hub's word · a third, on 2026-12-11, deployed the functions and wrote the walks
summary: >
  Donations and receipts were built in the first phases and had never carried a gift. On
  2026-12-10 the path was read and written down below, `node scripts/receipt-replay.mjs` rendered
  a receipt from made-up records, the faults that found were fixed, and one made-up gift was
  recorded and then edited in a sandbox charity on the live site: two receipt emails sent to an
  address the owner named, and the stored PDF read on every line. The owner confirmed both
  emails arrived and their PDFs open, and answered the receipt questions. Those answers are
  built and live, with a new look for the PDF and a review of the receipt before it is sent.
  Left: the review's edit boxes (merged as pull request 196 and deployed, its migration not
  run, not seen live), a logo if the owner wants one, and the look as a teammate and as a
  member of another charity.
next: Start at "Pick up here", under "Next, in order": pull request 196's migration, then the walks written there (the edit boxes, one send to an example.com address, and step 9's two looks).
size: S
blocker: The edit boxes show only once pull request 196's migration is run. The two looks need a test account signed in from a simulator, and a yes to deactivate it in one sandbox charity and reactivate it after.
---

# The first donation and receipt (#17)

## Pick up here

Where card #17 stood on 2026-12-11 at 03:25 UTC. Every step marked merged below is on `main` and live, and every step marked deployed runs on the project. Every pull request of this card is merged; the last, 196, merged at 02:23 UTC and its Pages deploy succeeded. A session on another computer needs only this repo and the owner.

**Next, in order.** Each needs the owner, so ask first:

1. **Ask whether the $7 test receipt arrived** (#2612101957, step 8), how it reads in a mail program, and whether its reply-to shows the sandbox charity's made-up "giving@sandbox.example", which nobody reads.
2. **Done 2026-12-11: pull request 196, the review's edit boxes (step 10),** merged at 02:23 UTC.
3. **Its migration,** `supabase/migrations/20261211090000_donation_receipt_overrides.sql`, in the Supabase SQL editor on the owner's yes; then read the new column back. It was not run at 03:20 UTC: `donations.receipt_overrides` did not exist. Until it runs, every receipt goes as before and the review shows no edit boxes.
4. **Done 2026-12-11: `send-receipt` and `stripe-webhook` deployed** from an exact copy of `main` at `a260508`, at 03:21 UTC: `send-receipt` from version 18 to 19, `stripe-webhook` from 17 to 18. See step 10.
5. **A look on the live site, once the migration is in (walk A),** in the sandbox charity, on "Test sponsor, card 17". Before: count its gifts under Donations (two) and read History's top line.
   - "Record a donation", amount 3, by check.
   - "Review receipt": the PDF, the open-in-its-own-tab link, and the email's to, from, reply-to, subject and message.
   - "Edit this receipt": five boxes. Change "Donor's name, as printed" to `Walk Test Name`. The send button greys out and "Show my changes" appears.
   - "Show my changes": the PDF is redrawn with that name, and the send button comes back.
   - **Do not send:** this sponsor's person carries the owner's own address. Press "Back"; the amount is still there. "Review receipt" again, and note whether the typed name is still in its box. Then "Back" and Cancel.
   - After: still two gifts, and History unchanged.
6. **One send, to an example.com address (walk B),** on "Test sponsor, card 17, no email". Its person has no address, so a box left empty sends nothing.
   - On the $1 gift, "Send receipt", then "Review receipt": it says the receipt will wait, with "Save gift". Do not press it.
   - "Edit this receipt". Type `card17-walk@example.com` under "Send to", then "Show my changes".
   - Read the email's "to" line: it must be that address. Only then press "Save & send receipt".
   - Expect: the gift gets a number and a PDF in look C, with no email printed for the donor. History gets "Receipt #… sent for the gift of $1.", with no "This replaces". The sponsor still reads "Never contacted", and its person still has no email.
   - In the database: the gift's `receipt_overrides` holds only `to_email`, and the email log has one row for that address. example.com takes no mail, so the mail service logs a bounce.
7. **Ask whether the receipt should carry a logo** (step 8). None is built.
8. **Step 9, the two looks (walk C).** The card is retired when they pass.
   - **A teammate sees the gift.** In a simulator's Safari, the sign-in screen, Test device, "Ask to sign in". In the pane, Admin, Test sign-ins, the same label, either test account, "Sign in as …" (the to-dos README, "Test accounts"). In the simulator, in the card-17 sandbox, open "Test sponsor, card 17": the $30 and $7 gifts with their numbers, and the $7 PDF opens. Press nothing else.
   - **A member of another charity does not.** On the owner's yes, in the pane: Admin, that sandbox, its members. Press "Deactivate" on the same test account; the confirm says notes and donations stay. The gifts' rule (`private.is_member_of`) counts only a membership with no `deactivated_at`, so the account is now in the other sandbox only. In the simulator, load afresh. Either the card-17 sandbox is not offered, or it shows no sponsors; note which. A search for "Test sponsor, card 17" finds nothing.
   - **Put it back:** press "Reactivate", and read back that the account is an active Rep in both sandboxes, as found.
9. **Ask whether to delete the test data** listed under "On the live site".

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
   - **No logo column.** A logo needs a storage bucket and its rules as well as a column, and the look is not chosen yet (step 8). If the chosen look has a logo, that is a second small migration.

   The replay passes 29 of 29.

   **The migration ran on 2026-12-10, on the owner's word,** in the Supabase SQL editor. The text in the editor was checked against the file on `main` line for line before Run, and the editor answered "Success. No rows returned". Read back from the live database: the table went from 65 columns to 69; the four new ones are text, empty, with no default and a comment each; all three charities' older columns are unchanged (the same fingerprint before and after); row security, the three policies and the one trigger are as they were. The editor kept the query as a private saved query on the owner's dashboard.

   **Seen on the live site the same day:** before the migration Settings showed none of the four boxes; after it, all four, each with its line of help. In the sandbox charity the four were filled with made-up values and saved: "(555) 010-0100", "sandbox.example", "giving@sandbox.example" and "Sandbox test line: this charity is a 501(c)(3) tax-exempt organization.". Read back from the database, that row holds them, no other charity has any, and no older column of any charity changed.

   **Deployed the same day, on the owner's word,** from an exact copy of `main` at `f8fd949`: `send-receipt` is at version 17 and `stripe-webhook` at 16. Both were downloaded back and every file is `main`'s. Each had gone up by one more version than this card's own deploys account for (they stood at 16 and 15 before this deploy, and this card's last deploy left them at 15 and 14), so someone else deployed both in between; from which commit is not known, and it no longer matters, since what runs now is `main`'s.

   Done in step 8: one receipt from the sandbox charity, #2612101957, read back line by line with the phone, website and tax-exempt line on it. Its email's reply-to is the owner's to confirm.
8. **The new look of the PDF: built as look C, merged as pull request 182, and deployed.** The owner chose C, Classic, on 2026-12-10. See "The look of the PDF".
   - **What was built:** `_shared/pdf.ts` draws the chosen look by hand: three built-in Times faces, a two-rule border, four rules, everything centred. The replay reads it back in 30 checks. Every PDF it writes was drawn by Ghostscript and read, page by page, and a strict reader took each without complaint; sample receipts were also read as Poppler and macOS's own reader draw them.
   - **Deployed 2026-12-10** with step 10's preview: `send-receipt` at version 18 and `stripe-webhook` at 17, from an exact copy of `main` at `78872a5`, each downloaded back and matching `main` file for file. The new look was then seen on the live site in step 10's review, with step 7's phone, website and tax-exempt line on it. **Sent for real 2026-12-10, on the owner's yes:** a $7 gift by check on "Test sponsor, card 17", receipt #2612101957, through the review's own send button. The stored PDF was read back line by line: the three Times faces, the border, the charity's phone, website and EIN on one line, the tax-exempt line, and no signatory lines because the sandbox charity has none. The database shows the gift sent with its PDF, one more row in the email log, and one History line of kind `other` with no person and no approach opened. Whether the email arrived, how it looks in a mail program, and where a reply goes are the owner's to say: the first item under "Next, in order".
   - **Not in it: a logo.** The page works without one. Still the owner's to say; see below.
   - **The mock-ups, drawn 2026-12-10:** [three looks on one page](first-donation-and-receipt/mock-up.html), each a US Letter page with made-up records. **A, Letterhead:** black and white, the charity across the top, the gift as a ruled list. **B, Banner:** one colour, a dark band with the charity and the receipt number, the amount alone in a tinted panel. **C, Classic:** centred, in Times, inside a ruled border.
   - All three carry the same lines, with the charity's phone, website and tax-exempt line from step 7, and use only what `_shared/pdf.ts` can draw by hand: the built-in Helvetica and Times fonts, straight rules, filled boxes and one image. So none of them needs a PDF library.
   - A and B put the donor where a window envelope shows them; C centres the donor and does not.
   - **A logo is a choice of its own, not yet made.** Each look works with one or without. With one: an upload box under Settings, a storage bucket with its rules, and a small migration for both.
9. **The two looks not yet taken:** a teammate in the same charity sees the gift, and a member of another charity does not. They need a test account signed in on a second device. The second also needs a test account that is in only one sandbox charity; today both test accounts are in both, and changing that needs the owner's yes.
10. **Review a receipt before it is sent, and edit parts of it.** Asked for by the owner on 2026-12-10, and the way to build it agreed the same day: a review step between the form and the send that shows the real PDF and the email. Three pull requests:
    - **The function's preview: merged as pull request 185, and deployed 2026-12-10** (see step 8's deploy). `send-receipt` asked with `{ preview: { ...the gift's fields } }` answers with the PDF and the email a save would send, and writes nothing: no gift, no number, no file, no email, no line in History. The number on a preview reads "(given when sent)", because it is made from the minute the gift is saved. A copy of the function from before this refuses a preview with `missing-fields` and saves nothing, so the site and the function can be deployed in either order. Nothing on the site asks for a preview yet.
    - **The review step on the site: merged as pull request 186, and seen live 2026-12-10.** Before the functions were deployed, "Review receipt" on the live form said the receipt cannot be shown and offered the old send button, and nothing was written. After the deploy, on "Test sponsor, card 17" in the sandbox charity, it showed the PDF inside the form, the email's to, from, reply-to and subject, and "Back" returned to the form with the amount still typed. The form was then cancelled: the sponsor's gifts, History and email log were read before and after and had not changed. The review's send button was then used for the $7 test receipt in step 8: the form closed, and the gift, its PDF link and its History line showed at once. In `src/routes/contact/DonationModal.tsx` the form's button is "Review receipt". The review shows the PDF inside the form, a link that opens it in its own tab (the only way to see it in a browser that shows no PDF inside a page, Chrome on Android among them), and the email's to, from, reply-to, subject and message; then "Back" and the send. For a sponsor whose person has no email it says the receipt will wait, with "Save gift". When the function answers `missing-fields` to a preview, the form says the receipt cannot be shown and sends as it did before. Seen running on this Mac in a throwaway page that mounted the form alone with the function's answers canned from a real preview: the review, the send, "Back", no email, an older function, a refusal, and a send that fails and is tried again without a second gift. Not seen on the live site, and not on a phone.
    - **The edit boxes: merged as pull request 196 on 2026-12-11 and deployed; the migration not run.** On the review, "Edit this receipt" opens five boxes, for this gift's receipt only: the donor's name and address as printed, who the email goes to, its subject, and a note above its message. "Show my changes" redraws the real receipt and email, and the send button is off until what is typed is what is shown. The edits are kept on the gift in a new column, `donations.receipt_overrides`, so a later edit or resend prints the same words; they never change the sponsor's record. A sponsor whose person has no email can have one receipt sent to an address typed there. The email's own message is not rewritten, only added to. Amount, date and method are changed in the form, by "Back", and the edits are still there on the next review. The charity's own lines stay under Settings. A card gift through Stripe goes as it does now, and keeps a gift's edits. **The migration** is `supabase/migrations/20261211090000_donation_receipt_overrides.sql`: one empty column with a check that it holds an object, tried twice on a throwaway Postgres 15 with every older column of every row unchanged. It runs in the SQL editor on the owner's yes. **Any order is safe:** the function names the column only for a save that carries edits and tells the app whether the column is there, and the app shows the boxes only then; a function from before edits shows the review with no boxes. **Checked:** the replay passes 41 of 41, the seven new checks fail against the function as deployed, and a receipt with no edits is byte for byte the deployed one. The form was run on this Mac against the function's real code and a stand-in database: edits shown and sent, a refused address, Back and a second review, no email, and a database with no column. **Not seen:** on the live site, or on a phone. **To know:** "Send to" changes where the email goes, and the PDF still prints the email address on the donor's record.

      **Deployed 2026-12-11 at 03:21 UTC, on the owner's yes for that run,** from an exact copy of `main` at `a260508`: `send-receipt` from version 18 to 19, and `stripe-webhook` from 17 to 18. Both were downloaded back, and every file of each is `main`'s, byte for byte. Asked with no sign-in, the first answers 401 and the second `stripe-not-configured`. At 03:20 UTC the migration was not yet run, so receipts go as before, without edit boxes, until it is. **Left:** the migration, then walks A and B under "Next, in order".

**On the live site,** all in the sandbox charity (the one the browser pane remembers; `is_sandbox` is true on it), all test data, kept on the owner's word for step 9 and to be deleted through the app only on the owner's word. Find the sponsors by searching for their names.

- **"Test sponsor, card 17":** one made-up person with the owner's own address, and two gifts: the first, $30, edited in the first walk, and the $7 gift of step 8, #2612101957, with its PDF and one line in History. Three receipt emails have gone to the owner from it in all. Any further receipt from it goes to the owner: ask before each send. A walk's send goes on "Test sponsor, card 17, no email" instead, to an example.com address typed under "Send to" (walk B): that sponsor's person has no address, so a box left empty sends nothing.
- **"Test sponsor, card 17, no email":** three gifts ($5, $30 and $1) whose receipts have not been sent, and two lines in its History.
- **The sandbox charity's Settings** hold step 7's four made-up values: "(555) 010-0100", "sandbox.example", "giving@sandbox.example", and the tax-exempt line that starts "Sandbox test line".
- **Outside the sandbox charity** this card wrote no rows. Its migrations changed the live schema, as recorded above, and the SQL editor kept step 7's as a private saved query on the owner's dashboard.

**Ways of working that held up:**

- **Before running a migration, read the live definition of what it replaces.** The edit-stamp file as first written would have dropped a pinned `search_path`, because `create or replace function` drops settings it does not repeat.
- **Try a migration first on a throwaway Postgres:** `initdb` into a temporary folder and start it on a socket. Load just the tables and functions it touches, cut from `supabase/migrations/20260522000000_init.sql` and any later file that changed them, with `auth.uid()` stubbed from a setting. Then run the file twice and check rows before and after.
- **Deploy a function from `main` exactly:** `git archive origin/main` into an empty temporary folder, then `supabase functions deploy <name> --project-ref <ref> --use-api` from there. `--use-api` bundles on Supabase's side, so Docker is not needed and the Mac does little work. The project ref is in the script the live site serves, and in `supabase projects list`; it is not written in this repo. To read a deploy back, run `supabase functions download <name> --project-ref <ref> --use-api` from another empty folder, then `cmp` each file it writes against `git show origin/main:<path>`.
- **The browser pane blocks a window the page opens from a session's click.** On the PDF link, the page now falls back to opening the PDF in the same tab, so the PDF still shows.
- **To see a form run with nothing live:** mount it alone in a throwaway page in the repo, with `window.fetch` patched before the component is imported, and serve the function's real code from a throwaway Node script built on the stand-in database in `scripts/receipt-replay.mjs`. Delete both afterwards; neither is committed.
- **`gh pr merge` can answer with a 504 and still merge.** Read the pull request's state before trying again.
- **A new build of the site needs a fresh address in the browser pane,** such as `?fresh=2` before the `#`.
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

### The look of the PDF

**Asked for by the owner on 2026-12-10: make the receipt look dramatically better when it arrives.** It was plain lines of Helvetica, top to bottom: no rules or boxes, the gift's details as loose `Label: value` lines, and nothing at the foot of the page.

**Chosen by the owner on 2026-12-10, from [three mock-ups](first-donation-and-receipt/mock-up.html): look C, Classic.** Centred, in Times, inside a ruled border, like a certificate. It is built in `_shared/pdf.ts`; "What each line of the PDF reads from" above is its lines.

How it is made, for whoever changes it next:

- **Still drawn by hand, with no PDF library.** Times, Times Bold and Times Italic are built into every PDF reader, so nothing is embedded and the file stays about 3 KB. Rules and the border are plain drawing commands in the page.
- **Centring needs each letter's width,** so `pdf.ts` carries the three fonts' width tables. They were read out of Ghostscript's copies of the fonts, whose Helvetica widths matched Adobe's number for number. The replay carries the same tables and checks that every line is centred and inside the border.
- **Readers draw Times differently.** Ghostscript, Poppler and macOS's own reader each use their own stand-in font. The page was read in all three; the letters' shapes differ a little and the layout holds.
- **The donor is centred, so the page does not fit a window envelope.** Looks A and B did. The owner chose C knowing this.
- **`node scripts/receipt-replay.mjs` reads the PDF's text line by line** and writes eight receipts to open, one of them two pages long.

**Still to settle: a logo.** The page works without one, and nothing for one is built. With one: an upload box under the charity's Settings, a storage bucket with its rules, a small migration for both, and an image written into the PDF by hand above the charity's name.

Still each charity's own, under Settings on its admin page, not asked here:

- **"Receipt signatory" and "Receipt disclaimer" on each real charity.** The first charity's still hold test wording, and its "Resend from name" is a first name. A receipt prints them exactly as typed.
- **The sender.** Every charity sends from the default sender. A charity's own address goes back in only after its domain is verified at the mail service and the functions' key may send from it.

## How to verify

The walk is the verification. It passes when the PDF a donor would get reads right on every line, and the gift, its number and its PDF agree on the sponsor's page.

Before the walk, and after any change to `_shared/receipt.ts`, `_shared/pdf.ts` or `send-receipt`: `node scripts/receipt-replay.mjs`, then open the PDFs it names.

Gotchas:

- **A receipt email is a real email.** It goes only to an address the owner named in chat for this walk. The address never goes in this repo.
- **The made-up sponsor and its gift stay in the sandbox charity.** If they are deleted afterwards, it is through the app on the owner's word, as `to-dos/README.md` says.
- **Every session's browser pane shares one sign-in and one remembered charity.** Read the top bar right before any write.
- **A receipt number is made from the time**, as `YYMMDDHHMM`. Two gifts saved in the same minute for one charity is worth one look: the second should end in `-2`.
- **Which charity is a sandbox is not marked in the app.** A test account can belong only to sandbox charities, so the charities named beside a test account under Admin, Test sign-ins, are sandboxes. Ask the owner when in doubt.
- **A sandbox charity may have no signatory, disclaimer, EIN or address saved.** The receipt then leaves those lines out; that is the charity's settings, not a fault. Read them under Settings on its admin page before the gift, and say in the write-up what was there.
