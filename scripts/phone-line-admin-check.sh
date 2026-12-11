#!/bin/bash
# Card #7: tries the functions a super admin keeps a charity's phone line with,
# as each kind of person, on a real Postgres.
#
#   bash scripts/phone-line-admin-check.sh
#
# Starts its own throwaway Postgres in a temporary folder, on a free port, loads
# scripts/phone-line-admin/stubs.sql (made-up accounts and charities shaped like
# the live project), runs the five phone migrations as they are and then
# supabase/migrations/20261211170000_phone_line_admin.sql and
# 20261211190000_phone_line_names.sql twice each, tries the
# functions, and removes the folder. It touches no other database and nothing
# live. Every number and id in here is made up.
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
DIR=$(mktemp -d "${TMPDIR:-/tmp}/phone-line-admin.XXXXXX")
PORT=$(( 50000 + RANDOM % 10000 ))
cleanup() { "${BIN}pg_ctl" -D "$DIR/data" -m immediate stop >/dev/null 2>&1; rm -rf "$DIR"; }
trap cleanup EXIT
"${BIN}initdb" -D "$DIR/data" -U postgres -A trust >/dev/null 2>"$DIR/err" || { cat "$DIR/err"; echo "initdb failed: is a Postgres server installed? Set PG_BIN."; exit 2; }
"${BIN}pg_ctl" -D "$DIR/data" -o "-p $PORT -k $DIR -c listen_addresses=''" -l "$DIR/log" -w start >/dev/null || { cat "$DIR/log"; exit 2; }
psql_() { "${BIN}psql" -h "$DIR" -p "$PORT" -U postgres "$@"; }
psql_ -X -q -c "create database t7" postgres
psql_ -X -q -v ON_ERROR_STOP=1 -d t7 -f scripts/phone-line-admin/stubs.sql >/dev/null || exit 2
MIGRATIONS="20261207150000_phone_calls 20261210200000_phone_talk_here 20261211010000_phone_notice_switch
  20261211070000_phone_calls_in 20261211100000_text_messages 20261211170000_phone_line_admin 20261211170000_phone_line_admin
  20261211190000_phone_line_names 20261211190000_phone_line_names"
for m in $MIGRATIONS; do
  psql_ -X -q -v ON_ERROR_STOP=1 -d t7 -f "supabase/migrations/$m.sql" >/dev/null 2>"$DIR/err" || { echo "the migration $m failed:"; cat "$DIR/err"; exit 1; }
done
echo "the five phone migrations ran, then phone_line_admin twice and phone_line_names twice"

SUPER=00000000-0000-0000-0000-0000000000a1; ADMIN_A=00000000-0000-0000-0000-0000000000a2
REP_A=00000000-0000-0000-0000-0000000000a3; ADMIN_B=00000000-0000-0000-0000-0000000000a4
SUPER2=00000000-0000-0000-0000-0000000000a6
CA=00000000-0000-0000-0000-00000000c0a0; CB=00000000-0000-0000-0000-00000000c0b0; CC=00000000-0000-0000-0000-00000000c0c0
SPONSOR=00000000-0000-0000-0000-0000000c0501
NUM=+15552010100; NUM2=+15552010155
ACC=AC$(printf 'b%.0s' $(seq 32)); ACC2=AC$(printf 'c%.0s' $(seq 32))
PN=PN$(printf 'd%.0s' $(seq 32)); APP=AP$(printf 'e%.0s' $(seq 32))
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
UUID='^[0-9a-f]{8}-[0-9a-f]{4}-'
ADD_A="select public.add_phone_line('$CA', '$NUM', '$ACC', '$PN')"
# The four lookups the phone functions make, word for word what they filter on.
BY_NUMBER="select charity_id from public.phone_lines where phone_number = '$NUM' and active"
BY_NUMBER_AND_ACCOUNT="select charity_id from public.phone_lines where phone_number = '$NUM' and twilio_account_sid = '$ACC' and active"
by_charity() { echo "select count(*) from public.phone_lines where charity_id = '$1' and active"; }

