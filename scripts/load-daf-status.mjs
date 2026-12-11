// Fills the two status columns of public.daf_history: operating_status and
// vetted_status. They say whether a DAF sponsor is thought to have closed and
// whether it was confirmed as a DAF sponsor, and the DAF Metrics page shows
// them as badges, a filter and a line in the sponsor's window
// (src/lib/sponsorFlags.ts). The first data load (scripts/load-bmf.mjs) left
// both columns empty, because the file it reads does not carry them.
//
// The statuses are in the data that daftooling's public DAF Metrics page
// ships inside itself. This script reads that page (a saved copy, or the
// address), checks every row, and then does one of three things:
//
//   node scripts/load-daf-status.mjs --from <file or https address>
//       A dry run, and the default. Reads, checks and counts. Writes nothing
//       anywhere.
//
//   node scripts/load-daf-status.mjs --from <...> --sql <out.sql>
//       Also writes a SQL file to paste whole into the Supabase SQL editor,
//       and its undo beside it (<out>.undo.sql). Still touches no database.
//
//   SUPABASE_URL=https://<project>.supabase.co \
//   SUPABASE_SERVICE_ROLE_KEY=<key> \
//   node scripts/load-daf-status.mjs --from <...> --write
//       Writes to the database itself, then reads it back. `--undo` in place
//       of `--write` empties the two columns again.
//
// WHAT A WRITE CHANGES, by either road: operating_status and vetted_status on
// rows of public.daf_history that already exist, matched by EIN. No row is
// added or removed, and no other column or table is touched. The table is
// reference data shared by every charity (and read by any signed-in member),
// so a write is a change to the live site for everyone: it wants the owner's
// own word at the time, like any other write outside a sandbox charity.
//
// Both roads refuse to run over statuses that are already there, so the undo
// (which empties the two columns) puts back exactly what was there before:
// nothing. `--overwrite` lifts that on the key road for a later refresh.
//
// SECURITY: the key road needs the project's service role key. NEVER COMMIT
// THE KEY. Pass it in the environment on the command line only.
//
// Default --from is `../daftooling.github.io/metrics/index.html`, beside this
// repo, matching load-bmf.mjs.

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const DEFAULT_FROM = path.resolve(repoRoot, '..', 'daftooling.github.io', 'metrics', 'index.html');

// -----------------------------------------------------------------------------
// Reading the source
// -----------------------------------------------------------------------------

// The page holds its rows as `const DATA = {...};`. Finds that object and
// returns it parsed. A file that is the object itself (JSON) is taken as is.
export function extractData(text) {
  const trimmed = text.trimStart();
  if (trimmed.startsWith('{')) return JSON.parse(trimmed);
  const mark = text.match(/\b(?:const|let|var)\s+DATA\s*=\s*/);
  if (!mark) throw new Error('No `const DATA = {...}` in the source: is this the DAF Metrics page?');
  const start = mark.index + mark[0].length;
  if (text[start] !== '{') throw new Error('`DATA` is not an object in the source.');
  // Walk to the brace that closes it, stepping over strings.
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (c === '\\') i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return JSON.parse(text.slice(start, i + 1));
  }
  throw new Error('`DATA` never closes in the source: the file is cut short.');
}

