---
name: "Calls, texts and meetings from the app: every conversation with a sponsor kept in its History, calls recorded with a transcript, and materials sent in two taps"
number: 7
group: gated
status: asked 2026-12-06 by the owner · designed with a mock-up the same day · the owner chose Twilio as the phone service and said to build step 3 · step 3, the materials library, was built, merged as pull request 34 and switched on 2026-12-06 on the owner's word, with its migration applied and its two functions deployed · the owner opened the Twilio account and took it off its trial on 2026-12-06 · no number is bought, because Twilio's compliance profile is unfinished and the owner has not picked a number · on 2026-12-07 a session checked this card against the repo, read Twilio's public pages on sub-accounts and on signing, and put questions 2 to 8 to the owner · the owner answered "the recommended ones" the same day · step 1, calls from the app, was built and merged as pull request 52 on 2026-12-07 on the owner's word · it is not switched on: its migration is not applied and its functions are not deployed · step 4, the meeting link, was built on 2026-12-07, checked against a stand-in, and merged as pull request 65 the same day on the owner's word · the live site carries it, hidden: its migration is not applied · steps 2 and 5 are not built · later on 2026-12-07 a session given this card alone checked it against the code and the server again, read Twilio's pages on the profile's form and on the transcript request, and opened Twilio's sign-in page and the live site's for the owner · it changed nothing at Twilio, in the database or on the server · the meeting link's migration was run that evening by the card #10 session on the owner's word, and this card's session then saw Meeting link in Settings and in the composer on the live site, signed in as the owner · no link is saved and no email has gone with one · a third session that day found `node scripts/phone-replay.mjs` failing on `main`: pull request 70 (card #6) had made the lock a warning and taken the refusal out of `phone-call`, and the replay still expected it · it fixed the replay, which now passes fourteen checks, put this card's lock wording right, and read the server again: nothing of step 1 is on it · on 2026-12-10 a session given this card ran step 1's migration through the SQL editor, on the owner's yes and with the owner signed in to the dashboard, and read it back: the three tables, their rules, the private bucket and the daily job are there, and every table is empty · the same day, on the owner's yes, it deployed `phone-call` and `phone-webhook` from `main` as it stood then · no Twilio secret is set and no charity has a line, so nothing a rep can use has changed · the owner finished Twilio's compliance profile the same day and Twilio approved it at once, as a direct customer and not as a reseller · the same day a session made the first charity's sub-account on the owner's yes, and the owner bought one local number in it, a Dallas 945 at $1.15 a month · the line's row went into `phone_lines` the same day, on the owner's choice under a sandbox charity first, so the test call leaves nothing in a real charity's History · the owner set the two Twilio secrets and proved a phone, which showed the secrets are right and calls go out · pull request 138 mended Call on a sponsor's page · two real calls between two phones went through the same night, each with its notice, its recording and its History note · both transcripts failed with Twilio's error 46009, which is the open fault · the owner asked for calls spoken through the browser as a second button · later on 2026-12-10 the charity's own Twilio profile was approved and its number put on approved SHAKEN/STIR and Voice Integrity registrations · pull request 147 reminds a super admin to set up each new charity's phone line · pull request 153 shows a ringing panel from the press of Call · a full call went through with it · Twilio then named the transcript fault: its AI/ML addendum is not accepted · the owner asked for live transcription to be researched, not built · the session stopped there, with "Start here, 2026-12-10 evening" under "Pick up here" as its hand-over · a later session that day read where Twilio's addendum is accepted and, on the owner's yes, built browser calling, "Talk here", in pull request 166 · pull request 166 was merged the same day on the owner's yes, and its migration was run through the SQL editor and read back · `phone-call` and `phone-webhook` were deployed again from `main` the same day on the owner's yes, with Talk here in them · the owner made the charity's API key at Twilio and saved the function secret, and the line's switch was turned on, all on 2026-12-10 · the first Talk here call connected and the sponsor heard nothing, because the browser gave the page a silent microphone; pull request 179, merged the same evening, makes Talk here find one that gives sound before it rings anyone; no call has been made with it yet · later that night pull requests 180, 183, 184, 187 and 188 gave every call one screen with the call script and the FAQ, grouped the sponsor page's buttons and named Talk here "Call here", added "Test my microphone", and added "My phone is not ringing", each merged on the owner's yes · the owner accepted Twilio's AI/ML addendum in the charity's sub-account · the transcript request was then refused as malformed until pull request 189 left out `inputSource`, and filed as failed until pull request 190 read Twilio's status in capitals · the first transcript came back on 2026-12-11 at 01:16 UTC · pull requests 191 and 192 gave Call here a volume slider for the other side, up to 500% · pull request 193 gave a charity's admins a switch for the recording notice, and its migration was run · every function deploy was on the owner's yes, ending at `phone-call` version 5 and `phone-webhook` version 9 · the owner stopped every session at about 02:15 UTC on 2026-12-11, with the recording notice switched off on the line and no call made since; "Start here, 2026-12-11 wind-down" under "Pick up here" is the hand-over, in pull request 194, which waits on a yes
summary: >
  Today the Call button opens the rep's own dialer and the app only notes that a call was started.
  The owner wants calls made and taken through the app's own number, recorded, with a transcript
  a teammate can read on the sponsor's page. Later: texts in the same History, marketing
  materials pulled in from Google Docs or attached to an email, and a video call link made and
  shared from the sponsor's page. The app does none of the heavy work itself. Twilio carries the
  calls, records them and writes the transcripts, and the app files what it sends back.
next: Read "Start here, 2026-12-11 wind-down" at the top of "Pick up here" first. In short: Call and Call here work end to end in a sandbox charity, with the notice, a recording, a History note and now a transcript. Every pull request, migration and function deploy of this card is merged, run or deployed, but for pull request 194, the card's notes, which waits on a yes. The recording notice is switched off on the line and no call has been made with it off: one short call proves it. Then read the first transcript on the page, try Call here and "My phone is not ringing" on a real phone, and, on the owner's yes, move the line to the first charity. Then step 2, calls coming in. Live transcription is researched and not built. The ticket at Twilio about the main profile's classing still gates the other two charities. Steps 3 and 4 each wait on one real use and one email on the owner's yes.
size: L as a train of five (L · M · M · S · M)
blocker: Nothing in the code. Transcripts work since 2026-12-11. What waits: the owner's yes to move the line from the sandbox charity to the first charity; Twilio's answer on the ticket about the main profile's classing, before the other two charities get profiles, the addendum and texting; the owner's word on whether the recording notice stays off (item 10 under "What only the owner can do"); step 3 waits on the owner naming the first link and file and the address the test email goes to; step 4 waits on the owner saving their own link in Settings and on the same kind of yes to one email.
---

# Calls, texts and meetings from the app (#7)

The mock-up is `mock-up.html` beside this card. Every name and number in it is made up.

## Pick up here

### A line is kept from Admin, as built 2026-12-11

Asked by the owner on 2026-12-11 ("Yes, build it" to a screen for assigning a phone number to a charity). Until then a line was added or moved by hand in the SQL editor. Read the pull request's state on GitHub, and whether its migration has run, before believing any of this is live.

