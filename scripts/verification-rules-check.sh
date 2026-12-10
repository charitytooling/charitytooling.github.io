#!/bin/bash
# Card #16: tries the rules of the charity_verifications table as each kind of person.
#
#   bash scripts/verification-rules-check.sh
#
# Starts its own throwaway Postgres in a temporary folder, on a free port, loads
# scripts/verification-rules/stubs.sql (made-up accounts and charities shaped like the
# live project), runs supabase/migrations/20261210160000_charity_verifications.sql twice,
# tries the rules, and removes the folder. It touches no other database and nothing live.
#
# Needs Postgres 15 or later installed (initdb, pg_ctl, psql). If they are not on PATH,
# set PG_BIN to their folder, e.g. PG_BIN=/opt/homebrew/opt/postgresql@17/bin.
set -u
cd "$(dirname "$0")/.."
MIGRATION=supabase/migrations/20261210160000_charity_verifications.sql
BIN=${PG_BIN:+$PG_BIN/}
export LC_ALL=${LC_ALL:-en_US.UTF-8}
DIR=$(mktemp -d "${TMPDIR:-/tmp}/verification-rules.XXXXXX")
PORT=$(( 50000 + RANDOM % 10000 ))
cleanup() { "${BIN}pg_ctl" -D "$DIR/data" -m immediate stop >/dev/null 2>&1; rm -rf "$DIR"; }
trap cleanup EXIT
"${BIN}initdb" -D "$DIR/data" -U postgres -A trust >/dev/null || { echo "initdb failed: is Postgres installed? Set PG_BIN."; exit 2; }
"${BIN}pg_ctl" -D "$DIR/data" -o "-p $PORT -k $DIR -c listen_addresses=''" -l "$DIR/log" -w start >/dev/null || { cat "$DIR/log"; exit 2; }
psql_() { "${BIN}psql" -h "$DIR" -p "$PORT" -U postgres "$@"; }
psql_ -X -q -c "create database t16" postgres
psql_ -X -q -v ON_ERROR_STOP=1 -d t16 -f scripts/verification-rules/stubs.sql >/dev/null || exit 2
for run in 1 2; do
  psql_ -X -q -v ON_ERROR_STOP=1 -d t16 -f "$MIGRATION" >/dev/null 2>"$DIR/err" || { echo "the migration failed on run $run:"; cat "$DIR/err"; exit 1; }
done
echo "the migration ran twice"

SUPER=00000000-0000-0000-0000-0000000000a1; ADMIN_A=00000000-0000-0000-0000-0000000000a2
REP_A=00000000-0000-0000-0000-0000000000a3; ADMIN_B=00000000-0000-0000-0000-0000000000a4
OFF_A=00000000-0000-0000-0000-0000000000a5; SUPER2=00000000-0000-0000-0000-0000000000a6
CA=00000000-0000-0000-0000-00000000c0a0; CB=00000000-0000-0000-0000-00000000c0b0
YEAR=$(date +%Y); NEXT_YEAR=$((YEAR + 1)); LAST_YEAR=$((YEAR - 1))
pass=0; fail=0
# as <role> <uid or ''> <sql>: the statement's output, committed. Role "postgres" is the SQL editor.
as() { psql_ -d t16 -X -q -t -A -v ON_ERROR_STOP=1 2>&1 <<SQL
begin;
select set_config('request.jwt.claim.sub', '$2', true) \g /dev/null
set local role $1;
$3;
commit;
SQL
}
# expect <label> <pattern> <role> <uid> <sql>
expect() { out=$(as "$3" "$4" "$5"); if echo "$out" | grep -q -E "$2"; then pass=$((pass+1)); echo "ok   $1"; else fail=$((fail+1)); echo "FAIL $1"; echo "     got: $out"; fi; }
ROW="(charity_id, basis, filing_year, program_expenses, total_expenses, source_url, next_due_on)"
OK990="insert into public.charity_verifications $ROW values ('$CA','form_990',$LAST_YEAR,950000,1000000,'https://example.org/filing', current_date + 365) returning meets_standard, round(program_ratio,4)"

echo "-- who writes"
expect "super admin adds a check, exactly 95% meets the standard" "^t\|0.9500$" authenticated $SUPER "$OK990"
expect "charity's admin cannot add" "row-level security" authenticated $ADMIN_A "$OK990"
expect "rep cannot add" "row-level security" authenticated $REP_A "$OK990"
expect "another charity's admin cannot add" "row-level security" authenticated $ADMIN_B "$OK990"
expect "signed-in person with no account row cannot add" "row-level security" authenticated "" "$OK990"
expect "signed-out visitor cannot add" "permission denied" anon "" "$OK990"
expect "super admin adds one for charity B" "^f\|" authenticated $SUPER "insert into public.charity_verifications $ROW values ('$CB','form_990',$LAST_YEAR,949999,1000000,'https://example.org/b', current_date + 365) returning meets_standard, program_ratio"