// A status is a short line of plain words. Anything else stops the load: it
// would mean the source is not what this script was written against.
const STATUS_OK = /^[A-Za-z0-9 ,()'./&-]{1,80}$/;

// From the page's data to one status per sponsor, with every row checked.
// Throws on anything unexpected rather than loading part of a file.
export function readStatuses(data) {
  const header = data?.header;
  const rows = data?.rows;
  if (!Array.isArray(header) || !Array.isArray(rows)) throw new Error('The data has no header and rows.');
  const col = (name) => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`The data has no "${name}" column.`);
    return i;
  };
  const iEin = col('ein');
  const iYear = col('fiscal_year_end');
  const iOp = col('operating_status');
  const iVet = col('vetted_status');

  const status = (v, what, at) => {
    if (v == null || (typeof v === 'string' && v.trim() === '')) return null;
    if (typeof v !== 'string' || !STATUS_OK.test(v.trim())) {
      throw new Error(`Row ${at}: ${what} is not a short line of plain words: ${JSON.stringify(v)}`);
    }
    return v.trim();
  };

  const bySponsor = new Map();
  const seen = new Set();
  rows.forEach((r, n) => {
    const at = n + 1;
    const ein = r[iEin];
    const year = r[iYear];
    if (typeof ein !== 'string' || !/^\d{9}$/.test(ein)) throw new Error(`Row ${at}: EIN is not nine digits.`);
    if (!Number.isInteger(year) || year < 1990 || year > 2100) throw new Error(`Row ${at}: year is not a year.`);
    const key = `${ein}/${year}`;
    if (seen.has(key)) throw new Error(`Row ${at}: ${key} is in the data twice.`);
    seen.add(key);
    const operating = status(r[iOp], 'operating_status', at);
    const vetted = status(r[iVet], 'vetted_status', at);
    const had = bySponsor.get(ein);
    if (!had) bySponsor.set(ein, { ein, operating, vetted, years: 1 });
    else {
      // One status per sponsor is what gets written. True of the data on
      // 2026-12-11; if a sponsor's status ever differs by year, stop.
      if (had.operating !== operating || had.vetted !== vetted) {
        throw new Error(
          `Row ${at}: sponsor ${ein} has a different status in different years. ` +
            'This loader writes one status per sponsor and needs changing before it can load that.',
        );
      }
      had.years++;
    }
  });
  const sponsors = [...bySponsor.values()].sort((a, b) => (a.ein < b.ein ? -1 : 1));
  return { sponsors, sponsorYears: rows.length };
}

// Sponsors and sponsor-years under each pair of statuses, most common first.
export function tally(sponsors) {
  const groups = new Map();
  for (const s of sponsors) {
    const key = JSON.stringify([s.operating, s.vetted]);
    const g = groups.get(key) ?? { operating: s.operating, vetted: s.vetted, sponsors: 0, sponsorYears: 0, eins: [] };
    g.sponsors++;
    g.sponsorYears += s.years;
    g.eins.push(s.ein);
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => b.sponsorYears - a.sponsorYears);
}

// -----------------------------------------------------------------------------
// The SQL road
// -----------------------------------------------------------------------------

const lit = (v) => (v == null ? 'null' : `'${v.replace(/'/g, "''")}'`);

