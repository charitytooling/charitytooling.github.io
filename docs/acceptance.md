# How we review each fix

The [numbered punch list](../to-dos/README.md#cards) is the project record. Use the
coordination chat for priorities, dependencies, acceptance and release decisions.
Use one working thread for each independently reviewable fix. Closely related
cards may share a thread if one walkthrough tests the same behavior.

## From request to acceptance

1. **Claim the work.** Name the card, branch, starting commit and files the fix
   touches. Check other active work before changing a shared control or data rule.
   Give each implementation its own checkout. Keep thread IDs and personal details
   out of the public repo.
2. **Build a small change.** Describe the user, their charity, the starting state
   and what they should be able to do. Capture the failure in a repeatable test.
   Use fictional data for development.
3. **Test the change.** Run focused regressions and the applicable [project checks](testing.md).
   Include the normal path, a refusal or interruption and a switch of user or
   charity when relevant. State which checks were simulated. Leave any missing
   device or provider check visible on the card.
4. **Bring it here for review.** Show the result, the commit, a short demonstration,
   remaining risks and the decision needed. The coordinator checks the combined
   change against the latest accepted work and reruns affected tests.
5. **Accept or revise.** The owner may accept a named fix or request changes in
   the coordination chat. Keep the original thread open for revisions. If the
   reviewed behavior changes, bring it back for another look. Silence and passing
   tests do not count as acceptance.
6. **Close together.** After the work is complete, tested and explicitly accepted,
   record the scope, date and reviewed revision on the card. Preserve the change
   on an integration branch or in a PR before archiving the working thread.
   When every card in a thread is accepted and no work remains there, archive
   the thread and report it in the coordination chat. Keep the coordination chat open.
   Retain branches and review evidence. Archiving never deletes the work.
   Record outstanding owner or provider steps on [#24](../to-dos/owners-list.md).
   Keep a card open while implementation or a required check is outstanding.
   Review [release steps](release-review.md) separately. Acceptance alone does
   not authorize a push, deploy, live message or account change.

The [usability review](usability-review.md) supplies role-specific tasks and an
observation sheet for feedback. Simulated scenarios do not establish user satisfaction.

## Review format

| Question | Evidence |
| --- | --- |
| Who benefits? | Role, charity context and the action that now works |
| What should the owner try? | A short demonstration with an expected result |
| What passed? | Test commands, outcomes, device and simulated services |
| What remains? | Open checks, product decisions and dependencies |
| What was accepted? | Card number, revision, scope and date after the owner agrees |

## Integration review · December 13, 2026

PRs [#399](https://github.com/charitytooling/charitytooling.github.io/pull/399),
[#400](https://github.com/charitytooling/charitytooling.github.io/pull/400) and
[#401](https://github.com/charitytooling/charitytooling.github.io/pull/401)
brought the 16 feature threads through main at `ed88d46`. After the owner requested
archival following merge and testing, all 16 were archived. The coordination chat
continues to track acceptance. No live provider outcomes were inferred from CI.
See [the board](../to-dos/README.md#cards) for current status and
[the short phone review](../to-dos/owners-list.md) for outstanding checks.
The fundraising pipeline remains a standalone prototype.

## Earlier offline review · December 13, 2026

The [walkthrough](http://127.0.0.1:49581/walkthrough) runs with fictional data.
If needed, start it locally with `PORT=49581 npm run preview:meetings`. The
combined application revision is `44168a6`. The [index](../to-dos/README.md#cards)
has 29 active cards, including 20 in development or review and nine gated.
All 16 work threads await acceptance or further checks. The earlier reviews
below preserve results for their own revisions.

| Card and source | What to try | What remains |
| --- | --- | --- |
| [#39](../to-dos/charity-mailboxes.md) and [#21](../to-dos/gmail-punchlist.md) · `44168a6` | [Renew Jordan’s mailbox](http://127.0.0.1:49581/preview?case=mailbox-expired), return to Alex, then save and remove a fictional conversation. | Review whether the private and shared copies are clear. Decide retention and reinstatement rules before the pilot. |
| [#41](../to-dos/41-resume.md) · `5ccf948` | **Visit two sponsors**. Open Maya, choose Next sponsor and go Back to Today. Focus returned to Alex with both tasks still open. | Try a longer list on a phone. Reloading clears the saved position. |
| [#42](../to-dos/42-ownership.md) · `95590b6` | **Review the team inbox**. Compare Casey’s bounced email with Jordan’s callback. Check the sender separately from the task owner. | Have two reps agree who will reply. A listed task does not assign the reply. |
| [#43](../to-dos/43-mobile.md) · `5bbe9e9` | **Write to Alex**. Check the address, Subject and Message labels, then close and restore a draft. | Try the keyboard and VoiceOver on a physical phone. |
| [#35](../to-dos/follow-up-shortcuts.md) · `77ddb7f` | After a simulated email choose Follow up, 3 days and Set. A single reminder appeared for Alex. | Run the simultaneous save check on native PostgreSQL. |
| [#40](../to-dos/40-outreach.md) · `788bc19` and `f5e32ad` | **Catch a duplicate**. Use Write again with the same subject and message within a minute. The second attempt paused, kept the draft and left one email in History. | Confirm one minute for identical ordinary email and text messages within a charity. Meet invitations, receipts, calls and changed messages are separate. Run the native overlap check. |
| [#44](../to-dos/44-startup.md) · `993f1f4` | Open Today and then Calendar. Test recovery from an interrupted page load. | Measure first visit and updates on a real phone. |

All 37 app script suites and 20 local Worker tests passed, along with TypeScript
checks and the production and preview builds. The main script decreased from
428.30 to 331.81 kB compressed. The build
still reports a large chunk and dated browser data. In memory, 180 rule checks,
66 migrations and four SQL suites passed. Native PostgreSQL could not allocate
shared memory during startup. The two-connection tests still need to run.
No real providers were contacted in these scenarios. Nothing is accepted or released.

## Next review decisions

1. **Mailbox recovery** (#39 and #21). Watch a rep renew from a sponsor and
   explain who can read the messages before and after saving. Record any
   confusing step. Keep Workspace verification on hold.
2. **Daily work** (#32–35 and #40–44). Use **Visit two sponsors**, **Review the
   team inbox** and **Catch a duplicate**. Ask a rep who owns the next task
   and when another send is safe. Check the keyboard and VoiceOver on a phone.
3. **Release checks** (#26, #30 and #31). After approval for a draft PR, verify
   the native PostgreSQL 16 job, including the two simultaneous-write checks.
   Recheck the four migrations and five functions against the actual PR base.
   Passing these checks grants no approval for live access or deployment.

## Work order for the December 13 review

The order below groups related checks. Live status belongs on each card.

| Work | Cards | What to review together |
| --- | --- | --- |
| Sponsor Gmail | #39, #21 | Verify one mailbox per charity, check switching and expiry, then check a known conversation with a test Workspace. |
| Release checks | #26, #30, #31 | Rehearse migrations, confirm the release inventory and verify the card index before the first draft PR. |
| Sponsor history | #22, #28 | Confirm the right recipient and distinguish attempts, answers and delivery failures even for duplicate subjects. |
| Phone experience | #27, #29, #23 | Compare the rep and admin demo, focus, interrupted typing, return to History and sample reset. |
| Start the day | #32 | Verify what each rep owns on a busy morning and a quiet day. |
| Resume a conversation | #33 | Check commitments and draft recovery across people, channels and charities. |
| Team coverage | #34 | Reuse the ownership and event rules from #32 and #28. Keep unfiled personal mail private. |
| Follow-ups | #35, #25 | Use the draft and meeting outcomes to offer one next step after a successful action. Avoid duplicate meeting reminders. |
| Provider checks | #7, #15, #17, #20 | Separate consent, sandbox permissions, receipt delivery and carrier approval into individual reviews. |
| Account consolidation | #19 | Wait for the agreed schema-only rehearsal and ownership decisions. Mailbox verification works independently. |
| Rep assistance | #36 | Review a source-linked fictional briefing after the conversation summary is stable. |
| Growth and onboarding | #37, #38 | Test pipeline definitions with a rep and lead, then first-run guidance with a new admin and rep. |
| Outside dependencies | #24 | Keep the owner decision, responsible party and remaining check next to each outstanding action. |

## Offline review of December 13, 2026

The first six scopes were tested together at `6388c68`. The [combined review](#combined-workday-review)
below includes them and five more. All eleven threads stay open.
No release or provider action is approved.
Use `PORT=49580 npm run preview:meetings` and visit the [walkthrough](http://127.0.0.1:49580/walkthrough)
in one tab. Scenarios share practice changes. Use **Reset sample activity** for a fresh run.

| Cards and source revision | Try this | What remains |
| --- | --- | --- |
| [#39](../to-dos/charity-mailboxes.md), #21 · `1124cb5` | [Switch charities](http://127.0.0.1:49580/preview?case=mailbox-pair), try the other address, confirm the right one and switch back. | Review expiry and reinstatement. Keep the real Workspace trial on hold. |
| [#26](../to-dos/pr-checks.md), #30, #31 · `d8378b1` | Compare the release plan with the two migrations and five affected functions. | Native database run and first GitHub checks. |
| [#22](../to-dos/timeline-punchlist.md), #28 · `db05041` | Review two identical email subjects and the recipient for Write again. | Provider delivery checks. |
| [#27](../to-dos/demo-charity.md), #29, #23 · `abdc7b4` | Read a long conversation, open Details, return and reset the demo. | Physical iPhone keyboard and screen reader. |
| [#32](../to-dos/today.md) · `405d77a` | Open Calendar → Today, check ownership and open a follow-up. | Rep feedback on shared work and suggestions. |
| [#33](../to-dos/sponsor-summary.md) · `cd09255` | Type an email, change contact and return. Restore should appear only for the original recipient and channel. | Review 24-hour same-tab storage and the remaining scope on the card. |

The combined build passed all 28 script suites, TypeScript checks, the production
build and the preview build. In-memory database tests passed 180 checks, 64 migrations
and two SQL suites. Combined fixes cover the preview reset fixtures, the long sponsor
heading and the summary date across charity time zones. These are local results only.

## Combined workday review

Offline build `0412922` on `codex/ct-integration`, December 13, 2026. All 24 cards
remain active. Fifteen have local implementations or prototypes for review. Nine
need an external check, a decision or owner coordination. The [card index](../to-dos/README.md#cards)
tracks what each still needs. See the [usability tasks](usability-review.md) for
how to try the flow without leading participants.

| Scope and source | Observed locally | What we still need to learn |
| --- | --- | --- |
| [#32](../to-dos/today.md) · `78f48bf`, `1150c3f` | Today reopened on a fresh visit after the rep chose it. Calendar, Today and Inbox share navigation. | Can a new rep discover the Calendar icon? Test the charity clock on a traveling rep’s phone. |
| [#34](../to-dos/inbox.md) · `e730046` | The shared list showed an inbound text, a bounce and a callback. Opening the bounce focused the exact original in History. | Try two people covering one account at the same time. Review where the team wants to record an item as resolved. |
| [#35](../to-dos/follow-up-shortcuts.md) · `6126f40` | A simulated email to Alex and an explicit three-day follow-up produced one December 16 Calendar entry for the rep. | Test simultaneous saves on different devices. The client recheck alone cannot guarantee uniqueness. |
| [#36](../to-dos/rep-assistance.md) · `d8f2a6a` | The collapsed briefing opened the original call note for Maya. It draws from visible History only. | Time a rep preparing with and without excerpts. Research, model-generated drafts and proposed actions remain open. |
| [#37](../to-dos/fundraising-pipeline.md) · `7545233` | The separate fictional prototype showed estimates outside forecast. Partial gifts, refunds and corrections were exercised offline. | Confirm stages, forecast definition and the proposed 14-day threshold with a rep and lead before designing storage. |
| [#38](../to-dos/charity-onboarding.md) · `055fd92` | The rep saw Open Today. The admin saw Review charity and members. The sample now shows the first missing fact and an optional logo. | Observe first-time setup on a phone. A saved setting does not prove delivery. |

**Combined evidence.** All 33 script suites passed, along with TypeScript, production
and local preview builds. The disposable database run passed 180 checks, 64 migrations
and two SQL suites. The main application bundle measured 1,513 kB minified and 428 kB
compressed. Measure an uncached phone visit before deciding which rarely visited
screens to load separately. Browserslist also reported old browser data.

**Before a pilot.** Check for wrong recipients, cross-charity state, opt-outs and
duplicate actions on the same flow. Prioritize multi-device duplicate protection,
the physical phone keyboard and screen-reader review. Keep live provider checks on
hold. Account consolidation [#19](../to-dos/join-two-accounts.md) remains independent
and needs its own schema-only rehearsal. Review the [release plan](release-review.md)
before publishing any web change. Nothing here records owner acceptance.
