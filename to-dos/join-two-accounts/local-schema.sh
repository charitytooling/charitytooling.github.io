#!/bin/zsh
# Card #19: a throwaway Postgres built from this repo's migrations, to try the card's
# catalogue query on. It never connects to the live database and holds no real row.
#
#   local-schema.sh build <empty folder outside the repo>   start a server there, replay the migrations
#   local-schema.sh query <that folder>                     run the query from the card, print the result
#   local-schema.sh trials <that folder>                    try deletes and moves on made-up rows, rolled back
#   local-schema.sh remove <that folder>                    stop the server and delete the folder
#   local-schema.sh load <empty folder> <dump folder>       start a server there and load a schema dump instead of
#                                                           the migrations: roles.sql and schema.sql, and
#                                                           supabase-own.sql if it is there. The dump folder is
#                                                           outside the repo. Then `query` and `remove` as above.
#
# Needs a Postgres server program on the Mac (15 was used). PG_BIN names its bin folder.
# The server listens on a socket inside the folder only, never on the network.
set -u
export LC_ALL=en_US.UTF-8   # without it Postgres will not start on macOS ("became multithreaded")
HERE=${0:A:h}; REPO=${HERE:h:h}
BIN=${PG_BIN:-/usr/local/opt/postgresql@15/bin}; PORT=${PG_PORT:-54519}
[ $# -eq 2 ] || { [ $# -eq 3 ] && [ $1 = load ]; } || { sed -n '2,16p' $0; exit 2; }
DIR=${2:A}
export PGHOST=$DIR/sock PGPORT=$PORT PGUSER=postgres PGDATABASE=rehearsal

start_empty() {
  [ -x $BIN/postgres ] || { echo "no Postgres server at $BIN: set PG_BIN"; exit 1; }
  [ -e $DIR/data ] && { echo "$DIR/data exists: remove it first"; exit 1; }
  mkdir -p $DIR/sock $DIR/migrations
  $BIN/initdb -D $DIR/data -U postgres -A trust -E UTF8 --locale=C > $DIR/initdb.log 2>&1 || { tail -5 $DIR/initdb.log; exit 1; }
  $BIN/pg_ctl -D $DIR/data -l $DIR/server.log -w -t 180 \
    -o "-p $PORT -k $DIR/sock -c listen_addresses='' -c fsync=off" start || { tail -20 $DIR/server.log; exit 1; }
  $BIN/psql -q -d postgres -c "create database rehearsal" || exit 1
}

case $1 in
build)
  start_empty
  $BIN/psql -q -v ON_ERROR_STOP=1 -f $HERE/supabase-stand-ins.sql || exit 1
  for f in $REPO/supabase/migrations/*.sql; do
    b=${f:t}
    # pg_cron and pg_net are not in a plain Postgres. Their schemas are stand-ins, so the two lines are skipped.
    sed -E 's/^(create extension if not exists (pg_cron|pg_net);)/-- stand-in: \1/' $f > $DIR/migrations/$b
    out=$($BIN/psql -q -v ON_ERROR_STOP=1 -f $DIR/migrations/$b 2>&1) || { echo "FAILED $b"; echo "$out" | grep -v NOTICE | tail -15; exit 1; }
    echo "ok $b"
  done
  ;;
query)
  # The query is kept in one place, the card. This takes the first sql block out of it.
  awk '/^```sql/{f=1;next} /^```/{if(f)exit} f' $REPO/to-dos/join-two-accounts.md > $DIR/query.sql
  $BIN/psql -v ON_ERROR_STOP=1 -A -F ' | ' -f $DIR/query.sql
  ;;
trials)
  $BIN/psql -q -f $HERE/trials.sql 2>&1 | grep -v '^$' | sed -E 's/^psql:.*trials\.sql:[0-9]+: //'
  ;;
load)
  # A schema dump of another database, with no row in it. Nothing here connects anywhere but the socket in $DIR.
  FROM=${3:A}
  [ -f $FROM/schema.sql ] || { echo "no schema.sql in $FROM"; exit 1; }
  start_empty
  : > $DIR/load.log
  # Roles first, then Supabase's own auth and storage tables if they were dumped, then this card's stand-ins
  # for whatever is still missing, then every app's schema. An "already exists" from a stand-in is expected.
  for f in roles.sql supabase-own.sql; do
    [ -f $FROM/$f ] && { echo "== $f" >> $DIR/load.log; $BIN/psql -q -f $FROM/$f >> $DIR/load.log 2>&1; }
  done
  echo "== supabase-stand-ins.sql" >> $DIR/load.log; $BIN/psql -q -f $HERE/supabase-stand-ins.sql >> $DIR/load.log 2>&1
  echo "== schema.sql" > $DIR/load-last.log; $BIN/psql -q -f $FROM/schema.sql >> $DIR/load-last.log 2>&1
  # Supabase's own tables once more: a rule on a file table can call an app's function, which only now exists.
  [ -f $FROM/supabase-own.sql ] && { echo "== supabase-own.sql, again" >> $DIR/load-last.log; $BIN/psql -q -f $FROM/supabase-own.sql >> $DIR/load-last.log 2>&1; }
  grep -m1 'Dumped from database version' $FROM/schema.sql
  echo "tables in public: $($BIN/psql -Atc "select count(*) from pg_tables where schemaname = 'public'")"
  # What did not load, apart from a thing that was already there. load.log holds the first passes.
  grep -E 'ERROR|FATAL' $DIR/load-last.log | grep -vE 'already exists|multiple primary keys' | sed -E 's/^psql:[^ ]* //' | sort | uniq -c | sort -rn > $DIR/load-errors.txt
  echo "errors that are not \"already exists\": $(awk '{n+=$1} END{print n+0}' $DIR/load-errors.txt), listed in $DIR/load-errors.txt"
  ;;
remove)
  [ -d $DIR/data ] && $BIN/pg_ctl -D $DIR/data -m fast -w stop
  [ -f $DIR/data/PG_VERSION ] && rm -rf $DIR/data $DIR/sock $DIR/migrations $DIR/query.sql $DIR/initdb.log $DIR/server.log $DIR/load.log $DIR/load-last.log $DIR/load-errors.txt
  rmdir $DIR 2>/dev/null; echo "removed"
  ;;
*) sed -n '2,16p' $0; exit 2 ;;
esac
