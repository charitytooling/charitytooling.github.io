---
name: "AI assistance with rep review"
title: AI assistance with rep review
number: 36
phase: 4
group: building
stage: Tested locally
status: Source-linked History briefing tested offline with fictional sponsors. Open for review.
summary: >
  A rep preparing a call needs a trustworthy summary of prior exchanges and promises.
next: Review the excerpts and check source jumps on a phone.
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

## How to check

Test contradictory notes, sparse records, changes of charity and restricted conversations. No message, meeting, note or task is created without review. Compare prep time and error rate to manual review.

## Where to start

[Agent permissions](mcp-agents-and-verbs.md) and [call settings](calls-texts-and-history/README.md)