echo "-- who may add a line"
expect "a charity's own admin cannot add" "forbidden" authenticated $ADMIN_A "$ADD_A"
expect "a rep cannot add" "forbidden" authenticated $REP_A "$ADD_A"
expect "another charity's admin cannot add" "forbidden" authenticated $ADMIN_B "$ADD_A"
expect "a signed-in person with no account row cannot add" "forbidden" authenticated "" "$ADD_A"
expect "a signed-out visitor cannot add" "permission denied" anon "" "$ADD_A"
expect "nothing was written by any of them" "^0$" postgres "" "select count(*) from public.phone_lines"

echo "-- the shapes"
expect "a number without its plus is refused" "bad-number" authenticated $SUPER "select public.add_phone_line('$CA', '5552010100', '$ACC', '$PN')"
expect "a number with spaces in it is refused" "bad-number" authenticated $SUPER "select public.add_phone_line('$CA', '+1 555 201 0100', '$ACC', '$PN')"
expect "an account id of the wrong shape is refused" "bad-account" authenticated $SUPER "select public.add_phone_line('$CA', '$NUM', 'AC123', '$PN')"
expect "a number id in the account's place is refused" "bad-account" authenticated $SUPER "select public.add_phone_line('$CA', '$NUM', '$PN', '$PN')"
expect "a number id of the wrong shape is refused" "bad-number-id" authenticated $SUPER "select public.add_phone_line('$CA', '$NUM', '$ACC', 'PN12')"
expect "a charity that does not exist is refused" "no-charity" authenticated $SUPER "select public.add_phone_line('00000000-0000-0000-0000-00000000ffff', '$NUM', '$ACC', '$PN')"

echo "-- adding"
expect "a super admin adds the sandbox's line" "$UUID" authenticated $SUPER "$ADD_A"
LINE_A=$(as postgres "" "select id from public.phone_lines where charity_id = '$CA' and active")
expect "it is stamped with who added it, and every switch is off, the notice on" "^$SUPER\|f\|f\|f\|t\|t$" postgres "" "select added_by, talk_enabled, inbound_enabled, texts_enabled, notice_enabled, recording_notice is null from public.phone_lines where id = '$LINE_A'"
expect "a second line for the same charity is refused" "charity-has-line" authenticated $SUPER "select public.add_phone_line('$CA', '$NUM2', '$ACC', null)"
expect "the same number for another charity is refused" "number-in-use" authenticated $SUPER "select public.add_phone_line('$CB', '$NUM', '$ACC2', null)"
expect "even by hand, the index refuses the number twice" "phone_lines_live_number" postgres "" "insert into public.phone_lines (charity_id, phone_number, twilio_account_sid) values ('$CB', '$NUM', '$ACC2')"
expect "a line may be added with no number id" "$UUID" authenticated $SUPER "select public.add_phone_line('$CC', '$NUM2', '$ACC2', '  ')"

echo "-- the switches"
expect "a charity's own admin cannot turn Call here on" "forbidden" authenticated $ADMIN_A "select public.set_line_talk('$LINE_A', true)"
expect "a charity's own admin cannot turn calls coming in on" "forbidden" authenticated $ADMIN_A "select public.set_line_inbound('$LINE_A', true)"
expect "a super admin turns Call here on" "^t$" authenticated $SUPER "select public.set_line_talk('$LINE_A', true)"
expect "a super admin turns calls coming in on" "^t$" authenticated $SUPER "select public.set_line_inbound('$LINE_A', true)"
expect "a super admin turns texts on (the function that was there)" "^t$" authenticated $SUPER "select public.set_line_texts('$LINE_A', true)"
expect "the charity's admin turns the notice off and it has wording of its own (set by hand)" "^UPDATE|^$" postgres "" "update public.phone_lines set notice_enabled = false, recording_notice = 'Sandbox A records this call.', twilio_app_sid = '$APP', twilio_transcription_config = 'made-up-config' where id = '$LINE_A'"
expect "a member cannot write the row directly" "permission denied" authenticated $ADMIN_A "update public.phone_lines set talk_enabled = false where id = '$LINE_A'"
expect "even a super admin cannot write the row directly" "permission denied" authenticated $SUPER "update public.phone_lines set charity_id = '$CB' where id = '$LINE_A'"
expect "the new columns are not handed to members" "permission denied" authenticated $ADMIN_A "select added_by from public.phone_lines"

