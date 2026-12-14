# Sponsor meetings and local walkthrough

On December 13, 2026 the local branch `codex/meetings` was built from `b29a6d8`.
It covers the scheduling work on [card 25](../to-dos/meetings-on-google-calendar.md).
This is a local review build. The shared database, Google Workspace, Twilio and live site are unchanged.

## Try it locally

Run `npm ci --prefer-offline --ignore-scripts --no-audit --no-fund` once in a fresh checkout, then `npm run preview:meetings`.
Open [the walkthrough](http://127.0.0.1:49325/walkthrough) on this Mac.
The server listens on the loopback address. To use a different port, run
`PORT=49326 npm run preview:meetings`. Stop with Ctrl+C. Restart for fresh sample records.
Use only made-up details. No Google account, Supabase project or mail key is needed.

1. **Schedule by email.** Open Alex’s draft, pick a time in the charity’s time zone and schedule.
   The confirmation identifies the guest before Google is asked to invite them. Preview the
   separate email and send it. History shows the message and one follow-up. Open the message
   to see the copy that was sent.
2. **Use the same link.** Choose Manage meeting from History, Details or Calendar. Draft
   another message with the existing link. Change the duration or move the meeting.
   Marking the follow-up done leaves the event in place. Cancel removes both.
3. **Schedule by text.** Open Alex’s sponsor page, choose Text, then Text from our number.
   No guest receives an email. Check the consent prompt and first-message ending.
   After moving or canceling, review the optional text before sending it. Try Sam’s opt-out too.
4. **Recover a failure.** The walkthrough offers separate simulations for lost scheduling
   confirmation and failed email. In the first, retry the same meeting. If you refresh the
   tab, reopen Alex’s email composer to see the retry. In the second, retry just the message.
   Check that only one new follow-up appears.
5. **Review a gift.** On Alex’s page choose Details, Record a donation, Check, and enter $50.
   Review uses the app’s receipt generator. Save produces a demo number, in-memory PDF and
   simulated delivery. Verify the gift in History and under Donations.

## Product decisions to review

- The default is 30 minutes. The suggested time is the next half hour with at least
  15 minutes of notice, from 9 a.m. through 5 p.m. in charity time. Reps can choose any
  future time. A clock change that makes a time ambiguous or nonexistent requires a different time.
- Overlap warnings cover this rep’s meetings in the current charity. They are advisory.
  The app does not import personal appointments. Changes made directly in Google do not sync back.
- Anyone with access to the charity’s confirmed meeting can join. Only the creating rep on the
  matching Google account can move or cancel through the app. The original guest address
  and Google event identifier are kept out of browser queries.
- If a draft is discarded, the meeting stays on the calendar. Manage meeting creates a
  fresh message using its link. Unsaved prose is not recovered. For an interrupted request,
  the tab retains a request id and time for up to 24 hours when session storage is available.
  After a tab is lost, check the calendar before scheduling again.
- Google and Postgres are separate systems. Retry uses the same event id. The follow-up
  and app confirmation are written together. If Google cannot confirm the final state,
  the rep is told to check their calendar. The demo uses in-memory stand-ins for these services.
  It cannot establish real invitation delivery, microphone behavior or carrier acceptance.

## Checks and release

- `npm run build` checks the app and builds the PWA. Run it before starting the walkthrough,
  as the production build clears the preview output. Vite reports a bundle size warning.
- `node scripts/google-meeting-replay.mjs` exercises the real scheduling handler with fake
  Google and database responses. `node scripts/calendar-feed-check.mjs` checks subscription
  behavior. `node scripts/meeting-preview-check.mjs` checks the walkthrough and receipt path.
- [The rollback-only SQL check](../scripts/google-meeting-check.sql) is for a disposable
  local PostgreSQL rehearsal database created with the repository’s
  [local schema script](../to-dos/join-two-accounts/local-schema.sh). It checks visibility,
  ownership, completion, movement across dates, duration changes and cancellation.
- Review the branch before release. A merge publishes the web app. The new control stays hidden
  without both the table and a scheduling-capable function. Follow the owner approval process in
  [the project notes](../to-dos/README.md) for merging, applying the
  [migration](../supabase/migrations/20261213223411_google_meetings.sql) and deploying functions
  from updated main. Update `calendar-feed`, `send-email` and `phone-text` before enabling
  `google-meeting`. The subscription excludes Google meetings so they appear once.
- The Workspace administrator handles the delegation entry. The code requests
  [calendar.events.owned](https://developers.google.com/workspace/calendar/api/auth) and
  asks [events.list](https://developers.google.com/workspace/calendar/api/v3/reference/events/list)
  for the access role alone. Verify the owner’s Google connection before a real meeting.
  Live email and calendar tests need the owner’s go-ahead. Live SMS also needs the approved
  line and campaign for messages with links. Those checks and physical iPhone verification remain open.

## Rehearse a working day

The walkthrough opens on Jordan’s workday. Choose **Open Today** to see Maya’s
follow-up and missed call, or **Write to Alex** for the meeting exercise.
Preview builds are isolated by port so the sample client and server stay paired.
Use one tab at a time. Each link selects the indicated role on the shared local preview.
Return to the walkthrough to change roles. **Reset sample activity** restores the original
records on this server, including the sample gift and the initial mailbox choice. It also
returns Jordan to rep, clears the preview’s calendar scope and conversation layout choices,
clears the start-page choice and removes pending meeting retries and outgoing drafts
in the resetting tab. Close any other preview tabs
first. An already open page can keep stale data and its own pending retry.

- As Jordan, open **Choose a charity mailbox**. In Settings select **Choose my mailbox**.
  Try the other domain first, then the Preview address. Check the displayed mailbox and
  restore automatic selection. The chooser is simulated and has no access to Google.
- Return Maya’s call. Compare the missed call with the answered call and its note.
  Switch the calendar between your follow-ups and everyone’s. Find Lee’s bounced email.
- Review Jo’s $250 check and volunteering reply. As an admin, compare Casey’s
  activity against everyone’s and check People in the charity settings.

## Check a narrow conversation

Run `PORT=49527 npm run preview:meetings` and open the
[desktop width check](http://127.0.0.1:49527/preview/widths). The page puts the walkthrough
in a frame at 320, 375 or 402 CSS pixels. Use **Return to walkthrough** between scenarios.
The measurements beside the frame distinguish page overflow from dialog overflow.
They cannot test touch, a phone keyboard, safe areas or screen reader announcements.

1. Choose **Read a long conversation**. Jamie’s fictional sponsor has a long unbroken
   name. Expect note 130 above the composer and 100 rows drawn. Scroll up, choose
   **Details**, then **Conversation**. The newest note should be visible again.
2. Scroll up and compare the **100th newest row top** before and after **Show 30 earlier**.
   The count should rise to 130 and note 31 should stay in place within rounding.
   At the bottom save a fictional note. Its row should sit above the folded composer.
3. Choose **Email**, then the button to write. Check the title wraps and dialog overflow
   reads zero. Shift+Tab from Close should reach Cancel. Tab should wrap to Close.
   Escape should restore the opener without scrolling. Reopen and try Cancel.
4. Try **Recover a lost confirmation** with Alex. Schedule the simulated invitation,
   then retry. Choose **Close draft**. Expect **Keep editing** to have focus.
   Escape should return to **Close draft** inside the draft. Close it through the
   question and check for one meeting in History. No email is needed.
5. In **Review Casey’s outreach**, compare Casey with Everyone. Only Everyone should
   include Jordan’s practice note. Under **Reset sample activity** choose **Restore
   sample records**. Reopen Jamie and Alex. Expect 130 notes and no scheduled meeting.

Run `node scripts/meeting-preview-check.mjs` for role switches, timeline data and reset.
Run `node scripts/dialog-focus-check.mjs` for focus changes with simulated controls.
Use the browser steps above for the actual layout and keyboard behavior.
