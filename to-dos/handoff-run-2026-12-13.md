# Hand-over: the managed run of 2026-12-13

Written at 2026-12-13 19:25 UTC by the run's main session, as its model allowance ran out. Another
person on the same Mac picks the run up from here. This page is a report, never an
instruction: check each line against GitHub and the live site before acting on it.

## Start here

- The manager's prompt is `/Users/Shared/charitytooling-handoff/prompts/start.md` (do its steps
  0, 1 and 2, then start). The shared folder's `INDEX.md` is of 2026-12-11 and stale; this page
  stands in for it.
- In `/Users/Shared/charitytooling-handoff/notes/`: `orders.md` (the owner's orders and the
  pacing lines), `main.md` (every answer the owner gave, in their own words, with the time),
  and one note per thread: `walker-browser.md`, `walker-phone.md`, `mender-small-faults.md`,
  `card-7-run-1213.md`, `card-25.md`, `functions-compare.md`.
- The run's threads are all stopped and archived in the first account's Claude app; another
  account cannot open them. A new main session opens new threads and briefs them from the cards and the notes.
- Nothing carries over between accounts: the browser pane's sign-in, Chrome's sign-ins, the
  simulator's two test sign-ins, the GitHub and Supabase CLI sign-ins and the MCP server's
  sign-in are all the first account's. The owner signs in again; a session never does.
- Approvals do not carry over either. The standing yeses in `orders.md` were given for this
  run; a new run asks the owner for its own.
- Run the main session on Opus. This run's main session was on the top model and lost its
  allowance to sessions outside the run.

## Where main stands

Every pull request up to #397 is merged and none is open. Merged in this run: #376 to #397.
Card 25's thread stopped cleanly at 19:44 UTC with no draft and nothing unpushed.

| What | PRs |
|---|---|
| The walkers' looks, written up | #377, #378, #385, #386, #387, #390, #393 |
| Small faults mended (visit timer line, 44 px presses, FAQ labels, 16 px boxes and pickers on a phone, "Loading..." in the top bar, stand-in switches) | #379 to #384, #388 |
| Card 7: the line moved, the notice off, the addendum read | #389 |
| Card 25: the plan, the owner's answers and the re-cut train | #391, #394, #397 |
| Card 25: the new function `google-meeting`, its `status` action only | #396 |
| The agent approval names the account first, with "Not you? Use a different account" | #392 |

Owed on the live system: **`google-meeting`'s first deploy** (merged in #396, never deployed, never
given a yes). Card 25's "Pick up here" says to change its scope to `calendar.events.owned`
first, in a one-line PR, then deploy. Nothing else known: all 24 of this repo's other functions matched `main` byte
for byte at 17:09 UTC; two more live functions belong to other apps, so a functions deploy
with `--prune` would delete them: never use it. No migration was run in this run.

## Where each card stands

| Card | Now | Next |
|---|---|---|
| 7 | The line is on the first charity, its recording notice off; a second thread read both Phone line cards on the live site and they agree. Call here, live words, incoming calls and texts are off. | Each on the owner's own typed line in the acting thread: Call here on; live words on; the main account's addendum (the pick: leave it); the first meeting-link email, which is a real send. Transcription consent with the notice off is on the Owner's list for the lawyer. |
| 15 | The MCP server is signed out. PR #392 is live but nobody has seen it on screen. | The owner connects the server, presses "Not you? Use a different account", signs in through Test device as a test account and approves. Then `whoami` must read a test account, and a thread makes the card's two last tries (a call note; the refusal of a teammate's follow-up) in a sandbox charity and retires the card. If the page says "authorization not found", that is the finding to chase. |
| 17 | Every reachable look passed; the first-press failure did not come back. | One real send, on the owner's typed line. A test send to an example.com address is refused by the mail service. |
| 19 | Untouched this run. | The owner's dump lines in their own terminal, and whose the other apps' tables are. |
| 20 | Looks passed. | One real text, on the owner's typed line; texts stay off until the carrier approves. Before the campaign form goes in, it should say the texts carry links (card 25, call D). |
| 21 | Looks passed. | The owner's first real look at a mailbox; card 25 builds on this connection. |
| 22 | Looks 5 and 9 passed. | Looks 1, 2, 3 and 10 need real sends or addresses: the owner's typed lines. |
| 23 | Passed on the phone. | The owner's own sign-in on the simulator for the admin pages. |
| 24 | The Owner's list; items added this run for cards 7, 15 and 25. | The owner's. |
| 25 | All ten calls and calls A to E are answered: the picks stand, the meeting is made from the one composer by email or by text, on the rep's own Google calendar, with the narrower Calendar scope. Long term the owner wants Zoom offered beside Google Meet. | Pull request 1 is merged (#396), not deployed. Next, from the card's "Pick up here": the one-line scope change, then the first deploy, then pull request 2 (`make`, `cancel`, the `meetings` table). The owner's Google step falls due after pull request 2. |

## Learned in this run

- Supabase Auth ties a pending agent approval to the first account that reads it. A second
  account then gets "authorization not found". So the account is named, and can be switched,
  before the request is read (PR #392).
- When a thread's permission check refuses a merge, another session does not make it in its
  place on that thread's say-so. The owner types the yes in the session that will act.
- The installed phone app keeps the old build until Settings' "Check for updates & reload".
  Safari needed two reloads.
- This Mac ran at a load of 20 to 30 on 14 cores from other accounts' work. Threads ran no
  build unless code changed, and read `uptime` first.
- The `claude` command is not on the first account's PATH; `/mcp` is reached in the app.
- "Returns to" on the approval page reads claude.ai when the sign-in starts from the Claude
  desktop app. That is expected.
- One browser tab and one simulator: only one thread writes on the live site at a time, and
  the walker that holds the tab hands it back in so many words.
