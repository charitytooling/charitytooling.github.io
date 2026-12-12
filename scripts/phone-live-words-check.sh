#!/bin/bash
# Card #7, live words: tries the switch and the table of the phone_live_words
# migration, as each kind of person, on a real Postgres.
#
#   bash scripts/phone-live-words-check.sh
#
# Starts its own throwaway Postgres in a temporary folder, on a free port, loads
# scripts/phone-line-admin/stubs.sql (made-up accounts and charities shaped like
# the live project), runs the phone migrations as they are and then
# supabase/migrations/20261212030000_phone_live_words.sql twice, tries who may
# turn the switch and who may read or write the words, and removes the folder.
# It touches no other database and nothing live. Every number, id and word in
# here is made up.
#
# Needs a Postgres server, 15 or later (initdb, pg_ctl, postgres, psql). If they
# are not on PATH, set PG_BIN to their folder, e.g.
# PG_BIN=/usr/local/opt/postgresql@15/bin.
set -u
cd "$(dirname "$0")/.."
if [ -z "${PG_BIN:-}" ]; then
  for d in "$(dirname "$(command -v postgres 2>/dev/null || echo /none/postgres)")" \
           /opt/homebrew/opt/postgresql@17/bin /opt/homebrew/opt/postgresql@16/bin /opt/homebrew/opt/postgresql@15/bin \
           /usr/local/opt/postgresql@17/bin /usr/local/opt/postgresql@16/bin /usr/local/opt/postgresql@15/bin; do
    if [ -x "$d/postgres" ] && [ -x "$d/initdb" ]; then PG_BIN=$d; break; fi
  done
fi
BIN=${PG_BIN:+$PG_BIN/}
export LC_ALL=${LC_ALL:-en_US.UTF-8}
DIR=$(mktemp -d "${TMPDIR:-/tmp}/phone-live-words.XXXXXX")
PORT=$(( 50000 + RANDOM % 10000 ))
cleanup() { "${BIN}pg_ctl" -D "$DIR/data" -m immediate stop >/dev/null 2>&1; rm -rf "$DIR"; }
trap cleanup EXIT
"${BIN}initdb" -D "$DIR/data" -U postgres -A trust >/dev/null 2>"$DIR/err" || { cat "$DIR/err"; echo "initdb failed: is a Postgres server installed? Set PG_BIN."; exit 2; }
"${BIN}pg_ctl" -D "$DIR/data" -o "-p $PORT -k $DIR -c listen_addresses=''" -l "$DIR/log" -w start >/dev/null || { cat "$DIR/log"; exit 2; }
psql_() { "${BIN}psql" -h "$DIR" -p "$PORT" -U postgres "$@"; }
psql_ -X -q -c "create database t7" postgres
psql_ -X -q -v ON_ERROR_STOP=1 -d t7 -f scripts/phone-line-admin/stubs.sql >/dev/null || exit 2
MIGRATIONS="20261207150000_phone_calls 20261210200000_phone_talk_here 20261211010000_phone_notice_switch
  20261211070000_phone_calls_in 20261211100000_text_messages 20261211170000_phone_line_admin
  20261211190000_phone_line_names 20261212030000_phone_live_words 20261212030000_phone_live_words"
for m in $MIGRATIONS; do
  psql_ -X -q -v ON_ERROR_STOP=1 -d t7 -f "supabase/migrations/$m.sql" >/dev/null 2>"$DIR/err" || { echo "the migration $m failed:"; cat "$DIR/err"; exit 1; }
done
echo "the phone migrations ran, then phone_live_words twice"

SUPER=00000000-0000-0000-0000-0000000000a1; ADMIN_A=00000000-0000-0000-0000-0000000000a2
REP_A=00000000-0000-0000-0000-0000000000a3; ADMIN_B=00000000-0000-0000-0000-0000000000a4
CA=00000000-0000-0000-0000-00000000c0a0; CB=00000000-0000-0000-0000-00000000c0b0
SPONSOR=00000000-0000-0000-0000-0000000c0501
NUM=+15552010100
ACC=AC$(printf 'b%.0s' $(seq 32)); PN=PN$(printf 'd%.0s' $(seq 32))
pass=0; fail=0
# as <role> <uid or ''> <sql>: the statement's output, committed. Role "postgres" is the SQL editor.
as() { psql_ -d t7 -X -q -t -A -v ON_ERROR_STOP=1 2>&1 <<SQL
begin;
select set_config('request.jwt.claim.sub', '$2', true) \g /dev/null
set local role $1;
$3;
commit;
SQL
}
# expect <label> <pattern> <role> <uid> <sql>
expect() { out=$(as "$3" "$4" "$5"); if echo "$out" | grep -q -E "$2"; then pass=$((pass+1)); echo "ok   $1"; else fail=$((fail+1)); echo "FAIL $1"; echo "     got: $out"; fi; }

