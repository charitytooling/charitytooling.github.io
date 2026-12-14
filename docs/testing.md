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

## Database

Run `npm run test:db` with Bash, zsh and PostgreSQL 15 or later installed.
Set `PG_BIN` to the directory containing the matching `postgres`, `initdb`,
`pg_ctl` and `psql` executables if discovery fails. CI uses PostgreSQL 16.

Every `scripts/*-check.sh` runs its own disposable server. The runner then loads
the full migration history into an empty local database with Supabase stand-ins
and runs `scripts/*-check.sql` on that socket. Keep SQL fixtures in transactions
that roll back. The rehearsal uses no production dump or network connection.

## Agents

Use Node 22 in the `mcp/` directory. These checks need ports 58731 and 58732
for the test Worker and stand-in database API.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run typecheck
npm test
```

## Before release

Run `npm run release-plan -- origin/main HEAD` for the committed branch.
Check the [open cards](../to-dos/README.md) for device, provider and owner checks
that still require a person. A passing suite covers the simulated paths only.
