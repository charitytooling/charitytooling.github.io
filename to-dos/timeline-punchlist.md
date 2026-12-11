---
name: "The sponsor's timeline: the looks nobody has made yet, and what is left to build"
number: 22
group: gated
status: asked 2026-12-11 by the owner, as a punchlist · everything built is merged and live (pull requests 230, 234, 239, 242, 243, 253, 255, 268) · delivery status is switched on and has not handled a real message
summary: >
  A sponsor's History is one list of every call, email, note, meeting and follow-up, with texts
  and saved Google Mail joining it; an Activity page shows the same across the charity; the
  newest call, email and text each offer a next move; emails say whether they were delivered.
  All of it is live and none of it was built against real activity: the checks use made-up rows.
  This card is the looks still to make, the one real send that proves delivery status, the picks
  the owner has not confirmed, and three pieces that were named and not built.
next: The owner tells the walker to make one real send from a sandbox charity (item 1). The read-only looks (items 3 to 6) need nobody's word.
size: S for the looks · each piece under "Not built" is its own S or M
blocker: Item 1 is a real email to a real address, so it waits on the owner's word. Nothing else is blocked.
---

# The sponsor's timeline: the punchlist (#22)

## Pick up here

Written 2026-12-11 by the session that built the timeline, at the owner's ask ("save this (what
we need to do) to a punchlist card in case we run out of tokens"). Tick an item in a pull request
when it is done, with the date and who saw it. Retire the card when the looks are made, the picks
are confirmed or changed, and each piece under "Not built" is built or dropped.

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
  - The **Activity** page at `#/activity`, linked from My activity (242, 268).
  - A line's **next move**: Call again, Call back, Write again, Reply (253).
- **Other threads' work that shows on the timeline:** texts (card #7; hidden until a line's text
  switch is on) and saved Google Mail (card #21).
- **Checked:** `node scripts/timeline-check.mjs` (257 checks, made-up rows, both pages drawn),
  `node scripts/email-webhook-replay.mjs` (19 checks, made-up signed messages),
  `node scripts/receipt-replay.mjs`, `npx tsc -b --noEmit`, `npm run build`.
- **Seen on the live site:** the chip counts adding up, by the walker on 2026-12-11. Nothing else
  on this card has been confirmed there by the session that built it.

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
- [ ] **4. History reads right.** On a sponsor with calls, an email and notes: one list, newest
  first; an app call's own note is not a second line; the chips add up to All and each one
  filters; "Last tried" and "Last answered" name the right lines; times are to the minute; a
  rep's own note can be edited for a day and deleted; a call's or an email's line cannot be
  deleted, only a rep's words on it.
- [ ] **5. A line's next move.** A sponsor whose newest app call was not answered shows "Call
  again" under that line and under no older one, and it behaves as the Call button at the top
  does. "Write again" under the newest app email opens the email window on that same person.
  After an answered call or a meeting, "Call again" is gone. An archived sponsor offers none.
  Look only: open a window and close it, place no call.
- [ ] **6. The Activity page.** From My activity, "The charity's activity" opens `#/activity`.
  7, 30 and 90 days; Everyone and Me for a rep, plus each teammate for an admin; the outcome
  picker; day headings; each line links to its sponsor. On a computer the range chips and both
  pickers share one row. "Write again" lands on the sponsor with the email window open; "Open to
  call again" is on a row of its own under the sponsor's name and opens the sponsor.
- [ ] **7. A call back and a reply go to the number that rang.** With a voicemail or a text in
  from a number that is on file for that person, "Call back" or "Reply" shows. Change the
  person's number on file to another one: it is no longer offered.
- [ ] **8. Texts on the timeline**, once a line's text switch is on (card #7): a text out and a
  text in show in History under a Texts chip, and the newest text in offers "Reply".
- [ ] **9. On an iPhone**, in Safari and in the installed app: History and the Activity page at
  phone width, with the bottom bar not covering the last line.

## Picks the owner has not confirmed

Each was built on the pick. A change is a small pull request.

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

- **A sponsor's email replies on the timeline (M).** The biggest gap. A reply shows only if a
  rep saves the Google Mail conversation (card #21), so "Last answered" can understate. Two
  routes, neither costed: save matching conversations without being asked, or receive replies
  through the mail service's inbound mail. The owner picks the route first.
- **The Activity page past 1,000 rows (M, needs a migration).** Each table is read to its newest
  1,000 rows for the chosen range, and the page says so when it cuts off. When a charity sees
  that notice on 7 days, the page needs one database view (`union all` over calls, emails, notes
  and texts with one `order by ... limit`, `security_invoker` on) and paging over it.
- **A drawn check of the next-move buttons on the sponsor's page (S).** The rules
  (`followOns`, `mayFollowOn`) are checked; how `src/routes/Contact.tsx` draws them is not. A
  layout fault of this kind on the Activity page was caught only by drawing it (268).

## Where it plugs in

- `src/lib/timeline.ts`: the one item shape, the merge, the de-duplication of a call's or an
  email's own note, the chips, "Last tried / Last answered", the next-move rules.
- `src/routes/contact/timeline/`: `Timeline.tsx` (History), `source.ts` and `sources.ts` (the
  slot a new channel joins through), `textSource.tsx` (card #7), `gmailSource.tsx` (card #21).
- `src/routes/Activity.tsx`, `src/state/timeline.ts`.
- `supabase/functions/email-webhook/`, `supabase/functions/_shared/email_status.ts`,
  `docs/email-delivery-status.md` (how it was switched on, and how to switch it off).
- Tables read: `calls`, `email_log`, `notes`, `follow_ups`. Table written: `email_log.status`,
  by the webhook only.