echo "-- the migration's own read-back"
expect "it reads back as its header says" "^1\|8\|1\|1\|0\|0$" postgres "" "
  select (select count(*) from information_schema.columns
           where table_schema = 'public' and table_name = 'phone_lines' and column_name = 'live_enabled'),
         (select count(*) from information_schema.columns
           where table_schema = 'public' and table_name = 'call_live_words'),
         (select count(*) from pg_policies where schemaname = 'public' and tablename = 'call_live_words'),
         (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = 'set_line_live'
             and not has_function_privilege('anon', p.oid, 'execute')),
         (select count(*) from public.phone_lines where live_enabled),
         (select count(*) from public.call_live_words)"

as authenticated $SUPER "select public.add_phone_line('$CA', '$NUM', '$ACC', '$PN')" >/dev/null
LINE_A=$(as postgres "" "select id from public.phone_lines where charity_id = '$CA' and active")
ON="select public.set_line_live('$LINE_A', true)"

echo "-- the switch"
expect "a new line starts with live words off" "^f$" postgres "" "select live_enabled from public.phone_lines where id = '$LINE_A'"
expect "a charity's own admin cannot turn it on" "forbidden" authenticated $ADMIN_A "$ON"
expect "a rep cannot turn it on" "forbidden" authenticated $REP_A "$ON"
expect "another charity's admin cannot turn it on" "forbidden" authenticated $ADMIN_B "$ON"
expect "a signed-in person with no account row cannot" "forbidden" authenticated "" "$ON"
expect "a signed-out visitor cannot" "permission denied" anon "" "$ON"
expect "nobody signed in can write the column itself" "permission denied" authenticated $SUPER "update public.phone_lines set live_enabled = true where id = '$LINE_A'"
expect "it is still off after all of them" "^f$" postgres "" "select live_enabled from public.phone_lines where id = '$LINE_A'"
expect "on or off must be said" "forbidden" authenticated $SUPER "select public.set_line_live('$LINE_A', null)"
expect "a line that does not exist is refused" "no-line" authenticated $SUPER "select public.set_line_live('00000000-0000-0000-0000-00000000ffff', true)"
expect "a super admin turns it on" "^t$" authenticated $SUPER "$ON"
expect "a member of the charity reads the switch" "^t$" authenticated $REP_A "select live_enabled from public.phone_lines where id = '$LINE_A'"
expect "another charity's admin reads no line at all" "^0$" authenticated $ADMIN_B "select count(*) from public.phone_lines where id = '$LINE_A'"
expect "a signed-out visitor cannot read it" "permission denied" anon "" "select live_enabled from public.phone_lines where id = '$LINE_A'"
expect "the other switches did not move" "^f\|f\|f\|t$" postgres "" "select talk_enabled, inbound_enabled, texts_enabled, notice_enabled from public.phone_lines where id = '$LINE_A'"
expect "a super admin turns it off" "^f$" authenticated $SUPER "select public.set_line_live('$LINE_A', false)"
as authenticated $SUPER "$ON" >/dev/null