echo "-- the stamp"
expect "checked_by is the signed-in account, whatever was asked" "^$SUPER\|t$" authenticated $SUPER "insert into public.charity_verifications (charity_id, basis, filing_year, program_expenses, total_expenses, source_url, next_due_on, checked_by, created_at) values ('$CA','form_990',$LAST_YEAR,960000,1000000,'https://example.org/f', current_date + 365, '$ADMIN_A', '2001-01-01') returning checked_by, created_at > now() - interval '1 minute'"
expect "the ratio cannot be typed" "cannot insert a non-DEFAULT value into column \"program_ratio\"" authenticated $SUPER "insert into public.charity_verifications (charity_id, basis, filing_year, program_expenses, total_expenses, source_url, next_due_on, program_ratio) values ('$CA','form_990',$LAST_YEAR,1,100,'https://example.org/f', current_date + 365, 0.99)"
expect "meets_standard cannot be typed" "cannot insert a non-DEFAULT value into column \"meets_standard\"" authenticated $SUPER "insert into public.charity_verifications (charity_id, basis, filing_year, program_expenses, total_expenses, source_url, next_due_on, meets_standard) values ('$CA','form_990',$LAST_YEAR,1,100,'https://example.org/f', current_date + 365, true)"

echo "-- who reads"
expect "super admin reads every charity's" "^3$" authenticated $SUPER "select count(*) from public.charity_verifications"
expect "charity A's admin reads A's only" "^2\|1$" authenticated $ADMIN_A "select count(*), count(distinct charity_id) from public.charity_verifications"
expect "charity A's admin sees none of B's" "^0$" authenticated $ADMIN_A "select count(*) from public.charity_verifications where charity_id = '$CB'"
expect "charity A's rep reads A's" "^2$" authenticated $REP_A "select count(*) from public.charity_verifications"
expect "charity B's admin reads B's only" "^1$" authenticated $ADMIN_B "select count(*) from public.charity_verifications"
expect "a member who was turned off reads none" "^0$" authenticated $OFF_A "select count(*) from public.charity_verifications"
expect "signed-in person in no charity reads none" "^0$" authenticated "" "select count(*) from public.charity_verifications"
expect "signed-out visitor is refused" "permission denied" anon "" "select count(*) from public.charity_verifications"

echo "-- nobody edits or deletes through the app"
expect "super admin cannot update" "permission denied" authenticated $SUPER "update public.charity_verifications set note = 'x'"
expect "super admin cannot delete" "permission denied" authenticated $SUPER "delete from public.charity_verifications"
expect "charity's admin cannot update" "permission denied" authenticated $ADMIN_A "update public.charity_verifications set note = 'x'"
expect "charity's admin cannot delete" "permission denied" authenticated $ADMIN_A "delete from public.charity_verifications"
expect "signed-out visitor cannot update" "permission denied" anon "" "update public.charity_verifications set note = 'x'"
expect "the SQL editor cannot edit a row either" "a check is never edited" postgres "" "update public.charity_verifications set program_expenses = 1"
expect "the service role cannot edit a row" "permission denied|a check is never edited" service_role "" "update public.charity_verifications set note = 'x'"
expect "the SQL editor cannot blank who checked and change a figure" "a check is never edited" postgres "" "update public.charity_verifications set checked_by = null, total_expenses = total_expenses + 1"

