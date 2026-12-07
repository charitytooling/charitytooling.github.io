---
name: "Calls, texts and meetings from the app: every conversation with a sponsor kept in its History, calls recorded with a transcript, and materials sent in two taps"
number: 7
group: gated
status: asked 2026-12-06 by the owner · discussed the same day · designed with a mock-up · nothing built · waits on the owner's answers and on a phone account
summary: >
  Today the Call button opens the rep's own dialer and the app only notes that a call was started.
  The owner wants calls made and taken through the app's own number, recorded, with a transcript
  a teammate can read on the sponsor's page. Later: texts in the same History, marketing
  materials pulled in from Google Docs or attached to an email, and a video call link made and
  shared from the sponsor's page. The app does none of the heavy work itself. A phone service
  carries the calls and writes the transcripts, and the app files what it sends back.
next: The owner answers the eight questions under "Questions for the owner". The first one, which phone service, decides the rest.
size: L as a train of five (M · M · M · S · M)
blocker: The owner's answers, then a phone account with a number and a plan that includes transcripts. Step 3, materials, waits on nothing.
---

# Calls, texts and meetings from the app (#7)

The mock-up is `mock-up.html` beside this card. Every name and number in it is made up.

## The ask

Typed by the owner on 2026-12-06:

> how computationally expensive would it be to be able to call people from the app or have people call a phone number and have the call recorded such that there is a transcript that can be viewed in the app? long term I would love to be able to both text and call from the app and have a history of everything that was communicated and make it super easy to send marketing materials to people by pulling in links from google docs and sending attachments and even generating google video call links and sharing them

And, asked whether to write it up:

> if I understand ClickTooling has a service that works and is already being paid for, you'll need to let me know if there is benifits of me using it since I own both apps?

## The short answers

- **It is not expensive to compute.** The app would compute almost nothing. A phone service carries the call, records it and writes the transcript. The app receives a small message when each is ready and saves it. A thirty minute transcript is about thirty kilobytes of text.
- **It costs money per person or per minute, not per server.** See "What it costs".
- **The hard parts are rules, not code.** Telling the other person the call is recorded. Registering a number before it may text. Google's review before the app may read a person's Drive or calendar.
- **The owner's other app already does the phone half** with a service called Quo. The code can be reused. The paid account mostly cannot. See "Reusing the other app's phone service".

## Today

