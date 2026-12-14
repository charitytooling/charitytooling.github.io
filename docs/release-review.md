# Release review

Use the [current board](../to-dos/README.md#cards) to find the card. Keep evidence next to the work.
No automated check here authorizes a merge, a deploy or contact with a supporter.

## Before review

1. On a branch, run `npm run punch-list` after editing the numbered cards. Commit the regenerated index with them.
2. Follow [Testing](testing.md). Include the failed case as a regression test. Use the fictional walkthrough with one rep, a teammate and an admin. Include a narrow phone and a keyboard check for UI changes.
3. Run `npm run release-plan` for the committed branch relative to `origin/main`. To compare other refs use `npm run release-plan -- <base> <head>`. The PR workflow also writes this report to its summary.
4. Check each listed function and migration. The report walks local imports transitively, including type references. Inspect runtime dependencies, secrets, provider switches and manually loaded code separately. Review any deletion or edit to an existing migration. Use a new migration for changes to deployed tables.
5. Keep the change backward compatible while releases reach different clients. A user can still have a cached web app or be missing the new database objects. Record how to turn off the new path without losing records.

## What each stage means

| Stage | Evidence to attach |
|---|---|
| Planned | User, problem, proposed change and acceptance example |
| Building | Branch, scope and remaining decisions |
| Tested locally | Commands and results, simulated providers and remaining live checks |
| Merged | Pull request and commit on main |
| Deployed | Website build and each applicable migration, function, worker and switch checked separately |
| Verified | Expected user outcome observed, role, device and date. Use fictional identifiers only. |

Use **Live checks** for mixed work on an older card and **Tracking** for the owner list. Record unresolved dependencies on [card 24](../to-dos/owners-list.md). Follow the existing built-and-checked retirement rule.

## Release order for the combined branch

Recheck `npm run release-plan -- origin/main HEAD` after combining fixes. Against
`b29a6d8` this branch changes Pages and GitHub checks, adds four migrations and
touches five functions. The two `mcp/test/` files exercise the Worker. They
require the agent tests and no Worker deployment.

Before merging, review the [draft PR checks](testing.md#first-draft-pr) and
rehearse each feature on an approved test project. Merging to main publishes
the website automatically. Confirm saved links and existing mail access still
work with the old services and with cached clients. Keep mailbox activation
separate from scheduling. If the mailbox review is pending, leave its client ID
unset and defer that rollout.

### Prerequisites for the combined changes

The sections below group checks by feature. Apply the reviewed migrations in
filename order before rolling out dependent services or publishing the combined
website. After the meeting and mailbox migrations come the
[outreach guard](../supabase/migrations/20261214010000_outreach_guard.sql)
and [follow-up operation](../supabase/migrations/20261214030554_save_outreach_follow_up.sql).
Installing the mailbox schema alone does not activate Google verification.

- Both `send-email` and `phone-text` now require the outreach guard even if
  scheduling is off. An unavailable claim pauses ordinary sends. Confirm a
  single attempt across two reps and test the History warning with simulated
  providers. Keep the table during a rollback. Reverting the handlers removes
  duplicate protection. Check History before restarting uncertain sends.
- Apply the follow-up operation before publishing the new prompt. Check that
  simultaneous saves from two reps result in one task. Older clients can
  still write directly during rollout. Keep the operation available to cached
  clients if the website is rolled back. Verify both operations with native
  PostgreSQL before release.

### 1. Meetings

- Publishing main updates the website. The meeting control checks the table and scheduling capability first. Keep the saved-link path usable throughout.
- After approval, apply the [meeting migration](../supabase/migrations/20261213223411_google_meetings.sql) through the SQL editor on the shared project. Verify the table, permissions, triggers and linked follow-up. Do not prune unrelated functions.
- From approved, up-to-date main, review and deploy the consumer functions `calendar-feed`, `send-email` and `phone-text` before `google-meeting`. Check the unavailable state before delegation. The owner handles Workspace approval for `calendar.events.owned` and authorizes any real invitation or send. Live texts require an approved line and campaign for links.
- Verify the correct Google identity and one authorized guest. Confirm one event, one follow-up and no duplicate subscription entry. Move, cancel and check the original link. Test carrier delivery separately once enabled. See [the walkthrough](meeting-preview.md).
- If rollout stalls, keep the new scheduling entry point unavailable. Preserve existing meeting rows and the ability to manage confirmed events. Check both Google and the app before retrying an ambiguous operation. Do not drop the table to roll back the UI.

### 2. Charity mailboxes

1. Review [the mailbox setup](charity-mailboxes.md#deployment-review) with the
   owner. The owner chose 90 days. Keep the address visible after expiry and stop reading.
   Run only offline tests until the owner approves a pilot. For that pilot, use a
   separate test origin and Google web client for the Workspace trial.
2. With approval apply the [mailbox migration](../supabase/migrations/20261214001500_charity_mailboxes.sql).
   Check row security, absence of direct app grants and isolation by user and
   charity. Deploy only `sponsor-mail` for this step from approved main. Confirm
   the matching website is published and automatic selection still works.
3. Verify explicit charity domains and existing Gmail delegation. Only then set
   `SPONSOR_MAIL_CLIENT_ID` for the intended origin. Test two charities sharing
   a domain, separate accounts, switching while the chooser is open, loss of
   membership, expiry and reset. Verify the displayed mailbox before any read.
   Mailbox selection leaves sign-in, calendar ownership and sending unchanged.
4. To pause, remove the client ID. Existing choices must stop reading without
   falling back to another mailbox. Keep the table and updated function in place.
   An older function could ignore saved choices. Record this result separately
   from calendar verification.

## Record a result

Copy this into the card or PR, leaving out real addresses, identifiers and private message text.

- **Card and user outcome**
- **Risk and affected roles**
- **Local evidence and remaining live steps**
- **Web build, database, functions, worker and switches**
- **Owner approvals needed**
- **Recovery steps and existing records to protect**
- **Verification date and observed result**
