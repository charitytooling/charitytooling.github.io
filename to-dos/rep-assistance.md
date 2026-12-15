---
name: "AI assistance with rep review"
title: AI assistance with rep review
number: 36
phase: 4
group: building
stage: Tested locally
status: History highlights and dated catch-up tested offline with fictional sponsors. Open for review.
summary: >
  A rep preparing a call needs a trustworthy summary of prior exchanges and promises.
next: Compare dated catch-up with manual History review and check spoken feedback on a phone.
size: L
blocker: none
---

# AI assistance with rep review (#36)

A rep preparing a call needs a trustworthy summary of prior exchanges and promises.

## Approach

Prototype a briefing, sourced research, response drafts, approved call summaries, proposed commitments and a catch-up since the last visit. Show where each assertion came from and make uncertainty visible. Respect each rep’s account permissions, mailbox privacy and recording choices.

## Local review, 2026-12-13

A rep preparing for a call can expand **Sponsor briefing** beside the newest end of History. Choose **View original** to focus the shared line without opening a message body, transcript or recording. The briefing starts closed and resets when the rep, charity, sponsor or filters change. Follow-ups stay in [the conversation summary](sponsor-summary.md).

The selection uses only the current page of filtered History, skipping a note being edited. It shows up to two recent notes (including call notes), two other exchanges, the latest visible STOP or refused text, and the latest visible START. These are dated events. Check the number and current permission separately. Older or filtered events may be missing. Excerpts stop at 120 characters. Notes can disagree and the briefing never decides what was promised.

- For a local demo after building the preview, run `PORT=49536 npm run preview:meetings` and open [Maya’s handoff](http://127.0.0.1:49536/preview?case=handoff). Expect the missed call and Casey’s earlier call note. Jump to each original, then select Notes and reopen the briefing to check the narrower view.
- `node scripts/sponsor-briefing-check.mjs` covers fictional records, including conflicting notes, duplicate subjects, restricted mail, opt-outs, changes of reader and charity, and a long History. React renders to text and the test simulates focus and scrolling. The History and index checks and `npm run lint` also passed.
- Check the jump position, keyboard and screen reader on a phone. Compare prep time and errors with a manual review. No model, additional reads, storage, writes or sends were added. Research, drafts and proposed actions remain open.

## Dated catch-up · December 13, 2026

In **Sponsor briefing**, tap **Last 7 days** or pick **Catch up since** and enter the date of your last review. Both include the entire starting day in the device’s time zone, matching History. **Highlights** restores the shorter selection.

Catch-up lists every matching note and exchange in the displayed History, newest first. Each excerpt links to its source. It cannot see earlier pages, events hidden by filters, or private mail. To widen the view, load earlier History or change the filters. Closing the briefing or changing the reader, charity, sponsor or filters resets the choice. No visits are tracked.

- The briefing suite passed 66 checks in America/Chicago and Pacific/Auckland, including local midnight, daylight saving time, hidden events, source links and a busy sponsor. The timeline suite and type checks passed.
- On Maya’s fictional handoff, Chromium and WebKit at 320 and 390 pixels passed the date, source focus, disclosure and filter reset checks. A rep should compare the catch-up with manual review of the same period and check spoken feedback on a phone.

## Research and outreach roadmap · December 15, 2026

[Personal macros](46-macros.md) let reps choose the wording they want to reuse. The following steps remain proposals.

1. Ask each rep which opportunities they pursue, where they work, what disqualifies a prospect and how they prefer to follow up. Let them choose examples of their writing. Keep preferences separate by rep and charity, with a way to review, correct or clear them.
2. Show why each opportunity fits, with a source and date for each fact. Flag missing contacts and conflicting evidence. Ask the rep why they saved or passed on an opportunity before proposing a change to their criteria.
3. Draft from selected macros, approved examples and verified facts. Show the source of each personalized detail. Let the rep edit, skip or approve the draft. Keep existing consent checks and require a separate send action.
4. Offer to remember specific edits or choices. Show the proposed preference and ask before saving. Never infer preferences from private mail or a colleague’s messages.

Repeat the solo rep exercise with two promising contacts and one prospect missing a contact. Compare steps, time, corrections and unsupported claims against manual research and drafting. Verify that switching charities clears all suggestions, the third prospect stays on hold and nothing goes out during the simulation.

## How to check

Test contradictory notes, sparse records, changes of charity and restricted conversations. No message, meeting, note or task is created without review. Compare prep time and error rate to manual review.

## Where to start

[Agent permissions](mcp-agents-and-verbs.md) and [call settings](calls-texts-and-history/README.md)
