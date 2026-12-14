---
name: "A new Google Meet for each meeting, made with a Google Calendar event from the app"
number: 25
phase: 2
title: Google Meet scheduling
stage: Tested locally
group: building
status: Local branch codex/meetings covers steps 2 to 7 and the narrower scope as of 2026-12-13. Review pending. Only step 1 is merged. No live rollout.
summary: >
  Today a rep saves one video call link in Settings and adds it to an email (card #7, step 4).
  The owner said a rep usually makes a new link for every meeting, through a Google Calendar
  event. This card plans that: from the sponsor page's one composer, a rep picks a day and a time, the app
  makes an event on the rep's own Google Calendar with a new Google Meet link, puts the link in
  the email or the text the rep chose, and leaves a follow-up at that time. It builds on the Google connection card #21
  already uses, and needs one more Google permission, granted once by the Workspace's admin.
next: Review the local walkthrough and the coordinated release plan before live verification.
size: M as a train of seven (S · S · M · S · S · S · S)
blocker: Owner approval for release and real tests, Workspace admin delegation and the first Google mailbox check. Live texts also need an approved line.
---

# A new Google Meet for each meeting (#25)

## Local review on 2026-12-13

The [walkthrough and handoff](../docs/meeting-preview.md) cover the local branch `codex/meetings`.
It includes the narrower permission, meeting table, scheduling, email and text drafts,
History, Calendar, the subscription filter, moving and canceling. The branch adds
overlap warnings limited to the charity’s own meetings and a way to share an existing
link again. The owner’s Google step and live checks remain open. Nothing has been released.

## Earlier handoff from 2026-12-13 at 19:40 UTC

The following is the original plan at the branch point. See the local review above for current progress.

Every call on this card is answered (all on 2026-12-13, in the owner's words below): the ten
calls, with 1 and 3 amended, and the five new calls A to E, all as picked. Nothing waits on the
owner before pull request 2. Where things stand and where to start:

1. **Merged and not deployed: pull request 396**, train step 1. The new function
   `supabase/functions/google-meeting/index.ts` with one action, `status`; the shared rules in
   `supabase/functions/_shared/google_account.ts` (a copy of `sponsor-mail`'s, which is not
   changed) and `_shared/google_calendar.ts` (the scope and the Calendar calls); its entry in
   `supabase/config.toml`; and `scripts/google-meeting-replay.mjs` (24 checks, run with
   `node scripts/google-meeting-replay.mjs`). No page calls it.
2. **Start here: the narrower scope (call E, taken).** In `_shared/google_calendar.ts`, change
   `CALENDAR_EVENTS` to `https://www.googleapis.com/auth/calendar.events.owned` (Google's page
   of Calendar scopes: "events on Google calendars you own"; it allows `events.insert`, `list`,
   `patch` and `delete`, read 2026-12-13), with the same string in the replay script and in the
   comments that name the scope. Run the replay. One small pull request, merged when it passes.
   Do it before the deploy and before the owner's Google step, so the scope the owner adds is
   the one the function asks for.
3. **Then the first deploy of `google-meeting`**, from an up-to-date `main` only
   (`git archive origin/main` into an empty folder, then the deploy line in `to-dos/README.md`,
   "Notes for any session"), on the owner's word or a run's standing yes for a deploy after its
   pull request merges. Read it back: `supabase functions list` shows it, and a call with no
   sign-in answers 401. Before the owner's Google step it answers `{ available: false,
   not_granted: true }` for a rep who could otherwise make meetings. That is expected.
4. **Then pull request 2** (train step 2, "The train, re-cut", below): the migration for the
   `meetings` table, and the actions `make` and `cancel` in `google-meeting`, with replay checks
   for each answer Google can give. Settled for it: `make` takes the day, the time, the length
   (30 minutes unless the rep changes it) and the sponsor's person; the guest's address is an
   optional input (the composer sends it only when the invitation goes by email, call B); the
   event gets a new Meet link (`conferenceData.createRequest` with `hangoutsMeet` and
   `conferenceDataVersion=1`; a new `requestId` each time); `make` writes the event, the
   `meetings` row and the follow-up at that time together, and `cancel` deletes all three. A
   follow-up written with the service role names its owner itself, so read how `follow_ups` is
   written today (`src/state/notes.ts`, `useCreateFollowUp`, and the migrations that made
   `follow_ups`) before writing it. The migration runs only in the Supabase SQL editor, with the
   owner's OK.
5. **The owner's Google step falls due when pull request 2 is merged:** in Google's admin
   console, add `calendar.events.owned` to the app's existing delegation entry, beside the Gmail
   one. It is the owner's own; no session opens that console or reads the key.
6. **Then pull requests 3 to 7**, in the order of "The train, re-cut". Every call they touch is
   answered.

Zoom beside Google Meet is the owner's long-term direction (below). None of it is planned or
built.

## The owner's answer on the new calls (2026-12-13)

In the run's main session, about 19:36 UTC, in the owner's words:

> "Long term, I think we should offer Google Meet and Zoom to the user, All of your picks are
> fine."

So calls A to E are taken as picked: A, "Make a new Google Meet" in both the email window and
the text window; B, the person is a guest only when the invitation goes by email; C, ties A and B
now and C later on its own word; D, Twilio's campaign says the texts carry links (the owner's own
step at Twilio, before the campaign is submitted); E, the narrower scope,
`calendar.events.owned`. Zoom beside Google Meet is a long-term direction, written here in the
owner's words. Nothing of it is built.

## The owner's answer (2026-12-13)

In the run's main session, about 19:05 UTC, in the owner's words:

> "Picks are fine but for number 1. A rep may sometimes text a customer. So if you mean in the
> email composer the general response tool, then in the general response tool, we need to be
> able to select whether we're messaging them via SMS or email. for it to be on the rep's
> calendar, we need to link the rep's Google account calendar with the app's calendar."

So:

- **Taken as picked:** 2 (both: Google's invite and the app's message), 4 (30 minutes), 5 (the
  email's note names the meeting; no "meeting" note until it is had), 6 (still makes meetings
  with mail reading off), 7 (a new function, `google-meeting`), 8 (the same delegation entry, the
  events scope alone), 9 (the saved link stays), 10 (this card).
- **Amended:** 1 (where a rep makes the meeting) and 3 (whose calendar). The amendment is the
  owner's words above. What follows is this card's reading of them, with the new calls it opens.

## Call 1, amended: from the one composer, by email or by text

**What the owner's "general response tool" is, in the code.** The sponsor's page has one
composer since card #23 (`src/routes/contact/Composer.tsx`, used by `src/routes/Contact.tsx`): a
row of tabs, Note, Email, Text and Call, one panel showing at a time. The Email tab's panel opens
the email window (`EmailComposer.tsx`), which holds today's "Add a meeting link". The Text tab's
panel opens the text window (`TextComposer.tsx`), which holds a message box of at most 480
characters and nothing else. The Text tab is shown where the charity's line may text; greyed,
with "Texts start when the phone company approves the charity's number.", where the charity has a
line whose texts switch is off; and missing where the charity has no line.

**What the amendment changes.** The meeting is made from that one composer, and the rep chooses
whether the invitation goes by email or by text. The card's first reading (the email window
alone) is replaced. Making the meeting itself does not change: the day, the time and the length
(30 minutes unless changed), then `google-meeting`'s `make` puts an event with a new Meet link
on the rep's Google calendar, writes the `meetings` row and leaves the follow-up at that time.
What changes is where the rep asks for it, and which message carries the link. Where in the
composer is a new call (call A on the new sheet). The pick: the same "Make a new Google Meet"
part in the email window and in the text window, so the tab the rep is on is the choice of email
or text.

**While texts are built but switched off** (card #20 waits on Twilio's approval of the campaign,
which the owner has not submitted when this is written): a meeting by text cannot be made,
because the text window cannot be opened. The Text tab stays greyed with its own line, as today,
and by email works as planned. Nothing new is switched on for meetings: a meeting by text starts
working on the day the line's texts switch is turned on. Until then it can be built and checked
on the stand-in only, as the text window was. One step at Twilio matters before that day:
the campaign form asks whether the texts carry links, and a text with a link on a campaign that
said none can be blocked by the carriers. That is the owner's own step at Twilio (call D).

**What a text with a meeting link says.** The text box is filled in for the rep, who can change
every word before Send:

> Here is the link for our video call on Tue, Dec 15 at 2:00 pm: https://meet.google.com/abc-defg-hij

The time is in the charity's time zone, as the follow-up's. The link is written whole, with its
`https://`, because a phone makes a link of a whole address and not always of a bare one (the
email writes it without, under its own label). It is about 90 characters, well inside the 480.
The first text to a number still ends with the line `phone-text` adds ("The charity's name.
Reply STOP to opt out."), and still needs the rep's tick that the person agreed to be texted. A
number that said STOP is not offered the box at all, so it is offered no meeting by text either.

**What History shows for each.**

- *By email:* the email's own note, as for any email, naming the meeting from pull request
  "History names the meeting" on: "with a new Google Meet for Tue Dec 15, 2:00 pm" (call 5, taken).
  Google's own invite, from the rep's calendar, is not in History: it is Google's mail.
- *By text:* the text itself, as any text shows in History, with its words, so the day, the time
  and the link are there as the sponsor read them, and whether it was delivered. No change to
  `phone-text` is needed for that.
- *Both:* the follow-up at the meeting's time, as any follow-up shows. No "meeting" note until
  the meeting is had (call 5, taken).

**A send that fails after the meeting is made.** The link must be in the message before it goes,
so the event is made first. If the email or the text then fails, the window says so, says the
meeting is on the rep's calendar, keeps the link in the message for another try, and offers
"Cancel the meeting", which deletes the event, the row and the follow-up. This replaces "Nothing
is half-made" below for the moment after the make.

**Google's invite when the meeting goes by text.** Call 2 (taken) makes the sponsor's person a
guest, so Google emails them an invitation from the rep's calendar. By text, the rep chose a text,
and the person may have no email on file. Whether they are still a guest is a new call (call B).
The pick: a guest only when the invitation goes by email.

## Call 3, amended: the rep's Google calendar tied to the app's Calendar

**What it changes.** The meeting is made on the rep's own Google calendar, as picked. The owner's
words add that the app's Calendar page and the rep's Google calendar are tied together. There are
three honest readings of the tie, smallest first. What each costs at Google is read from Google's
own pages on 2026-12-13 (the Calendar API's reference for `events.insert`, `events.list`,
`events.patch` and `events.delete`, and its page of scopes).

| | The tie | What it takes | What it costs at Google |
|---|---|---|---|
| A | **The app's meetings on the app's Calendar page.** Each meeting already leaves a follow-up at its time, so it is on Mine. The row would also show the Meet link, "Join", and "On your Google calendar". | A small page change once the `meetings` table exists, and one change to `calendar-feed` (below). | Nothing more: the events scope that makes the meeting. |
| B | **The rep's follow-ups on their Google calendar.** `calendar-feed` already gives each rep a secret address that a calendar subscribes to, timed follow-ups as events at their time. Google Calendar takes it under "Other calendars", "From URL". Settings would say so, step by step. | Words in Settings, and `calendar-feed` leaving out the follow-ups that a meeting made, which are on the Google calendar already as the real event, so nothing shows twice. | Nothing at all: no permission, nothing asked of the Workspace. It is one-way, and Google reads a subscribed address on its own schedule, which can be many hours. |
| C | **The rep's Google events in the app.** The function reads the rep's own Google calendar and the Calendar page shows their events beside the follow-ups, so a rep sees they have a dentist at 2 before setting a call then. | A new action, `list`, in `google-meeting`, a switch per rep, and the Calendar page drawing a second kind of row. | **No new permission.** Google's pages list the events scope (`calendar.events`) among those that allow `events.list`, so the scope call 8 adds already lets the app read every event on the rep's calendars. The cost is the reading itself: a rep's private appointments, titles and all, pass through the app, so it wants its own switch, off until the rep turns it on, and the app shows them to the rep alone and keeps none of them. |

(The run's brief said C would need a read permission beyond the events scope. Google's page for
`events.list` says otherwise: the events scope allows it. Calendar's read-only scopes are only
for reading without writing.)

**The pick: A and B now, C later on its own word** (call C on the new sheet). A and B are what
"for it to be on the rep's calendar" asks: the meeting is on the rep's Google calendar (the
event) and on the app's Calendar (the follow-up), and every other follow-up can reach the Google
calendar too, with nothing more asked of Google. C reads a rep's whole calendar, which is a step
of a different size for the people whose calendars they are.

