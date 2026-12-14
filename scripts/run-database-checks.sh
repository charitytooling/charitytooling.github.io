#!/usr/bin/env bash
# Disposable PostgreSQL servers only. No Supabase project, URL or data dump.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ -z "${PG_BIN:-}" ]]; then
  for candidate in "$(dirname "$(command -v postgres || echo /none/postgres)")" \
      /usr/lib/postgresql/*/bin /opt/homebrew/opt/postgresql@*/bin /usr/local/opt/postgresql@*/bin; do
    if [[ -x "$candidate/postgres" && -x "$candidate/initdb" ]]; then
      PG_BIN=$candidate
      break
    fi
  done
fi
if [[ -z "${PG_BIN:-}" || ! -x "$PG_BIN/postgres" ]]; then
  echo "Install PostgreSQL 15 or later and set PG_BIN to its bin directory." >&2
  exit 2
fi
command -v zsh >/dev/null || { echo "Install zsh for the migration rehearsal." >&2; exit 2; }

# Keep Unix socket paths short on macOS and ignore the user's PG* settings.
dir=$(mktemp -d /tmp/ctdb.XXXXXXXX)
port=54519
run_local() {
  env -i PATH="$PATH" PG_BIN="$PG_BIN" PG_PORT="$port" LC_ALL=en_US.UTF-8 TMPDIR="$dir" "$@"
}
schema=to-dos/join-two-accounts/local-schema.sh
cleanup() {
  if [[ -f "$dir/data/postmaster.pid" ]]; then
    run_local "$PG_BIN/pg_ctl" -D "$dir/data" -m fast -w stop || return 1
  fi
  rm -rf "$dir"
}
trap cleanup EXIT

for suite in scripts/*-check.sh; do
  echo "Running $suite"
  run_local bash "$suite"
done

echo "Rehearsing all migrations on an empty database"
run_local zsh -f "$schema" build "$dir"
for suite in scripts/*-check.sql; do
  echo "Running $suite"
  run_local "$PG_BIN/psql" -X -v ON_ERROR_STOP=1 -h "$dir/sock" -p "$port" -U postgres -d rehearsal -f "$suite"
done
