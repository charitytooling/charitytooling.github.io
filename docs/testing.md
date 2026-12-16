# Pull request checks

[The checks workflow](../.github/workflows/checks.yml) runs three jobs for each pull request.
They use fictional data and read-only repository access. No project keys are needed.
The release summary lists the files and services to review. Nothing in this workflow
deploys the app, changes a live database, places a call or sends a message.

## App and scripts

From the repository root, use Node 20 to match the Pages build.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run lint
npm run build
```

The build refreshes the tracked TypeScript build caches and replaces `dist/`.
Leave the generated changes out of commits and restart any local walkthrough after building.
The lint command checks the app and Vite configuration without writing those caches.

The [script runner](../scripts/run-checks.mjs) discovers every `scripts/*-check.mjs`
and `scripts/*-replay.mjs` in its top-level directory. Each runs in a separate
process with a two-minute timeout. The runner reports every failure, returns a
nonzero status if any suite fails and removes its temporary output, including PDFs.
Reserve these names for offline tests. Use fictional data, stub providers, and
throw or set a failing exit code on an unexpected result.

Rerun an individual suite with Node. To keep PDFs for visual inspection, use
`node scripts/receipt-replay.mjs --out /path/to/empty-folder`.

## Optional mobile walkthroughs

Run `npm run test:mobile` with an existing Playwright installation and its Chromium
and WebKit browsers. Set `PLAYWRIGHT_MODULE` to the absolute path to Playwright’s
`index.mjs` if it is outside the project. The command builds and starts a fresh
loopback preview on its own port. It does not use an open demo, a real account or
a live provider. The preview shuts down on success or test failure.

The eleven exercises run in each engine. They check first-time setup, a shared
Inbox handoff, a busy Today list, the contact footer during a simulated call,
draft recovery, and independent sharing from two inboxes followed by a briefing
source jump. Settings checks cover personal drafts, role-specific menus and
editing a different charity while keeping the active charity unchanged.
Use the separate [phone checks](../to-dos/owners-list.md) for real
audio and account verification. This optional suite is separate from CI.

## Database

After the root install, run **`npm run test:db:memory`** with Node 20 and Bash.
Use this on a Mac short of PostgreSQL shared memory. It starts no native server,
opens no listening socket and discards all data when the process ends. No changes
to existing databases or system settings are needed.

The [in-memory runner](../scripts/run-database-memory.mjs) uses PGlite, pinned
as a development dependency. Each Bash suite gets a fresh instance. The
[fixture helper](../scripts/database-fixture.sh) passes the same SQL over pipes
and keeps the same role checks and expected refusals as the native run. Source
that helper in new Bash suites. A separate instance runs the full history and
rollback-only SQL checks in a database named `rehearsal`. Both paths use the same
Supabase stand-ins for services including cron and network calls.

The app job runs the in-memory rehearsal. The separate database job still tests
native PostgreSQL 16, including server startup, sockets and psql. PGlite embeds
a different PostgreSQL version and only reproduces the text output needed by
these checks. A passing in-memory run leaves native verification open.

Run **`npm run test:db`** with Bash, zsh and PostgreSQL 15 or later installed.
Set `PG_BIN` to the directory containing the matching `postgres`, `initdb`,
`pg_ctl` and `psql` executables if discovery fails. CI uses PostgreSQL 16.

Every `scripts/*-check.sh` runs its own disposable server. The runner then loads
the full migration history into an empty local database with Supabase stand-ins
and runs `scripts/*-check.sql` on that socket. Keep SQL fixtures in transactions
that roll back. Finally, the runner reuses a fictional charity in that disposable
database to overlap two prompt saves and then two identical send claims. Each
pair must demonstrate a blocked second connection and exactly one successful
write. These checks require native PostgreSQL. The rehearsal uses no production
dump or network connection.

## Agents

Use Node 22 in the `mcp/` directory. These checks need ports 58731 and 58732
for the test Worker and stand-in database API.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run typecheck
npm test
```

## First draft PR

1. Confirm all three jobs start, resolve the checkout and Node actions, and use
   the intended lockfiles. Check the app log for `punch-list-check.mjs` and the
   in-memory results. Run `node scripts/check-runner-check.mjs` locally to see
   the regression test for a thrown error and a nonzero exit.
2. In the database log, confirm the three rule suites, all migrations, four SQL
   fixtures and two concurrency checks pass on PostgreSQL 16. Check the agent job for the loopback tests.
3. Compare the GitHub summary with the committed diff against the PR base.
   Record the run URL and commit before considering any required-check settings.
   Local YAML and shell checks cannot verify GitHub execution.

## Before release

Run `npm run release-plan -- origin/main HEAD` for the committed branch.
Check the [open cards](../to-dos/README.md) for device, provider and owner checks
that still require a person. A passing suite covers the simulated paths only.