export function buildSql({ sponsors, sponsorYears }, { source, madeAt, undoName }) {
  const operating = [...new Set(sponsors.map((s) => s.operating))];
  const vetted = [...new Set(sponsors.map((s) => s.vetted))];
  const groups = tally(sponsors);
  const lines = [
    '-- DAF sponsor statuses for public.daf_history: operating_status and vetted_status.',
    `-- Made by scripts/load-daf-status.mjs on ${madeAt} from ${source}.`,
    `-- ${sponsors.length.toLocaleString('en-US')} sponsors, ${sponsorYears.toLocaleString('en-US')} sponsor-years in the source.`,
    '--',
    '-- Writes: those two columns, on rows that already exist, matched by EIN.',
    '-- No row is added or removed. No other column or table is touched.',
    '-- This is a write on live reference data that every charity reads: it wants',
    "-- the owner's own word at the time. It is not a migration.",
    '--',
    '-- Paste the whole file into the SQL editor and run it once. It stops, having',
    '-- changed nothing, if the two columns already hold anything. It ends by',
    '-- reading back what is there. If the database holds the same sponsor-years',
    '-- as the source, the read-back is:',
    ...groups.map(
      (g) =>
        `--   ${g.sponsorYears.toLocaleString('en-US').padStart(6)} sponsor-years, ${g.sponsors
          .toLocaleString('en-US')
          .padStart(5)} sponsors: ${g.operating ?? '(none)'} / ${g.vetted ?? '(none)'}`,
    ),
    '-- A line with both statuses empty is sponsor-years the source does not have.',
    `-- To undo: ${undoName}`,
    '',
    '-- No begin or commit: the editor runs a pasted file as one transaction, so',
    '-- either all of it lands or none of it does.',
    '',
    'do $$',
    'begin',
    '  if exists (select 1 from public.daf_history',
    '              where operating_status is not null or vetted_status is not null) then',
    "    raise exception 'daf_history already holds statuses. Nothing was changed. Read them before loading over them.';",
    '  end if;',
    'end $$;',
    '',
    'create temporary table daf_status_load (',
    '  ein text primary key,',
    '  o   smallint not null,',
    '  v   smallint not null',
    ') on commit drop;',
    '',
    'insert into daf_status_load (ein, o, v) values',
    sponsors
      .map((s) => `('${s.ein}',${operating.indexOf(s.operating) + 1},${vetted.indexOf(s.vetted) + 1})`)
      .join(',\n') + ';',
    '',
    'update public.daf_history h',
    `   set operating_status = (array[${operating.map(lit).join(', ')}]::text[])[s.o],`,
    `       vetted_status    = (array[${vetted.map(lit).join(', ')}]::text[])[s.v]`,
    '  from daf_status_load s',
    ' where h.ein = s.ein;',
    '',
    READ_BACK_SQL,
    '',
  ];
  return lines.join('\n');
}

export const READ_BACK_SQL = [
  'select operating_status, vetted_status,',
  '       count(*) as sponsor_years, count(distinct ein) as sponsors',
  '  from public.daf_history',
  ' group by 1, 2',
  ' order by 3 desc;',
].join('\n');

export function buildUndoSql({ madeAt }) {
  return [
    '-- Undo for the DAF sponsor status load: empties operating_status and',
    '-- vetted_status on public.daf_history, which is how they stood before it.',
    `-- Made by scripts/load-daf-status.mjs on ${madeAt}. A write on live reference`,
    "-- data, like the load: it wants the owner's own word at the time.",
    '',
    'update public.daf_history',
    '   set operating_status = null, vetted_status = null',
    ' where operating_status is not null or vetted_status is not null;',
    '',
    'select count(*) filter (where operating_status is not null or vetted_status is not null) as still_set,',
    '       count(*) as sponsor_years',
    '  from public.daf_history;',
    '',
  ].join('\n');
}

// -----------------------------------------------------------------------------
// The key road
// -----------------------------------------------------------------------------

async function connect() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the command line for --write or --undo.');
  }
  const { createClient } = await import('@supabase/supabase-js');
  // Node 20 lacks a global WebSocket, which the client wants at construction.
  const { default: ws } = await import('ws');
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: { transport: ws },
  });
}

async function readLive(supabase) {
  const all = [];
  const PAGE = 1000;
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('daf_history')
      .select('ein, year, operating_status, vetted_status')
      .order('ein', { ascending: true })
      .order('year', { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`Reading daf_history: ${error.message}`);
    all.push(...(data ?? []));
    if ((data ?? []).length < PAGE) break;
  }
  return all;
}

function printLive(rows) {
  const groups = new Map();
  for (const r of rows) {
    const key = JSON.stringify([r.operating_status, r.vetted_status]);
    const g = groups.get(key) ?? { o: r.operating_status, v: r.vetted_status, n: 0, eins: new Set() };
    g.n++;
    g.eins.add(r.ein);
    groups.set(key, g);
  }
  for (const g of [...groups.values()].sort((a, b) => b.n - a.n)) {
    console.log(
      `  ${String(g.n).padStart(6)} sponsor-years, ${String(g.eins.size).padStart(5)} sponsors: ${g.o ?? '(none)'} / ${g.v ?? '(none)'}`,
    );
  }
}

const hasStatus = (r) => r.operating_status != null || r.vetted_status != null;

