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
   Record outstanding owner or provider steps on [#24](../to-dos/owners-list.md).
   Keep a card open while implementation or a required check is outstanding.
   Review [release steps](release-review.md) separately. Acceptance alone does
   not authorize a push, deploy, live message or account change.

## Review format

| Question | Evidence |
| --- | --- |
| Who benefits? | Role, charity context and the action that now works |
| What should the owner try? | A short demonstration with an expected result |
| What passed? | Test commands, outcomes, device and simulated services |
| What remains? | Open checks, product decisions and dependencies |
| What was accepted? | Card number, revision, scope and date after the owner agrees |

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