**A narrower scope** (call E). Google's page of scopes has `calendar.events.owned`, "events on
Google calendars you own", beside `calendar.events`, "events on all your calendars". Both allow
making, listing, changing and deleting events. The owned one leaves out a teammate's calendar
shared with the rep, which the app never needs. Call 8 (taken) is the events scope alone; the
owned one is narrower still, and the change is one line in the function, made before the owner's
Google step if taken. Pull request 1 was built on `calendar.events`, as call 8 stood. **Taken
2026-12-13**: the one-line change is "Pick up here", step 2.

## The new calls

Opened by the two amendments. Sent to the main session on 2026-12-13. **Answered the same day: all
as picked** ("The owner's answer on the new calls", above).

| # | The call | The choices | Pick |
|---|---|---|---|
| A | Where in the one composer a rep makes the meeting | "Make a new Google Meet" in the email window and in the text window, the tab being the choice · a fifth tab, "Meeting", that asks the day and time and then "Send by email" or "Send by text" | **In both windows**: Email and Text are already the two tabs a rep chooses between, the phone's row holds four tabs, and the meeting is made where its words are written |
| B | Google's invite when the meeting goes by text | The person is a guest only when it goes by email · a guest whenever an email is on file | **Only by email**: the rep chose a text, and an email nobody chose is a surprise |
| C | How far the calendars are tied (call 3) | A and B now, C later · A, B and C now · A alone | **A and B now, C later**, on its own word |
| D | Twilio's campaign, before it is submitted | Say the texts carry links, with a sample text with a meeting link · leave it as filled in | **Say they carry links**. The owner's own step at Twilio |
| E | The Google scope | `calendar.events` (call 8 as taken) · `calendar.events.owned`, the rep's own calendars alone | **`calendar.events.owned`**, read again on Google's page before the owner's step |