| What | How it works now | Where |
|---|---|---|
| **Call** on a sponsor's page and on a Calendar row | A `tel:` link. The rep's own phone dials from the rep's own number. The app writes a call note that says "Initiated call". Nothing says whether anyone answered or what was said. | `src/routes/Contact.tsx`, `src/routes/Calendar.tsx` |
| **Email** | The composer sends through the `send-email` function and Resend, from the app's address. It writes `email_log` and a note. No attachments. No way to pull in a document. | `supabase/functions/send-email` |
| **History** | Notes of five kinds: call, email, meeting, research, other. A rep types what was said. | `notes` table |
| **Texts** | None. | |
| **Calls coming in** | None. A sponsor who calls back reaches the rep's own phone, and the app never hears of it. | |
| **Locked in** (card #6) | A call, email or meeting note opens an approach for the rep who wrote it. A rep locked in for another charity cannot save one. | `approaches`, trigger `notes_open_approach` |
| **Reminders** | The app can already send a push message to a rep's phone. | `supabase/functions/send-push` |

## What the rep would see

Five screens, drawn in the mock-up.

1. **The sponsor's page.** Call opens the phone app and dials from the charity's number. When the call ends, History gets one row by itself: who called, how long, a three line summary, and two folds, **Read the transcript** and **Play the recording**. The rep types nothing. The call note it writes is the same kind as today, so it opens the locked-in approach as today.
2. **The transcript.** Each turn with its speaker and its time. A line at the top says the sponsor was told the call was recorded.
3. **Calls coming in.** A sponsor calls the charity's number. The app matches the caller's number to a sponsor and files the call, the missed call or the voicemail on that page. The rep who is locked in there gets a push message. A number the app cannot match goes to a short list, **Calls to file**, where a rep picks the sponsor.
4. **Sending materials.** The email composer gets **Add material**. It lists the charity's own library: links to Google Docs and files such as a one page PDF. A tap adds the link or attaches the file. **Add a meeting link** drops a video call link into the message.
5. **Texts.** A thread on the sponsor's page, in the same History. It comes last, because a number has to be registered before it may text.

## How it works

The app stays what it is: screens, a database and a few small functions. Nothing listens to audio.

- **A phone line belongs to a charity.** New table `phone_lines`: the charity, the number, and the phone service's own id for it.
- **A rep is tied to a seat at the phone service.** New table `phone_seats`: the member and the service's id for that person. This is how a finished call is put under the right rep.
- **One function receives the service's messages.** New function `phone-webhook`. It checks the service's signature and keeps each message's id, so a repeat is ignored. A call is one row in a new table `calls`, keyed by the service's call id. The messages for one call arrive apart: the call ended, the recording is ready, the transcript is ready, the summary is ready. Each one fills in more of the same row.
- **Matching.** The other party's number is compared with the phones of the charity's sponsors and their contacts, digits only. One match files the call. No match, or more than one, puts it in **Calls to file**.
- **The note.** A filed call that was answered writes one call note for the rep, with the summary as its words. That note is what History shows and what opens the approach. The transcript and the recording link stay on the `calls` row and are read only when a fold is opened.
- **Who can read it.** The same people who can read the sponsor's notes: members of that charity. The window between charities from card #6 never carries a call, a transcript or a number.

### The lock, and a call made outside the app

A rep who is locked in for another charity has Call switched off on the screen. That rep can still open the phone app and dial by hand. The call has then happened, and the record of it should not be thrown away.

Recommended: the function always saves the call. If the rep is locked in elsewhere, the call note is not written, so no approach opens. The call shows on the admin's list with the words "made while locked in for another charity". The admin decides what follows.

### Reusing the other app's phone service

The owner's other app, for a different business, already uses a phone service called **Quo**, which used to be called OpenPhone. This is what was read from that app's code and from Quo's own pages on 2026-12-06.

**What Quo does by itself**

- Gives each person a phone app, for a phone and for a desk, with a company number.
- Records calls and writes a transcript and a short summary. On the Business plan and above this covers every call and the recording starts by itself. On the Starter plan recording is started by hand and transcripts are limited.
- Sends and receives texts through its API.
- Tells an app about every call and text as it happens.

**What Quo does not do**

- Its API cannot place a call for a person. The app can only open Quo on the number. On a phone that is one tap. On a desk the person sets Quo as the computer's calling app once.
- Nothing in its API pages lets an app pick which rep a call rings because of who is calling. A number rings the people who share it. Ask Quo before step 2 leans on this.
- An account can hold one texting registration. That registration names one business.

**What reuses cleanly**

- **The code.** The other app has a receiver that checks signatures and ignores repeats, a reader that folds a call's messages into one line, a Call button that opens the phone app on the right number, a text sender with its gates, and the handling of STOP and HELP. All of it is written and has run for weeks. Step 1 of this card is mostly a copy of it with the names changed.
- **The know-how.** How the key is kept, how the receiver is registered, what Quo refuses and why.

**What does not reuse**

- **The seats.** Quo charges per person per month. A seat paid for a person at the other business is that person's. Each rep here needs a seat of their own.
- **The numbers.** A call from the other business's number shows the other business's name.
- **The texting registration.** It names the other business. A charity's texts sent under it would be registered wrongly, and a carrier that blocks them blocks the other business's texts too.
- **The key.** One key reads every call and text in its account. If this app held the other business's key, this app's functions could read that business's customers. This database is also shared with a third app. The reverse leak is just as real: the other app receives every event of its account, so a charity's calls would land in the other business's inbox.

**So: the same service, in an account of its own.** A separate Quo account for charity work has its own numbers, its own key and its own registration. The owner already knows the service, and the code is ready. Nothing of one business can reach the other.

**Where Quo stops fitting**

- **Many occasional reps.** Twenty volunteers who each call twice a month still cost twenty seats.
- **Texts for many charities, each under its own name.** One registration per account means one account per charity.
- **Calling from a browser with nothing installed.** Quo needs its app.

If any of those becomes the plan, the other road is a service priced by the minute, such as Twilio. The app would then place the call itself, ringing the rep's phone and then the sponsor's, and each charity gets its own sub-account and registration. It costs cents per call instead of dollars per seat. It is also several weeks more to build, and the transcripts, the voicemail and the phone app that Quo hands over would have to be built or bought.

The tables in this card are written so the service can be changed later. Only `phone-webhook` and the Call button know which service it is.

## What it costs

Read on 2026-12-06. Prices change, so check each before a decision.

| Road | What is paid | About |
|---|---|---|
| Quo, Business plan | Per rep, per month. Calls, recording, transcripts and summaries included. | $33 a rep a month, or $23 billed yearly |
| Quo, an extra number | Per number, per month, for a second charity's line. | A few dollars |
| Quo, texting registration | Once, plus a small monthly fee. | Quo's pages disagree, $1.50 to $3 a month |
| A service priced by the minute | A number, each minute of a call, each minute recorded, each minute transcribed, each text. | $1 to $2 a number a month, 1 to 2 cents a minute to talk, about 1 to 3 cents a minute to transcribe, about 1 cent a text |
| The app's own cost | Rows in the database and, if recordings are copied, about half a megabyte a minute of storage. | Close to nothing |

Three reps on Quo are about $70 to $100 a month. The same three reps making ten hours of calls a month on a by-the-minute service are about $20 to $30, after the extra build.

## The rules that take longer than the code

- **Recording.** Some states require everyone on a call to agree to a recording. The safe rule is to tell every caller, every time. On a call coming in, the line can say so before it rings. On a call going out, the rep says it, or recording is off until the rep turns it on. The owner should ask a lawyer which the charities need. The transcript screen shows that the notice was given.
- **Texting.** A number may not text people in the US until its business and its purpose are registered with the carriers. Approval takes days to weeks. A person must have agreed to be texted, and STOP must stop it. A charity asking for gifts is its own kind of registration.
- **Google.** Reading a person's Drive, or making a meeting on their calendar, needs Google's review of the app. That takes weeks and a privacy page. A pasted share link needs no review at all, which is why step 3 starts there.
- **A transcript is sensitive.** It is a record of what a named person at a sponsor said. It is read by the charity's members only, it never goes in a digest email, and the owner decides how long the audio is kept.
- **This repo is public.** No number, key, account id or real name goes in a card, a commit or a pull request. The key lives in the function's secrets.

## Questions for the owner

Each has a recommended answer. The build goes ahead on these if the owner says "the recommended ones".

1. **Which phone service?** Recommended: Quo, in an account of its own, on the Business plan. Start with the reps who call most.
2. **Whose number is it?** One number per charity, or one per rep. Recommended: one per charity. The sponsor sees the charity. The number and its whole history stay when a rep leaves, which is the same idea as Hand over in card #6.
3. **Who pays for the seats?** The app's owner, or each charity. Recommended: the owner pays for the trial, and it is decided again at ten reps.
4. **Is every call recorded?** Recommended: every call on the charity's number, with the notice spoken each time, after a lawyer has said the notice is enough.
5. **Who can read a transcript?** Every member of the charity, or only the rep who is locked in and the admins. Recommended: every member, the same as notes. A teammate who takes a relationship over needs them.
6. **How long is the audio kept?** Recommended: the transcript for good, the audio for one year.
7. **When does texting start?** Recommended: last, after calls have run for a month, and one charity at a time.
8. **Google: pasted links first?** Recommended: yes. The library takes a pasted share link and an uploaded file. Picking from Drive and making a meeting on the calendar come after Google's review.

## The plan

Smallest shippable first. Each step is one pull request. A step that changes `src/` waits for the owner's word before it is merged, and each migration goes through the SQL editor with the owner's OK.

1. **Calls land in History (M).** Migration: `phone_lines`, `phone_seats`, `calls`, read by members and written only by the function. Function `phone-webhook`. The Call button opens the phone app on the charity's number for a rep with a seat, and stays a plain dialer for everyone else. The History row with its summary and its two folds. A probe hides all of it until the tables exist, as cards #4 and #6 did.
2. **Calls coming in (M).** Missed calls and voicemail on the sponsor's page. **Calls to file** for numbers nobody matches, with a way to save the number on a contact. A push message to the rep who is locked in. The admin's line for a call made while locked in elsewhere.
3. **Materials (M).** Needs no phone account, so it can go first. A library per charity: a title and either a pasted link or an uploaded file kept in storage. **Add material** in the email composer. `send-email` learns to attach a file. The app checks that a pasted link opens without signing in, and says so when it does not. History shows what was sent.
4. **A meeting link (S).** Each rep saves a meeting link of their own once. **Add a meeting link** puts it in an email, and offers a follow-up at the meeting's time. A fresh link for every meeting, with a calendar invite, comes after Google's review.
5. **Texts (M).** After the registration is approved. A new note kind, text, which counts as contact the way a call does. A thread on the sponsor's page, a send box, STOP and HELP honoured, and a contact marked as having agreed before the first text can be sent.

## How to verify

There is no test database and no test framework. As with cards #4 and #6: `npm run build`, the migration run against a throwaway local database with made-up rows, and every screen clicked through at phone width against a stand-in with made-up records.

For the phone half, the service's messages can be replayed from saved samples with the numbers changed, so the function is tried without a real call. Then, on the live site, one real call between two phones the owner holds:

- Press Call on a test sponsor whose phone is the second phone. The phone app opens and shows the charity's number.
- Answer, say the notice, talk for a minute, hang up.
- Within a few minutes the sponsor's History shows the call, then its summary, then its transcript.
- Call the charity's number from the second phone and do not answer. The missed call and the voicemail show on the same page.
- Call from a phone no sponsor has. It shows under **Calls to file**.
- Sign in as a member of another charity. None of it can be seen.

Gotchas already known:

- The same phone number can sit on two sponsors, or on a sponsor and one of its contacts. A call that matches more than one goes to **Calls to file** and is never guessed.
- A sponsor's main switchboard number will match many calls to different people there. The match is to the sponsor, and the contact is left for the rep to pick.
- A rep with a seat can belong to two charities. The number the call went out from says which charity the call was for.
- Recording links from a phone service can stop working after a time. If the audio is to be kept for a year, copy it to storage when it arrives.
- The functions that send an email do not check the lock (card #6, known gaps). Step 3 touches `send-email`, so that is the moment to fix it.
