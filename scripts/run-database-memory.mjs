// No connection string, listening socket, persistent data or native PostgreSQL server.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

function files(dir, suffix) {
  const list = readdirSync(dir).filter(f => f.endsWith(suffix)).sort();
  if (!list.length) throw new Error('No ' + suffix + ' files in ' + dir);
  return list.map(f => dir + '/' + f);
}

// PGlite connects at startup. Bootstrap the named database in memory so the
// SQL fixtures run with their original current_database() guards intact.
async function rehearsalOptions() {
  const bootstrap = await PGlite.create();
  try {
    await bootstrap.exec('CREATE DATABASE rehearsal');
    return { database: 'rehearsal', loadDataDir: await bootstrap.dumpDataDir('none') };
  } finally {
    await bootstrap.close();
  }
}

async function disposable(label, run, options = {}) {
  console.log('Running', label);
  const db = await PGlite.create({ ...options, extensions: { pg_trgm, pgcrypto } });
  try {
    await run(db);
    console.log('PASS', label);
  } finally {
    await db.close();
  }
}

// Preserve the shell suites' grep patterns and psql's unaligned text output.
// NUL separates multiline requests and replies. SQL errors can be expected.
async function reply(db, sql) {
  try {
    // Keep numeric (OID 1700) text such as 0.9500 intact.
    const results = await db.exec(sql, { rowMode: 'array', parsers: { 1700: value => value } });
    const text = v => v === true ? 't' : v === false ? 'f' : v ?? '';
    return '+' + results.flatMap(r => r.rows.map(row => row.map(text).join('|'))).join('\n');
  } catch (error) {
    if (!error.code) throw error;
    await db.exec('rollback');
    return '-' + error.message;
  }
}

async function shellSuite(db, path) {
  // A new standalone suite might start a native server even with --pglite.
  if (!readFileSync(path, 'utf8').includes('source scripts/database-fixture.sh')) {
    throw new Error(path + ' needs the shared database fixture for in-memory runs');
  }
  const child = spawn('bash', [path, '--pglite'], {
    env: { PATH: process.env.PATH, LC_ALL: 'en_US.UTF-8' },
    stdio: ['pipe', 'inherit', 'inherit', 'pipe'],
  });
  const done = once(child, 'close');
  let pending = '';
  try {
    for await (const chunk of child.stdio[3].setEncoding('utf8')) {
      const requests = (pending + chunk).split('\0');
      pending = requests.pop();
      for (const sql of requests) child.stdin.write(await reply(db, sql) + '\0');
    }
  } finally {
    child.stdin.end();
  }
  const [status] = await done;
  if (status !== 0 || pending) throw new Error('Failed ' + path);
}

async function rehearse(db) {
  const migrations = files('supabase/migrations', '.sql');
  const checks = files('scripts', '-check.sql');
  const stubs = 'to-dos/join-two-accounts/supabase-stand-ins.sql';
  for (const path of [stubs, ...migrations, ...checks]) {
    let sql = readFileSync(path, 'utf8');
    if (checks.includes(path)) {
      // db.exec already stops on the first error. Only psql knows this directive.
      sql = sql.replace(/^\\set ON_ERROR_STOP on$/m, '');
    } else {
      // Same two extension stand-ins as the native local-schema.sh rehearsal.
      sql = sql.replace(/^create extension if not exists (pg_cron|pg_net);$/gm, '');
    }
    try {
      await db.exec(sql);
    } catch (error) {
      throw new Error(path + ': ' + error.message + ' ' + (error.where ?? ''));
    }
    if (checks.includes(path)) console.log('PASS', path);
  }
  console.log(migrations.length, 'migrations and', checks.length, 'SQL suites passed.');
}

for (const path of files('scripts', '-check.sh')) {
  await disposable(path, db => shellSuite(db, path));
}
await disposable('full migration history', rehearse, await rehearsalOptions());