# History on the sandbox's line: one call and one text, and a number that agreed to texts.
as postgres "" "insert into public.calls (charity_id, line_id, customer_id, status, other_number) values ('$CA', '$LINE_A', '$SPONSOR', 'completed', '+15553010177');
  insert into public.text_messages (charity_id, line_id, customer_id, direction, status, other_number, body) values ('$CA', '$LINE_A', '$SPONSOR', 'outbound', 'delivered', '+15553010177', 'Made-up words.');
  insert into public.text_numbers (charity_id, phone_number, agreed_at) values ('$CA', '+15553010177', now())" >/dev/null

echo "-- moving"
expect "a charity's own admin cannot move its line" "forbidden" authenticated $ADMIN_A "select public.move_phone_line('$LINE_A', '$CB')"
expect "the admin of the charity it would go to cannot move it" "forbidden" authenticated $ADMIN_B "select public.move_phone_line('$LINE_A', '$CB')"
expect "a move to the charity it is on is refused" "same-charity" authenticated $SUPER "select public.move_phone_line('$LINE_A', '$CA')"
expect "a move to a charity that has a line is refused" "charity-has-line" authenticated $SUPER "select public.move_phone_line('$LINE_A', '$CC')"
expect "a move to a charity that does not exist is refused" "no-charity" authenticated $SUPER "select public.move_phone_line('$LINE_A', '00000000-0000-0000-0000-00000000ffff')"
expect "a refused move changed nothing" "^$CA\|t$" postgres "" "select charity_id, active from public.phone_lines where id = '$LINE_A'"
expect "a super admin moves the line to charity B" "$UUID" authenticated $SUPER2 "select public.move_phone_line('$LINE_A', '$CB')"
LINE_B=$(as postgres "" "select id from public.phone_lines where charity_id = '$CB' and active")
expect "the new row has the number and Twilio's ids, and names the row it came from and who moved it" "^\\$NUM\|$ACC\|$PN\|$APP\|made-up-config\|$LINE_A\|$SUPER2$" postgres "" "select phone_number, twilio_account_sid, twilio_number_sid, twilio_app_sid, twilio_transcription_config, moved_from, added_by from public.phone_lines where id = '$LINE_B'"
expect "every switch is off on the new charity, the notice on with the built-in words" "^f\|f\|f\|t\|t$" postgres "" "select talk_enabled, inbound_enabled, texts_enabled, notice_enabled, recording_notice is null from public.phone_lines where id = '$LINE_B'"
expect "the old row is kept on its own charity, inactive and stamped, its switches as they were" "^$CA\|f\|t\|$SUPER2\|t\|t\|t$" postgres "" "select charity_id, active, retired_at is not null, retired_by, talk_enabled, inbound_enabled, texts_enabled from public.phone_lines where id = '$LINE_A'"
expect "no row was deleted: three lines in all" "^3$" postgres "" "select count(*) from public.phone_lines"

echo "-- history after the move"
expect "the call is still the old charity's, on its old line" "^$CA\|$LINE_A$" postgres "" "select charity_id, line_id from public.calls"
expect "the text is still the old charity's, on its old line" "^$CA\|$LINE_A$" postgres "" "select charity_id, line_id from public.text_messages"
expect "who agreed to texts stays with the old charity" "^$CA$" postgres "" "select charity_id from public.text_numbers"
expect "the old charity's admin still reads its call, its text and its old line" "^1\|1\|1$" authenticated $ADMIN_A "select (select count(*) from public.calls), (select count(*) from public.text_messages), (select count(*) from public.phone_lines where id = '$LINE_A')"
expect "the new charity's admin reads none of that history" "^0\|0$" authenticated $ADMIN_B "select (select count(*) from public.calls), (select count(*) from public.text_messages)"
expect "the new charity's admin reads its own line, and not the old row" "^1\|0$" authenticated $ADMIN_B "select (select count(*) from public.phone_lines where active), (select count(*) from public.phone_lines where id = '$LINE_A')"

