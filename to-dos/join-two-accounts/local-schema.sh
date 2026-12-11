#!/bin/zsh
# Card #19: a throwaway Postgres built from this repo's migrations, to try the card's
# catalogue query on. It never connects to the live database and holds no real row.
#
#   local-schema.sh build <empty folder outside the repo>   start a server there, replay the migrations
#   local-schema.sh query <that folder>                     run the query from the card, print the result
#   local-schema.sh trials <that folder>                    try deletes and moves on made-up rows, rolled back
#   local-schema.sh remove <that folder>                    stop the server and delete the folder
#
# Needs a Postgres server program on the Mac (15 was used). PG_BIN names its bin folder.
# The server listens on a socket inside the folder only, never on the network.
set -u
export LC_ALL=en_US.UTF-8   # without it Postgres will not start on macOS ("became multithreaded")
HERE=${0:A:h}; REPO=${HERE:h:h}
BIN=${PG_BIN:-/usr/local/opt/postgresql@15/bin}; PORT=${PG_PORT:-54519}
[ $# -eq 2 ] || { sed -n '2,12p' $0; exit 2; }
DIR=${2:A}
export PGHOST=$DIR/sock PGPORT=$PORT PGUSER=postgres PGDATABASE=rehearsal

case $1 in
build)
  [ -x $BIN/postgres ] || { echo "no Postgres server at $BIN: set PG_BIN"; exit 1; }
  [ -e $DIR/data ] && { echo "$DIR/data exists: remove it first"; exit 1; }
  mkdir -p $DIR/sock $DIR/migrations
  $BIN/initdb -D $DIR/data -U postgres -A trust -E UTF8 --locale=C > $DIR/initdb.log 2>&1 || { tail -5 $DIR/initdb.log; exit 1; }
  $BIN/pg_ctl -D $DIR/data -l $DIR/server.log -w -t 180 \
    -o "-p $PORT -k $DIR/sock -c listen_addresses='' -c fsync=off" start || { tail -20 $DIR/server.log; exit 1; }
  $BIN/psql -q -d postgres -c "create database rehearsal" || exit 1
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
remove)
  [ -d $DIR/data ] && $BIN/pg_ctl -D $DIR/data -m fast -w stop
  [ -f $DIR/data/PG_VERSION ] && rm -rf $DIR/data $DIR/sock $DIR/migrations $DIR/query.sql $DIR/initdb.log $DIR/server.log
  rmdir $DIR 2>/dev/null; echo "removed"
  ;;
*) sed -n '2,12p' $0; exit 2 ;;
esac
