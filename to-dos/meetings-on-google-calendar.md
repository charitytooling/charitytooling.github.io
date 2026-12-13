---
name: "A new Google Meet for each meeting, made with a Google Calendar event from the app"
number: 25
group: gated
status: asked 2026-12-13 by the owner, in the run's main session, about card #7's steps 3 and 4 · written the same day as a plan only, from the code on `main` and cards #7 and #21 · nothing is built · the open calls below go to the owner through the run's main session
summary: >
  Today a rep saves one video call link in Settings and adds it to an email (card #7, step 4).
  The owner said a rep usually makes a new link for every meeting, through a Google Calendar
  event. This card plans that: from the email composer, a rep picks a day and a time, the app
  makes an event on the rep's own Google Calendar with a new Google Meet link, puts the link in
  the email, and leaves a follow-up at that time. It builds on the Google connection card #21
  already uses, and needs one more Google permission, granted once by the Workspace's admin.
next: The owner answers the sheet under "The owner's calls". Then pull request 1 of the train.
size: M as a train of five (S · S · M · S · S)
blocker: The owner's calls on the sheet below. The Calendar permission on the Workspace's delegation entry, which only the Workspace's admin can add. Card #21's first real look at a mailbox (the owner's) proves the Google connection this card leans on; this card can be built before it, but not tried on real mail or a real calendar before it.
---

# A new Google Meet for each meeting (#25)

## Why a card of its own

It has its own Google permission, its own function, its own owner's step in Google's admin
console and its own train of pull requests, and nothing in card #7 waits on it. Card #7, step 4
(one saved link) stays as it is and stays the fallback. Card #7's line "a fresh link for every
meeting and a calendar invite ... wait on Google's review" is replaced by this card. Read on:
the way the app already reaches Google does not need Google's review.

## The owner's question, answered from the code

The owner asked, on 2026-12-13: "can I give you any Google Meets link?"

**Yes. As step 4 is built, it is one saved link per person, in Settings, which goes into an
email.** In detail, from `src/routes/settings/MeetingLinkSection.tsx`, `src/lib/meetingLink.ts`,
`src/routes/contact/EmailComposer.tsx`, `src/routes/contact/MeetingFollowUp.tsx` and the
migration `20261207180000_meeting_links.sql`:

- Settings, "Meeting link": a rep pastes one link and saves it. Any `https` address with no space
  and no round bracket is taken; one pasted without `https://` is given it. A Google Meet link is
  named "Google Meet" under the box. Only the rep reads their own row.
- In the email composer, "Add a meeting link" puts it in the message on a line of its own, above
  the signature, written as its address without `https://`.
- After that email is sent, the composer asks "When is the video call with" the person. A day,
  and a time if there is one, leave a follow-up on the rep's own Calendar: "Video call at 2:00 pm".
- The email goes through the app's mail service from the charity's sending address, to the one
  person it is addressed to. History gets the email's own note, as for any email. That note does
  not name the meeting link (`send-email` names library materials only).

So any Google Meet link the owner opens will do for the first try. A link the owner can open
again later is best (in Google Meet, "Create a meeting for later" gives one), because every
email carries the same link.

**The first try** (card #7, "What only the owner can do", item 2, and "How to verify"):

1. The owner saves the link in Settings, under Meeting link, and opens it from the line under
   the box to see it is their room. A session can watch, and saves nothing for the owner.
2. On a sponsor with a person whose email address the owner holds, press Email, then "Add a
   meeting link", then send. **This is a send to a real inbox, so it takes the owner's own
   line, typed in the thread that sends, naming the address there and not in the repo.** A
   test send to an `example.com` address is under the run's standing yes, but nobody reads it.
3. Answer "When is the video call" with a day and a time. The Calendar shows the follow-up
   under Mine on that day, with the person's name and "Video call at" the time.
4. Open the email that came and press the link. Then, as a teammate, Settings shows an empty
   Meeting link box, not the owner's link.

What it sends: one email, from the charity's sending address, to the one person, with the link
on its own line. Nothing goes to Google and nothing is put on a Google Calendar.

## What the app already has to build on

- **The Google connection of card #21.** A Workspace has given the app's service account
  domain-wide delegation, with the read-only Gmail scope alone. The function `sponsor-mail` asks
  Google for a token *as the rep's own address* (`googleToken` in
  `supabase/functions/_shared/sponsor_mail.ts`: `sub` is the rep's mailbox), for a rep who has
  proved that address by connecting their Google account in Settings ("Connect a Google
  mailbox", Supabase's manual linking), on one of the charity's mail domains. The key is a
  function secret, `SPONSOR_MAIL_GOOGLE_KEY`. Each rep also has a switch, "Read my Google Mail
  with sponsors" (card #21, item 16).
- **The meeting link of card #7, step 4**, above: the composer's "Add a meeting link", the
  question after the send, and the follow-up it leaves.
- **Follow-ups with a time of day** (`follow_ups.due_time`, read in the charity's `default_tz`),
  the Calendar page (Mine and Everyone), and the done and later buttons on a follow-up.
- **The calendar feed** (`calendar-feed`): a secret address per rep per charity that a phone's
  calendar subscribes to, carrying the rep's open follow-ups, a timed one as an event at its
  time. It is read-only and one-way; it cannot carry a Meet link to a sponsor.

## The Google permission it needs, and what asking for it means

- **The scope:** `https://www.googleapis.com/auth/calendar.events`, events on calendars the rep
  can reach, and not the wider `calendar` scope that can change calendars and their sharing.
  Making an event with `conferenceData.createRequest` (`hangoutsMeet`) and
  `conferenceDataVersion=1` gives the event a new Meet link. To be read again on Google's own
  pages before pull request 2.
- **Who grants it:** the Workspace's admin, once, in Google's admin console, by adding that scope
  to the service account's existing delegation entry beside the Gmail one. That is the owner's
  own act (it is a setting at Google), and it is per Workspace: a charity on another Workspace
  needs its own admin to do the same.
- **What it means for a rep who has already connected:** nothing to do. There is no new Google
  screen and no new consent, because the rep never granted the Gmail scope themselves either:
  the Workspace did. Their proved address is reused as it is. It also means **no Google review
  of the app**: that review is for apps that ask each person for a sensitive scope on Google's
  own consent screen, which this way does not.
- **The cost of that:** whoever holds the key can make events on the calendar of anyone in that
  Workspace, as the Gmail scope already lets it read their mail. The function makes events only
  for the signed-in rep's own proved address, as `sponsor-mail` reads only theirs.
- **A rep who has turned mail reading off** keeps meetings unless the owner says otherwise (the
  sheet, call 6).

## Where a rep makes the meeting

Pick: **the email composer**, because that is where the link goes today and where the sponsor's
person and address already are. "Add a meeting link" becomes two choices where Google is set up
for the rep: "Make a new Google Meet" and "Use my saved link". The first asks the day, the time
and the length *before* the send (today's question comes after it), makes the event, and puts
the new link in the message. Sending then leaves the follow-up at that time, as today, with no
second question.

Later, and each its own pull request: the same "Make a new Google Meet" on a follow-up's row (on
the Calendar and on the sponsor's page), for a meeting agreed on the phone with no email; and on
the sponsor's page beside Call and Email.

## What is written

- **On Google:** one event on the rep's own primary calendar: the title "Call with" the person
  "about" the charity, the time in the charity's time zone, the length, the Meet link, and the
  sponsor's person as a guest if the owner picks Google's invite (call 2). No phone number and no
  note in the event's description; a link back into the app may go there.
- **In the app:** a row in a new table, `meetings` (the charity, the sponsor, the person, the rep,
  Google's event id, the link, the start, the length, and the follow-up it made), readable by the
  charity's members as follow-ups are, and written by the function alone. The follow-up at the
  meeting's time, as today, now with the link on it.
- **On the sponsor's History:** the email's note, as today, now naming the meeting: "with a new
  Google Meet for Tue Dec 15, 2:00 pm". That is a change to `send-email` and a deploy. **No
  "meeting" note is written** when the meeting is set: a meeting kind marks the sponsor as
  contacted, and a meeting set is not yet a meeting had. The rep writes that note after the call,
  as today.

## A rep who has not connected Google

Or whose address is not on a Workspace that has given the permission, or on a plain Gmail
address: "Make a new Google Meet" is not offered and "Add a meeting link" is exactly today's
saved link, with a line saying why ("Connect your Google mailbox in Settings to make a new Meet
for each meeting"). If the function is refused by Google at the moment of making (the permission
taken away, the calendar full of rules), the composer says so and offers the saved link. Nothing
is half-made: no event, no row, no follow-up.

## The train, smallest first

Each is one pull request, reviewed and merged on its own, and nothing a rep sees changes until
the third.

1. **S, no code a rep sees: the function's `status` and a dry run.** A new function,
   `google-meeting` (or a new action in `sponsor-mail`, call 7), with one action, `status`: for
   the signed-in rep, whether a Calendar token can be got as their proved address (`available`,
   `connect`, `not-granted`). A replay script against made-up Google answers. Owes a deploy of
   the new function. Harmless before the owner's Google step: Google refuses the token and it
   answers `not-granted`.
2. **S: `make`, and the table.** The migration for `meetings`, and the action `make` (day, time,
   length, the person) that makes the event with a Meet link and writes the row, and `cancel`
   that deletes both. Replay checks for each answer Google can give. Owes the migration and a
   deploy. Still nothing on a page.
3. **M: the composer.** "Make a new Google Meet" beside "Use my saved link", the day, time and
   length asked first, the link put in the message, the follow-up on send, and the fallback for a
   rep with no Google. Checked on the stand-in with a made-up function. Owes nothing.
4. **S: History names the meeting.** `send-email` adds the meeting's day and time to its note
   when the message carries a link it made. Owes a deploy of `send-email`.
5. **S: moving and cancelling.** Moving the follow-up's day or time moves the event; marking it
   done leaves the event; "Cancel the meeting" deletes the event and says so. Owes a deploy.

Then, each its own S on the owner's word: the follow-up row's "Make a new Google Meet"; the
sponsor page's button; Google's invite to the sponsor's person, if call 2 starts with "no".

The first real try, after pull request 3: the owner's Google step, then one meeting made on a
sandbox charity's test sponsor whose person's address is the owner's own, on the owner's typed
line (a send to a real inbox, and an event on a real calendar).

## The owner's calls

One sheet. Each has the session's pick marked. "Picks are fine" takes them all.

| # | The call | The choices | Pick |
|---|---|---|---|
| 1 | Where a rep makes the meeting first | The email composer · a follow-up's row · the sponsor page | **The email composer**, the others later |
| 2 | Who tells the sponsor | Google's own invite to the person, from the rep's calendar, as well as the app's email · the app's email alone, with the link | **Both**: the person is a guest, so the meeting is on their calendar too |
| 3 | Whose calendar | The rep's own · one calendar for the charity | **The rep's own** |
| 4 | How long, unless the rep changes it | 15 · 30 · 45 · 60 minutes | **30 minutes** |
| 5 | What History says | The email's note names the meeting's day and time · a note of its own when it is set · nothing | **The email's note names it**; no "meeting" note until it is had |
| 6 | A rep who turned mail reading off | Still makes meetings · no meetings either | **Still makes meetings**: it is a different thing |
| 7 | One function or two | A new function, `google-meeting` · a new action in `sponsor-mail` | **A new function**, sharing the token code under `_shared/` |
| 8 | The Google step | The Calendar events scope added to the same delegation entry · a second service account for calendars | **The same entry**, the events scope alone |
| 9 | The saved link | Stays as the fallback and a choice · goes once meetings work | **Stays** |
| 10 | Card or section | This card, #25 · a section in card #7 | **This card** (why: above) |

## What only the owner can do

- Answer the sheet above.
- In Google's admin console, add the Calendar events scope to the app's delegation entry, after
  pull request 2 is merged. A session never opens that console's settings or reads the key.
- Card #21's first real look at a mailbox, which proves the connection this card reuses.
- The first real try, on a typed line naming the address, after pull request 3.
