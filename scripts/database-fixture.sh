# Sourced by the Bash rule suites. Each gets a separate disposable database.
# Only the in-memory runner passes --pglite and provides pipes for SQL and results.
if [[ ${1:-} == --pglite ]]; then
  fixture_sql() {
    local reply
    printf '%s\0' "$1" >&3 || exit 2
    IFS= read -r -d '' reply || exit 2
    if [[ $reply == -* ]]; then
      printf '%s\n' "${reply:1}" >&2
      return 1
    fi
    [[ $reply == +* ]] || exit 2
    printf '%s' "${reply:1}"
  }
  start_server() { :; }
else
  start_server() {
    if [[ -z ${PG_BIN:-} ]]; then
      for d in "$(dirname "$(command -v postgres || echo /none/postgres)")" \
          /usr/lib/postgresql/*/bin /opt/homebrew/opt/postgresql@*/bin /usr/local/opt/postgresql@*/bin; do
        if [[ -x "$d/postgres" && -x "$d/initdb" ]]; then PG_BIN=$d; break; fi
      done
    fi
    unset PGHOSTADDR PGSERVICE PGOPTIONS
    BIN=${PG_BIN:+$PG_BIN/}
    export LC_ALL=${LC_ALL:-en_US.UTF-8}
    DIR=$(mktemp -d "${TMPDIR:-/tmp}/ct-rules.XXXXXX") || exit 2
    PORT=$((50000 + RANDOM % 10000))
    cleanup_fixture() {
      if [[ -f "$DIR/data/postmaster.pid" ]]; then
        "${BIN}pg_ctl" -D "$DIR/data" -m fast -w stop >/dev/null || return 1
      fi
      rm -rf "$DIR"
    }
    trap cleanup_fixture EXIT
    "${BIN}initdb" -D "$DIR/data" -U postgres -A trust >/dev/null || exit 2
    "${BIN}pg_ctl" -D "$DIR/data" -o "-p $PORT -k $DIR -c listen_addresses=''" \
      -l "$DIR/log" -w start >/dev/null || { cat "$DIR/log"; exit 2; }
  }
  fixture_sql() {
    "${BIN}psql" -X -q -t -A -v ON_ERROR_STOP=1 -h "$DIR" -p "$PORT" -U postgres -d postgres <<< "$1"
  }
fi

start_fixture() {
  local file=$1 migration
  shift
  start_server
  [[ -r "$file" ]] && fixture_sql "$(<"$file")" || { echo "Failed $file"; exit 2; }
  for migration in "$@"; do
    file="supabase/migrations/$migration.sql"
    [[ -r "$file" ]] && fixture_sql "$(<"$file")" || { echo "Failed $file"; exit 1; }
  done
}

# Each test runs as one fictional user. Some expect PostgreSQL to refuse it.
as() {
  fixture_sql "begin;
    set local request.jwt.claim.sub = '$2';
    set local role $1;
    $3;
    commit;" 2>&1
}
pass=0; fail=0
expect() {
  local out
  out=$(as "$3" "$4" "$5")
  if printf '%s\n' "$out" | grep -q -E "$2"; then
    pass=$((pass+1)); echo "ok   $1"
  else
    fail=$((fail+1)); echo "FAIL $1"; echo "     got: $out"
  fi
}