- **The migration `supabase/migrations/20261211170000_phone_line_admin.sql`**, owed until it is pasted into the SQL editor: four columns on `phone_lines` (`added_by`, `retired_at`, `retired_by`, `moved_from`, none granted to anyone signed in) and six functions, each for a super admin alone: `add_phone_line`, `move_phone_line`, `retire_phone_line`, `set_line_talk`, `set_line_inbound`, `list_phone_lines`. Its read-back is in its header and should answer 4, 6, 0, 0. It drops nothing and is safe to run twice. No function under `supabase/functions/` changed, so no deploy is owed.
- **The screen**: on a charity's admin page, the Phone line card. No line: "Add this charity's line" (the number, the Twilio account's id, and the number's id, which may be left empty). A line: a button each for Call here and calls coming in beside the one texts had, "Move this line to another charity" with a picker of the charities that have none, "Retire this line", and the charity's earlier lines. Admin has "Phone lines": every number in use and its charity, the charities with none, and the retired lines. All of it is hidden until `list_phone_lines()` answers, so the site is as it was before the migration.
- **One number on two charities was already impossible** and still is: the unique indexes `phone_lines_live_number` and `phone_lines_one_live_per_charity`. The functions refuse first, in words the screen shows.
- **A move never changes a row's charity.** It retires the old row and makes a new one on the other charity, in one transaction. Calls and texts already filed keep their `charity_id` and their `line_id`, and stay in the old charity's History; a recording, transcript or delivery report that lands late still finds its row by id. The new row carries the number and Twilio's ids for the account (the Call here app and the transcription settings too), and starts as a new line does: **Call here, calls coming in and texts off, the recording notice on with the built-in wording.** Who agreed to texts (`text_numbers`) stays with the old charity. This replaces what steps below said about a moved line taking its switches with it.
- **Retiring** makes the row inactive and stamps who and when. Nothing is deleted, here or at Twilio, and the number can be added again.
- **Checks**: `bash scripts/phone-line-admin-check.sh`, 65 checks on a throwaway Postgres with the five phone migrations and this one (who may do what, the shapes, a duplicate refused, a move leaving history where it was, switches off after a move, the four functions' own lookups after a move and after retiring); `node scripts/phone-lines-check.mjs`, 71 checks of the rules and of the card and the list drawn to text; one new check each in `scripts/phone-replay.mjs` (30) and `scripts/text-replay.mjs` (24), playing the real functions after a move. Never pressed in a browser when this was written.
- **Moving the one real line to the first charity is still the owner's own act**: on the sandbox charity's admin page, pick the charity, read the question, press. Then, on that charity's page, turn on what it needs, prove a phone there and make one call.

### Start here, 2026-12-11 wind-down

Written by the session that took this card from the evening of 2026-12-10 into the night of 2026-12-11, as the owner stopped every session. It replaces "Start here, 2026-12-10 evening", below, which is kept as it was written. Everything this session built is merged into `main`, every migration it added is run and read back, and every function deploy it was asked for is done. The one thing not merged is pull request 194, the card's notes, this section included, which waits on the owner's yes. The detail is in the log under the older hand-over, oldest first.

**Where it stands, 2026-12-11 at 02:17 UTC**

| Part | State |
|---|---|
| Twilio | As in the older hand-over, and also: one Standard API key in the first charity's sub-account, for Call here, and Twilio's AI/ML addendum accepted **in that sub-account only**. The other two charities have no profile at Twilio yet, as far as this card knows. The ticket about the main profile's classing was not looked at again. |
| The line in the app | One row in `phone_lines`, **still under a sandbox charity**. Active. Call here on (`talk_enabled`), its Twilio app made. **Recording notice off** (`notice_enabled` false): no session turned it; it was turned in Settings after the switch went live. |
| Functions | `phone-call` version 5, deployed 2026-12-11 00:38 UTC at pull request 188. `phone-webhook` version 11, deployed 06:42 UTC at pull request 213 (version 10 was 06:17 UTC at pull request 200, version 9 01:34 UTC at pull request 193). Neither has changed on `main` since. Secrets: the two Twilio secrets, and one `TWILIO_VOICE_KEY_` secret named for the sub-account, all set by the owner. |
| Migrations | **A seventh, `20261211170000_phone_line_admin.sql` (the Admin screen for lines), is owed**: see "A line is kept from Admin", above. **The six before it are run.** `20261211070000_phone_calls_in.sql`, step 2's, was run in the SQL editor on 2026-12-11 at 07:13 UTC and read back as expected: `call_columns` 5, `line_switch` 1, `functions` 2, `status_widened` true, `lines_taking_calls` 0. The five before it are run and read back: `20261207090000_materials.sql`, `20261207150000_phone_calls.sql`, `20261207180000_meeting_links.sql`, `20261210200000_phone_talk_here.sql` and `20261211010000_phone_notice_switch.sql`. |
| Calls on record | Sixteen, all in the sandbox charity on its test sponsor, ten of them completed: eleven with Call, five with Call here. Ten History notes written by calls, all there too. One proved phone in `rep_phones`, the owner's. |
| Call | Works end to end: the rep's phone rings, 1 is pressed, the sponsor rings, the notice when it is on, the recording, the History note. |
| Call here | Works end to end in Chrome on a computer, with both sides heard since pull request 179. Not tried on a phone. |
| Transcripts | **Work.** The first came back on 2026-12-11 at 01:16 UTC, with nine turns. Nobody has read it on the page yet. |
| On the site since the older hand-over | One call screen for Call and Call here, with the call script and the FAQ (pull request 180). The sponsor page's buttons in three groups, with Talk here named "Call here" (183, 187). "Test my microphone" (184). "My phone is not ringing", and what to try (188). A sponsor opened while the top bar is on another charity switches the top bar to its own (188). "Their volume" on Call here, from 50% to 500% (191, 192). "Recording notice" in Settings, for a charity's admins (193). |

**Not proven yet**

- A call with the recording notice off. The switch is off now, so the next call is the test.
- That `set_recording_notice` refuses a member who is not an admin.
- A real press of "My phone is not ringing", and "Save as a contact" opening in a phone's contacts.
- Call here on a phone: whether a call lives through the screen locking, and whether the volume slider changes what is heard there. No call has been made above 300%.
- The first transcript read on the page, with each turn under the right side.

**What to do next, in order**

1. **One short call with the notice off**, on the test sponsor in the sandbox charity, both sides talking. The other side should hear nothing before being joined. Then read the row (`select notice_off, notice_played_at, transcript_status, last_error from public.calls order by created_at desc limit 1;`): `notice_off` true and `notice_played_at` empty. History should read "Recorded without a notice". Whether the notice stays off is the owner's: item 10 under "What only the owner can do".
2. **Read the first transcript** in the test sponsor's History, and say whether each turn sits under the right side.
3. **Try Call here on a phone**, with the slider, and press "My phone is not ringing" once while the phone rings.
4. **Move the line to the first charity**, on the owner's yes. Since 2026-12-11 this is a button on the sandbox charity's admin page and not a statement: see "A line is kept from Admin", above. The line no longer takes its switches with it: Call here, calls coming in and texts come back off on the first charity, and the recording notice on. An admin of the first charity should look at "Recording notice" in Settings before its first real call. Then the owner proves a phone there and makes one call.
5. **Step 2, calls coming in, is built and hidden** (pull request 213, 2026-12-11): "Step 2 as built". What is left, in order: its migration in the SQL editor; then, each on the owner's yes, the two addresses on the number at Twilio, the line's switch, and one real call in from a second phone.
6. **Live transcription** is researched and not built: "To research next: live transcription", which since 2026-12-11 ends in "The way recommended", with its cost and what is still unknown. Build nothing for it before the owner decides.
7. **Step 5, texts, is built and hidden** (pull requests 229, 235 and 236, 2026-12-11): "Step 5, texts, as built". Sending still waits on the texting registration at Twilio, which only the owner can make. All three are merged and the two functions are deployed. What is left, in order: the migration in the SQL editor; then, each the owner's, the registration, the number's address for incoming texts, the line's switch, and one real text.
8. **Steps 3 and 4**: one real use and one test email each, on the owner's yes. "What closes this card" has them.

**Noticed and not done**

- The tutorial's picture of the sponsor page still shows the old row of buttons. It is the tutorial's, not this card's.
- Nobody has looked at "Call here" on a Calendar row.
- ~~The super admin's "Phone line" card, from pull request 147, lists the steps at Twilio for a new line, and not the Call here steps: the API key, its secret and the switch.~~ Done later on 2026-12-11, in pull request 202: "Since the wind-down", below.
- ~~`phone-webhook` answers 204 to an unsigned transcript message about a recording it does not know. It writes nothing; it could refuse first.~~ Done later on 2026-12-11, in pull request 200, and deployed: "Since the wind-down", below.
- The "Phone line" card does not say that transcripts need Twilio's AI/ML addendum accepted in each charity's sub-account. It is accepted in one sub-account only, and a line in another would record calls and file no transcript.
- Each statement this card ran in the SQL editor is kept there as a private query, under a name the dashboard made up. Each holds a file or one statement and nothing else, and the owner may delete them.

**How a session works here, what changed**

- Checks: `npm run lint`, `npm run build` and `node scripts/phone-replay.mjs`, **29 checks** since pull request 213 (23 since 200, 22 since 193). The rest of "How a session works here", in the older hand-over, still holds.
- To look at the call screens without a call: build the site with a throwaway Vite config that points `@twilio/voice-sdk` at a small fake module, and serve the build with a stand-in backend that answers `phone-call` with a `calls` row and lets a check move that row's `status`. Fake the page's microphone too, since the browser pane will not hand one over. Delete the throwaway config before committing.
- Every function deploy went from a copy checked out at `origin/main` as fetched, with nothing changed in it, after reading that no call was in progress. Each function was then asked once with made-up values: `phone-call` answers 401 with no sign-in; `phone-webhook` answers 404 for a call that does not exist and 403 to an unsigned `talk` step.

**Since the wind-down, 2026-12-11 morning (UTC)**

A later session, working without the owner under the run's standing yeses, with no call placed and nothing touched at Twilio or in the database:

- **`phone-webhook` refuses a transcript message Twilio did not sign, before it looks anything up** (pull request 200, merged 06:16 UTC). The signature and the body's hash are checked first, against the account the message names, as the `talk` steps do. A signed message about a recording that is not ours is still answered 204. The replay script has a check for it, the twenty-third, which fails against the function as it was.
- **Deployed 06:17 UTC**, `phone-webhook` alone, version 9 to 10, from `main` as fetched at that merge, unpacked into an empty folder, with `--use-api` and no sign-in check. Whether a call was in progress could not be read from that session; the change touches the transcript step alone, so a call under way is carried the same by either version. Asked once each with made-up values, before and after: an unsigned transcript message answered 204 before and **403 after**; a call that does not exist 404; an unsigned `talk` step 403.
- **The super admin's "Phone line" card lists the Call here steps** (pull request 202): the Standard API key in the charity's sub-account, the function secret and how it is named and shaped, and the line's switch. A charity with no line gets them under the steps at Twilio. A charity with a line reads "Call here is on for this line", or "off", with the three steps. Where the switch cannot be read the card says nothing about it. A sandbox charity with a line shows the same. The New charity page is not changed. Checked by rendering the card to text for each case with made-up rows; **not yet looked at on the live site**: a super admin opens Admin, Charities, the sandbox charity that holds the line, and should read "Call here is on for this line" under the number.
- **Step 2 was read against its design and not built.** The design leaves nine calls open, the first of them where a call coming in rings, which "Talk here as built" hands to step 2, and the second leaning on whether the recording notice stays off. They are in "Step 2, calls coming in: what is open before a build", each with a pick, and were sent to the run's main session for the owner's one sheet. No answer had come when this was written.
- **The live-transcription research is finished as far as reading goes** (points 2, 3 and 5, and the rest of 4): "Read on 2026-12-11" and "The way recommended". In short: Twilio's own live transcription, the pieces kept in a small table and read by the call screen every second or so, the batch transcript kept as the record; about $0.027 a minute more. An edge function cannot hold a socket for a whole call, so the other way, our own speech service, cannot run on Supabase; it could run on the Cloudflare Worker's platform this app already uses, as a second choice (read the same day, after the owner asked). Six things only a real call can say are listed there.
- **The owner answered step 2's nine calls the same morning: "picks are fine"**, relayed by the run's main session. Step 2 was then built to those picks, in pull request 213: "Step 2 as built". The yes did not cover any change at Twilio, switching a line's incoming calls on, or any real call.
- **Step 2 is built and walked, and nothing of it is waiting on a session** (2026-12-11, 07:13 to 07:56 UTC): the migration is run, and the Calendar line, the Calls page, filing, "Not a sponsor", "Put it back", a voicemail's row and phone width have each been looked at and passed. See "Step 2 walked", near the end of "Step 2 as built". What is left is the owner's alone: the number's two addresses at Twilio, a line's switch turned on, one real call in. Anyone building on `calls` reads "What other work on these tables must keep" there first.
- **Step 2 merged at 06:42 UTC and `phone-webhook` was deployed at once**, alone, version 10 to 11, from `main` as fetched at that merge, unpacked into an empty folder, with `--use-api` and no sign-in check. Asked once each with made-up values: an unsigned `incoming` answered 400 before (no such step) and **403 after**; an unsigned `in-status` 403; `in-take` for a call that does not exist 404; and the older answers as before (unsigned transcript 403, unsigned `talk` 403, GET 405). **Its migration is not run yet**, so the function turns every incoming call away, and no line's switch is on. Nothing at Twilio was touched and no call was made.
- **To render the card without a browser:** from the repo's top folder, a Node script that sets a made-up `VITE_SUPABASE_URL` and key and an empty `WebSocket` class, starts Vite in middleware mode, loads the card with `ssrLoadModule`, seeds a `QueryClient` with the rows (`['phone_tables']`, `['phone_line', <charity>]`, `['phone_line_talks', <line>]`) and prints `renderToStaticMarkup`. Nothing is fetched.

### Start here, 2026-12-10 evening (replaced by the one above)

Written by the session that worked this card all day on 2026-12-10, as it stopped, for whoever picks it up next on any computer. Everything it changed is merged into `main`; it left no branch, pull request or draft open. The sections after this one are the day-by-day log, oldest first, and keep the detail.

**Where it stands**

| Part | State |
|---|---|
| Twilio main account | Off trial. Primary profile approved, business identity "Direct". |
| First charity's sub-account | Its own secondary profile approved. One local 945 number in it, on an approved SHAKEN/STIR registration and an approved Voice Integrity registration. |
| The line in the app | One row in `phone_lines`, under a **sandbox** charity for testing, not yet the first charity. |
| Functions | `phone-call` (version 3) and `phone-webhook` (version 4) deployed from `main` at pull request 166, with Talk here's actions and steps; `phone-webhook` keeps Twilio's own words in `calls.last_error` since pull request 146. The two Twilio secrets are set. |
| Calls | Work end to end: the rep's phone rings from the line, the rep presses 1, the sponsor's phone rings, a spoken notice, a recording in the `call-recordings` bucket, a note in the sponsor's History. Last proved by the owner at about 13:48 Central on 2026-12-10, with the new ringing panel on screen. |
| Transcripts | **Refused.** Twilio's words: "Account must accept 'Predictive and generative AI/ML features addendum' to use transcription". |
| Talk here | Merged in pull request 166 and **switched on in the sandbox charity, 2026-12-10. One call placed: it connected and the sponsor heard nothing, for a silent microphone. Pull request 179, the fix, is merged and not yet tried with a call.** A second button beside Call: the rep talks through the computer and no phone rings on their side. Its migration is run, both functions are deployed with it, the charity's API key is made and saved as a function secret, and the line's switch is on. It shows on a computer with a microphone, not on a phone; **pull request 180, merged the same evening and not yet tried with a call, lets phones in and gives every call one screen with the call script and the FAQ on it.** "Talk here as built" has what is in it; its step 7, one real call, is what is left. Pull request 183, merged the same evening, names its button **Call here**. |
| Screens | Pull request 153: a ringing panel from the press of Call until the sponsor answers. Pull request 147: on the New charity page and each charity's admin page, a super admin is reminded to set up the charity's phone line at Twilio. |
| Owner's phone not ringing | Seen twice on 2026-12-10, then it rang. Twilio's Insights showed the carrier took the call and never passed it on. Likely the carrier's spam screening on a new number; Voice Integrity should help within 24 to 48 business hours. Keep test calls few. |
| Twilio support | A ticket asks Twilio to change the main profile to "ISV Reseller or Partner" and to confirm nothing approved is lost. Find it in the Help Center (`help.twilio.com`) under "Ticket history", signed in to the main account. Its number is not written here. Twilio's form showed the charity's secondary profile as "ISV" though the primary says "Direct"; worth raising with the agent. |
| Other two charities | Each its own legal body with its own EIN. Their Twilio profiles wait on the ticket's answer. Both are marked sandbox in the app; taking that mark off is a live-record change and the owner's. |

**What to do next, in order**

0. **Talk here can be switched on at any point**, beside the steps below: it does not wait on the transcript. Its order is under "Talk here as built".
1. **The owner accepts Twilio's AI/ML addendum.** Owner's, since it is accepting terms. Where Twilio offers it was read from Twilio's documentation later on 2026-12-10, and not yet seen in the console: **Communications > Voice > Settings > Privacy & Security**, under the heading "These features are subject to the predictive and generative AI/ML features addendum", where the terms are read and accepted and then **Save** is pressed. The older console has it under Voice, Settings, General. That is from [Twilio's ConversationRelay onboarding page](https://www.twilio.com/docs/voice/conversationrelay/onboarding); the transcription pages name the addendum and no place to accept it. Which account must accept is still not said on any page: the transcript request is signed as the sub-account, so look in the charity's sub-account first, then the main account. A session may open the pages and point at the button, and press nothing.
2. **One call of about a minute** on the test sponsor in the sandbox charity, both sides talking. Then read the call's row (`select status, recording_status, transcript_status, last_error from public.calls order by created_at desc limit 1;`), and the transcript in the sponsor's History. If it still fails, `last_error` now carries Twilio's words.
3. **Move the line to the first charity**, on the owner's yes. This was one statement in the SQL editor that changed the row's charity; do not run it now. Since 2026-12-11 a move is "Move this line to another charity" on the charity's admin page, which retires the row and makes a new one: "A line is kept from Admin", at the top of "Pick up here". The owner proves a phone in that charity's Settings and makes one call there.
4. ~~**Build browser calling, "Talk here"**, as its own pull request.~~ Built later on 2026-12-10, in pull request 166, on the owner's yes to begin while the addendum waits. The owner's order had been: transcript first, then this, then step 2. What is left is switching it on and one real call: "Talk here as built".
5. **Build step 2, calls coming in**, as its own pull request, with screens that stay hidden until its tables exist. Its rule, "only after step 1 has made a real call", is met.
6. **Research live transcription** when the owner asks for it: "To research next: live transcription", below. Build nothing for it before the owner decides.
7. **Step 5, texts**, waits on Twilio's texting registration for each charity, which waits on the ISV answer.
8. **Steps 3 and 4**: each needs one real use on the live site and one test email, each email on the owner's yes. "What closes this card" has them.

**Browser calling, "Talk here": the plan the owner agreed**

Built to this plan in pull request 166. "Talk here as built", further down, says what was built, where it differs, and what its two unknowns turned out to be.

The owner asked on 2026-12-10 for a second button that lets a rep talk through the web app, with no phone. Call, which rings the rep's phone, stays as it is.

- **How:** Twilio's Voice JavaScript SDK (`@twilio/voice-sdk`) in the page. `phone-call` gains an action that mints a short-lived Access Token with a Voice grant for the signed-in rep. That needs, in the charity's sub-account, an API key (its id and secret, set as function secrets by the owner) and a TwiML App whose voice address is a new `phone-webhook` step. That step answers with the same notice, recording and `<Dial>` to the sponsor as Call, from the charity's number.
- **What the rep sees:** a "Talk here" button beside Call, on a computer only at first, then in-call controls: mute, a keypad for menus, and hang up. The ringing panel and the bar from pull request 153 follow the call as they do now.
- **A small migration:** how each call was made (phone or browser) on `calls`, and the TwiML App's id on `phone_lines`. Run through the SQL editor on the owner's yes, never `supabase db push`.
- **Limits:** the call lives in the browser tab and ends if the tab closes. Phones' browsers do not keep a call going in the background. The browser asks for the microphone the first time. A call coming in would ring the browser only while the app is open.
- **Cost, from memory and to check on Twilio's pricing page:** about $0.004 a minute for the browser leg against about $0.014 for ringing a phone, plus the sponsor's leg either way.
- **Not known, to find out first:** whether an API key made in the main account can mint tokens for a sub-account, or each sub-account needs its own; and which account's token signs the TwiML App's requests to `phone-webhook` for a sub-account. "Whose secret signs a message", below, has what was settled for Call.

**How a session works here**

- Work in a git worktree of your own, from a freshly fetched `origin/main`. Deploy functions only from such a copy: `supabase functions deploy phone-call --project-ref <ref>` and `supabase functions deploy phone-webhook --project-ref <ref> --no-verify-jwt`. The Supabase project is production and shared with other apps.
- Checks: `npm run lint`, `npm run build` and `node scripts/phone-replay.mjs` (eighteen checks since pull request 166, four of them for Talk here). There is no Deno on the Mac used so far, so functions were not type-checked on their own. `scripts/standin-backend.mjs` serves the built site with made-up rows; for the phone screens, add a `phone_lines` row, a proved `rep_phones` row and an answer to `/functions/v1/phone-call` that adds a `calls` row, and change that row's `status` to walk the panel through its steps.
- Twilio's call log in the One Console sits in a frame; open the frame's own address, `www.twilio.com/console/voice/calls/logs?x-target-region=us1&__override_layout__=embed`, to read it. A call's "Insights Summary" tab shows the far carrier, the last SIP response and the call state, filled in some minutes after the call.
- "What a session may not do here", below, still holds in full: nothing from the Twilio account in the repo, a pull request or a chat; no password, code or ID typed; no purchase, migration, live-record change, secret or email without the owner's yes.

This is where the session of 2026-12-06 stopped on the phone steps. It drove the owner's own browser, with the owner signed in to Twilio. Nothing was bought.

A session on 2026-12-07 did not sign in to Twilio and changed nothing there. It did three things:

- **It checked this card against the repo.** Pull requests 33 to 37 are merged and none is open. The materials migration, `send-email`, `check-link` and the library's screens are in `main` as this card describes them. `npm ci` and `npm run build` pass on `main`.
- **It read Twilio's public pages** for items 2 and 4 of "The order from here". What they say is under "What Twilio's own pages say".
- **It put questions 2 to 8 to the owner**, each with its recommended answer. The owner answered "the recommended ones" the same day.
- **It built step 1**, calls from the app, in pull request 52, which the owner had merged the same day. Its migration is not applied and its functions are not deployed. "Step 1 as built" says what is in it, how it was checked and how to switch it on.

Later on 2026-12-07 the owner gave each open card a session of its own. This card's session changed nothing at Twilio, in the database or on the server. What it found:

- **`main` still builds and the replay still passes.** `npm ci`, `npm run build` and `node scripts/phone-replay.mjs`, thirteen checks, on `main` at pull request 66.
- **The server is as this card says.** The Supabase CLI on that Mac is signed in. It lists no `phone-call` and no `phone-webhook` among the deployed functions, and no secret whose name starts with `TWILIO`. Names only were read, never a value.
- **The meeting link's migration is run.** The card #10 session ran it that evening on the owner's word, and its check read 1. The phone migration is not run, and is this card's.
- **Step 4 was then seen on the live site**, with the owner signed in to the browser pane. Settings shows **Meeting link** with an empty box. On a sponsor's page the composer shows **Add material**, saying the library is empty, and **Meeting link**, saying no link is saved and pointing to Settings. Nothing was typed, saved or sent.
- **Settings does not show "Your phone"**, as expected with the phone migration not run.
- **Twilio was not read.** The browser pane showed Twilio's sign-in page each time it was opened, so where the profile stands is still not known.
- **The transcript request matches Twilio's pages as they read today**, with two things added. See "The profile's form, and the transcript request".
- **It asked the owner** to sign in to Twilio and to the live site, where the compliance profile stands, and which link and file go in the library first.

A third session that day, on `main` at pull request 75, changed nothing at Twilio, in the database or on the server. What it found:

- **The replay was failing on `main`.** Pull request 70 (card #6) made the lock a warning and took the refusal out of `phone-call`. `scripts/phone-replay.mjs` still expected the refusal and stopped at its fourth check. The script is put right in the same pull request as this note: a rep locked in elsewhere now gets the call, and the replay passes fourteen checks. The function itself was right and is not changed.
- **This card said "refused" in six places.** They now say what pull request 70 built: the screen warns, Call asks first, and nothing on the server refuses.
- **`npm ci` and `npm run build` pass.**
- **The server, read again, names only.** No `phone-call` and no `phone-webhook` among the deployed functions. No secret whose name starts with `TWILIO`. Asked with the site's public key, the live API says `phone_lines`, `rep_phones` and `calls` do not exist, and that `meeting_links` and `materials` do.
- **The browser pane was signed out of the live site**, so step 3 and step 4 were not looked at again. Twilio was not opened.
- **It gave the owner one list** of what only the owner can do, in order. It is "What only the owner can do", below.

A session on 2026-12-10, given this card alone, with the owner at hand:

- **Step 1's migration is run.** The owner said yes and signed in to the Supabase dashboard in the session's browser pane. The session put `supabase/migrations/20261207150000_phone_calls.sql` whole into the SQL editor, checked the editor's text against the file by its SHA-256, and ran it. The editor asked first, as "Notes for any session" says it does, for the four `drop policy if exists` lines. It answered "Success. No rows returned".
- **It was read back.** Three tables, each with row level security on and one read rule. No table-wide grant to a signed-in or signed-out visitor. A signed-in member may read 6 columns of `phone_lines`, 4 of `rep_phones` and 22 of `calls`, and none of them is one of Twilio's ids or a code field. The bucket `call-recordings` is private. The job `charitytooling-phone-audio-sweep` is scheduled daily. All three tables are empty.
- **Nothing a rep can use has changed.** No charity has a line, so Call is still the rep's own dialer. Later that day, with the owner signed in to the live site in the pane, Settings showed **Your phone** for the first time, saying the charity has no phone line yet, so Call opens your own dialer. **Meeting link** was there with an empty box.
- **Both functions are deployed**, on the owner's yes, typed in the session: its own permission check refuses a deploy without one. They went from a working copy checked out at `origin/main`, fetched just before, at pull request 133. Each is at version 1. `phone-call` checks for a sign-in and `phone-webhook` does not.
- **Each was then asked once, with made-up values and no sign-in.** `phone-call` answers 401. `phone-webhook` answers 503, "phone-not-configured", with no signature and with a forged one: it refuses everything until the two Twilio secrets are set. A secret set later is read on the next request, so neither function needs deploying again for it.
- **`npm ci --ignore-scripts` and the replay pass** on `main` as it stood that day: fourteen checks.
- **Twilio and the live site were signed out** in the pane until the owner signed in to each, later the same day.
- **Twilio's compliance profile is approved.** With the owner signed in, the session found it as a draft and opened its form, which starts with a consent only the owner can give. The owner pressed on, passed the identity check and filled in the form. Read back minutes later, the profile said **Approved**. There was no week's wait. The session typed and pressed nothing in the form. See "What is done at Twilio".
- **The first charity has a sub-account and a number.** The owner chose a sub-account over the main account and asked for a Dallas code. The session made the sub-account, named for the charity, and searched in it. The owner picked the number and bought it. See "What is done at Twilio" and "What the number search showed".
- **Two things about the pane.** A paste from the Mac's clipboard does not reach the SQL editor, and the page may not read the clipboard. The file went in through the editor's own text model, and the hash is what says it arrived whole. And a session can read the database's shape and counts through the Supabase connector, with nobody signed in: that is how the read-back was made.

- **The two secrets are set**, by the owner, in the Supabase dashboard. Read by name only. `phone-webhook` stopped answering "phone-not-configured".
- **The owner proved a phone in Settings.** The line called it and read the code, and the code was taken. So the main account's id and token are right, a call placed with them from the sub-account's number goes out, and voice is not held back on the new account. That was the first request this code ever made to Twilio.
- **Call was greyed out on the test sponsor, and pull request 138 mended it.** The sandbox charity has a sponsor for this, "Test sponsor, card 7", with one person and no phone on the person. The owner typed a number in "Phone on their website", and Call stayed grey: the sponsor's page read only the primary person's phone. The Calendar row and `phone-call` already fell back to the website phone, then the filing phone. The page now does too. Merged and seen live the same night.
- **The first press of Call was refused, rightly.** The number on the sponsor was the owner's own proved phone, and the page said "That is your own number, or the charity's line." Nothing rang and no row was written to `calls`.
- **The owner then removed the proved phone in Settings**, and Call "did nothing". With no proved phone, Call is the plain dialer link again, which does nothing in a desktop browser. Each press still writes an "Initiated call" note: the test sponsor has two.
- **The first try with two different phones ended "You did not pick up and press 1".** The owner proved a phone again and put a second number on the sponsor. The line rang the proved phone, the call was answered within two seconds, and no key was pressed, so the sponsor's number was never dialled. The row reads `rep_missed`. The owner had described it as "it tries to call from my computer".
- **Then two real calls went through, the same night.** The owner's phone rang, the owner pressed 1, and the second phone rang. Both rows read `completed`, with the notice played, a dial id, a recording stored in `call-recordings` (2 and 4 seconds long), and a History note, "Call through the app, under a minute. Recorded." The owner's words: "it called the other phone, which is just wonderful."
- **Both transcripts failed.** `transcript_status` is `failed` and `last_error` is `transcript: configuration 403 46009` on both rows. That is the request that makes the line's transcription configuration, at `/v2/Configurations/Transcription`, signed with the sub-account's own id and token. Twilio's page for 46009 says "Access to the requested configuration is forbidden", with causes "belongs to another account" or "insufficient permissions". No configuration id is saved on the line, so every call asks again and fails the same way. Not yet looked into: whether the request wants the main account's credentials or an API key, and whether Twilio's transcription product must be switched on for the account first. The recordings are kept, so a transcript can still be asked for once this is mended. Both calls were also only a few seconds long: the next test should have a minute of talk on both phones.
- **What was ruled out about the refused transcript, the same night.** The sub-account's console has the page, under Communications, Voice, Transcriptions, with a "Create configuration" button and no configurations. Its Settings tab has one switch, about real-time transcription, and nothing to turn batch transcription on. The sub-account's and the main account's error logs in the console are empty. Twilio's pages for batch transcription list no 403 for making a configuration; a changelog from May 2026, when it was in beta, said access had to be asked for on that console page, and the October 2026 changelog that calls it generally available says nothing either way. Twilio's examples sign with an API key; the May changelog says the account's id and auth token. So the cause is not known. Pull request 146 makes `last_error` keep Twilio's own words, so the next refused call says why. Another way through, not tried: make the configuration in the console, with the webhook's `?step=transcript` address as its destination, and save its id on the line.
- **Pull request 146 was merged and `phone-webhook` deployed again**, on the owner's yes, so a refused transcript keeps Twilio's words. It has not yet seen a call that got as far as a recording.
- **An hour after the calls that worked, the owner's phone stopped ringing.** Two presses of Call, 28 seconds apart. The page said "A call is already going" on the second, which was true: the first was still ringing out. Twilio's call log for the sub-account shows both as "No Answer", 0 seconds, after the 25 seconds the line lets the rep's phone ring. The owner's phone showed no missed call. Every call in that log carries STIR status B, and one from earlier in the day C. So Twilio sent the calls and they did not reach the handset: most likely the owner's carrier holding back a new number that had made eight short calls to one phone in a day. Not proved. The registrations under "What is done at Twilio" that were left as optional, SHAKEN/STIR and Voice Integrity, are what Twilio offers for exactly this, and are now worth doing before reps rely on the line.
- **Where Twilio's call log is.** In the One Console the page is Monitor, Logs, Voice, Calls, and its table sits in a frame the pane's scripts cannot read. The frame's own address, `www.twilio.com/console/voice/calls/logs` with `__override_layout__=embed`, opens as a page and can be read. A call's page shows its status and the requests Twilio made to the webhook.
- **The owner said to start SHAKEN/STIR and Voice Integrity, and neither can start yet.** In the sub-account, "Create registration" for SHAKEN/STIR opens a three-step form whose first step says "You must have a business compliance profile to enable SHAKEN/STIR", with a button to make one. The sub-account's Trust Hub shows the main account's primary profile as "managed at the account level" and has an empty "Secondary profiles" tab with "Create a Secondary Profile". Twilio's console guide for a direct customer with sub-accounts says the same: a secondary business profile under the sub-account, "same information as your Primary", vetted in 24 to 48 hours; then the sub-account's number is assigned to it; then each registration is made for that profile and the number assigned to the registration. The main account already has a SHAKEN/STIR registration, approved the day the profile was, which is why calls are graded B: grade A needs the number assigned to a profile and a registration both. The secondary profile asks for the legal body's details and its EIN, so it is the owner's to fill. See [SHAKEN/STIR in the console](https://www.twilio.com/docs/voice/trusted-calling-with-shakenstir/shakenstir-onboarding/shakenstir-onboarding-in-the-twilio-console) and [Voice Integrity in the console](https://www.twilio.com/docs/voice/spam-monitoring-with-voiceintegrity/voice-integrity-onboarding/voiceintegrity-onboarding-in-the-twilio-console). Twilio's API guide says something else, that a sub-account's numbers are added to the primary profile; that route needs the account's credentials and was not tried.
- **The secondary profile form was opened for the owner, who asked for help filling it.** Pressing "Create a Secondary Profile" makes a draft profile at once, before anything is typed. The form is two steps. The second, "Profile Details", is a Persona identity widget in a frame of its own, as the primary profile's was: it lists what it needs as the business registration ID type and number, the physical address of the business, and an authorised representative's name, email and phone, and "Start" agrees to Persona's privacy policy. A session cannot read or type into that frame and does not press Start: the widget is the owner's from there. Twilio's own estimate on the page is 10 to 15 minutes to fill and approval within 2 days.
- **The owner filled out and submitted the secondary profile, the same night.** The sub-account's Secondary profiles tab shows it as "Pending review". Next, once it is approved and each on the owner's yes: the number put on the profile, then the SHAKEN/STIR registration and the Voice Integrity registration with the number on each.
- **Twilio approved that secondary profile the next day, 2026-12-10, and both registrations went in and came back "Approved" at once.** The owner had the approval by email, and the Secondary profiles tab agreed. In the sub-account, Trust Hub > Registrations > SHAKEN/STIR > "Create registration" is three steps: a name and the profile, a notification email, then the numbers. Voice Integrity is the same three, and its second step also asks for a use case from a fixed list, the number of employees, average calls a day and a note for the carriers' analytics vendors; the owner gave those answers ("Click to Call", under 100 calls a day) and said to submit both. Neither form asked for the number to be put on the profile first: its chooser offered the line, and each registration's "Assigned phone numbers" tab lists it. Each page showed "Approved" straight after "Complete". Not yet tested: whether a call now carries attestation A (the call log's STIR column will say), and whether the owner's phone rings again. Twilio says the carriers take 24 to 48 business hours to pick up a Voice Integrity registration. One thing seen and not explained: the form's summary of the secondary profile gives its business identity as "ISV", while the primary is "Direct".
- **An hour after both registrations were approved the owner's phone still did not ring, and Twilio's own record now says where the call stops.** The call log row reads "No Answer", 0 sec, STIR still B. On a call's page, the "Insights Summary" tab (filled in some minutes after the call, empty straight after it) gave for an earlier missed call of the same day: the owner's carrier by name, a mobile line; post-dial delay under a second; last SIP response "487 Request Terminated"; call state "noanswer". So the carrier took the call and answered that it was ringing, and Twilio ended it at the 25-second limit. The handset showed no call and no missed call, which points at the carrier's own spam screening holding the call back before the handset, and is not proved. That carrier's analytics vendor is one of the three Voice Integrity registers with, in 24 to 48 business hours. Until then: the owner saves the line's number as a contact, looks at the carrier's scam-blocking setting, or proves a phone on another carrier. Several short calls in a row from a new number are the pattern that screening looks for, so test calls are best kept few.
- **The owner's phone rang on the next try, 2026-12-10 afternoon, and the call went all the way through with the new panel on screen.** The owner sent a picture of its third step, "Ringing" the test sponsor with the sponsor's number. The call row: completed, answered, recording stored, History note written. Its transcript failed again, and this time Twilio's words were kept (pull request 146): "Account must accept 'Predictive and generative AI/ML features addendum' to use transcription". That is the cause of every 46009 so far. Next, the owner's: find where Twilio offers the addendum (likely on the Transcriptions or Voice Intelligence pages of the console, in the sub-account, or under the main account's settings; not looked at) and accept it. Then one more connected call of about a minute, and the transcript should arrive in History. The call was 3 seconds of talk, so it says nothing yet about whether a longer one transcribes well.
- **The owner asked for a ringing notice that is easier to see, names the number that should be ringing, and says to press only 1.** Pull request 153 does it: a panel in the middle of the screen from the press of Call until the sponsor answers, with the rep's own number, the line's number, three steps and the 25 seconds running down, then the bar as before. After a missed ring the bar also says what to try if the phone never rang. Seen in a local build with made-up rows; not tried with a real call. Merged on the owner's yes on 2026-12-10 and deployed; the live site's code carries it.
- **The owner asked that the app remind a super admin of this, with a link, whenever a charity is added.** Pull request 147 does it: a note on the New charity page, and a "Phone line" card on each charity's admin page for super admins that lists the steps at Twilio until the charity has a line. The link is Twilio's account-free address, `1console.twilio.com/go?to=/account/__account__/us1/trusthub/compliance-profiles`, which opens the profiles of whichever account was open last. Merged on the owner's yes on 2026-12-10 and deployed; the live site's code carries both screens. Not looked at on the live site while signed in.
- **Who the Twilio account belongs to, in the owner's words on 2026-12-10.** CharityTooling is not a company of its own. The Twilio account was opened in the first charity's name, so that charity is the main account's primary profile, and it is now also the secondary profile in its own sub-account. That doubling is what Twilio's console guide for a direct customer with sub-accounts asks for. The other two charities on the site are to be added the same way, and each is a legal body of its own with its own EIN. So the question this card raised on 2026-12-07 is now live: a main profile that says "Direct" with secondary profiles for other legal bodies under it is what Twilio's ISV guide calls the reseller shape, where the main profile should say "ISV Reseller or Partner". Twilio's console words secondary profiles as for "additional brands or entities that relate to the primary compliance profile", so calls may pass as it is. Texting is where it is strictest. To settle before the second charity's profile is filed: ask Twilio support whether the primary should be changed. Not asked yet.
- **The owner sent that question through Twilio's Help Center the same night, and its assistant answered.** The Help Center, `help.twilio.com`, opens on an automated assistant with a message box; "Ticket history" is in its side menu. The assistant's answer, which is not a person's: change the primary profile to "ISV Reseller or Partner", because one tool serving several legal bodies is the ISV shape even when they are affiliated nonprofits; the change is asked for through support with the primary profile's id, takes a few days, keeps the approved status, and "must be in effect before you proceed with registering additional sub-accounts and their compliance profiles". It named Twilio's "Direct Customer to ISV Rearchitecture Guide" as its source and offered to bring in a support agent. So: no second or third charity's profile is filed until a person at Twilio has confirmed this and the change is made. Whether the first charity's secondary profile, filed before the change, is touched by it is asked and not yet answered.
- **A support ticket asking for that change was filed on 2026-12-10, on the owner's yes to its exact words.** From the assistant's "Submit a ticket" option, the only one of its three on the free Developer Support plan; live chat and phone are paid. Filed under the main account, priority P3 General. It asks Twilio to change the primary profile from "Direct" to "ISV Reseller or Partner" if that is the right classing for three affiliated nonprofits with an EIN each, and to confirm three things in writing: that the primary profile and its approved SHAKEN/STIR registration stay approved through the change, whether the first charity's secondary profile filed that day is touched by it, and whether the other two charities' profiles should wait. Its status was "New". It is under "Ticket history" in the Help Center, and answers go to the account's email. Its number is not written here. Waiting on Twilio.
- **Both of those two charities are marked as sandboxes in the app today**, and the test line sits under one of them. Before either gets a real line its sandbox mark has to come off, which is a change to a live record and the owner's to say. The card in pull request 147 shows nothing for a sandbox with no line.
- **Nobody has yet listened to a recording through the page.** The rows and the files in the bucket were read. "Play the recording" on the sponsor's page was not pressed by a session.
- **The owner asked for a second way to call, on 2026-12-10:** start the call in the app and talk through the computer, with no phone, as another button beside Call. Not designed on this card yet and not built. Twilio's Voice JavaScript SDK is what would carry it.
- **The built-in browser pane was not used for the call.** The owner said the call could not be done there and asked for Chrome. The site was opened in the owner's Chrome with a plain `open`, and the owner signed in there. The Chrome extension was not connected, so the session could not see that window. What stopped the pane is not known. A page's own `alert()` may not show there, and Call's refusals are alerts.

A session later on 2026-12-10, one of nine the owner started that day with a card each, changed nothing at Twilio, in the database or on the server. What it found:

- **Nothing had moved.** On `main` at pull request 165, `npm ci --ignore-scripts` and `node scripts/phone-replay.mjs` pass, fourteen checks. No pull request for this card was open.
- **Where the addendum is accepted, by Twilio's documentation.** It is written into step 1 of "What to do next", above. Five of Twilio's pages were read, signed in to nothing. Both batch transcription pages say that enabling or using the feature is subject to the addendum; neither says where to accept it, and none says whether a sub-account takes its main account's acceptance or needs its own.
- **The browser pane was signed out of Twilio**, so the page was not seen in the console. It was left on Twilio's sign-in page for the owner.
- **The owner said to begin "Talk here" while the addendum waits.** Its two unknowns were read from Twilio's pages first, then it was built, in pull request 166. Nothing was changed at Twilio, in the database or on the server: no migration run, no function deployed, no key made. "Talk here as built" has all of it.
- **Pull request 166 was merged on the owner's yes, and the live site carries it, hidden.** The deploy finished, the served script has Talk here in it, and Twilio's SDK is there as a file of its own. Asked with the site's public key, the live API said the new columns did not exist, so the button showed for nobody.
- **Its migration was then run, on the owner's yes, and read back.** The owner signed in to the Supabase dashboard in the session's browser pane. The file went into the SQL editor through the editor's own text model, as on the morning of 2026-12-10, and the editor's text matched the file on `main` by its SHA-256 before Run was pressed. The editor asked nothing, since the file drops nothing, and answered "Success. No rows returned". Read back through the Supabase connector, shape and counts only: the three columns with their defaults, both checks, and a read grant to a signed-in member on `calls.via` and `phone_lines.talk_enabled` and on nothing else. One line, with its switch off and no app. Every call so far reads `via` "phone". The live API, asked again with the public key, now answers "permission denied" for the new columns where it had said they did not exist.
- **The dashboard kept the editor's text as a private query**, under a name it made up. It is the file and nothing else, and can be deleted.
- **Both functions were deployed again, on the owner's yes**, from a working copy checked out at `origin/main` as fetched just before, at pull request 166, with nothing changed in it. `phone-call` went from version 2 to 3 and `phone-webhook` from 3 to 4, the second with `--no-verify-jwt`. Each was then asked once with made-up values and no sign-in: `phone-call` answers 401; `phone-webhook` answers 403 to `step=talk` and to `step=talk-status`, unsigned and with a forged signature, which the version before would have answered 400; and it still answers 404 for a call that does not exist. Call was not tried with a real call after the deploy.
- **The owner made the API key and saved the secret, with a session setting the forms up.** The owner signed in to Twilio in Chrome. The session checked that the account open there is the one the line's row names, opened its API keys page, which had none, and filled in the form: a name, "CharityTooling Talk here", and the Standard kind. The form starts on Restricted, which is the wrong kind. The session typed the secret's name on the Supabase Secrets page and left the value empty. The owner pressed Next at Twilio, pasted the value at Supabase and saved. The session never saw the key's secret. Afterwards, by name only: Twilio's list shows the one key, and `supabase secrets list` shows one secret with the `TWILIO_VOICE_KEY_` prefix, named for the line's account. **The value was not read, so its shape is unproven** until the first call: a wrong shape is refused as "not ready" and no call is placed.
- **The line's switch was turned on, on the owner's yes**, with step 6's one statement in the SQL editor, which answered one row, `talk_enabled` true. Read back: one line, active, switch on, no app yet. The first press of Talk here makes the app. No call was in progress when it ran.
- **The owner then made a call, and it went through Call, not Talk here.** The row reads `via` "phone": completed, answered, 33 seconds, the notice played, the recording stored at 34 seconds, the History note written. So Call works after the deploy of the two functions, which had not been tried. The line still has no app, so Talk here has not been pressed with success. The page had asked for the line's `talk_enabled` and been answered, so the button should have been offered; whether it showed is the owner's to say.
- **That call's transcript failed for a new reason: `transcript: no line`.** Before, the reason was Twilio's refusal, 403 and 46009. "no line" is `phone-webhook` reading the line's row, for its transcription configuration, and getting nothing back. It is not explained. Ruled out: the call has its `line_id` and it is the line's id; the column `twilio_transcription_config` exists; the service role may read and write it and passes row security; pull request 166 did not touch that read; the same call read the line's number and its notice a minute before. The read throws its error away, so the row cannot say why, and the API's log has no line for that read, though the log also lacks it for the 19:48 call, where the read plainly worked. One failure may be chance. **If the next call says the same, keep the error's words in `last_error`**, as pull request 146 did for Twilio's refusal, and deploy again. Until the addendum is accepted the transcript fails either way.
- **The first Talk here call was placed, and the sponsor heard nothing.** The owner pressed Talk here in Chrome on a computer. Everything but the rep's voice worked: the row reads `via` "browser", completed, answered, 16 seconds, the notice played, the recording stored, the History note written, and the line now has its app. So the key's value is in the right shape, the app is made, Twilio's `From` is as the code expected, and the browser's messages are signed in a way the webhook accepts.
- **Why: the browser handed the page a microphone that gave no sound.** Three things were read. The stored recording, opened from History and measured in the page, never listened to: the rep's channel is silent from start to end and the sponsor's has speech, so the voice never left the computer. The Call recording made five minutes before has speech on both. Then, in the owner's Chrome on the live site, a two-second level reading of what `getUserMedia({ audio: true })` gives: a webcam's microphone, at a level of exactly nothing. The computer's own microphone, which is the system default, gave sound. Chrome keeps its own choice of microphone apart from the system's, and nothing on our screen named it.
- **The fix is pull request 179**, site code only. Before the call is placed Talk here listens to each microphone for a moment and uses the first that gives any sound: the browser's pick, the computer's default, then the other real ones. With none, no call is placed and the rep is told. The bar names the microphone, and says so if it goes quiet mid-call. Its steps were run as a snippet in the same Chrome and picked the computer's own microphone in about three seconds. It was merged on the owner's yes the same evening, after a trial merge on top of `main` passed lint, build and the replay, and the live site's script carries it. **Not tried with a real call**: that is the next test. A rep can also set the microphone in Chrome's own settings, under Privacy and security, Site settings, Microphone.
- **That call's transcript failed with Twilio's refusal again**, 403 and 46009, not "no line". So "no line" on the call before looks like one bad read and not a fault in the build. The rule above stands: if it comes back, keep the error's words.
- **Twilio's console has moved.** It opens at `1console.twilio.com`, and the keys page is reached from the account's home by "API keys & auth tokens". Making a key is two screens, "API key details" then "Copy secret", and Next on the first one creates it.
- **The owner said, on 2026-12-10, that this session may run this card's migrations without asking each time.** A later session asks again: a yes in one session is not a yes in the next.
- **A slip, put right.** While building, the session ran a plain `git stash` in its working copy by mistake. The stash list is shared by every working copy of this clone. It held nothing else at the time; the session's own entry was put back by its id and dropped, and the list was empty again. Nothing of another session's was touched.
- **The owner asked whether the spoken recording notice can be turned off**, saying it is no longer needed for calls placed from Texas. Answered, and nothing built: there is no switch today, since a line with no wording of its own falls back to the built-in sentence. A switch on the line would need a migration, a change to `onWhisper` in `phone-webhook`, and a deploy. The session said, and is no lawyer, that the rule usually follows where the other person is: most states need one side's consent, and a smaller group, California among them, needs everyone's. Three choices were put: off for every call, off by the sponsor's area code, or keep it. **The owner chose on 2026-12-11:** a switch in the app, off for every call when it is off. It is built; see "The owner then asked for the recording notice to be switched off from the app" below.
- **The owner asked for Talk here to work like Call, with the script and the FAQ in the call.** In their words: a modal at the press that shows the call's status, then the call script and the FAQ on the same modal once it connects, perhaps full screen; mostly used on phones, and usable on a computer. Built as **pull request 180**, site code only, and **merged on the owner's yes the same evening**, after a trial merge on top of `main` passed lint, build and the replay. The deploy finished and the live site's script carries it. **Not tried with a real call.** "The call screen, pull request 180", under "Talk here as built", has what is in it.
- **The owner asked for the sponsor page's buttons to be rethought**: of Call, Talk here, Email and Donation, three are ways to reach the sponsor and one is not, and "Talk here" does not say it is a call. Two layouts were drawn and the owner chose the first. Built as **pull request 183**, site code only, and **merged on the owner's yes the same evening**; the deploy finished and the live site's script carries it, with no "Talk here" left in it. Three groups: **Reach out** (Call, Call here, Email, each with a picture and a line under its name saying what the press does), **For the call** (Call script, FAQ), and **Record** ("Record a donation", outlined, on its own). **"Talk here" reads "Call here" wherever a rep sees it**, on the sponsor's page and on a Calendar row; the code, the database column and this card keep the name Talk here. Checked on the stand-in at a phone's size and at 1280 by 800; the Calendar row was not looked at. The tutorial's picture of the page still shows the old row and was left alone: it belongs to the tutorial, not this card.
- **The owner then asked for the three reach-out buttons to be shorter on a computer.** Three lines on a phone, where the buttons are narrow: the picture, the name, what the press does. Two lines from 640 pixels wide: the picture beside the name, then what the press does. Built as a small pull request the same night, `src/routes/contact/ReachOut.tsx` only.
- **The owner asked for help with the microphone fix, and for a tool with playback** so a rep can tell where the fault is. No call had been placed since pull request 179 went live, so whether that fix works was still unknown when this was built. Built as **pull request 184**, site code only, and **merged on the owner's yes the same night**: a link, "Test my microphone", under the buttons on a sponsor's page. It lists the microphones, shows the sound coming from the one picked with a bar, says so when one gives no sound at all, records four seconds and plays them back, and plays a sound to try the speaker. Nothing recorded leaves the page. **The microphone picked there is the one calls then use**, kept on that computer or phone only, and it is trusted: Call here does not listen to it first. So the test is also the way out if the check from pull request 179 is ever wrong about a microphone. If the one picked is later unplugged, Call here chooses as before. Checked on the stand-in with made-up microphones, one silent and one not; **not tried with a real microphone or a real call.**
- **The owner asked whether live transcription is possible.** It is. Twilio's pages were read the same evening and the answers are under "To research next: live transcription". Nothing is built.
- **The owner accepted Twilio's AI/ML addendum, in the charity's sub-account, late on 2026-12-10.** A session opened the page in Chrome and pressed nothing; the owner ticked the box and pressed Save. Read back after a reload: the box is ticked. Where it is now that the console has moved: the sub-account, Voice, Settings, General, Privacy & Security, at the bottom. The page says accepting in the main account covers every sub-account and accepting in a sub-account covers that one only, so **the other charities' sub-accounts are not covered yet**. It lists batch and real-time transcriptions among what it covers. **Not proven:** no call has been made since, so no transcript has arrived yet. The next call of about a minute is the test.
- **The owner's first full test, late on 2026-12-10, and what it found.** Four calls on the test sponsor in the sandbox charity: two with Call that never rang the owner's phone, a third with Call that went all the way through (82 seconds), and one with Call here (16 seconds). The owner reported two faults and asked for a button. A session read the rows and both recordings. Each finding below is fixed in **pull request 188, merged on the owner's yes the same night**; its two functions were deployed a few minutes later, as the last line here says.
  - **Call here works, and so does the microphone fix.** Both recordings have speech on both channels, the rep's side included. That is the first proof of pull request 179. The call screen, the script and the FAQ came up as built.
  - **"The notice named the wrong charity."** It did not: the notice named the charity the call was placed for. The test sponsor belongs to the sandbox charity and the only phone line is the sandbox charity's. What was wrong is the page: the owner had another charity in the top bar and opened the sponsor by a link, and a sponsor's page shows whatever sponsor the link names, under whatever the top bar says. **Fixed:** a sponsor's page opened while the top bar is on another of the rep's charities now remembers the sponsor's charity and starts the app again on it, once, the way picking it in the top bar does. It does not do so while a call is going, since a fresh start would cut it; it says so on the page instead. The call screen also names the charity ("The call comes from X's number") where it said "the charity's number". **The first charity still has no line.** Moving the line there is one statement in the SQL editor and is still the owner's yes.
  - **Two calls never rang the owner's phone; the third did once the charity's number was saved as a contact.** The rows say `rep_missed` for the first two, about 35 seconds apart. A phone that silences callers it does not know gives no sign of it, and the screen sat out the 25-second ring each time. **Built, as the owner asked:** a button, "My phone is not ringing", on the call screen while the rep's own phone is being rung. It stops the call at once (a new action, `not-ringing`, in `phone-call`: the row is closed as `rep_missed` with `last_error` "rep: phone not ringing", then the call is canceled at Twilio, or hung up if it was answered in the same moment; no note is written, since nobody else was rung). The screen then says what to try, and shows the same when the ring runs out by itself: save the charity's number as a contact (a contact card to download, and a button to copy the number), check the number the app rings, check Do Not Disturb. From there: Try again, or "Call here instead" where the line has Call here on. **Until `phone-call` is deployed** the button still shows what to try, and the call gives up by itself when its ring runs out; Try again waits for that.
  - **Transcripts are no longer refused for the addendum, and are refused for something else.** Accepting the addendum in the sub-account was enough: the line's transcription configuration was made on the first call after it. The request for the transcript itself was then refused twice with `400 1308 Malformed request body`. Twilio has no page for 1308, and the request matches [Batch Transcription](https://www.twilio.com/docs/voice/api/batch-transcription-resource) field for field, except that the page's own example also says who is on which channel, which the page calls optional. **Changed, and not proven:** the request now names the two participants, as the example does, and a refusal now keeps everything else Twilio's answer carries (with ids and numbers cut out), so the next one names the part at fault. Needs `phone-webhook` deployed, then one call of a few seconds. The two calls' audio is stored; their transcripts were not made.
  - **Checked:** `npm run lint`, `npm run build`, and `node scripts/phone-replay.mjs`, now 20 checks, two of them new (the stop, and the refusal's words). On a local stand-in with made-up rows at a phone's size: the button, the stop, what to try, the contact card's text, Try again, "Call here instead", the same screen when the ring runs out, and the top bar following a sponsor opened by a link from another charity. **Not checked:** a real phone (whether the contact card opens in its contacts), a real stop at Twilio, and a real transcript.
  - **Both functions deployed on the owner's yes, 2026-12-11 00:38 UTC**, from `main` exactly as fetched, at pull request 188: `phone-call` to version 5 and `phone-webhook` to version 6, the second with no sign-in check. No call was in progress. Asked once each with made-up values and no sign-in: `phone-call` answers 401 to `not-ringing`; `phone-webhook` answers 404 for a call that does not exist and 403 to an unsigned `talk` step. **Still not proven:** a real press of "My phone is not ringing", and a real transcript. The next call of a few seconds with both sides talking is the test of the second; its row's `last_error` now names the part at fault if Twilio refuses again.
  - **The next call, 00:42 UTC, was refused the same way.** A Call here call of 25 seconds: completed, recorded, noted in History, and the transcript refused again with `400 1308 Malformed request body`. With the fuller words kept, Twilio's answer turned out to carry nothing more than a title, "Invalid Request Parameters", and a link to a page for 1308 that does not exist. So naming the participants was not it. 1308 is not in [Twilio's published list of error codes](https://www.twilio.com/docs/api/errors/twilio-error-codes.json) either.
  - **The request was then read against Twilio's published definition** of this API ([`twilio_voice_v3.json`](https://github.com/twilio/twilio-oai/blob/main/spec/json/twilio_voice_v3.json) and `twilio_voice_v2.json` in Twilio's `twilio-oai` repository) and its own Node library. It fits field for field: the address, JSON, the account's id and token as the way to sign, the configuration's id (which fits the pattern given), and every field's name and type. The line's configuration fits its definition too. **One difference was found:** the definition's own example of this request has no `inputSource`, which every refused request carried.
  - **Changed again, and still a guess:** the request is now sent exactly as that example, without `inputSource`. If Twilio calls that malformed too, it is sent once more with the two required fields alone. Any other refusal is asked once. Each refusal is written to the function's log in full with Twilio's id for the request, and `last_error` names each way tried. **If both ways are refused, the request's shape is not the cause**, and the next step is a question to Twilio's support with those request ids. Needs `phone-webhook` deployed again, then one call. A refused call's transcript cannot be asked for again later: Twilio's copy of the audio is let go once ours is stored.
  - **That was it: Twilio took the request.** Pull request 189 was merged and `phone-webhook` deployed on the owner's yes (2026-12-11 00:51 UTC, version 7). The next call, a Call here call of 35 seconds at 00:55 UTC, was recorded and noted, and the function's log reads "transcript asked for, as the example": the first way of asking, without `inputSource`, was accepted. So `inputSource` was what made the request "malformed", though Twilio's own page and definition both list it.
  - **The transcript came back two seconds later and was filed as failed, by our mistake.** Twilio's message carried the status as `COMPLETED`, in capitals. [Its page](https://www.twilio.com/docs/voice/api/batch-transcription-resource) shows `completed` in small letters, and the webhook looked for exactly that, so it wrote `transcript: COMPLETED` as the failure. **Fixed in the next pull request:** the status is read whichever way it is written, and a finished transcript with no sentences in it is filed as failed with the names of the fields that did come (never the words), so the shape can be read from the row. Needs `phone-webhook` deployed again, then one call.
  - **That call's transcript is gone.** Twilio sends the words once, to the webhook; asking it for the transcript afterwards returns the details and not the words, and its page says so. The recording is stored as always.
  - **Pull request 190 was merged and `phone-webhook` deployed again on the owner's yes** (2026-12-11 01:01 UTC, version 8), from `main` as fetched. No call has been placed since, so a transcript in History is still not proven.
- **The owner said the other side sounds quiet on a Call here call, and asked for a volume slider.** Built: a "Their volume" slider on the call screen, above Mute, Keypad and Hang up, from 50% to 300%.
  - **How:** Twilio's browser library lets a page pass the other side's sound through its own steps before it is played (a "remote audio processor"). The sound is multiplied by the slider's value, and the loudest peaks are rounded off so a voice that is suddenly near does not crackle. Only what the rep hears changes. The recording is made at Twilio and is the same as before.
  - **At exactly 100% nothing is added** and the sound is played as Twilio's library plays it, so a rep who never touches the slider gets the call as it was. Moving it back to 100% is the way out if a browser handles the rest badly. If a browser refuses, the sound is played unchanged and the screen says to use the device's own volume.
  - **The setting is kept on that computer or phone** for the next call, like the microphone.
  - **Call, which rings the rep's phone, has no slider:** the sound there comes out of the phone, and its own volume buttons are the control.
  - **Checked** on the local stand-in with a made-up voice at a steady level: 200% doubled it, 300% tripled it, 50% halved it, 100% played the untouched sound; a loud voice at 300% stayed under full strength; a saved setting was in place before the other side was heard on the next call; the row fits a phone 375 wide. `npm run lint`, `npm run build` and the phone replay (21 checks) pass. **Not checked:** a real call, or a real phone, where a browser is strictest about a page changing sound.
  - **Merged as pull request 191 on the owner's yes, and tried on a real call** (2026-12-11 01:16 UTC, a Call here call of 48 seconds). The owner then asked for the top of the slider to go from 300% to 500%. **Done in the next pull request:** one number. At the new top a faint voice (a tenth of full strength) is played at half strength, and nothing is ever played past full strength. Past about 300% a voice at an ordinary level is rounded off hard and sounds rough, so the top of the range is for faint lines. Worked out from the same sums the page uses; the stand-in was not run again for it.
- **The first transcript is in.** That same call, the first since `phone-webhook` version 8: completed, recorded, noted, and the log reads "transcript asked for, as the example". Twilio's message came three seconds later and was filed: `transcript_status` is `ready`, with nine turns, four the rep's and five the other side's. So the request (without `inputSource`), the signature on a JSON message, the status in capitals and the sentences are all right, and step 3's transcript works end to end. **Not looked at:** how the transcript reads in History on the site, and whether each turn is given to the right side; the channels say so (the rep is the first, as on every recording read so far), and nobody has compared the words.
- **Pull request 192 was merged on the owner's yes** (the slider to 500%). The live site's script carries the new top.
- **The owner then asked for the recording notice to be switched off from the app, or removed, whichever is easier** (2026-12-11). Both are a small change. **The switch was built**, because it does what removing does and can be put back with one press.
  - **Where:** Settings, a "Recording notice" section with one switch, "Tell the other person the call is recorded". **Only an admin of the charity sees it** (a super admin too). It is for the charity's line, so for every call made through the app for that charity, by anyone. This was decided without asking: it is the charity's choice and not each caller's.
  - **It starts on.** Off, nothing is said when the other side picks up, the two sides are joined at once, and **the call is still recorded** and transcribed.
  - **With it off the section says, in amber,** that some states require everyone on a call to agree before it is recorded, that this can depend on where the person called is, and that telling them is then up to whoever makes the call. The owner was told the same on 2026-12-10 and has not said a lawyer was asked; item 10 under "What only the owner can do" still stands.
  - **History says which it was.** A call joined with the switch off reads "Recorded without a notice. The charity had its recording notice switched off when this call was made." A call with no record either way keeps the red line it had.
  - **Migration `20261211010000_phone_notice_switch.sql`:** `phone_lines.notice_enabled` (default true), `calls.notice_off` (default false), both readable by a member, and `set_recording_notice(line, on)`, which only an admin of the line's charity may call. Adds two columns and a function and drops nothing.
  - **`phone-webhook`** reads the switch on its own, apart from the line's other columns. Where it cannot be read, for any reason, the notice is played. So the function and the migration can go out in either order.
  - **The site shows no switch until the migration has run:** the question is refused on a database without the column, and then nothing is shown.
  - **Checked.** `npm run lint`, `npm run build` and the phone replay (22 checks, one new: with the switch off nothing is spoken, the row says so and the call is still recorded; switched back on, the next call hears it). On the local stand-in: an admin saw the switch, turned it off and saw the amber lines; a made-up call then read "Recorded without a notice" in History with its transcript; a rep saw no switch; an admin on a database without the column saw no switch.
  - **Not checked:** the migration itself, which has run nowhere, and so the rule that only an admin may turn the switch; a real call with the switch off.
  - **To switch it on for use, each on the owner's yes:** merge; run the migration in the SQL editor; deploy `phone-webhook` from an up-to-date `main`. Then an admin turns the switch in Settings, and one call proves it.
- **The owner said yes to all three, and all three are done** (2026-12-11, about 01:33 UTC).
  - **Pull request 193 was merged.** The site deploy finished with success, and the live site's script carries the switch's words.
  - **The migration was run in the SQL editor,** put in whole and checked against the file on `main` by its SHA-256 before Run. The editor asked nothing and answered "Success. No rows returned". Read back: `phone_lines.notice_enabled` exists and is true on the one line; `calls.notice_off` exists and is false on all sixteen calls; a member may read both; `set_recording_notice` is `security definer` with an empty search path, and a signed-in member may run it where a visitor may not.
  - **`phone-webhook` was deployed** from `main` as fetched, version 8 to 9, with no sign-in check. No call was in progress. Asked once with made-up values: 404 for a call that does not exist, 403 for an unsigned Call here step.
  - **Nothing a caller hears has changed yet:** the line's switch is on, as it starts.
  - **Still not proven:** that the function refuses a member who is not an admin, since nobody but an admin is shown the switch and nobody has tried; and a real call with the switch off.
  - **The owner's next:** in the sandbox charity, Settings, "Recording notice", turn the switch off, then make one call. The other side should hear nothing before being joined, and History should read "Recorded without a notice".
- **At the wind-down, 2026-12-11 about 02:17 UTC, the line's recording notice read off.** No session of this card turned it, so it was turned in Settings after 01:34 UTC. No call has been made since 01:16 UTC, so a call with the notice off is still not proven, and every call made through the app for the sandbox charity now joins the other side with nothing said. Nothing else was changed at the wind-down: no merge, no migration, no deploy, no live row.

### What is done at Twilio

- **The account exists.** The owner made it on 2026-12-06, and typed the password and the codes.
- **It is off its trial.** The owner filled in the upgrade's three pages: account details, balance and payment. After that the number search stopped saying the feature is not available on a trial account, and it listed numbers. The balance and the billing page were not read.
- **The primary compliance profile is approved**, since 2026-12-10, of the Business kind. The owner filled it in and Twilio approved it within minutes. Its business identity reads **Direct**, not "ISV Reseller", which the earlier draft had saved. So Twilio holds the main account as one business using Twilio for itself. That is enough for a number and for calls. It matters at step 5: a texting registration for each charity under its own name is what Twilio's reseller road is for, so read "The profile's form, and the transcript request" again before a second charity's number or any texting registration. The legal name and address on the profile are the owner's and are not written here.
- **The first charity has a sub-account, and one local number in it**, since 2026-12-10: a Dallas 945 number at $1.15 a month, with voice, SMS and MMS. So item 2 of "The order from here" is answered: with the main profile approved, a sub-account for the same legal body searches and buys a US local number with no profile of its own. Twilio's set-up list for the number shows "Set up compliance profile" as complete. The number, its id and the sub-account's id are not written here: the console shows them under the sub-account, in Phone numbers.
- **Two things on that set-up list are not started, and neither is needed for a call**: Branded Calling and CNAM. Each is a form the owner sends. SHAKEN/STIR and Voice Integrity are done for the first line, see above.
- **The account still has Twilio's default name.** Twilio's "how will you use Twilio" questions on the account's home page are unanswered. One of them is "Building for a nonprofit or government", which is the owner's call.

### What is not done at Twilio

- **What the profile's form asks first.** As read on 2026-12-10, while the profile was still a draft: **Complete profile** opens the form, and its first page asks nothing. It says that pressing **Next** is consent to Twilio's vendor, Persona, collecting and using biometric information to verify identity, kept for up to three years. That press is the owner's. The profile is done now: this line is for a second profile.
- **The line is under a sandbox charity, not the first charity.** The owner chose that on 2026-12-10 for the test call: the test sponsor, the call, its recording and its transcript stay out of a real charity. The row went in through the SQL editor, one row, read back as live. After a reload, Settings in that sandbox charity shows the box "The phone you answer on". Once the call has passed, the line moves with one statement, on the owner's yes: `update public.phone_lines set charity_id = '<the first charity's id>' where id = '<the line's id>';`. Until then the first charity's reps see no change.
- ~~**The account's id and secret are not in the functions' secrets.**~~ Set by the owner on 2026-12-10.

### What the number search showed

Read from Twilio's console on 2026-12-06, after the upgrade. Stock changes by the day.

- **A local number is $1.15 a month.** A toll-free number is $2.15 a month. Every number listed does voice, SMS and MMS.
- **The owner wanted a 512 number. There were none.** That held with and without texting ticked. The same search on 737 listed many, so the search was working.
- **A city search for Austin listed only 737 numbers**, in Austin and in the towns around it.
- **The owner then asked about Dallas, and about Highland Park in Dallas.** Neither was searched, because the account was signed out by then. The Dallas codes are 214, 469, 972 and 945. Highland Park has no code of its own, and its numbers most likely show as Dallas. A city search for "Highland Park" may return towns of that name in other states, so read the state on each result.
- **Searched again on 2026-12-10, in the first charity's sub-account.** 214, 469 and 972 had no local number with voice and SMS. 945, the newest Dallas code, listed thirty, and 737 still had stock. Each was $1.15 a month. The owner took a 945.
- **Three ways to a 512 were named and none was tried.** Search again on another day. Move a 512 number the owner already holds onto the account. Use the "request an exclusive number" link the empty result shows.

### How Twilio's console behaves

- **It is the new One Console**, at `1console.twilio.com`. A link into the old console is sent there, and the search words in an old link are dropped.
- **The compliance profile is under Communications, Trust Hub, Primary profile.** The sidebar's menus do not name it, and the page's search for "trust" finds nothing. The old console's address for Trust Hub's customer profiles is sent to the right page.
- **The account's home page said on 2026-12-10: "Buy a number and start making calls immediately"**, with registration needed only to text US numbers. That is not what the number search said on 2026-12-06. Not tried.
- **Each account's pages have the account's id in their address**, so two tabs can sit in the main account and a sub-account at once. The home page of each shows that account's own id and token: the functions' secrets take the main account's.
- **The number search is called Buy a Number.** Tick Voice and SMS, pick Local as the number type, then search by Number or by Locality. A Number search takes the area code alone, with no 1 in front, and "First part of number".
- **The account signs out when it sits idle.** It was signed in during the evening and signed out by the next morning. The owner signs in again each time.

### What Twilio's own pages say

Read on 2026-12-07 from Twilio's documentation and help centre, signed in to nothing. Pages change, so open the link again before acting on a line. "Not said" means no Twilio page was found that says it either way.

#### Buying a number in a sub-account

- **A sub-account cannot have a primary profile.** The primary profile is made once, in the main account. A sub-account that stands for a different legal body gets a secondary profile, linked to the main one, and only after the main one is approved. See [making a primary profile](https://www.twilio.com/docs/trust-hub/trusthub-rest-api/console-create-a-primary-customer-profile) and [profiles](https://www.twilio.com/docs/trust-hub/profiles).
- **Not said: whether a sub-account may buy a US local number on the main account's approved profile, or needs a secondary profile first.** Also not said: the rule the console showed, that no local number is sold without a primary profile. The pages say that of toll-free numbers only. Trying it once the main profile is approved, or asking Twilio's support, is the only way to know.
- **A US local number needs no address and no regulatory bundle.** See [phone number senders](https://www.twilio.com/docs/numbers-and-senders/phone-number-senders).
- **A number bought in the main account can be moved into a sub-account later, and back.** Only through the API, not in the console: one request to the number, naming the account that takes it, made with the main account's own credentials. See [subaccounts](https://www.twilio.com/docs/iam/api/subaccounts) and [moving numbers](https://help.twilio.com/articles/360038163473-Move-Phone-Numbers-Between-Twilio-Accounts-and-their-Subaccounts).
- **What a move loses.** The number's settings may need setting again, so its voice address is set again after a move. A texting registration, a toll-free verification or a Trust Hub enrolment on the number does not come with it and is made again. Whether a move is instant is not said.
- **So a first number bought in the main account is not a dead end**, as long as it is moved before the charity's texting registration is made. Texting is the last step of the plan.
- **Making a sub-account.** In the console under Settings, Account settings, Subaccount management, or through the API. A main account may have 1,000. Their use is billed to the main account's one balance and can be read apart for each. Closing a sub-account gives up its numbers. See [how do I](https://www.twilio.com/docs/usage/how-do-i), [what is a subaccount](https://help.twilio.com/articles/223136587-What-is-a-subaccount-) and [usage records](https://www.twilio.com/docs/usage/api/usage-record).

#### The profile matters for calls, not only for buying

- **Voice is blocked on a new or newly upgraded account until the business is verified.** Twilio's page puts the review at about a week. See [the help page](https://help.twilio.com/articles/53744874081307). So a first real call most likely waits on the profile's approval, not only on a number.
- **Without an approved business profile, an account upgraded since 2026-02-03 may hold two calls at once.** See [how fast can I place calls](https://help.twilio.com/articles/223180028-How-fast-can-I-place-or-receive-phone-calls-with-Twilio-). A call the app places is two calls joined, so one rep on one call may already be the limit. Whether the limit is counted for each sub-account is not said.
- **The profile asks whether the business is a direct customer or a reseller.** One sub-account for each charity, each a different legal body, is what Twilio calls the ISV model, and its guide for that model says the main profile should say "ISV Reseller or Partner". See [the ISV guide](https://www.twilio.com/docs/messaging/compliance/a2p-10dlc/onboarding-isv). The owner answers the form. Read that page first.

#### Whose secret signs a message

- **The account that owns the number signs with its own auth token.** For a sub-account's number that is the sub-account's token, by one [help page](https://help.twilio.com/articles/50535649249307). The main page, [webhooks security](https://www.twilio.com/docs/usage/webhooks/webhooks-security), says only that the account's auth token signs, and never mentions sub-accounts. No page says the main account's token signs for a sub-account.
- **The main account can read a sub-account's token.** Each sub-account has its own id and token. Asking Twilio for the sub-account, with the main account's id and auth token, returns it. See [subaccounts](https://www.twilio.com/docs/iam/api/subaccounts) and [the account resource](https://www.twilio.com/docs/iam/api/account).
- **So the functions' secrets hold the main account's id and auth token and nothing else.** No secret is added for each charity, and no token is ever kept in the database. `phone-webhook` reads a sub-account's token from Twilio when it needs it and keeps it in memory.
- **It must be the account's id and auth token, not an API key.** A standard API key cannot read accounts at all. Whether a main API key can read a sub-account's token is not said.
- **Every message names the account it is for**, in a field called `AccountSid`. That tells `phone-webhook` which token to check against.
- **A call placed with the main account's credentials at the sub-account's address belongs to the sub-account.** That is Twilio's own example. Which token signs that call's messages is not said. Until one real call shows it, check against the sub-account's token, then the main account's, and take either.
- **Only the primary token signs, and a changed token stops working at once.** See [the help page](https://help.twilio.com/articles/223136027). On a failed check, read the token again once before refusing.
- **How the check is made.** For an ordinary form post: the full address Twilio was given, query string included, with every field's name and value added in name order, then HMAC-SHA1 with the token. For a JSON body, Twilio adds the body's hash to the address as `bodySHA256` and signs the address alone. For a voice message over https any port is dropped from the address first. See [security](https://www.twilio.com/docs/usage/security).
- **Twilio has a newer way to sign, with shared keys in place of the auth token**, general since October 2026 and now the one it recommends. Its rules apply to one account, and whether a main account's keys cover its sub-accounts is not said. Without a rule the auth token still signs, so step 1 starts there. See [the change](https://www.twilio.com/en-us/changelog/webhook-configuration-api-is-now-generally-available).
- **This bears on question 7.** Twilio's older transcript product lives at an address of its own, which is reached only with the sub-account's own credentials, and its pages do not say its messages are signed. See [its service page](https://www.twilio.com/docs/conversation-intelligence-classic/api/service-resource). [Batch Transcription](https://www.twilio.com/docs/voice/api/batch-transcription-resource) says its messages are signed, the JSON way. Neither page gave a price.

#### The profile's form, and the transcript request

Read later on 2026-12-07, signed in to nothing.

- **Where the form is.** In the console under Account, Trust Hub, Customer Profile. It first asks "Individual" or "Business/Organization". See [making a primary profile](https://www.twilio.com/docs/trust-hub/trusthub-rest-api/console-create-a-primary-customer-profile).
- **The business path has six parts**: general information, business information, an authorized representative, notification settings, terms, then submit. General information is the business name, as its registration authority writes it, and its street address. Business information is the business type, its industry, a registration id and the regions it works in. The representative is a person at the business whom Twilio may contact to confirm it.
- **Only the individual path asks for a photo ID and a selfie.** The page names no document for a business. The console did not agree on 2026-12-10: the Business draft's form opens with a consent to biometric verification by Persona. See "What is not done at Twilio".
- **Once submitted it cannot be edited** until Twilio answers. The answer is approved, or rejected with what to fix.
- **That page does not name the direct customer or reseller choice**, and gives no review time. Both come from the pages under "The profile matters for calls, not only for buying". The help page on blocked voice did not open for this read, so its "about a week" stands as read earlier the same day.
- **The ISV guide says who the reseller answer is for**: a business that registers itself and its customers. A business that only messages for itself is sent to the direct guide. Its preferred shape is the one this card designs: a sub-account for each customer, with that customer's own secondary profile under it. See [the ISV guide](https://www.twilio.com/docs/messaging/compliance/a2p-10dlc/onboarding-isv).
- **The transcript request in `phone-webhook` matches the pages.** The address of each of its two requests, the names of the fields, `twilio_managed` as the engine, the id in the answer, and the shape of the message that comes back are as [the configuration page](https://www.twilio.com/docs/configurations/transcription-configuration-resource) and [Batch Transcription](https://www.twilio.com/docs/voice/api/batch-transcription-resource) give them.
- **Twilio's examples sign those two requests with an API key.** The function signs them with the account's id and auth token, which the page mentions only in passing. If the first real call's transcript is refused with a 401, that is the first place to look.
- **Transcripts fall under an addendum to Twilio's terms**, the "Predictive and Generative AI/ML Features Addendum". Accepting terms is the owner's. Whether the console asks for it, or use alone accepts it, is not said. **Answered on 2026-12-10 by Twilio itself**: use does not accept it. The refusal, read in full once pull request 146 kept Twilio's words, is "Transcription: Account must accept 'Predictive and generative AI/ML features addendum' to use transcription". Which account must accept it, the main one or the charity's sub-account that signs the request, is not said; the request is signed as the sub-account.
- **A transcript message over 1 MB is not delivered**, and Twilio keeps no copy unless the configuration names a conversation, which ours does not. A long call's transcript could be lost that way. Not handled in step 1.
- **Whether a sub-account may use Batch Transcription is not said.**

### The order from here

Items 1 to 5 are done, as of 2026-12-10. What comes next is the list under "Start here, 2026-12-10 evening", above.

1. **The owner signs in to Twilio and finishes the compliance profile.** A session can open the page and read what it asks. The owner fills it in and presses its buttons: its first page says that going on confirms the information is accurate, and it may ask for a government or business ID. Two things to know before filling it in, both under "What Twilio's own pages say": the direct customer or reseller choice, and the review of about a week before calls flow.
2. **Find out how a charity's sub-account buys a number.** Read on 2026-12-07, as far as the pages go. What is left can only be tried: once the main profile is approved, make the first charity's sub-account and search for the number there. If Twilio will not sell it in the sub-account, buy it in the main account, say so here, and move it later through the API.
3. **Search the codes the owner asks for and show the list with the monthly price.** Buy one only on the owner's yes to that number and that price.
4. **The owner puts the main account's id and its auth token in the functions' secrets.** Not an API key. Whose token signs is settled as far as the pages go: see "Whose secret signs a message". No secret is needed for each sub-account.
5. **Step 1 of "The plan" is built and merged**, pull request 52, on 2026-12-07. It did not need the number. What is left is the owner's: the list under "Step 1 as built".

### To research next: live transcription

The owner asked on 2026-12-10 whether a call could be transcribed live, so the words show in the app while the call is going on, and said not to build it yet: research it first, here. The six points below are what a session knew going in. What was then read is under them: "Read on Twilio's pages, 2026-12-10", "Read on 2026-12-11", and "The way recommended". Nothing has been tried or built.

**What to find out, in order**

1. **Does Twilio's own live transcription fit?** Twilio has a "Real-Time Transcription" for calls, started from TwiML with `<Start><Transcription .../>` before the `<Dial>`, which sends what was said to a webhook as the call goes on, both sides, with partial words optional. Check on Twilio's pages: that it exists as GA and in the US region, its price a minute next to the batch transcript's $0.024, which engines it offers, whether it can tell the rep's side from the sponsor's, how late the words arrive, and whether the same AI/ML addendum covers it. The sub-account's console has a Transcriptions page whose Settings tab shows only a "real-time failover" switch, which hints the feature is there.
2. **How the words reach the open page.** The webhook lands in `phone-webhook`, which would write each piece to a table; the page that started the call would then need to see the rows arrive. Find out whether the app already uses Supabase Realtime anywhere (it polls the call row every 2.5 seconds today, in `useCall` in `src/state/phone.ts`), what Realtime costs on this shared project, and whether polling every second or two is good enough. Count how many webhook calls a minute of talk makes, since each is an edge function call.
3. **What to keep afterwards.** Whether the live words are kept as the call's transcript, which would spare the batch transcript and its second charge, or thrown away once the batch one arrives. Whether the live pieces are good enough to keep.
4. **The other way round: our own speech service.** Twilio's Media Streams (`<Start><Stream>`) send the call's audio over a websocket to a server of ours, which passes it to a speech service. Check whether a Supabase edge function can hold a websocket for a whole call (their pages give a time limit on a function's life; find it), and if not, what would host it. Price a speech service a minute against Twilio's. This is the fallback if step 1 does not fit.
5. **With browser calling ("Talk here").** If the rep talks through the browser, the browser already has the rep's voice and could transcribe it there. Find out whether the Voice JavaScript SDK gives the page the other side's audio too, and whether that changes the answer above.
6. **The rules.** The recording notice already says the call is recorded. Whether live transcription to a screen needs the notice to say more, for the lawyer the owner is asking about the notice. Whether Twilio's addendum or its AI terms say anything more for live use.

**Read on Twilio's pages, 2026-12-10**

Four pages were read: the `<Transcription>` TwiML page, the Realtime Transcription resource page, the US voice pricing page, and the `<Stream>` page. This answers most of point 1 and part of points 4 and 6. Points 2, 3 and 5 were read the next day, below.

- **It exists and fits the shape of our calls.** It is started from TwiML with `<Start><Transcription>`, or on a call already going with a REST request. It can transcribe either side or both, and each piece of text says which side it came from, so the rep's words and the sponsor's can be told apart. Text within one side arrives in order; across the two sides the order is not promised.
- **Where the words go:** to a web address of ours, as a POST for each piece, with events for started, content, stopped and error. A content event carries the text, a confidence, the side, a sequence number, and whether it is final. Partial words are optional and off unless asked for.
- **Price, US, as of October 2026:** $0.027 a minute for streaming, next to $0.024 for the batch transcript the build asks for today. Media Streams, the other way, are $0.0044 a minute before the cost of a speech service of our own.
- **Engines:** Google or Deepgram, or "auto", which is the default.
- **The same addendum gates it.** Both pages say that using it is agreeing to the Predictive and Generative AI/ML Features Addendum. So nothing live works before the owner accepts that, the same as the batch transcript.
- **A limit:** four "forks" a call, shared with Media Streams and a few other things. Transcribing both sides uses two.
- **Not stated on the pages read:** whether it is GA or beta, how late the words arrive beyond "near real-time", and whether `<Start><Transcription>` may sit before a `<Dial>` in the same TwiML (the `<Stream>` page says Twilio goes on to the next instruction after `<Start>`, which suggests yes, and it is not said for transcription).
- **What this means for a build, as a guess to check:** start it in the TwiML that dials the sponsor, land the pieces in `phone-webhook`, keep them in a table, and show them on the call screen, which now exists (pull request 180) and is the natural place. The open work is points 2 and 3: how the page sees the pieces arrive, and whether the live text replaces the batch transcript.

**Read on 2026-12-11: points 2, 3 and 5, and the rest of point 4**

Read signed in to nothing, by a session that built none of it: Twilio's `<Transcription>` page (its first two fifths word for word, the rest through a summary), its Realtime Transcription resource page, its US voice prices, five pages of its Voice JavaScript SDK, seven of Supabase's pages on Realtime and Edge Functions, and five of MDN's on speech recognition in a browser. Where a page did not say, this says so.

*Point 2, how the words reach the open page*

- **The app uses no Supabase Realtime today.** Nothing in `src/` opens a channel. The call screen reads the call's row every 2.5 seconds while the call is going (`useCall` in `src/state/phone.ts`).
- **What Twilio sends.** One POST for each utterance, "partial or final". A piece carries the call's id at Twilio, a sequence number, the side (`Track`), whether it is final, the words with a confidence, and a time of day in UTC. With partial words off, which is the default, only finals come. [`<Transcription>`](https://www.twilio.com/docs/voice/twiml/transcription)
- **How many a minute is not on the page**, and nor is what ends an utterance, or any figure for the delay beyond "near real-time". It has to be counted on a real call. A guess, to check: ten to thirty a minute for two people talking, finals only.
- **What each costs us.** Each piece is one call of `phone-webhook`. Supabase's Pro plan includes 2 million function calls a month and charges $2 for each million after; the Free plan includes 500,000. A thousand minutes of calls at thirty pieces a minute is 30,000. Which plan this shared project is on was not read. [Edge Functions pricing](https://supabase.com/docs/guides/functions/pricing)
- **Not stated, and it matters:** whether these messages carry Twilio's signature, and whether the body is a form or JSON. `phone-webhook` refuses anything unsigned, so the first real message decides how the new step checks it.
- **Three ways for the page to see the pieces arrive:**
  1. **Ask again every second or so.** `phone-webhook` writes each final piece to a small table, and the call screen reads the rows after the last one it has, while the call is answered and the screen is open. Nothing new is switched on in the shared project, and who may read is the row-level rule the `calls` table already has. The words show up to a second and a half late, on top of Twilio's own delay.
  2. **Realtime, Postgres Changes.** The page subscribes to the table's inserts. The table has to be added to the project's `supabase_realtime` publication, and Supabase checks every change against every subscriber's rights, on one thread. At one or two readers a call that is nothing. Pro includes 500 connections at once and 5 million messages a month, then $10 for each 1,000 connections and $2.50 for each million messages; Free includes 200 and 2 million. [Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes), [Realtime pricing](https://supabase.com/docs/guides/realtime/pricing)
  3. **Realtime, Broadcast.** `phone-webhook` sends each piece with one plain HTTP request, with no socket held, to a private channel that only signed-in members allowed by a rule may listen to. It is the quickest, and it is one more thing to set up and to keep right: the rule lives on `realtime.messages`, apart from the tables' rules. [Broadcast](https://supabase.com/docs/guides/realtime/broadcast)
- **Recommended: the first.** It needs no new service on a project other apps share, it is the way the call screen already works, and a second's delay does not matter to someone reading along. Move to Broadcast only if the delay is felt.

*Point 3, what to keep afterwards*

- **Twilio does not keep the live words.** They are delivered to our address and nowhere else, unless a Conversation Intelligence service is set up to store them. The resource has a create and a stop, and no way to fetch a transcript later. So ours would be the only copy, and a piece that never arrives is lost: what Twilio does when our address is slow or down is not stated. [Realtime Transcription resource](https://www.twilio.com/docs/voice/api/realtime-transcription-resource)
- **A live piece has no time within the call**, only the time of day it was sent. The batch transcript gives each sentence its seconds from the start, which is what History shows beside each turn. Word timings can be asked for (`enableProviderData`), and the page does not say what they are counted from.
- **Order.** Within one side the pieces come in order. Across the two sides the order is not promised, so two people talking over each other may read out of turn.
- **Price.** Live is $0.027 a minute and the batch transcript $0.024. Both together are $0.051 a minute. Whether the live price is for each side or for the call is not stated; both sides use two of a call's four forks, so it could be $0.054 by itself. The first invoice will say.
- **Recommended: keep both to begin with.** The live words are for the screen during the call. The batch transcript stays the record in History: it is proven, it has the times, and it is made from the stored recording, so nothing is lost if a live piece is. The live rows are deleted once the batch transcript is ready. Where the batch transcript fails, the live words are kept and shown in its place, marked as the live ones. After a month of real calls, read the two side by side; if the live one is as good, the batch one can go and each minute costs $0.024 less.

*Point 4, the part that was left: what could hold the socket*

- **No, not for a whole call.** A Supabase edge function can be a websocket server, and it is shut down at its wall-clock limit like any other: 150 seconds on Free, 400 seconds on Pro and above. A call can run two hours. So Media Streams with a speech service of our own cannot run on Supabase. This first read "would need a server this app does not have", which was too strong: the owner asked the same day, and the next line is the answer. [Edge Functions limits](https://supabase.com/docs/guides/functions/limits), [websockets](https://supabase.com/docs/guides/functions/websockets)

- **It could run on Cloudflare, where this app already has a Worker** (`mcp/`, at mcp.charitytooling.com). Cloudflare's pages, read 2026-12-11 signed in to nothing:
  - **No cap on how long a socket is held.** A Durable Object can be the websocket server Twilio connects to, with no wall-clock limit while the other end stays connected. Cloudflare's own updates give open connections "up to 20 minutes to finish" and then drop them, so the code would have to take a reconnect, and the words said in the gap would be lost. [Durable Objects limits](https://developers.cloudflare.com/durable-objects/platform/limits/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
  - **The work fits.** "Each incoming HTTP request or WebSocket *message* resets the remaining available CPU time to 30 seconds", and waiting on the network does not count. Twilio's fifty small messages a second are far under the soft limit of 1,000 requests a second for one object.
  - **It stays awake for the whole call.** The object would also hold a socket out to the speech service, and "Outgoing WebSockets do not hibernate", so the whole call is billed as time awake. That is small: an hour at 128 MB is about 461 GB-seconds, under a cent at $12.50 a million, with 400,000 included each month; incoming messages count one for every twenty. [Websockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/), [pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
  - **The plan.** Durable Objects are on the Free plan with the SQLite backend only; the Paid plan is $5 a month for the account. Which plan the account is on was not read.
  - **What it would still take:** a new Durable Object (the Worker there has none today), a speech service with its own account, key, price a minute and terms, and code to line the two sides' words up. Twilio's Media Streams are $0.0044 a minute before the speech service. Not read: any speech service's price or terms, and whether an object may hold a socket in and a socket out at once, which the pages do not forbid and do not show.
- **So the other way is possible, and it is still the second choice.** Twilio's own live transcription needs no socket, no second vendor and no new moving part: it posts the words to `phone-webhook`. The Cloudflare way is the fallback if Twilio's words turn out late or poor on real calls, or if its price a minute matters at volume.

*Point 5, with Call here*

- **The page can reach both sides' audio.** The SDK's `call.getRemoteStream()` gives the other side's sound as a stream, and since version 2.17.0 a "remote audio processor" is handed that sound before it is played. The app is on 2.19.1 and already uses one: it is how "Their volume" works (`src/state/talk.ts`). The SDK has nothing of its own that writes words. [Call](https://www.twilio.com/docs/voice/sdks/javascript/twiliocall), [AudioProcessor](https://www.twilio.com/docs/voice/sdks/javascript/twilioaudioprocessor)
- **A browser can turn a stream into words, in some browsers.** `SpeechRecognition.start()` takes an audio track; without one it listens to the microphone. MDN marks the whole feature "Limited availability", and its table of browsers and versions did not load, so which browsers take a track was not read. MDN's example is a track from an audio file; a call's track is not mentioned. Two recognisers at once, one for each side, is not mentioned either. [SpeechRecognition.start()](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/start)
- **Where the sound goes.** "On some browsers, speech recognition uses a server-based recognition engine by default. Your audio is sent to a web service". That would be the sponsor's voice going to the browser maker's service, which is in none of our agreements. `processLocally` keeps it on the computer, and needs a language pack downloaded once. [SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition)
- **It does not change the answer.** Call, where the rep's own phone rings, has no sound in the browser at all, so Twilio's way is needed whatever Call here does, and two ways would be two things to keep working. In the browser the words would live in one tab: nothing reaches a teammate or History unless the page sends them up. What it would save is the $0.027 a minute, on Call here alone. Worth one afternoon's trial some day, with on-device recognition only. Not the way to build first.

**The way recommended, 2026-12-11**

Twilio's own live transcription, started in the instructions that dial the sponsor, with the pieces landing in `phone-webhook`, kept in a small table, and read by the call screen every second or so. The batch transcript stays as it is.

| Part | What it is | Cost |
|---|---|---|
| The live words | `<Start><Transcription>` before the `<Dial>`, both sides, finals only | $0.027 a minute, or twice that if it is charged for each side |
| The record | The batch transcript, as today | $0.024 a minute, as today |
| Our side | One call of `phone-webhook` for each piece, and one small read a second from each open call screen | Inside the plan's allowance at any use this app will see |

- **What the rep would see:** on the call screen, once the sponsor answers, the words of both sides a moment after they are said, each under "You" or the sponsor's name, newest at the bottom. After the call, History shows the transcript as it does today.
- **In `phone-webhook`:** the instructions that dial the sponsor gain the `<Start>`; one new step takes a piece, checks it, and writes a final one to the table; the transcript step deletes the call's live rows once the real transcript is filed. All of it behind a switch on the line, off to start, as Call here was.
- **On the page:** the call screen (pull request 180) reads and shows the rows. A phone-width screen needs a place for them that does not push Hang up away.
- **A migration:** one table of pieces (the call, the sequence number, the side, the words, when), read by the charity's members and written only by the function, and one switch on `phone_lines`.
- **Still unknown, and only a real call will say:** whether the pieces are signed and how their body is written; how many come in a minute and how late; whether a `<Start><Transcription>` goes on once the `<Dial>` joins the sponsor (the page says it stops when "the call ends", and `<Stream>` works that way); which side Twilio calls inbound on the rep's leg (a guess: the rep is inbound and the sponsor outbound); whether both sides are two charges; and whether the feature is general release or beta, which no page read says.
- **The owner's, before a build:** the yes itself; and point 6, the rules. The addendum that covers the batch transcript covers this too, by Twilio's own pages, and it is accepted in one sub-account only. Whether the spoken notice should say more when the words are shown on a screen as they are said is a question for the lawyer who hears the notice.

**What done looks like for this research**: a short section here with the way recommended, its cost a minute for each part, what the rep would see, what it would change in `phone-webhook` and the page, any migration, and what is still unknown, each with the page it came from. Then the owner decides whether to build it. Build nothing before that.

### Step 2, calls coming in: what is open before a build

Read on 2026-12-11 by a session told to build step 2 only if its design left nothing open. It leaves these open, so nothing of step 2 is built. What is settled is under "Calls coming in" and "How it works": Twilio asks `phone-webhook` before the line rings; the caller's number is matched, digits only, to the charity's sponsors and their contacts; one match files the call there; none, or more than one, goes to "Calls to file"; an unanswered call takes a voicemail, recorded and transcribed like a call; a missed call sends a push message. `calls.direction` already allows `inbound`, and only `outbound` is ever written.

Each has the session's pick first. **Answered the same morning: the owner said "picks are fine"**, so the picks are the answers, and "Step 2 as built" is built on them.

1. **Where a call coming in rings.** "Talk here as built" leaves it to step 2. **Pick: the rep's proved phone only**, and the browser later. The browser rings only while the app is open in a tab, and its pass is built so that it cannot take calls.
2. **Is a call coming in recorded, and what does the caller hear first.** The design plays the notice before anyone rings. The line's notice switch is off, and whether it stays off is the owner's, unanswered. **Pick: one switch for both directions.** On, the caller hears the notice and then it rings. Off, nothing is said and the call is recorded all the same, as a call going out is. Other answers: a call coming in always plays the notice; or is not recorded while the switch is off.
3. **Does the rep press 1 to take the call.** Without it a rep's own voicemail answers, the caller is joined to a personal greeting, and the app's voicemail never happens. **Pick: yes.** The rep's phone shows the charity's number and says "Call from" the sponsor's name, "press 1 to take it".
4. **Who rings when nobody is locked in, and when the number is unknown.** The design says the charity's admins for both, and not whether at once or in turn. **Pick: a known sponsor with nobody locked in rings every admin with a proved phone at once, and the first to press 1 takes it. An unknown number rings nobody: straight to voicemail and "Calls to file".** That departs from the design, which would ring every admin's own phone for every robocall.
5. **How long it rings, and quiet hours.** **Pick: 20 seconds, and no quiet hours in this step.**
6. **The voicemail greeting's words**, spoken by the line. **Pick: "You have reached" the charity's name. "Nobody can take your call right now. Please leave a message after the tone."** Two minutes at most.
7. **What a missed call or a voicemail does to History and the lock.** A call note opens an approach for whoever wrote it, and nobody answered. **Pick: an answered call writes the note for the rep who took it. A missed call or a voicemail shows in History from the call's own row, writes no note, opens no approach and does not count as contact.**
8. **Who gets the push message, and who may file an unmatched call.** **Pick: the rep who is locked in, or the admins when nobody is, naming the sponsor and never the number. Any member of the charity may file a call, and filing can save the number on a contact.**
9. **Switching it on.** The number's address for a call coming in, at Twilio, has to point at `phone-webhook`: a change at Twilio. **Pick: a switch on the line, off to start, so the build merges and deploys with nothing changed; the sandbox charity's line first; the address set on the owner's yes.**

Step 2 also owes a migration: new endings for a call (missed, voicemail), where a voicemail's audio is, and the line's switch. Not known: what the line does today when someone calls it. That is read at Twilio or by calling the number.

### Step 2 as built

Pull request 213, 2026-12-11, built to the nine picks above after the owner said "picks are fine". The merge changes nothing anyone can see or hear: no line takes calls until its switch is on, and the number at Twilio does not point here yet.

What happens to a call coming in, once a line takes calls:

- **Twilio asks `phone-webhook`** at `?step=incoming`. The message is checked against Twilio's signature for the account it names, the line is found by the number that was called, and a line with its switch off answers `<Reject/>`, which Twilio does not bill.
- **The notice follows the line's one switch.** On: the caller hears "This call to" the charity "is recorded", or the line's own wording, before anything rings. Off: nothing is said, and the call is recorded all the same.
- **Matching.** The caller's ten digits are compared with the phones of the charity's sponsors (on a person, from the website, from the filing), whatever shape they were typed in. Exactly one sponsor that is not archived: the call is theirs, and the person's too if exactly one person has the number. None, or more than one: it is nobody's yet.
- **Who rings.** The rep who is locked in with that sponsor, on their proved phone. Nobody locked in, or that rep has no proved phone: every admin with a proved phone, all at once, ten at most. Never the phone that is calling. A number that matched no one sponsor rings nobody.
- **Press 1.** A phone that rings shows the charity's number and hears "Call for" the charity, "from" the sponsor. "Press 1 to take it." The first to press 1 is joined and the call becomes theirs; a second is told someone else has it. A rep's own voicemail presses nothing.
- **Twenty seconds**, then the line says "You have reached" the charity. "Nobody can take your call right now. Please leave a message after the tone." and records up to two minutes.
- **On record.** A call that was taken ends as a call going out does: a call note for the rep who took it ("Took a call through the app, 3 min. Recorded."), the recording on two channels, the transcript, with the caller as the first channel. A call nobody took is `missed`, or `voicemail` once a message of two seconds or more arrives; it writes no note, so it opens no approach and is no contact. A message with nothing on it is deleted at Twilio and the call stays missed.
- **The push**, once: to the rep who is locked in, or the admins when nobody is: "Missed call", the sponsor's name "called and nobody could take it". For a number that matched no one sponsor, to the admins: "A call to file". Never the number.

On the site:

- **A sponsor's page** shows its missed calls and voicemails in History. As first built they sat in a block of their own at the top; since pull request 234 (the one timeline, 2026-12-11) they are items in the timeline, worded "Missed: nobody took it" and "Voicemail, N sec", and the block is gone.
- **Calls that came in**, at `/calls`: "Calls to return", one line for each sponsor who called and has not been in touch with since, and "Calls to file", with **File it under a sponsor** (pick the sponsor, then the person if wanted, and whether to save the number on that person) and **Not a sponsor**. The Calendar shows one line that leads there, only while there is something on either list.
- **A call set aside can be put back.** Asked for by the owner on 2026-12-11, after it was noticed that **Not a sponsor** had no way back. A list at the foot of `/calls`, "Calls not from a sponsor", holds the calls of the last thirty days that someone set aside, each with **Put it back**, which returns it to "Calls to file". The list shows only while it has a call, and the Calendar's line does not count it. It took no change to the database: `set_call_aside` already took a call back, and the page already read these rows.
- All of it shows nothing until a call has come in, which cannot happen before the migration and the switch.

The pieces:

- **Migration `20261211070000_phone_calls_in.sql`:** `phone_lines.inbound_enabled`, off to start; two more endings for a call, `missed` and `voicemail`; `calls.rang_user_ids`, `filed_at`, `filed_by`, `set_aside_at`, `set_aside_by`; and `file_call` and `set_call_aside`, for any member of the call's charity. It swaps one check for a wider one, so the SQL editor will ask before running it. Safe to run twice.
- **`phone-webhook`:** six new steps (`incoming`, `in-status`, `in-screen`, `in-take`, `in-after`, `in-voicemail`), and `recording` and `transcript` learn which side is the rep on a call that came in. The push is sent from a file of its own beside it, so no other function changes. `phone-call` is not changed.
- **`scripts/phone-replay.mjs`:** 29 checks, six of them new.

To switch it on, in this order:

1. Run the migration in the SQL editor. Read back: `select (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'calls' and column_name in ('rang_user_ids','filed_at','filed_by','set_aside_at','set_aside_by')) as call_columns, (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'phone_lines' and column_name = 'inbound_enabled') as line_switch, (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('file_call','set_call_aside')) as functions, (select pg_get_constraintdef(oid) like '%voicemail%' from pg_constraint where conname = 'calls_status') as status_widened, (select count(*) from public.phone_lines where inbound_enabled) as lines_taking_calls;` should answer 5, 1, 2, true, 0.
2. Deploy `phone-webhook` from an up-to-date `main`. Either order with step 1 is safe: before the migration the function cannot read the switch and turns every call away.
3. **On the owner's yes, at Twilio**, on the charity's number, under its voice settings: "A call comes in" set to the function's address with `?step=incoming`, and "Call status changes" to the same address with `?step=in-status`, both POST. The address is the one the functions already give Twilio for every other step. No session does this without the owner.
4. **On the owner's yes**, in the SQL editor: `update public.phone_lines set inbound_enabled = true where id = '<the line's id>';`.
5. **One real call in**, from a second phone whose number is on the test sponsor, in the sandbox charity. Then one from a number no sponsor has.

Decided while building, and easy to change:

- **A locked-in rep with no proved phone** is passed over and the admins ring.
- **The notice is said before the voicemail greeting too**, when the switch is on.
- **A withheld or foreign number** is kept as no number, and waits in "Calls to file" as "Number withheld".
- **A missed call is closed when the ringing stops**, before any message. The message, if one comes, turns it into a voicemail.
- **"Calls to return" has one line for each sponsor**, the newest call, and any note of contact after it takes it off. It does not yet say whose it is.
- **The push is not behind a setting.** Whoever has push on gets it.
- **Saving the number on a person replaces the number they have**, and says so before it does.
- **An admin's phone that is calling the line** is never one of the phones that ring.

Not checked, because it cannot be from here:

- **Anything against Twilio.** The replay proves the function's own logic against Twilio's pages as read on 2026-12-11.
- **Whether one phone's voicemail picking up stops the other admins' phones ringing.** Twilio's page says "the first call to pick up is connected" and does not say whether that is decided before or after the press of 1. If it is before, a call that rings several admins can be cut short by one voicemail, and the caller then gets the line's own voicemail.
- **Whether Twilio tells us when a caller hangs up while it rings.** `in-status`, the second address, is there for that. Without it such a call would stay "ringing" on its row.
- **Which token signs a call coming in to a sub-account's number.** The function takes the sub-account's or the main account's, as it does for every other message.
- **The migration against a database, before it was merged.** It was read, not run: there is no local database on this Mac with Docker off. It has since run on the live database, once, with no error: see "Step 2 walked", below.
- **The look in a browser, before it was merged.** The lists were rendered to text in Node with made-up rows. The filing panel was not rendered at all. Both have since been looked at on the live site: see "Step 2 walked", below.

To look at the screens before any real call, once the migration has run: in the SQL editor, in the sandbox charity only, make one call to file with `insert into public.calls (charity_id, line_id, direction, status, other_number, ended_at, recording_status, transcript_status) select l.charity_id, l.id, 'inbound', 'missed', '+15555550123', now(), 'none', 'none' from public.phone_lines l where l.active limit 1 returning id;`. The Calendar then shows "Calls that came in · 1 to file", `/calls` lists it under "Calls to file" as (555) 555-0123, and **File it under a sponsor** on the test sponsor moves it to that sponsor's History as "Missed call" and to "Calls to return". Delete it afterwards with `delete from public.calls where direction = 'inbound' and other_number = '+15555550123';`.

**Step 2 walked, 2026-12-11 07:13 to 07:15 UTC**

- **The migration ran once in the SQL editor**, the editor's text checked against the file on `main` before Run, and answered "Success. No rows returned". The read-back answered 5, 1, 2, true, 0, as expected. No line's switch was turned on.
- **The Calls page passed with one made-up row**, as the owner, in a sandbox charity, at computer width. The Calendar showed "Calls that came in · 1 to file" with "Open". `/calls` listed it under "Calls to file" with "File it under a sponsor" and "Not a sponsor". Filing it under a test sponsor moved it to "Calls to return" and to the top of that sponsor's History as a missed call. The row was then deleted and counted gone.
- **Left out of that first look, and looked at in the second, below:** "Not a sponsor", a voicemail's row, and phone width.
- **The second look passed on every step** (07:49 to 07:56 UTC, as the owner, the same sandbox, two made-up rows, both deleted after, nothing switched on):
  - **"Not a sponsor"** took a missed call off "Calls to file" and put it under "Calls not from a sponsor" with "Put it back", and it stayed so after a reload. The row then showed who set it aside and when.
  - **"Put it back"** returned it to "Calls to file" and the other list went away; the row's two marks were empty again. So `set_call_aside` has now run on the live database in both directions.
  - **A voicemail's row**, made up at 12 seconds with no recording, read "voicemail, 12 sec" on the Calls page. Filed under a test sponsor it moved to "Calls to return", and that sponsor's History led with it as a call in, "Voicemail, 12 sec", with no player and no error.
  - **At phone width (375)** the Calendar line, both lists and the open filing panel showed whole, nothing cut off.
  - **Seen there and passed on as a small fault:** in the filing panel, each sponsor's name in the list and the word "Change" are links 20 px tall, under the 44 px this app gives a press on a phone. Sent to the run's quick-fixes thread, not mended here.
  - **Counted after:** no row with either made-up number, and no line taking calls.
- **Never looked at, because only a real call makes one:** a voicemail with a recording, its player and its transcript.
- **Still true:** no real call has come in. Everything about Twilio in step 2 is checked by replay only.

**What other work on these tables must keep**

Written for the sessions building texts and the timeline on top of `calls`.

- **A call that came in can have no sponsor, no person and no rep.** `customer_id`, `contact_id` and `rep_id` are all empty on an unmatched call until someone files it or takes it. Do not join in a way that drops such rows, and do not make any of the three required.
- **Missed calls and voicemails write no note.** Only an answered call writes one ("Took a call through the app, N min. Recorded."). A timeline that shows both notes and calls will show an answered call twice unless it picks one, and will miss a missed call entirely if it reads notes alone.
- **`calls.status` is held by one check named `calls_status`.** A new ending must be added by swapping that check in one statement, keeping every value already in it, `missed` and `voicemail` among them. Two checks, or a moment with none, is the fault to avoid.
- **`calls` and `phone_lines` use grants by column.** A new column needs its own `grant select`. A page that asks for a column it may not read is refused whole, and the Calls page treats a refusal as "not built yet" and hides itself without an error.
- **`file_call` and `set_call_aside` act only on a call that came in and has no sponsor.** Filing is how `customer_id` gets set on such a row; nothing else should set it.
- **A line's row never changes charity.** Since `20261211170000_phone_line_admin.sql` a move retires the row and makes a new one, so a call's or a text's `line_id` always names a row of its own charity, and a retired row is still found by id. Find a charity's line, or a number's, with `active` true, as the four phone functions do; never update `charity_id` on a row.
- **`phone_lines.inbound_enabled` stays off** until the owner turns it on. While it is off, or cannot be read, `phone-webhook` turns every incoming call away.
- **`phone-webhook` changes nothing until it has checked Twilio's signature on the message.** `incoming`, `in-status` and the transcript step check it before any read. The steps that carry a call id read that one call first, to know whose token to check with, and write nothing until it passes. A new step, for texts say, keeps that rule, and `node scripts/phone-replay.mjs` (29 checks) must still pass.
- **The step names are in use at Twilio's end of a live call:** `incoming`, `in-screen`, `in-take`, `in-after`, `in-voicemail`, `in-status`. Do not rename one.

### Step 5, texts, as built

Pull requests 229 (the database and the two functions), 235 (the screen) and 236 (texts to file), 2026-12-11. The owner asked for texts "right away" that morning, so this was built ahead of the registration and hidden behind a switch on the line that starts off. **Where it stood at 07:36 UTC:** all three were merged on the owner's own yes, 229 at 07:29 UTC, 235 at 07:33 UTC and 236 at 07:34 UTC. The two new functions were deployed from `main` at 229's merge: `phone-text` version 1 at 07:30:02 UTC and `text-webhook` version 1 at 07:30:12 UTC, read back with `supabase functions list` (`phone-call` still 5, `phone-webhook` still 11). Asked once each with made-up values: `text-webhook` answered 405 to a GET, 403 to an unsigned message and 400 to an unknown step, and `phone-text` 401 with no sign-in. The migration had not run, so the site showed nothing about texts; no line's switch was on, and no text had been sent or received. Read each pull request's state on GitHub before believing any of that is still so.

What it is made of:

- **Migration `supabase/migrations/20261211100000_text_messages.sql`**: `phone_lines.texts_enabled` (the switch, off; a super admin turns it with `set_line_texts()`), `text_messages` (one row for each text sent or received, read by the charity's members as call rows are, Twilio's ids not granted), `text_numbers` (for one charity and one number: that the person agreed to be texted, and whether they have said STOP), and `file_text()` and `set_text_aside()` for a text from a number no one sponsor has. It drops nothing and is safe to run twice. After it, this should answer 26, 7, 2, 3, 0, 0, true, false: the query in pull request 229's description.
- **`phone-text`**, a new function, sign-in required. A member sends one text. In order it checks: a person and not an agent's token; a member of the charity; a line whose switch is on; words, 480 characters at most; the sponsor's US number, the person's own first, as Call picks it; that the number has not said STOP (if it has, a row is kept as "refused" and Twilio is not asked); a rep's tick that the person agreed, asked once for each number; ten seconds since the last text to that number; 250 texts a day for the line. The first text to a number ends with the charity's name and "Reply STOP to opt out." Then the row is made, Twilio is asked, and the row takes Twilio's answer.
- **`text-webhook`**, a new function, no sign-in. Twilio's signature is checked before anything is read or written, as `phone-webhook` checks a call's. `?step=incoming` keeps a text that came in and files it on the sponsor the charity last texted at that number, else on the one sponsor that has the number, else on nobody; it remembers STOP and START; it answers Twilio with empty TwiML, so the app says nothing back. `?step=status&text=<row>` takes a delivery report only when it is further along than the row, so reports out of order or twice change nothing. A reply sends a push to the rep who texted, naming the sponsor and never the number or the words.
- **`_shared/texts.ts`** holds every pick as a constant, and is imported by those two functions only. `phone-call` and `phone-webhook` were not changed.
- **The screen**: a Text button on the sponsor's page where the line's switch is on, a small composer, the switch and the steps at Twilio on the super admin's Phone line card, and "Texts to file" on the Calls page.
- **A text set aside can be put back**, as a call can (2026-12-11, the twin of pull request 245). A list at the foot of `/calls`, under the calls' one, "Texts not from a sponsor", holds the numbers whose texts of the last thirty days someone set aside, each with **Put it back**, which returns every unfiled text from that number to "Texts to file". The list shows only while it has a text, the Calendar's line does not count it, and where the table does not exist it is never asked for. It took no change to the database: `set_text_aside` already took a text back.
- **History**: texts join the sponsor's timeline (pull request 234, another session's) through the one file that work left for them, `src/routes/contact/timeline/textSource.tsx`. Each text is an item under a Texts chip, with how it ended ("Delivered", "Sent", "Not delivered", "Not sent", "Asked to stop") and, in the fold under it, the number and why one did not go. The texts work edits no other History file.
- **The public pages Twilio's campaign form asks for** (2026-12-11, migration `supabase/migrations/20261211180000_text_terms.sql`, owed when this was written). The form wants three public addresses that name the registered organization: where people sign up, a privacy policy with one sentence word for word, and terms with an SMS section. The owner chose to serve them from this site. They are at `/#/texts/<line id>`, `/#/texts/<line id>/privacy` and `/#/texts/<line id>/terms`, in `src/routes/TextTerms.tsx`. The name they show is typed by a super admin on the Phone line card and kept on the line (`phone_lines.texts_brand_name`), so no charity's name is in the code. A signed-out visitor reads, through `text_terms()`, that name and the line's number for one line by its id, and only once a name is saved. The pages are a draft that says what the app does; counsel has not read them. Not known: whether Twilio's reviewers accept an address with a `#` in it.

Picked by the building session, shown to the owner, and not answered when this was written. Each is one line to change:

- Any member of the charity may send, and the whole charity reads, as with calls and notes.
- A text does **not** count as contact: it writes no note and opens no approach. "The plan", below, said it should count the way a call does. The timeline counts one all the same in its "Last tried / last answered" line: a text sent is a try, a text that came in is an answer, and one that never left is neither.
- A text coming in is kept whether or not the line's switch is on. The switch says whether the app may send.
- A reply from a number nobody knows pings nobody.
- No pictures are sent. One that comes in is counted and not kept.
- Texts are kept as long as the sponsor's record is.

What the owner does at Twilio, in the charity's sub-account. Every send fails until the first is approved:

1. Register the charity for texting: Messaging, Regulatory Compliance, A2P 10DLC. A brand (for a charity with an EIN that sends little, "Low-Volume Standard") and a campaign (Twilio lists a "Charity" use case for 501(c)(3)s, and "Low Volume Mixed"). The campaign form asks what the texts are for, how people agree to get them, and for two to five sample texts that name the charity. Twilio's pages on 2026-12-11 gave "72 hours or more" for the customer profile, minutes to "seven business days or more" for the brand, and "up to 5 business days" for an ordinary campaign, longer for a special one. The page of fees did not load that day; "What it costs", below, has the figures read on 2026-12-06.
2. Put the number in the campaign's Messaging Service, and have the service defer to the number's own address for incoming texts.
3. On the number, under Messaging, set "A message comes in" to the address the Phone line card shows, which ends `/functions/v1/text-webhook?step=incoming`, as a webhook, HTTP POST. Delivery reports need no setting: each text names where its own report goes.
4. Turn texts on for the line, on the Phone line card, and send one text to the owner's own phone.

STOP: Twilio acts on STOP, STOPALL, UNSUBSCRIBE, CANCEL, END, QUIT, REVOKE and OPTOUT by itself, refusing later texts to that person from the number (its error 21610) until they send START or UNSTOP, and it answers HELP. It still passes the word on. The app records it for the charity and the number, shows it in History, and refuses a send without asking Twilio.

Checked: `node scripts/text-replay.mjs`, 23 checks with made-up Twilio requests (a send taken, a send refused, each delivery report in order, out of order and twice, a reply from a known number and from an unknown one, STOP then a send, START, and requests with a bad, missing or foreign signature, refused before the database is asked); `node scripts/phone-replay.mjs`, 29 checks, unchanged; `npm run lint`; `npm run build`. `node scripts/timeline-check.mjs`, the timeline's own checks, still passes. The Phone line card, and the nine kinds of text item with their folds, were rendered to text in Node with made-up rows.

Not proved: anything a real text would show. That Twilio takes a send that names the number and not the Messaging Service once the campaign is approved; which account's token signs a text's messages; the real fields of a delivery report; Twilio's own STOP reply. And nothing has been seen in a browser, the composer least of all.

What other work must keep:

- **`text_messages` and `text_numbers` use grants by column**, as `calls` does. A new column needs its own `grant select`.
- **A text that came in can have no sponsor, no person and no rep.** Do not join in a way that drops such rows.
- **`text_messages.status` is held by one check, `text_messages_status`.** A new status is added by swapping that check in one statement.
- **The step names `incoming` and `status` are in use at Twilio's end** once the number points here. Do not rename one.
- **`text-webhook` changes nothing until it has checked Twilio's signature.**

### What a session may not do here

- **It never types a password, a sign-in code, a card number or an ID.** Those are the owner's.
- **It never buys without the owner's yes** to the exact number and the price.
- **Nothing from the account goes in this repo, a pull request or a chat**: not its id, not its secret, not a number, not the name it is held in.

## What closes this card

Written 2026-12-07, when the owner asked what is left. The card closes when all five steps of "The plan" are live.

| Step | Where it stands | What closes it |
|---|---|---|
| 1. Calls from the app | Working end to end in a sandbox charity since 2026-12-10; transcripts refused until Twilio's AI/ML addendum is accepted | One transcript in History, then the line moved to the first charity and one call there |
| 2. Calls coming in | Built and hidden, pull request 213, 2026-12-11: "Step 2 as built" | Its migration, the number's two addresses at Twilio, the line's switch, and one real call in |
| 3. Materials | Live | One real link and one real file sent in an email, and the History note read |
| 4. A meeting link | Switched on 2026-12-07, never used | The owner saves a link in Settings, then one email sent with it on the live site. See "Step 4 as built" |
| 5. Texts | Built and hidden, pull requests 229, 235 and 236, 2026-12-11: "Step 5, texts, as built" | The migration; then Twilio's texting registration for the charity, the number's address for incoming texts, the line's switch, and one real text out and one back |

- **Switching step 1 on is the blocker for steps 2 and 5, and it is the owner's.** The order is under "Step 1 as built".
- **Do not build step 2 before step 1 has made a real call.** Step 2 leans on the same two untested parts: the transcript request, and which token signs.
- **Talk here is beside the five steps, not one of them.** It is merged in pull request 166, its migration is run and both functions are deployed. The key is made, the secret is saved and the switch is on, in the sandbox charity. It waits on one real call: "Talk here as built".
- **Three things come later, by the owner's own answers.** The three-line call summary waits until transcripts have run for a month. Texts start after calls have run for a month. Picking from Drive and a calendar invite for each meeting wait on Google's review, and sit outside the five steps.

### Talk here as built

Pull request 166, built 2026-12-10 to the plan under "Start here, 2026-12-10 evening" and merged the same day on the owner's yes. The merge changed nothing a rep can see: the button shows only once the migration has run and the line's switch is on.

What it is: a second button, **Talk here**, beside Call. The rep talks through the computer's microphone and speakers, and no phone rings on their side. The sponsor's side is the same call as Call's: the charity's number, the spoken notice, the recording on two channels, the transcript request, the note in History.

What is in it:

- **Talk here**, on a sponsor's page and on a Calendar row. It shows only where it can work: the line has Talk here switched on, the browser is on a computer (a mouse, not a touch screen) with a microphone, and the number is one the line can dial. A rep needs no proved phone for it. A rep locked in with the sponsor for another charity is asked "Call anyway?" first, as Call asks.
- **The panel and the bar.** The panel from pull request 153 follows the call in two steps, "Connect this computer" and "We ring" the sponsor, and carries **Hang up**. Once the sponsor answers, the bar carries **Mute**, **Keypad** (twelve keys, for the other side's menu) and **Hang up**. Both say the call lives in the tab. The browser asks before the tab is closed mid-call. Pull request 180 replaces both: see "The call screen, pull request 180" below.
- **`phone-call`** has three new actions. `talk-start` makes the call's row and answers with a token for Twilio's Voice SDK. `talk-token` gives a fresh token for a call still going. `talk-end` closes a call the browser never got through to Twilio with, so the next can start.
- **`phone-webhook`** has two new steps. `talk` is asked by Twilio when the browser connects, and dials the sponsor with the very instructions `go` gives. `talk-status` is the browser's side ending. From there `whisper`, `after`, `recording` and `transcript` are the ones Call uses.
- **Who may be joined to a call.** Twilio's message names the call, which the page sends along, and the browser, which Twilio writes itself as `client:` and the name the token was made for. The sponsor is dialled only when the call is that rep's own, was started with Talk here, and has not begun. A teammate's browser, a second connection, a call placed with Call, another account's message and an unsigned message are all turned away.
- **The migration** `supabase/migrations/20261210200000_phone_talk_here.sql`: `calls.via` ("phone" or "browser"), `phone_lines.talk_enabled` (the switch, off to start) and `phone_lines.twilio_app_sid`. A member reads the first two. It adds three columns, drops nothing, and is safe to run twice.
- **Twilio's Voice SDK**, `@twilio/voice-sdk` 2.19.1, is a file of its own, about 200 kB, fetched only when a rep presses Talk here.

What the two unknowns turned out to be, from Twilio's pages, read 2026-12-10 signed in to nothing:

- **A key made in the main account cannot make tokens for a sub-account.** [Subaccounts](https://www.twilio.com/docs/iam/api/subaccounts): "Main account API Keys are only available to access main account resources. Access to subaccount resources will be denied." The same page says keys can be made "at the subaccount level". So each charity's sub-account gets a key of its own. [Access tokens](https://www.twilio.com/docs/iam/access-tokens) says a token is made with a Main or a Standard key and not with a Restricted one, and lasts 24 hours at most. A Standard key is enough.
- **Which account's token signs the app's requests is not said**, as it was not for Call. [Webhooks security](https://www.twilio.com/docs/usage/webhooks/webhooks-security) says only "your account auth token". `phone-webhook` already takes the sub-account's token or the main account's, and the two real calls on 2026-12-10 passed that check, so nothing new was needed.

Where it differs from the plan, and why:

- **The key's secret is one function secret for each charity**, not a pair. Its name carries the id of the Twilio account that holds the charity's number, and its value is the key's id, a colon, and the key's secret: `TWILIO_VOICE_KEY_<account id>` = `<key id>:<key secret>`. Nothing about the key is in the database. A second charity adds a second secret and changes no code.
- **The TwiML App is made by `phone-call`**, the first time Talk here is pressed on a line, with the main account's credentials, and its id is kept on the line. That is how the transcription configuration is made. Nobody types its two addresses, and a mistyped address would fail every signature.
- **The rep's own phone may be the one called.** It is not part of a Talk here call, which makes a one-person test possible: Talk here on a sponsor whose number is the tester's own phone.

To switch it on, in this order. Each is the owner's, or a session's on the owner's word:

1. Merge pull request 166. Done 2026-12-10 on the owner's yes.
2. Run the migration through the SQL editor: `supabase/migrations/20261210200000_phone_talk_here.sql`, pasted whole. Never `supabase db push`. Done 2026-12-10 on the owner's yes, and read back: see "Pick up here". Whether it has run can be read with the site's public key: ask the live API for `phone_lines?select=talk_enabled`. "Does not exist" means not run; "permission denied" means run, because only a signed-in member may read the column.
3. Deploy `phone-call` and `phone-webhook` again, from an up-to-date `main`, as under "Step 1 as built". Either order with step 2 is safe: Call reads none of the new columns. Done 2026-12-10 on the owner's yes: see "Pick up here".
4. **The owner makes an API key in the charity's sub-account** at Twilio: in the console, with that sub-account open, under the account's API keys and tokens, "Create API key", of the Standard kind. Twilio shows the secret once. This is making an access key, so it is the owner's. Done 2026-12-10 for the sandbox charity's account.
5. **The owner sets the function secret** in the Supabase dashboard, named and shaped as above. The account id is the one on the sub-account's home page. Neither value goes in this repo or a chat. Done 2026-12-10, and checked by name only.
6. On the owner's yes, in the SQL editor: `update public.phone_lines set talk_enabled = true where id = '<the line's id>';`. The button then shows after a reload, on a computer. Done 2026-12-10 on the owner's yes.
7. **One real call**, by the owner, on a computer, in the sandbox charity, on the test sponsor: press Talk here, allow the microphone, talk for a minute, try Mute and a keypad key, hang up. Then read the call's row (`select via, status, recording_status, transcript_status, last_error from public.calls order by created_at desc limit 1;`) and the note in History.

How it was checked:

- **`npm run lint` and `npm run build`** pass.
- **`node scripts/phone-replay.mjs`** passes eighteen checks, four of them new. They cover: Talk here refused until the switch is on and the key is set; the token's shape and signature, worked out apart from the code; a whole answered call from the browser connecting to the note; a teammate's browser, a phone, another app, another account, a second connection and a call placed with Call all turned away; a browser that never connects; and the rep hanging up while it rings.
- **The screens** were clicked through in a desktop browser against a stand-in backend with made-up rows and a stand-in for Twilio's SDK, kept outside the repo: the button beside Call, the two-step panel, the bar with Mute, Keypad and Hang up, a key pressed, and the bar saying the call ended.

Not checked, because it cannot be from here: anything against Twilio itself. The first real call is that test. The least certain points, and where to look if it fails:

- **Whether the main account's credentials may make the app in the sub-account.** They place calls and read recordings there, which is the same part of Twilio's API. If not, Talk here says "The phone service did not take the call", and Twilio's words are in `phone-call`'s log in the Supabase dashboard.
- **The key.** A secret that is missing or not in the shape above reads as "Talk here is not switched on for this charity yet". A key Twilio does not take shows as the call never connecting; the browser's console has Twilio's reason.
- **What Twilio puts in its message.** `talk` expects the call's id in a field named `call` and the browser in `From`, as `client:` and the name. Twilio's [page for a call from the SDK](https://www.twilio.com/docs/voice/sdks/javascript/twiliocall) says what the page sends along arrives "in the body of the HTTP request" to the app's address. The shape of `From` was not on any page read that day: it is what the session knew going in. Neither has been seen arrive. If one is not as expected the rep hears "Sorry, the call could not be connected."
- **Whether Twilio reports the browser's side ending.** `talk-status` leans on the app's status address being asked. If it is not, a call the rep hangs up while the sponsor's phone rings stays "Ringing" on its row, and stops blocking a new call after three minutes.

Decided while building, and easy to change:

- **The token lasts an hour** and is renewed by the page shortly before it runs out. It is never stored. It lets one browser place calls through the charity's line and nothing else. It carries three of Twilio's ids inside it, readable by the rep it was made for: the account, the key and the app. It carries no secret. This is the one place a member can see an id of Twilio's.
- **Computers only.** A phone's browser drops a call when the app goes to the background, so a phone keeps Call. The test is a mouse and a microphone, not the screen's width.
- **Reloading or closing the tab ends the call.** The sponsor's side then ends as any hung-up call does.
- **The sponsor's phone starts ringing as soon as the browser connects.** There is no 1 to press, because no voicemail can pick up on the rep's side.
- **One call at a time for each rep**, across Call and Talk here.
- **History does not yet say which way a call was made.** `calls.via` holds it.
- **What it should cost, from [Twilio's US voice prices](https://www.twilio.com/en-us/voice/pricing/us) as they read on 2026-12-10:** $0.0040 a minute for the browser's side against $0.0140 a minute for ringing the rep's phone, with the sponsor's side $0.0140 a minute either way. The page does not spell out that both sides of a browser call are billed; the first invoice will.

Not built here:

- ~~**The "Phone line" card for a super admin** (pull request 147) does not yet list the API key and the switch among a new charity's steps.~~ It does since pull request 202, 2026-12-11.
- **Calls coming in to the browser.** That is step 2's to decide.

#### The call screen, pull request 180

Merged on 2026-12-10 and live. No migration and no function change.

What it is: one screen for the whole of a call placed through the app, for Call and for Talk here. It fills a phone's screen. On a computer it is a large panel in the middle. It is `src/components/CallScreen.tsx`, put up by `ActiveCallBar`; `CallRingingPanel` is retired.

- **It comes up at the press.** For Talk here that is before the call exists, while the microphone is checked: "Checking your microphone", with Cancel, and "Nobody has been rung yet". Cancel there places no call.
- **Until the sponsor answers** it shows three steps. Call: answer your phone, press 1, we ring them, with the bar that counts the ring down. Talk here: check the microphone, connect this phone or computer, we ring them.
- **Once they answer** it shows the call script and the FAQ: two tabs on a phone, side by side from 768 pixels wide. They are the same lists as the two modals on a sponsor's page, so ticks, search, adding and editing work the same. The FAQ's search box does not take the focus, so a phone's keyboard stays down.
- **Mute, Keypad and Hang up** sit at the bottom for a call talked on through the page. A Call has "To stop, hang up your phone" there.
- **Hide** leaves the bar, which keeps the words, Mute, Hang up and a button back ("Show", then "Script and FAQ"). The keypad is on the screen only.
- **When the call ends** the screen stays, saying how it ended, with the script still there to tick, until Close. On the bar it still closes by itself after twenty seconds.
- **Talk here on phones.** The rule "a computer only" is dropped, on the owner's word that reps mostly work from a phone. During a call talked on through the page, the page asks the browser to keep the screen awake, and asks again each time the page comes back. The screen says to keep it open, since leaving the app or locking the phone can cut the rep's voice. The words say "this phone", "this tablet" or "this computer" by what the page is open on.
- **The microphone check** no longer waits without limit when a phone has paused the page's audio; it then goes on without the check.
- **The two modals** are each a plain list (`CallScript`, `Faq`) with the modal wrapped around it.

How it was checked: lint, build and the replay's eighteen checks pass. On a local stand-in with made-up rows and a stand-in for Twilio's SDK, at a phone's size and at 1280 by 800: Talk here from the press to the ended screen, with a script tick, the FAQ tab, Mute, the keypad, Hide and back; Cancel during the microphone check; Call through its three steps to answered and ended.

Not checked, and the least certain:

- **No real call has been made with it**, on a computer or a phone.
- **Talk here has never been tried on a real phone.** Whether the call holds when the phone locks, another app comes to the front, or a normal phone call arrives is unknown. The wake lock and the wording are there for that and neither is proven.
- **A phone has one microphone.** If the check reads it as silent, the call is refused with the "no sound" message and there is no other to try. If that happens on a phone that works elsewhere, the check is wrong for that phone, not the microphone.

### Step 4 as built

Pull request 65, built 2026-12-07 from the brief the owner asked to be saved here, and merged the same day on the owner's word. The merge changed nothing a rep can see: a probe hides the new parts until the table exists.

What is in it:

- **Settings, "Meeting link".** A rep pastes the one video call link they use and saves it. An address pasted without "https://" is given one. The box shows how a sponsor will read it and links to it, so the rep can check it opens their room. **Remove** deletes it.
- **Add a meeting link**, in the email composer, under Add material. It puts the link in the message on a line of its own, written as its address without "https://", so a sponsor sees where it goes. A rep with no link saved is pointed to Settings.
- **The follow-up offer.** Once an email that carries the link has been sent, the composer asks "When is the video call with" the person. A day, and a time if there is one, set a follow-up on the rep's own calendar under that person: "Video call at 2:00 pm". **No day yet** closes it and writes nothing.
- **The migration** `supabase/migrations/20261207180000_meeting_links.sql`: one table, `meeting_links`, a row for each person. A person reads, saves, changes and removes their own row and nobody else's. It is safe to run twice.
- **No function is changed and none is deployed.** The link travels in the message itself, as a library link does.

To switch it on, in this order:

1. Merge pull request 65. Done 2026-12-07.
2. Run the migration through the SQL editor, with the owner's OK. Done the evening of 2026-12-07 by the card #10 session, and the check read 1:

   ```sql
   select count(*) from information_schema.tables
    where table_schema = 'public' and table_name = 'meeting_links';
   ```

3. Reload the site twice. Settings shows **Meeting link**. Seen the same evening, signed in as the owner.
4. Walk the live check: see "How to verify". Not done: it starts with the owner's own link.

How it was checked:

- **`npm ci`, then `npm run build`** pass.
- **The migration** was run twice on a throwaway in-memory database with a stub of what it leans on. Twenty checks pass. A person saves, reads, replaces and removes their own link. A teammate sees nothing and can change nothing. Nobody can save a link under another person or hand a row over. A link with http, with a space, with no address or over 2,000 characters is refused. A signed-out visitor is refused. A deleted account takes its link with it.
- **The screens** were clicked through at phone width against a stand-in with made-up records: an http link refused in Settings, a link saved without its "https://", the link added to a message above the signature, the email sent, the question answered with a day and a time, and the follow-up read on the Calendar under Mine with the person's name. Also: with the table missing, Settings and the composer show nothing new. With no link saved, the composer points to Settings. An email without the link closes as it did before.

After the merge the deploy ran clean, and the script the live site serves was read: it carries the new wording. Nobody signed in.

Not checked: a link saved, an email sent with one, the follow-up, and what a teammate sees, all on the live site. Nothing on a real phone or in the iPhone simulator: the one simulator running that evening was in use by another card's session.

### Decided while building step 4, and easy to change

- **A table of its own, not a column on the profile.** A profile is read by a person's teammates and is shared with CostTooling. The brief asked that only the rep read their own link.
- **One link for each person, not for each charity.** A rep who works for two charities offers the same room.
- **A link must start with https**, with no space and no round bracket. The first two are the library's rule. A bracket would end the link early in the message.
- **A follow-up holds a day and no time of day.** So the time is kept in the follow-up's words, as the rep's own clock reads it. Nothing reminds the rep at the hour: it sits on the Calendar for that day like any other follow-up.
- **The offer comes after the send, not before.** Nothing is put on the calendar for an email that did not go. It is one question and can be passed with one tap, because a rep often offers a time before the sponsor has agreed to one.
- **The offer does not finish an older follow-up.** The question after a note offers to mark the one it answers as done. This one does not, so a rep can end with two.
- **The History note does not name the meeting link.** `send-email` names library materials only. Naming the link there is a change to the function and a deploy.
- **An added link now goes above the signature**, for a library link too. Before, both landed under the rep's name once a signature was saved (card #8, step 3).
- **Not built here, by the brief:** a fresh link for every meeting and a calendar invite. Both wait on Google's review.

## The ask

Typed by the owner on 2026-12-06:

> how computationally expensive would it be to be able to call people from the app or have people call a phone number and have the call recorded such that there is a transcript that can be viewed in the app? long term I would love to be able to both text and call from the app and have a history of everything that was communicated and make it super easy to send marketing materials to people by pulling in links from google docs and sending attachments and even generating google video call links and sharing them

And, asked whether to write it up:

> if I understand ClickTooling has a service that works and is already being paid for, you'll need to let me know if there is benifits of me using it since I own both apps?

## Where it stands

- **The phone service is Twilio.** The owner chose it on 2026-12-06, after reading the comparison with Quo below.
- **Step 3, the materials library, is live.** Pull request 34 was merged on 2026-12-06 on the owner's word.
  - **The migration** `supabase/migrations/20261207090000_materials.sql` was applied through the SQL editor with the owner signed in. It was read back: the table, its two rules, its checks, the private bucket and its three rules are there, and signed-out visitors can reach none of it.
  - **`check-link` and `send-email` are deployed.** Called on the real server as a signed-in member, `check-link` said a public page opens, a Drive page asks for a sign-in, and a local address is not fetched. `send-email` starts and refuses a request with nothing in it.
  - **The live site was looked at, signed in, without changing a record.** The charity's page shows the Materials card, empty, and both of its forms open. The email composer shows Add material and says the library is empty.
  - **Not checked.** No material has been added and no email has been sent with one. The first real one is the first real test: see "How to verify".
- **Step 1, calls from the app, is merged and not switched on.** Pull request 52, merged 2026-12-07 on the owner's word. Its migration was run and its functions deployed on 2026-12-10. The secrets are set and calls work in a sandbox charity; see "Start here, 2026-12-10 evening" and "Step 1 as built".
- **Step 4, the meeting link, is switched on and never used.** Pull request 65, merged 2026-12-07 on the owner's word, and its migration run that evening. See "Step 4 as built".
- **Steps 2 and 5 are not built.** The first charity's number was bought on 2026-12-10. "Pick up here" says how far it got.

### Step 1 as built

Pull request 52, merged 2026-12-07. The merge changed nothing a rep can see: a probe hides the new screens until the tables exist, and Call stays the rep's own dialer until the charity has a line and the rep has proved a phone.

What is in it:

- **Settings, "Your phone".** The rep types the phone they answer on. The charity's line calls it and reads a six-digit code out twice. Typing the code proves the phone. Only the rep can read their own number.
- **Call**, on a sponsor's page and on a Calendar row. The rep's phone rings. When the rep picks up and presses 1, the line dials the sponsor from the charity's number, says the recording notice to the sponsor before the two are connected, and records each side on its own channel. A bar above the bottom tabs follows the call to its end.
- **History.** The call writes its own call note: "Call through the app, 14 min. Recorded." Under it are the two folds, **Read the transcript** and **Play the recording**. A call nobody answered, a busy line and a call the rep hung up early are filed too, in a line each. A call the rep never picked up writes nothing.
- **The lock.** Since pull request 70 (card #6) it warns and does not refuse. A rep locked in with the sponsor for another charity is asked "Call anyway?" on the screen, with that charity's name, before anything rings. `phone-call` itself refuses nothing. As first built, in pull request 52, the function refused the call.
- **The migration** `supabase/migrations/20261207150000_phone_calls.sql`: `phone_lines`, `rep_phones`, `calls`, a private bucket `call-recordings`, and a daily job that deletes audio a year old. Members read their own charity's line and calls, a rep reads their own phone, and only the functions write. Twilio's ids and the code fields are granted to nobody signed in. It is safe to run twice.
- **Two functions.** `phone-call` starts a call, proves a phone and runs the daily sweep. `phone-webhook` takes Twilio's messages, checks the signature on each, writes the note, copies the audio to storage, deletes Twilio's copy, and asks for and saves the transcript.

To switch it on, in this order. Each is the owner's, or a session's on the owner's word:

1. Merge pull request 52. Done 2026-12-07.
2. Apply the migration through the SQL editor: `supabase/migrations/20261207150000_phone_calls.sql`, pasted whole. Never `supabase db push`: the project is shared with CostTooling. Done 2026-12-10 on the owner's yes, and read back: see "Pick up here".
3. Put the main account's id and auth token in the functions' secrets, as `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN`. Done 2026-12-10 by the owner, in the Supabase dashboard. The values never go in this repo or a chat.
4. Deploy `phone-call` and `phone-webhook`. Done 2026-12-10 on the owner's yes, before step 3, which is safe: see "Pick up here". To deploy again, from the repo's top folder on an up-to-date `main`: a deploy from an old branch puts old code back. `<ref>` is the project's id, which `supabase projects list` shows. Twilio calls `phone-webhook` with no sign-in, so it must not check for one:

   ```bash
   supabase functions deploy phone-call --project-ref <ref>
   ```

   ```bash
   supabase functions deploy phone-webhook --project-ref <ref> --no-verify-jwt
   ```

5. The number is bought, and its row added under a sandbox charity, on 2026-12-10: see "What is not done at Twilio". As first written: add one row to `phone_lines` in the SQL editor: the charity, the number, and the id of the Twilio account that holds it. The pull request shows the statement with placeholders. The real values never go in this repo.
6. Prove a phone in Settings, then place one real call: see "How to verify". This needs real phones: the iPhone simulator has no number, so it cannot take the code call or the call itself. How the screens look at phone size can be checked there.

How it was checked:

- **`npm run build`** passes.
- **`node scripts/phone-replay.mjs`** runs both functions against a stand-in database and a stand-in Twilio, with signed messages replayed in order. Fourteen checks pass. Among them: the signature example Twilio publishes, a whole answered call, no answer, a rep who never presses 1, a forged signature, a message for another account, a rep locked in elsewhere whose call still goes, the limits on codes, and the yearly sweep. It was thirteen until pull request 70 changed the lock: see "Pick up here".
- **The migration** was run twice on a throwaway local database with a stub of the tables it leans on. As a member, a signed-in user read their own charity's line, calls and audio and their own phone, and was refused Twilio's ids, the code fields and every write. Another charity's member saw nothing. A signed-out visitor was refused.
- **The screens** were clicked through at phone width against a stand-in with made-up records: proving a phone with a wrong code and the right one, a call from the press of Call to its row in History, and the transcript fold.

Not checked, because it cannot be from here: anything against Twilio itself. The first real call is that test. Two points are the least certain:

- **The transcript request.** It was written from Twilio's pages on batch transcription and has never been run. It was read against those pages again later on 2026-12-07 and matches them: see "The profile's form, and the transcript request". If it fails, the call, its note and its recording are still filed, and History says no transcript could be written.
- **Which token signs a message for a call placed through the API.** The function takes the sub-account's token or the main account's, so either answer works.

### Decided while building step 1, and easy to change

- **Press 1.** The line dials the sponsor only after the rep presses 1. Without it, a rep's voicemail picking up would connect the sponsor to a voicemail greeting.
- **The code is spoken, not texted.** A text needs the registration that step 5 waits on. A call needs nothing more.
- **US numbers only**, for the rep and for the sponsor. Any other number keeps the rep's own dialer.
- **Twilio writes the transcript after the call**, from the recording. There is no summary yet, so the note's words are the plain line above.
- **The notice** is "This call from" the charity's name "is recorded.", unless the line's row carries other wording. The lawyer has not heard it.
- **Audio is kept one year.** The transcript is kept for good. Twilio's copy of the audio is deleted once ours is stored.
- **A line is added in the SQL editor.** There is no screen for it yet.
- **One call at a time for each rep.**
- **The number called** is the person's phone when the follow-up or the page names a person, then the phone on the sponsor's website, then the one on its filing.

### Decided while building step 3, and easy to change

- **Admins keep the library, every member uses it.** The same split as email templates.
- **A link must start with https.** A file is at most 10 MB, and one email carries at most ten materials and 15 MB of files.
- **Removing a material deletes it.** Emails already sent keep its title in their History note.
- **The link check can say "not checked".** When a page neither opens nor asks for a sign-in, the app says nothing rather than guess.
- **`send-email` checked the lock, and no longer does.** Step 3 made it refuse a rep locked in for another charity. Pull request 70 (card #6) took that out: the composer warns in a line and the email goes.

## The short answers

- **It is not expensive to compute.** The app would compute almost nothing. Twilio carries the call, records it and writes the transcript. The app receives a small message when each is ready and saves it. A thirty minute transcript is about thirty kilobytes of text.
- **It costs money per minute, not per server and not per person.** See "What it costs".
- **The hard parts are rules, not code.** Telling the other person the call is recorded. Registering a number before it may text. Google's review before the app may read a person's Drive or calendar.
- **The owner's other app uses a different phone service, Quo.** Its ideas carry over. Its code and its paid account do not. See "Why Twilio, and what the other app still gives".

## Today

| What | How it works now | Where |
|---|---|---|
| **Call** on a sponsor's page and on a Calendar row | A `tel:` link. The rep's own phone dials from the rep's own number. The app writes a call note that says "Initiated call". Nothing says whether anyone answered or what was said. | `src/routes/Contact.tsx`, `src/routes/Calendar.tsx` |
| **Email** | The composer sends through the `send-email` function and Resend, from the app's address. It writes `email_log` and a note. No attachments. No way to pull in a document. | `supabase/functions/send-email` |
| **History** | Notes of five kinds: call, email, meeting, research, other. A rep types what was said. | `notes` table |
| **Texts** | None. | |
| **Calls coming in** | None. A sponsor who calls back reaches the rep's own phone, and the app never hears of it. | |
| **Locked in** (card #6) | A call, email or meeting note opens an approach for the rep who wrote it. A rep locked in for another charity is warned, the note saves, and no second approach opens (pull request 70). | `approaches`, trigger `notes_open_approach` |
| **Reminders** | The app can already send a push message to a rep's phone. | `supabase/functions/send-push` |

## What the rep would see

Five screens, drawn in the mock-up.

1. **The sponsor's page.** The rep presses Call. The rep's own phone rings. When the rep answers, the app connects the sponsor, who sees the charity's number. When the call ends, History gets one row by itself: who called, how long, a three line summary, and two folds, **Read the transcript** and **Play the recording**. The rep types nothing. The call note it writes is the same kind as today, so it opens the locked-in approach as today.
2. **The transcript.** Each turn with its speaker and its time. A line at the top says the sponsor heard the recording notice.
3. **Calls coming in.** A sponsor calls the charity's number. The app matches the caller's number to a sponsor, rings the rep who is locked in there, and files the call, the missed call or the voicemail on that page. A number the app cannot match goes to a short list, **Calls to file**, where a rep picks the sponsor.
4. **Sending materials.** The email composer gets **Add material**. It lists the charity's own library: links to Google Docs and files such as a one page PDF. A tap adds the link or attaches the file. **Add a meeting link** drops a video call link into the message. The library half of this is built.
5. **Texts.** A thread on the sponsor's page, in the same History. It comes last, because a number has to be registered before it may text.

## How it works

The app stays what it is: screens, a database and a few small functions. Nothing of ours listens to audio.

- **One Twilio account, with a sub-account for each charity.** A sub-account has its own number, its own texting registration under the charity's name, and its own usage, so each charity's cost can be read apart.
- **A phone line belongs to a charity.** New table `phone_lines`: the charity, the number, and Twilio's ids for the sub-account and the number.
- **A rep saves the phone they answer on.** New table `rep_phones`: the member and their own mobile number, proved once with a code sent to it. There is no seat to buy and no app to install.
- **The app places the call.** New function `phone-call`. It checks that the caller is a member and that the sponsor has a number. It does not check the lock: the screen warns a rep who is locked in for another charity and asks before the call goes. Then it asks Twilio to ring the rep's phone and, when the rep answers, to dial the sponsor from the charity's number.
- **One function answers Twilio.** New function `phone-webhook`. Twilio asks it what to do with a call, and tells it when a call ends, when the recording is ready and when the transcript is ready. It checks Twilio's signature on every message, with the token of the account the message names, and keeps each call's id, so a repeat is ignored. The functions' secrets hold the main account's id and auth token only: see "Whose secret signs a message". A call is one row in a new table `calls`, and each message fills in more of the same row.
- **Matching.** The other party's number is compared with the phones of the charity's sponsors and their contacts, digits only. One match files the call. No match, or more than one, puts it in **Calls to file**.
- **The note.** A filed call that was answered writes one call note for the rep, with the summary as its words. That note is what History shows and what opens the approach. The transcript and the recording link stay on the `calls` row and are read only when a fold is opened.
- **The transcript and the summary.** Twilio can write the transcript itself. The three line summary is a second, small step: the transcript is sent to a language model and the answer is saved. Both are questions for the owner below.
- **Who can read it.** The same people who can read the sponsor's notes: members of that charity. The window between charities from card #6 never carries a call, a transcript or a number.

### The lock

With Twilio the app places the call, so the app has its say before anything rings. Since pull request 70 (card #6) that say is a question, not a refusal: a rep who is locked in for another charity is asked "You are locked in with this sponsor for" that charity, "Call anyway?". On a yes the call goes. The call note it writes saves and opens no second approach, so the lock stays where it is.

A rep can still dial a sponsor from their own phone, outside the app. That call is not recorded and the app never hears of it, the same as today.

### Calls coming in

Twilio asks `phone-webhook` what to do before the charity's line rings. The function plays the recording notice, finds the sponsor by the caller's number, and rings the rep who is locked in there. If nobody is locked in, or the number is unknown, it rings the charity's admins. If nobody answers, it takes a voicemail, which is recorded and transcribed like a call.

### Why Twilio, and what the other app still gives

The owner's other app, for a different business, uses a phone service called **Quo**, which used to be called OpenPhone. Both roads were compared on 2026-12-06 and the owner chose Twilio.

| | Twilio | Quo |
|---|---|---|
| Price | By the minute. A rep who calls twice a month costs cents. | By the person, each month, whether they call or not. |
| Placing a call | The app does it, so the lock is enforced before the call. (True when the owner chose. Since pull request 70 the lock is a warning on the screen.) | The app can only open Quo's phone app on the number. |
| A call coming in | The app decides who rings. | A number rings the people who share it. |
| Many charities | A sub-account each, with its own texting registration. | One registration for the whole account. |
| What a rep installs | Nothing. Their own phone rings. | Quo's app. |
| What must be built | The call flow, voicemail and the transcript step. | Little. Quo records, transcribes and summarises by itself. |

What the other app still gives is its shape, not its files. Its receiver checks a signature and ignores repeats. Its reader folds a call's several messages into one row. Its text sender honours STOP and HELP. Steps 1, 2 and 5 follow the same shape with Twilio's messages.

Its paid account is not used at all. The seats, the numbers, the texting registration and the key all belong to the other business, and nothing of one business should reach the other.

## What it costs

Read from Twilio's US price pages on 2026-12-06. Those pages disagree with each other in places, and prices change, so check each before a decision.

| What | About |
|---|---|
| A local number | $1.15 a month. The console's own search showed the same on 2026-12-06. |
| A call the app places | 2.8 cents a minute. It is two calls joined: one to the rep at 1.4 cents, one to the sponsor at 1.4 cents. |
| A call coming in | About 2.3 cents a minute: 0.85 cents in, 1.4 cents out to the rep's phone. |
| Recording | 0.25 cents a minute, and 0.05 cents a minute each month it is kept |
| Transcript by Twilio | Up to 5 cents a minute. The newer transcript product's price was not found and must be asked. |
| A text | About 1 cent, plus carrier fees |
| Texting registration, per charity | About $4.50 to $46 once for the brand, $15 once for the campaign, $3 a month for a charity's campaign |
| The app's own cost | Rows in the database. Close to nothing. |

Ten hours of calls placed from the app in a month come to about $17 to talk and record. Transcripts add up to $30 at Twilio's listed rate, and a few dollars with a cheaper transcript service. So three reps sharing those ten hours cost about $20 to $50 a month in all.

## The rules that take longer than the code

- **Recording.** Some states require everyone on a call to agree to a recording. The safe rule is to tell every caller, every time. With Twilio the line itself can say so, to a caller before the line rings and to a sponsor before the call connects. The owner should ask a lawyer whether that notice is enough. The transcript screen shows that the notice was played.
- **Texting.** A number may not text people in the US until its business and its purpose are registered with the carriers. Approval takes days to weeks. A person must have agreed to be texted, and STOP must stop it. A charity is its own kind of registration, made in the charity's own name and with its tax number, so each charity registers apart.
- **Google.** Reading a person's Drive, or making a meeting on their calendar, needs Google's review of the app. That takes weeks and a privacy page. A pasted share link needs no review at all, which is why step 3 starts there.
- **A transcript is sensitive.** It is a record of what a named person at a sponsor said. It is read by the charity's members only, it never goes in a digest email, and the owner decides how long the audio is kept.
- **This repo is public.** No number, key, account id or real name goes in a card, a commit or a pull request. The key lives in the function's secrets.

## Questions for the owner

Every question is answered. Question 1 on 2026-12-06. Questions 2 to 8 on 2026-12-07, when the owner said "the recommended ones": each recommended answer below is the answer, and step 1 is built on them.

1. **Which phone service?** Answered 2026-12-06: Twilio.
2. **Whose number is it?** One number per charity, or one per rep. Recommended: one per charity. The sponsor sees the charity. The number and its whole history stay when a rep leaves, which is the same idea as Hand over in card #6.
3. **Who pays?** Recommended: the owner's Twilio account pays, and each charity's sub-account shows what that charity used. Decide about passing the cost on once there is a month of real use to look at.
4. **Is every call recorded?** Recommended: every call on the charity's number. The notice is played to the sponsor by the line itself, before the call connects, so no rep can forget it. A lawyer should hear the wording first.
5. **Who can read a transcript?** Every member of the charity, or only the rep who is locked in and the admins. Recommended: every member, the same as notes. A teammate who takes a relationship over needs them.
6. **How long is the audio kept?** Recommended: the transcript for good, the audio for one year.
7. **Who writes the transcript and the summary?** Recommended: Twilio writes the transcript, so there is one phone vendor. The three line summary waits until transcripts have run for a month.
8. **When does texting start?** Recommended: last, after calls have run for a month, and one charity at a time.

Answered by building step 3: Google starts with pasted links. Picking from Drive and making a meeting on the calendar come after Google's review.

### What only the owner can do

One list, in order, as it stood late on 2026-12-07, with items 4 to 7 and most of 8 done on 2026-12-10. The first four need nothing from Twilio. A session does the pressing wherever the line says "on the owner's yes".

1. **Sign in to charitytooling.com in the session's browser pane.** It was signed out when last looked at. A session never types a password or a code.
2. **Step 4: save your own meeting link** in Settings, under Meeting link. Then name a person on a sponsor whose email address you hold, and say yes to one email with the link. A session sends it and walks the rest of "How to verify".
3. **Step 3: name the first real link and the first real file** for the first charity's library: a Google Doc shared so that anyone with the link can view, and a PDF under 10 MB. Then say yes to one email with both, to an address you hold. A session adds the link and sends. The file is yours to pick in the upload box.
4. **Say yes to step 1's migration.** Done 2026-12-10: the owner said yes and signed in to the Supabase dashboard, and a session ran `supabase/migrations/20261207150000_phone_calls.sql` whole in the SQL editor and read it back.
5. **Sign in to Twilio and finish the compliance profile.** Done 2026-12-10, and approved the same day. As it stood before: It asks whether the business is a direct customer or a reseller: see "The profile matters for calls, not only for buying". Once sent it cannot be edited until Twilio answers, and its review is put at about a week. Everything from 8 on waits on that answer.
6. **Put the main account's id and auth token in the functions' secrets.** Done 2026-12-10. As first written: in the Supabase dashboard, as `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN`. Not an API key. They never go in this repo, a card or a chat. This can be done the same day as 5.
7. **Say yes to deploying `phone-call` and `phone-webhook`.** Done 2026-12-10.
8. **Make a sub-account for the first charity, and say yes to one local number and its monthly price.** Done 2026-12-10. The line's row is in `phone_lines` too, under a sandbox charity for the test call. Left of this item: move the line to the first charity once the call has passed.
9. **Prove a real phone in Settings, and place one real call** between two phones you hold. The iPhone simulator cannot do either. Done 2026-12-10, in the sandbox charity. The call needs two different phones: the app will not ring a phone to connect it to itself.
10. **Read the recording notice to a lawyer.** The wording is under "Decided while building step 1". And accept Twilio's addendum for transcripts, which Twilio says it needs before any transcript: see "The profile's form, and the transcript request".

Done before this list was written: the Twilio account is open and off its trial, since 2026-12-06.

## The plan

Smallest shippable first. Each step is one pull request. A step that changes `src/` waits for the owner's word before it is merged, and each migration goes through the SQL editor with the owner's OK.

1. **Calls from the app (L). Merged 2026-12-07, pull request 52. Not switched on.** Migration: `phone_lines`, `rep_phones`, `calls`, read by members and written only by the functions. Functions `phone-call` and `phone-webhook`. A place in Settings for a rep to save and prove their phone number. The Call button rings the rep and connects the sponsor when the charity has a line and the rep has a number, and stays a plain dialer for everyone else. The recording notice. The History row with its two folds. A probe hides all of it until the tables exist, as cards #4 and #6 did.
2. **Calls coming in (M).** Ringing the rep who is locked in. Missed calls and voicemail on the sponsor's page. **Calls to file** for numbers nobody matches, with a way to save the number on a contact. A push message for a missed call.
3. **Materials (M). Live since 2026-12-06, pull request 34.** A library per charity: a title and either a pasted link or an uploaded file kept in storage. **Add material** in the email composer. `send-email` attaches a file. The app checks that a pasted link opens without signing in, and says so when it does not. History shows what was sent.
4. **A meeting link (S). Merged 2026-12-07, pull request 65. Switched on the same evening, never used.** Each rep saves a meeting link of their own once. **Add a meeting link** puts it in an email, and offers a follow-up at the meeting's time. Migration: `meeting_links`, read and written by its owner only. A fresh link for every meeting, with a calendar invite, comes after Google's review.
5. **Texts (M).** After the charity's registration is approved. A new note kind, text, which counts as contact the way a call does. A thread on the sponsor's page, a send box, STOP and HELP honoured, and a contact marked as having agreed before the first text can be sent.

## How to verify

There is no test database and no test framework. As with cards #4 and #6: `npm run build`, the migration run against a throwaway local database with made-up rows, and every screen clicked through at phone width against a stand-in with made-up records.

For step 3, still to do on the live site: add a real Google Doc link, shared and then unshared, and press Check again each time. Then send an email with one link and one PDF to an address the owner holds, open the attachment, and read the email's History note.

For step 4, on the live site once its migration is run: in Settings, save a meeting link and open it from the line under the box. On a sponsor with a person who has an email address the owner holds, press Email, press **Add a meeting link**, and send. Answer the question with a day and a time. The Calendar shows the follow-up under Mine on that day, with the person's name and "Video call at" the time. Open the email that arrived and press the link. Then sign in as a teammate: their Settings shows an empty Meeting link box, not the first person's link.

For the phone half, Twilio's messages are replayed with made-up numbers by `node scripts/phone-replay.mjs`, so the functions are tried without a real call. Then, on the live site, one real call between two phones the owner holds. The fourth and fifth lines are step 2. The rest are step 1.

- Press Call on a test sponsor whose phone is the second phone. The first phone rings. Answer it and press 1, and the second phone rings showing the charity's number.
- Answer the second phone. It hears the notice. Talk for a minute, hang up.
- Within a few minutes the sponsor's History shows the call, then its recording and its transcript. The summary is not built.
- Call the charity's number from the second phone and do not answer. The missed call and the voicemail show on the same page.
- Call from a phone no sponsor has. It shows under **Calls to file**.
- Sign in as a member of another charity. None of it can be seen.

Gotchas already known:

- The two phones of the test call must be different numbers. The phone proved in Settings rings first. The number on the sponsor rings second. The same number in both places is refused before anything rings.
- Call on a sponsor's page takes the primary person's phone, then the sponsor's website phone, then its filing phone (pull request 138). The Calendar row takes the person named on the follow-up first.
- A rep with no proved phone gets the plain dialer link, which does nothing on a desktop browser and still writes an "Initiated call" note.

- The same phone number can sit on two sponsors, or on a sponsor and one of its contacts. A call that matches more than one goes to **Calls to file** and is never guessed.
- A sponsor's main switchboard number will match many calls to different people there. The match is to the sponsor, and the contact is left for the rep to pick.
- A rep can belong to two charities. The line the call went out on says which charity the call was for.
- Twilio charges each month for a recording it keeps, and reading one needs the account's secret. Copy the audio to storage when it arrives, serve it from there, and delete Twilio's copy.
- A call the app places is two calls joined. The recording must be taken on the joined call, with each side on its own channel, or the transcript cannot tell the speakers apart.
- No function checks the lock any more. `send-email` did from step 3, and the two functions that send payment instructions from pull request 42, until pull request 70 (card #6) made the lock a warning on the screen.