echo "-- the words"
as postgres "" "insert into public.calls (charity_id, line_id, customer_id, status, other_number) values ('$CA', '$LINE_A', '$SPONSOR', 'answered', '+15553010177')" >/dev/null
CALL=$(as postgres "" "select id from public.calls where charity_id = '$CA'")
ROW="insert into public.call_live_words (call_id, charity_id, seq, side, words)"
expect "the functions' own role keeps a phrase" "^$" service_role "" "$ROW values ('$CALL', '$CA', 1, 'rep', 'Good morning.')"
expect "and the other side's, under the same number" "^$" service_role "" "$ROW values ('$CALL', '$CA', 1, 'other', 'Good morning to you.')"
expect "the same phrase a second time is refused by the table" "call_live_words_once" service_role "" "$ROW values ('$CALL', '$CA', 1, 'rep', 'Something else.')"
expect "and is passed over the way the function writes it" "^Good morning\.$" service_role "" "$ROW values ('$CALL', '$CA', 1, 'rep', 'Something else.') on conflict (call_id, side, seq) do nothing; select words from public.call_live_words where call_id = '$CALL' and side = 'rep'"
expect "a side that is neither is refused" "call_live_words_side" service_role "" "$ROW values ('$CALL', '$CA', 2, 'both', 'Whose?')"
expect "a phrase with no words is refused" "call_live_words_words" service_role "" "$ROW values ('$CALL', '$CA', 2, 'rep', '')"
expect "a number below nothing is refused" "call_live_words_seq" service_role "" "$ROW values ('$CALL', '$CA', -1, 'rep', 'Before the start.')"
expect "a phrase for a call that does not exist is refused" "violates foreign key" service_role "" "$ROW values ('00000000-0000-0000-0000-00000000ffff', '$CA', 2, 'rep', 'No call.')"
expect "a rep of the charity reads the call's words, oldest first" "^rep:Good morning\.\|other:Good morning to you\.$" authenticated $REP_A "select string_agg(side || ':' || words, '|' order by id) from public.call_live_words where call_id = '$CALL'"
expect "so does its admin, and a super admin" "^2\|2$" authenticated $ADMIN_A "select (select count(*) from public.call_live_words), (select count(*) from public.call_live_words where id > 0)"
expect "a super admin reads them" "^2$" authenticated $SUPER "select count(*) from public.call_live_words"
expect "another charity's admin reads none" "^0$" authenticated $ADMIN_B "select count(*) from public.call_live_words"
expect "a signed-in person with no account row reads none" "^0$" authenticated "" "select count(*) from public.call_live_words"
expect "a signed-out visitor is refused" "permission denied" anon "" "select count(*) from public.call_live_words"
expect "nobody signed in can add a phrase" "permission denied" authenticated $ADMIN_A "$ROW values ('$CALL', '$CA', 5, 'rep', 'Mine.')"
expect "or change one" "permission denied" authenticated $ADMIN_A "update public.call_live_words set words = 'Changed.' where call_id = '$CALL'"
expect "or delete one" "permission denied" authenticated $SUPER "delete from public.call_live_words where call_id = '$CALL'"
expect "the transcript is filed: the function deletes the call's phrases" "^0$" service_role "" "delete from public.call_live_words where call_id = '$CALL'; select count(*) from public.call_live_words"
as service_role "" "$ROW values ('$CALL', '$CA', 1, 'rep', 'Kept, because no transcript came.')" >/dev/null
expect "a call that is deleted takes its phrases with it" "^0$" postgres "" "delete from public.calls where id = '$CALL'; select count(*) from public.call_live_words"

echo "-- a line that is moved, retired or added again"
expect "the switch is on before the move" "^t$" postgres "" "select live_enabled from public.phone_lines where id = '$LINE_A'"
as authenticated $SUPER "select public.move_phone_line('$LINE_A', '$CB')" >/dev/null
expect "the moved line starts with live words off" "^f$" postgres "" "select live_enabled from public.phone_lines where charity_id = '$CB' and active"
expect "the retired row cannot be switched" "no-line" authenticated $SUPER "select public.set_line_live('$LINE_A', false)"
LINE_B=$(as postgres "" "select id from public.phone_lines where charity_id = '$CB' and active")
as authenticated $SUPER "select public.set_line_live('$LINE_B', true)" >/dev/null
as authenticated $SUPER "select public.retire_phone_line('$LINE_B')" >/dev/null
as authenticated $SUPER "select public.add_phone_line('$CA', '$NUM', '$ACC', '$PN')" >/dev/null
expect "the number added again starts off too" "^f$" postgres "" "select live_enabled from public.phone_lines where charity_id = '$CA' and active"

echo
echo "$pass passed, $fail failed"
[ "$fail" -eq 0 ]
