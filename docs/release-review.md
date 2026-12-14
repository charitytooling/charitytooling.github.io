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

## Release order for meetings

- Publishing main updates the website. The meeting control checks the table and scheduling capability first. Keep the saved-link path usable throughout.
- After approval, apply the [meeting migration](../supabase/migrations/20261213223411_google_meetings.sql) through the SQL editor on the shared project. Verify the table, permissions, triggers and linked follow-up. Do not prune unrelated functions.
- From approved, up-to-date main, review and deploy the consumer functions `calendar-feed`, `send-email` and `phone-text` before `google-meeting`. Verify availability without granting a new scope during a test. The owner manages Workspace delegation and any real send.
- Verify the correct Google identity and one authorized guest. Confirm one event, one follow-up and no duplicate subscription entry. Move, cancel and check the original link. Test carrier delivery separately once enabled. See [the walkthrough](meeting-preview.md).
- If rollout stalls, keep the new scheduling entry point unavailable. Preserve existing meeting rows and the ability to manage confirmed events. Check both Google and the app before retrying an ambiguous operation. Do not drop the table to roll back the UI.

## Record a result

Copy this into the card or PR, leaving out real addresses, identifiers and private message text.

- **Card and user outcome**
- **Risk and affected roles**
- **Local evidence and remaining live steps**
- **Web build, database, functions, worker and switches**
- **Owner approvals needed**
- **Recovery steps and existing records to protect**
- **Verification date and observed result**
