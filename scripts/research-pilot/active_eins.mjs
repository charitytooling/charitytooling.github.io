// Writes the EINs of a charity's active sponsors that have a public filing in
// tier1.json, one per line, as the list tier2_fetch_sites.py and tier2_judge.py
// read. Each line carries a second tab-separated column because those scripts
// take the first column and do not trim a bare line.
//
// Reads customers and writes nothing to the database. The list says which
// sponsors are customers, so write it into out/ (git-ignored), never the repo.
//
// SECURITY: needs the project's service role key. NEVER COMMIT THE KEY. Pass
// it via env on the command line only. Prints counts, never names.
//
// Usage:
//   SUPABASE_URL=https://<project>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<key> \
//   node scripts/research-pilot/active_eins.mjs <charity uuid> <tier1.json> <out.tsv>

import { readFile, writeFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
// Node 20 lacks a global WebSocket; @supabase/realtime-js needs one at client
// construction (matches load-research-findings.mjs).
import ws from 'ws';

const [charity, tier1Path, outPath] = process.argv.slice(2);
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!charity || !tier1Path || !outPath || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node active_eins.mjs <charity uuid> <tier1.json> <out.tsv>');
  process.exit(1);
}

const tier1 = JSON.parse(await readFile(tier1Path, 'utf8'));
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
  realtime: { transport: ws },
});

const eins = new Set();
for (let from = 0; ; from += 1000) {
  const { data, error } = await supabase
    .from('customers')
    .select('ein')
    .eq('charity_id', charity)
    .is('archived_at', null)
    .not('ein', 'is', null)
    .order('id')
    .range(from, from + 999);
  if (error) {
    console.error(`Reading customers failed: ${error.message}`);
    process.exit(1);
  }
  for (const c of data) {
    const ein = String(c.ein).replace(/\D/g, '');
    if (tier1[ein]) eins.add(ein);
  }
  if (data.length < 1000) break;
}

const list = [...eins].sort();
await writeFile(outPath, list.map((e) => `${e}\tactive\n`).join(''));
console.log(`Active sponsors with a filing: ${list.length} | with a website on the filing: ${list.filter((e) => tier1[e].website).length}`);