echo "-- the four phone functions still find the line (their own filters)"
expect "text-webhook: the number, active, is charity B's and one row" "^$CB$" service_role "" "$BY_NUMBER"
expect "phone-webhook: the number, its account, active, is charity B's and one row" "^$CB$" service_role "" "$BY_NUMBER_AND_ACCOUNT"
expect "phone-call and phone-text: charity B has one active line" "^1$" service_role "" "$(by_charity $CB)"
expect "phone-call and phone-text: the old charity has none" "^0$" service_role "" "$(by_charity $CA)"
expect "a message that lands late for an old call still finds its row by id" "^\\$NUM\|t$" service_role "" "select phone_number, talk_enabled from public.phone_lines where id = '$LINE_A'"

echo "-- the switches come back on only where they are turned on"
expect "a retired row's switch cannot be turned" "no-line" authenticated $SUPER "select public.set_line_talk('$LINE_A', false)"
expect "a super admin turns calls coming in on for charity B" "^t$" authenticated $SUPER "select public.set_line_inbound('$LINE_B', true)"
expect "and off again" "^f$" authenticated $SUPER "select public.set_line_inbound('$LINE_B', false)"

echo "-- retiring"
expect "a charity's own admin cannot retire its line" "forbidden" authenticated $ADMIN_B "select public.retire_phone_line('$LINE_B')"
expect "a super admin retires the line" "^t$" authenticated $SUPER "select public.retire_phone_line('$LINE_B')"
expect "it is inactive and stamped, and still there" "^f\|t\|$SUPER$" postgres "" "select active, retired_at is not null, retired_by from public.phone_lines where id = '$LINE_B'"
expect "retiring it twice is refused" "no-line" authenticated $SUPER "select public.retire_phone_line('$LINE_B')"
expect "a retired line cannot be moved" "no-line" authenticated $SUPER "select public.move_phone_line('$LINE_B', '$CA')"
expect "the webhooks find nothing for the number now" "^0$" service_role "" "select count(*) from public.phone_lines where phone_number = '$NUM' and active"
expect "the retired number can be added again, here to the sandbox" "$UUID" authenticated $SUPER "select public.add_phone_line('$CA', '$NUM', '$ACC', '$PN')"
expect "nothing was ever deleted: four lines in all, two of them active" "^4\|2$" postgres "" "select count(*), count(*) filter (where active) from public.phone_lines"

echo "-- the list"
expect "a charity's own admin cannot list every line" "forbidden" authenticated $ADMIN_A "select count(*) from public.list_phone_lines()"
expect "a signed-out visitor cannot list" "permission denied" anon "" "select count(*) from public.list_phone_lines()"
expect "a super admin sees every line, active ones first" "^4\|t\|f$" authenticated $SUPER "select count(*), (array_agg(active))[1], (array_agg(active))[4] from public.list_phone_lines()"
expect "the moved row names where it went and who moved it" "^Sandbox A\|t\|Charity B\|Super Two$" authenticated $SUPER "select charity_name, charity_is_sandbox, moved_to_charity_name, retired_by_name from public.list_phone_lines() where id = '$LINE_A'"
expect "who added a line is named by their address when their account has no name" "^super@test.invalid\|Super Two$" authenticated $SUPER "select added_by_name, retired_by_name from public.list_phone_lines() where id = '$LINE_A'"
expect "Twilio's ids are not in the list whole: four characters of the account" "^bbbb\|t$" authenticated $SUPER "select account_tail, has_number_id from public.list_phone_lines() where id = '$LINE_A'"

echo
echo "$pass passed, $fail failed"
[ "$fail" -eq 0 ]