async function write(parsed, { overwrite }) {
  const supabase = await connect();
  const before = await readLive(supabase);
  const set = before.filter(hasStatus).length;
  console.log(`daf_history now: ${before.length} sponsor-years, ${set} with a status.`);
  if (set > 0 && !overwrite) {
    throw new Error('The two columns already hold statuses. Nothing was changed. Pass --overwrite to load over them.');
  }
  const CHUNK = 200;
  let touched = 0;
  for (const g of tally(parsed.sponsors)) {
    for (let i = 0; i < g.eins.length; i += CHUNK) {
      const { error, count } = await supabase
        .from('daf_history')
        .update({ operating_status: g.operating, vetted_status: g.vetted }, { count: 'exact' })
        .in('ein', g.eins.slice(i, i + CHUNK));
      if (error) throw new Error(`Writing statuses: ${error.message}. Some rows may be written: run --undo, or read back.`);
      touched += count ?? 0;
    }
  }
  console.log(`Wrote a status on ${touched} sponsor-years. Read back:`);
  printLive(await readLive(supabase));
}

async function undo() {
  const supabase = await connect();
  const before = await readLive(supabase);
  console.log(`daf_history now: ${before.length} sponsor-years, ${before.filter(hasStatus).length} with a status.`);
  const { error, count } = await supabase
    .from('daf_history')
    .update({ operating_status: null, vetted_status: null }, { count: 'exact' })
    .or('operating_status.not.is.null,vetted_status.not.is.null');
  if (error) throw new Error(`Emptying statuses: ${error.message}`);
  console.log(`Emptied the two columns on ${count ?? 0} sponsor-years. Read back:`);
  printLive(await readLive(supabase));
}

// -----------------------------------------------------------------------------
// Run
// -----------------------------------------------------------------------------

async function main() {
  const args = process.argv.slice(2);
  const flag = (name) => args.includes(name);
  const value = (name) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const from = value('--from') ?? DEFAULT_FROM;
  const sqlOut = value('--sql');
  const modes = ['--write', '--undo'].filter(flag);
  if (modes.length > 1 || (modes.length && sqlOut)) {
    throw new Error('Pick one of --sql <file>, --write or --undo.');
  }

  if (flag('--undo')) return undo();

  const isUrl = /^https?:\/\//i.test(from);
  console.log(`Reading ${from}`);
  const text = isUrl
    ? await (async () => {
        const res = await fetch(from);
        if (!res.ok) throw new Error(`${from} answered ${res.status}`);
        return res.text();
      })()
    : await readFile(path.resolve(from), 'utf8');

  const parsed = readStatuses(extractData(text));
  console.log(`${parsed.sponsors.length} sponsors, ${parsed.sponsorYears} sponsor-years, every row checked.`);
  for (const g of tally(parsed.sponsors)) {
    console.log(
      `  ${String(g.sponsorYears).padStart(6)} sponsor-years, ${String(g.sponsors).padStart(5)} sponsors: ${g.operating ?? '(none)'} / ${g.vetted ?? '(none)'}`,
    );
  }

  if (sqlOut) {
    const out = path.resolve(sqlOut);
    const undoOut = out.replace(/\.sql$/i, '') + '.undo.sql';
    const madeAt = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
    const sql = buildSql(parsed, { source: isUrl ? from : path.basename(from), madeAt, undoName: path.basename(undoOut) });
    await writeFile(out, sql);
    await writeFile(undoOut, buildUndoSql({ madeAt }));
    console.log(`\nWrote ${out} (${(sql.length / 1024).toFixed(0)} KB) and ${undoOut}.`);
    console.log('Nothing was written to any database.');
    return;
  }

  if (flag('--write')) return write(parsed, { overwrite: flag('--overwrite') });

  console.log('\nDry run: nothing was written anywhere. Add --sql <file> for a SQL file, or --write to load.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((e) => {
    console.error(e.message ?? e);
    process.exit(1);
  });
}