## The train, re-cut

Each is one pull request, merged on its own. What waits on a new call says which.

1. **S, nothing a rep sees: `google-meeting`, with `status`.** Merged 2026-12-13, pull request
   396. Owes its first deploy, after the narrower scope ("Pick up here", steps 2 and 3).
2. **S: `make`, `cancel` and the table.** As before, with two changes that keep it apart from the
   new calls: the guest's address is an input the composer may leave out (call B decides when),
   and `make` leaves the follow-up itself, so a meeting by email and one by text are made the
   same way and `cancel` takes back all three (the event, the row, the follow-up). Next.
   *The owner's Google step falls due when this is merged.*
3. **M: the meeting by email.** "Make a new Google Meet" beside "Use my saved link" in the email
   window. Its call is answered.
4. **S: the meeting by text.** The same part in the text window, the words above filled in.
   Built and checked on the stand-in while texts are off. Its calls are answered.
5. **S: History names the meeting in the email's note.** `send-email`, as before. By text, the
   text names it. Waits on pull request 3.
6. **S: the tie, A and B.** The Calendar row's Meet link; Settings' steps for Google Calendar;
   `calendar-feed` leaving out a meeting's follow-up. Owes a deploy of `calendar-feed`.  Its call is answered.
7. **S: moving and cancelling.** As before; by text, moving the time offers a text with the new
   time, as Google's own update goes only to a guest. Its calls are answered.

