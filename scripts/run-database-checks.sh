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

# Two real connections are required to test contention. Only the disposable
# Unix socket started above is passed to psql. Its fixture dies with this server.
rehearsal() {
  run_local "$PG_BIN/psql" -X -qAt -v ON_ERROR_STOP=1 -h "$dir/sock" -p "$port" -U postgres -d rehearsal "$@"
}
# Reuse the exact fictional membership and sponsor from the rolled-back test.
sed '/^set local role authenticated;/,$d' scripts/outreach-task-check.sql > "$dir/participants.sql"
echo 'commit;' >> "$dir/participants.sql"
rehearsal -f "$dir/participants.sql"
save_reminder() {
  local rep=$1
  rehearsal <<SQL
begin;
set local statement_timeout = '20s';
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-00000000000$rep';
select public.save_outreach_follow_up(auth.uid(),'20000000-0000-4000-8000-000000000001',
  '30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',null,current_date,null,null);
reset role;
-- The winner must observe a waiting writer before committing. A merely
-- sequential execution of these calls must not pass the concurrency test.
do \$\$
begin
  if $rep = 1 then
    for i in 1..250 loop
      if exists (select from pg_locks l where l.locktype='advisory' and not l.granted
        and pg_backend_pid() = any(pg_blocking_pids(l.pid))) then return; end if;
      perform pg_sleep(0.04);
    end loop;
    raise exception 'Second connection never waited for the reminder lock';
  end if;
end \$\$;
commit;
SQL
}
save_reminder 1 > "$dir/first" &
writer=$!
# Wait for the first transaction to acquire its advisory lock.
for ((i=0; i<100; i++)); do
  if [[ $(rehearsal -c "select count(*) from pg_locks where locktype='advisory' and granted") == 1 ]]; then break; fi
  sleep 0.05
done
save_reminder 2 > "$dir/second"
wait "$writer"
[[ $(cat "$dir/first") == created && $(cat "$dir/second") == existing ]]
[[ $(rehearsal -c "select count(*) from public.follow_ups where customer_id='30000000-0000-4000-8000-000000000001'") == 1 ]]
echo "PASS simultaneous reminder saves from two reps"