echo "-- what the table refuses, as a super admin and as the SQL editor"
for who in "authenticated $SUPER" "postgres -"; do set -- $who; r=$1; u=$2; [ "$u" = "-" ] && u=""
V="insert into public.charity_verifications (charity_id, basis, filing_year, program_expenses, total_expenses, source_url, attested_on, checked_on, next_due_on) values ('$CA',"
expect "[$r] a total of zero" "charity_verifications_total_above_zero" $r "$u" "$V 'form_990',$LAST_YEAR,0,0,'https://example.org/f',null,current_date,current_date+365)"
expect "[$r] a negative total" "charity_verifications_(total_above_zero|program_within_total)" $r "$u" "$V 'form_990',$LAST_YEAR,-5,-1,'https://example.org/f',null,current_date,current_date+365)"
expect "[$r] program expenses above the total" "charity_verifications_program_within_total" $r "$u" "$V 'form_990',$LAST_YEAR,1000001,1000000,'https://example.org/f',null,current_date,current_date+365)"
expect "[$r] negative program expenses" "charity_verifications_program_within_total" $r "$u" "$V 'form_990',$LAST_YEAR,-1,1000000,'https://example.org/f',null,current_date,current_date+365)"
expect "[$r] cents" "invalid input syntax for type bigint" $r "$u" "$V 'form_990',$LAST_YEAR,'950000.50',1000000,'https://example.org/f',null,current_date,current_date+365)"
expect "[$r] an unknown basis" "charity_verifications_basis_(known|complete)" $r "$u" "$V 'hearsay',$LAST_YEAR,95,100,'https://example.org/f',null,current_date,current_date+365)"
expect "[$r] a 990 with no link" "charity_verifications_basis_complete" $r "$u" "$V 'form_990',$LAST_YEAR,95,100,null,null,current_date,current_date+365)"
expect "[$r] a 990 with an attestation day" "charity_verifications_basis_complete" $r "$u" "$V 'form_990',$LAST_YEAR,95,100,'https://example.org/f',current_date,current_date,current_date+365)"
expect "[$r] books with no attestation day" "charity_verifications_basis_complete" $r "$u" "$V 'books',$YEAR,95,100,null,null,current_date,current_date+365)"
expect "[$r] books attested after the check" "charity_verifications_basis_complete" $r "$u" "$V 'books',$YEAR,95,100,null,current_date,current_date-1,current_date+365)"
expect "[$r] an http link" "charity_verifications_link_shape" $r "$u" "$V 'form_990',$LAST_YEAR,95,100,'http://example.org/f',null,current_date,current_date+365)"
expect "[$r] a link with a space" "charity_verifications_link_shape" $r "$u" "$V 'form_990',$LAST_YEAR,95,100,'https://example.org/a b',null,current_date,current_date+365)"
expect "[$r] a filing year after the check" "charity_verifications_year_sane" $r "$u" "$V 'form_990',$NEXT_YEAR,95,100,'https://example.org/f',null,current_date,current_date+365)"
expect "[$r] a filing year of 1999" "charity_verifications_year_sane" $r "$u" "$V 'form_990',1999,95,100,'https://example.org/f',null,current_date,current_date+365)"
expect "[$r] a check dated next week" "cannot be dated in the future" $r "$u" "$V 'form_990',$LAST_YEAR,95,100,'https://example.org/f',null,current_date+7,current_date+372)"
expect "[$r] next check due the same day" "charity_verifications_next_due_after" $r "$u" "$V 'form_990',$LAST_YEAR,95,100,'https://example.org/f',null,current_date,current_date)"
expect "[$r] next check due in three years" "charity_verifications_next_due_after" $r "$u" "$V 'form_990',$LAST_YEAR,95,100,'https://example.org/f',null,current_date,current_date+1096)"
expect "[$r] no next check day" "null value in column \"next_due_on\"" $r "$u" "$V 'form_990',$LAST_YEAR,95,100,'https://example.org/f',null,current_date,null)"
expect "[$r] a charity that does not exist" "charity_verifications_charity_id_fkey|row-level security" $r "$u" "insert into public.charity_verifications $ROW values ('00000000-0000-0000-0000-00000000dead','form_990',$LAST_YEAR,95,100,'https://example.org/f',current_date+365)"
done

echo "-- the arithmetic"
expect "a dollar under 95% does not meet it" "^f\|0.949999" authenticated $SUPER "insert into public.charity_verifications $ROW values ('$CB','form_990',$LAST_YEAR,949999,1000000,'https://example.org/b', current_date + 365) returning meets_standard, round(program_ratio, 6)"
expect "19 of 20 dollars is exactly 95%" "^t$" authenticated $SUPER "insert into public.charity_verifications $ROW values ('$CB','form_990',$LAST_YEAR,19,20,'https://example.org/b', current_date + 365) returning meets_standard"
expect "the largest total allowed does not overflow" "^t$" authenticated $SUPER "insert into public.charity_verifications $ROW values ('$CB','form_990',$LAST_YEAR,1000000000000000,1000000000000000,'https://example.org/b', current_date + 365) returning meets_standard"
expect "nothing spent on programs is recorded, and fails" "^f\|0" authenticated $SUPER "insert into public.charity_verifications $ROW values ('$CB','form_990',$LAST_YEAR,0,500,'https://example.org/b', current_date + 365) returning meets_standard, program_ratio::int"
expect "books with an attestation, back-dated a month" "^books\|t$" authenticated $SUPER "insert into public.charity_verifications (charity_id, basis, filing_year, program_expenses, total_expenses, attested_on, checked_on, next_due_on) values ('$CB','books',$YEAR,97,100, current_date - 40, current_date - 30, current_date + 300) returning basis, meets_standard"
expect "the SQL editor may record a check with nobody named" "^\|t$" postgres "" "insert into public.charity_verifications $ROW values ('$CB','form_990',$LAST_YEAR,96,100,'https://example.org/b', current_date + 365) returning checked_by, meets_standard"

echo "-- deletions"
expect "deleting the account that checked keeps the rows and forgets who" "^0\|t$" postgres "" "delete from auth.users where id = '$SUPER'; select count(*) filter (where checked_by = '$SUPER'), count(*) >= 8 from public.charity_verifications"
expect "deleting a charity takes its checks with it" "^0$" postgres "" "delete from public.charities where id = '$CB'; select count(*) from public.charity_verifications where charity_id = '$CB'"
expect "charity A's checks are untouched" "^2$" postgres "" "select count(*) from public.charity_verifications where charity_id = '$CA'"
expect "the second super admin can still add" "^t$" authenticated $SUPER2 "insert into public.charity_verifications $ROW values ('$CA','form_990',$LAST_YEAR,99,100,'https://example.org/f', current_date + 365) returning checked_by = '$SUPER2'"
echo; echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