Then, each on the owner's word: tie C; the follow-up row's "Make a new Google Meet"; the sponsor
page's button.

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

*As first written. Amended by the owner on 2026-12-13: see "Call 1, amended", above.*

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

*As first written. Replaced by "The train, re-cut", above.*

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

One sheet. Each has the session's pick marked. Answered by the owner on 2026-12-13 (their words
under "The owner's answer", above): the last column says how.

| # | The call | The choices | Pick | Answer |
|---|---|---|---|---|
| 1 | Where a rep makes the meeting first | The email composer · a follow-up's row · the sponsor page | **The email composer**, the others later | **Amended**: the one composer, by email or by text |
| 2 | Who tells the sponsor | Google's own invite to the person, from the rep's calendar, as well as the app's email · the app's email alone, with the link | **Both**: the person is a guest, so the meeting is on their calendar too | Taken |
| 3 | Whose calendar | The rep's own · one calendar for the charity | **The rep's own** | **Amended**: the rep's Google calendar tied to the app's |
| 4 | How long, unless the rep changes it | 15 · 30 · 45 · 60 minutes | **30 minutes** | Taken |
| 5 | What History says | The email's note names the meeting's day and time · a note of its own when it is set · nothing | **The email's note names it**; no "meeting" note until it is had | Taken |
| 6 | A rep who turned mail reading off | Still makes meetings · no meetings either | **Still makes meetings**: it is a different thing | Taken |
| 7 | One function or two | A new function, `google-meeting` · a new action in `sponsor-mail` | **A new function**, sharing the token code under `_shared/` | Taken |
| 8 | The Google step | The Calendar events scope added to the same delegation entry · a second service account for calendars | **The same entry**, the events scope alone | Taken |
| 9 | The saved link | Stays as the fallback and a choice · goes once meetings work | **Stays** | Taken |
| 10 | Card or section | This card, #25 · a section in card #7 | **This card** (why: above) | Taken |

## What only the owner can do

- ~~Answer the sheet above.~~ Answered 2026-12-13.
- ~~Answer "The new calls", A to E.~~ Answered 2026-12-13, all as picked.
- Call D, taken: on Twilio's campaign form, before it is submitted, say the texts carry links.
- In Google's admin console, add the Calendar scope `calendar.events.owned` (call E) to the app's delegation entry, after
  pull request 2 of the re-cut train is merged. A session never opens that console's settings or reads the key.
- Card #21's first real look at a mailbox, which proves the connection this card reuses.
- The first real try, on a typed line naming the address, after pull request 3.
