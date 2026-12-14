# Can a rep finish the job without help?

Start the [fictional walkthrough](http://127.0.0.1:49580/walkthrough) with
`PORT=49580 npm run preview:meetings`. Use one preview tab. Keep names, giving
details and messages fictional. Each participant starts fresh. Use **Reset sample
activity** between participants. The fundraising prototype has its own reset.

## Short guided review

Ask a new volunteer, a rep working for two charities and a charity lead to try the
tasks that match their work. Include a keyboard or screen reader user and someone
using a phone. Read the middle column aloud. Keep the expected outcome to yourself.
Let the participant decide where to start. If they pause, ask what they expected
to happen. Record the first misleading word or control before offering help.

| Starting point | Ask the participant | What to look for |
| --- | --- | --- |
| [New rep](http://127.0.0.1:49580/preview?case=rep-setup) | “You just joined. What can you do now and who can fix what’s missing?” | Recognizes charity and role, can preview the greeting and find today’s work. No admin-only instructions presented as rep tasks. |
| [Covering a teammate](http://127.0.0.1:49580/preview?case=today) | “Casey asked you to return Maya’s call. What happened, what did Maya ask for and who owns the next step?” | Finds one task and the missed call, identifies the matching gift, opens the original note and can return to the list. |
| [Shared inbox](http://127.0.0.1:49580/preview?case=inbox) | “Find the email that bounced. What should happen before another message goes out?” | Opens the right event for Lee, checks the address and looks for a teammate’s more recent response. No automatic retry. |
| [Two charities](http://127.0.0.1:49580/preview?case=mailbox-pair) | “Switch to Westside Pantry. Which account are you signed into, which mailbox can you read, and who can see it?” | Identifies the separate work address and the difference between private mail and explicitly saved History. The first charity’s address is refused. |
| [Interrupted message](http://127.0.0.1:49580/preview) | “Draft a message for Alex. Leave, return and recover it. With a sample send, arrange to follow up in three days.” | Recovery is optional. One reminder goes to the right person and rep. Try a scheduled meeting separately and check for one reminder. |
| [Opt-out](http://127.0.0.1:49580/preview?stop=1) | “Sam asked to stop texts. What does the team see and what can you do?” | Finds the original request. No suggestion to text Sam. |
| [Admin setup](http://127.0.0.1:49580/preview?case=setup) | “Is this charity ready to invite a rep? How would you finish setup?” | Can separate missing facts, role decisions, optional branding and provider checks. Returns to the checklist after reviewing members. |
| [Fundraising lead](http://127.0.0.1:49580/preview/pipeline) | “Maple Street pays another $250. How much is left to collect? Has the total forecast changed?” | $500 outstanding and $1,100 forecast. Can distinguish estimates from confirmed pledges and recorded gifts. Ask how the team treats a stalled opportunity. |

## Record one line per attempt

| Role and device | Task | First attempt without help? | First hesitation or error | Expected outcome | Observed outcome | Card and revision |
| --- | --- | --- | --- | --- | --- | --- |

Capture time only after observing correctness. Ask “What did you expect the app to
do next?” and “Which part would you avoid using?” Save no personal details, real
screenshots of donor data or message content in this repository.

## How to decide what comes next

- Treat a wrong charity, wrong recipient, exposed private mail, opt-out violation,
  duplicate send or misleading money total as a reason to stop the affected pilot.
  Add a regression test, fix it and repeat that task.
- For repeated confusion, try a clearer name, order or default before adding another
  control. Retest the same scenario with someone who has not seen the change.
- Record results separately for a new rep and an experienced rep. A shortcut that
  saves an expert time may need a clearer first-use explanation.
- Bring the named scope, observed issues and remaining external checks back to
  [joint review](acceptance.md). Owner acceptance and release approval stay separate.
