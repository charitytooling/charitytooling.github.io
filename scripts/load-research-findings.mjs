// Loads research backfill output into public.research_findings, where it
// waits for a rep to accept, edit or reject each suggestion in the app's
// "Suggested" panel. It never writes to customers or customer_contacts.
//
// Inputs are the files the pilot scripts in scripts/research-pilot/ produce:
//   --tier1 <tier1.json>    public Form 990 facts (website, filing phone,
//                           officers) keyed by EIN
//   --pages <dir>           one <ein>.json per sponsor site read, with the
//                           website's main phone picked by front_door()
//   --tier2 <file.jsonl>    Claude's reading of the sponsor's own site
//                           (people, and a fit suggestion). Repeatable.
//   --tier3 <file.jsonl>    verified web-search results. Repeatable.
//
// What it proposes, per active customer matched by EIN:
//   website        only when the record has none
//   filing_phone   only when the record has none
//   website_phone  only when the record has none
//   contact        up to two people not already on the record; web search
//                  first, then the sponsor's site, then the Form 990 officer.
//                  A person an earlier load already proposed is held back,
//                  whatever the spelling or the capitals, and counted.
//   fit            only with --with-fit, and only when no rep has judged the
//                  sponsor yet (customers.fit is empty)
//
// Safe to run twice: a (customer, field, value) that was already proposed,
// including one a rep rejected, is skipped by the table's unique key.
//
// A site reading can take a person or its fit reason from the filing instead
// of a page; it then cites "form 990" in place of a link. Those are loaded as
// coming from the public Form 990, with the filing's page as the source.
//
// SECURITY: needs the project's service role key. NEVER COMMIT THE KEY. Pass
// it via env on the command line only. Prints counts, never names.
//
// Usage:
//   SUPABASE_URL=https://<project>.supabase.co \
//   SUPABASE_SERVICE_ROLE_KEY=<key> \
//   node scripts/load-research-findings.mjs --charity <charity uuid> \
//     --tier1 scripts/research-pilot/out/tier1.json \
//     --pages <pages_dir> --tier2 <tier2.jsonl> --tier3 <tier3.jsonl> \
//     [--label "pilot A"] [--limit 30] [--with-fit] [--dry-run]
//
// --dry-run with the env set reads customers and prints what would be
// inserted, writing nothing. --dry-run without the env skips the database and
// counts what the files could propose for records with every field empty.

import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
// Node 20 lacks a global WebSocket; @supabase/realtime-js needs one at client
// construction (matches load-bmf.mjs).
import ws from 'ws';

// -----------------------------------------------------------------------------
// CLI / env
// -----------------------------------------------------------------------------

const argv = process.argv.slice(2);
const flags = { tier2: [], tier3: [] };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--dry-run') flags.dryRun = true;
  else if (a === '--with-fit') flags.withFit = true;
  else if (a === '--tier2' || a === '--tier3') flags[a.slice(2)].push(argv[++i]);
  else if (['--charity', '--tier1', '--pages', '--label', '--limit'].includes(a)) flags[a.slice(2)] = argv[++i];
  else {
    console.error(`Unknown argument: ${a}`);
    process.exit(1);
  }
}

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const HAVE_DB = !!(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);
const DRY_RUN = !!flags.dryRun;
const LIMIT = flags.limit ? Number(flags.limit) : Infinity;

if (!flags.tier1) {
  console.error('Missing --tier1 <tier1.json>.');
  process.exit(1);
}
if (!DRY_RUN && !HAVE_DB) {
  console.error('Missing required env. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, or pass --dry-run.');
  process.exit(1);
}
if (HAVE_DB && !flags.charity) {
  console.error('Missing --charity <uuid>: findings are loaded for one charity at a time.');
  process.exit(1);
}

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

const digits = (v) => String(v ?? '').replace(/\D/g, '');
const strOrNull = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const CONFIDENCE = new Set(['high', 'medium', 'low']);

// "6145550100" -> "(614) 555-0100". Anything that is not a 10 digit US
// number is left out instead of guessed at.
function formatPhone(v) {
  const d = digits(v).replace(/^1(?=\d{10}$)/, '');
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : null;
}

// Form 990 text is often ALL CAPS. Only fully upper-case strings are
// re-cased, so a name typed with care is left as it is.
function titleCase(v) {
  const s = strOrNull(v);
  if (!s || s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|[\s\-'.])([a-z])/g, (_, a, b) => a + b.toUpperCase());
}

// A job title from a filing: "VP OF DONOR SERVICES" reads better as "VP of
// Donor Services". Only fully upper-case titles are touched.
const TITLE_ACRONYMS = /\b(ceo|cfo|coo|cio|cto|cdo|vp|evp|svp|avp)\b/gi;
const TITLE_SMALL = /(?<=\S\s)(Of|And|For|The|To|In|At)(?=\s)/g;
function titleCaseTitle(v) {
  const s = strOrNull(v);
  if (!s || s !== s.toUpperCase()) return s;
  return s
    .toLowerCase()
    .replace(/(^|[\s\-/&(.])([a-z])/g, (_, a, b) => a + b.toUpperCase())
    .replace(TITLE_SMALL, (m) => m.toLowerCase())
    .replace(TITLE_ACRONYMS, (m) => m.toUpperCase());
}

const isLink = (v) => /^https?:\/\//i.test(strOrNull(v) ?? '');

function domainOf(v) {
  const s = strOrNull(v);
  if (!s) return null;
  return s.replace(/^https?:\/\//i, '').split('/')[0].toLowerCase().replace(/^www\./, '') || null;
}

const nameKey = (v) => String(v ?? '').split(',')[0].toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();

async function readJsonl(file) {
  const text = await readFile(file, 'utf8');
  const fetchedAt = (await stat(file)).mtime.toISOString();
  return text.split('\n').filter((l) => l.trim()).map((l) => ({ ...JSON.parse(l), _fetched_at: fetchedAt }));
}

// -----------------------------------------------------------------------------
// Read the research output
// -----------------------------------------------------------------------------

const tier1 = JSON.parse(await readFile(flags.tier1, 'utf8'));

const sitePhones = new Map();
if (flags.pages) {
  for (const f of await readdir(flags.pages)) {
    if (!f.endsWith('.json')) continue;
    const full = path.join(flags.pages, f);
    const rec = JSON.parse(await readFile(full, 'utf8'));
    if (rec.website_phone?.phone) {
      sitePhones.set(digits(rec.ein), {
        ...rec.website_phone,
        pages_read: rec.pages?.length ?? 0,
        fetched_at: (await stat(full)).mtime.toISOString(),
      });
    }
  }
}

const tier2 = new Map();
for (const f of flags.tier2) for (const r of await readJsonl(f)) tier2.set(digits(r.ein), r);
const tier3 = new Map();
for (const f of flags.tier3) for (const r of await readJsonl(f)) tier3.set(digits(r.ein), r);

console.log(
  `Read: ${Object.keys(tier1).length} filings, ${sitePhones.size} website phones, ` +
    `${tier2.size} site readings, ${tier3.size} web-search results`,
);

// -----------------------------------------------------------------------------
// Build findings for one customer
// -----------------------------------------------------------------------------

// People for one sponsor, best source first, without repeats.
function people(ein) {
  const out = [];
  const t3 = tier3.get(ein);
  for (const p of t3?.contacts ?? []) {
    // verify_tier3.py marks a person whose name is not on the cited page.
    if (!strOrNull(p.name) || p.verified === false) continue;
    out.push({
      value: {
        name: p.name.trim(),
        title: strOrNull(p.title),
        email: p.email_unverified ? null : strOrNull(p.email),
        // A general number belongs on the sponsor, not on a person.
        phone: p.phone_unverified || !p.phone_is_direct ? null : formatPhone(p.phone),
        role: strOrNull(p.role),
        background: strOrNull(p.background),
      },
      source_kind: 'web_search',
      source_url: strOrNull(p.source_url),
      // verified is null when our reader could not open the cited page.
      confidence: p.verified !== true ? 'low' : CONFIDENCE.has(p.confidence) ? p.confidence : 'medium',
      fetched_at: t3._fetched_at,
      model: null,
    });
  }
  const t1 = tier1[ein];
  const t2 = tier2.get(ein);
  if (t2?.result?.site_matches_sponsor) {
    for (const p of t2.result.contacts ?? []) {
      if (!strOrNull(p.name)) continue;
      // The reading names where it found each person: a page on the site, or
      // "form 990" for someone it took from the filing facts in its prompt.
      const onSite = isLink(p.source_url);
      out.push({
        value: {
          name: titleCase(p.name),
          title: titleCaseTitle(p.title),
          email: strOrNull(p.email),
          phone: formatPhone(p.phone),
          role: strOrNull(p.role),
          background: null,
        },
        source_kind: onSite ? 'website' : 'filing',
        source_url: onSite ? p.source_url.trim() : t1?.source_page ?? null,
        evidence: onSite || !t1 ? null : `Listed on the Form 990 for the tax period ending ${t1.tax_period_end}.`,
        confidence: CONFIDENCE.has(p.confidence) ? p.confidence : 'medium',
        fetched_at: t2._fetched_at,
        model: strOrNull(t2.model),
      });
    }
  }
  const officer = (t1?.contact_candidates ?? []).find((p) => p.role === 'donor' || p.role === 'chief');
  if (officer?.name) {
    out.push({
      value: { name: titleCase(officer.name), title: titleCaseTitle(officer.title), email: null, phone: null, role: officer.role, background: null },
      source_kind: 'filing',
      source_url: t1.source_page,
      evidence: `Listed on the Form 990 for the tax period ending ${t1.tax_period_end}.`,
      confidence: 'medium',
      fetched_at: null,
      model: null,
    });
  }
  const seen = new Set();
  return out.filter((p) => {
    const k = nameKey(p.value.name);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// Fit suggestions held back because a rep has already judged the sponsor.
let fitAlreadyJudged = 0;

// People an earlier load already proposed, by customer id, as name keys. The
// table's unique key only catches the same value letter for letter, and the
// same person can come back from another source with other capitals or
// another title. Filled from the database before findings are built.
const proposedPeople = new Map();
let peopleAlreadyProposed = 0;

// `c` is a customer row, or a stand-in with every field empty.
function findingsFor(c) {
  const ein = digits(c.ein);
  const t1 = tier1[ein];
  const out = [];
  const add = (field, proposed_value, rest) => out.push({ customer_id: c.id, field, proposed_value, ...rest });
  const filing = t1 && {
    source_kind: 'filing',
    source_url: t1.source_page,
    evidence: `Stated on the Form 990 for the tax period ending ${t1.tax_period_end}.`,
    confidence: 'high',
    fetched_at: null,
    model: null,
  };

  if (!strOrNull(c.website)) {
    const t3 = tier3.get(ein);
    const found = strOrNull(t3?.website);
    if (found && /^https?:\/\//.test(t3.website_source ?? '') && domainOf(found) !== t1?.domain) {
      // Web search found a site the filing does not state (or states wrongly).
      add('website', { value: found }, {
        source_kind: 'web_search', source_url: t3.website_source, evidence: null,
        confidence: 'medium', fetched_at: t3._fetched_at, model: null,
      });
    } else if (t1?.website) {
      add('website', { value: t1.website }, filing);
    }
  }

  const filingPhone = formatPhone(t1?.filing_phone);
  if (!strOrNull(c.filing_phone) && filingPhone) add('filing_phone', { value: filingPhone }, filing);

  const site = sitePhones.get(ein);
  const sitePhone = formatPhone(site?.phone);
  if (!strOrNull(c.website_phone) && sitePhone) {
    add('website_phone', { value: sitePhone }, {
      source_kind: 'website',
      source_url: site.source_url,
      evidence: `Shown on ${site.pages_showing_it} of the ${site.pages_read} pages read on their site.`,
      confidence: site.pages_showing_it >= 2 ? 'high' : 'medium',
      fetched_at: site.fetched_at,
      model: null,
    });
  }

  const known = new Set((c.customer_contacts ?? []).map((p) => nameKey(`${p.first_name ?? ''} ${p.last_name ?? ''}`)));
  const proposed = proposedPeople.get(c.id);
  // Take the best two first and hold back afterwards, so a second run does
  // not reach further down the list and propose a third and a fourth person.
  for (const p of people(ein).filter((p) => !known.has(nameKey(p.value.name))).slice(0, 2)) {
    if (proposed?.has(nameKey(p.value.name))) {
      peopleAlreadyProposed += 1;
      continue;
    }
    add('contact', p.value, {
      source_kind: p.source_kind, source_url: p.source_url, evidence: p.evidence ?? null,
      confidence: p.confidence, fetched_at: p.fetched_at, model: p.model,
    });
  }

  const fit = tier2.get(ein)?.result?.fit;
  // Only a suggestion whose quoted evidence our own check found on the page,
  // and only for a sponsor nobody has judged: a rep's own verdict stands, the
  // way a website the record already has is not proposed again.
  if (flags.withFit && fit && tier2.get(ein).checks?.quote_found) {
    if (strOrNull(c.fit)) {
      fitAlreadyJudged += 1;
      return out;
    }
    // The quoted reason is from a page on the site, or from the filing facts,
    // which the reading cites as "form 990".
    const onSite = isLink(fit.evidence_url);
    add('fit', {
      suggestion: ['keep', 'archive'].includes(fit.suggestion) ? fit.suggestion : 'unsure',
      scope: strOrNull(fit.geographic_scope),
      restriction: strOrNull(fit.restriction),
      note: strOrNull(fit.note),
    }, {
      source_kind: onSite ? 'website' : 'filing',
      source_url: onSite ? fit.evidence_url.trim() : t1?.source_page ?? null,
      evidence: strOrNull(fit.evidence_quote),
      confidence: CONFIDENCE.has(fit.confidence) ? fit.confidence : 'medium',
      fetched_at: tier2.get(ein)._fetched_at,
      model: strOrNull(tier2.get(ein).model),
    });
  }
  return out;
}

function report(findings, customers) {
  const byField = {};
  for (const f of findings) byField[f.field] = (byField[f.field] ?? 0) + 1;
  const withAny = new Set(findings.map((f) => f.customer_id)).size;
  console.log(`Findings: ${findings.length} for ${withAny} of ${customers} records`);
  for (const [k, v] of Object.entries(byField).sort()) console.log(`  ${k}: ${v}`);
  if (fitAlreadyJudged) console.log(`  fit held back, a rep has already judged the sponsor: ${fitAlreadyJudged}`);
  if (peopleAlreadyProposed) console.log(`  people held back, an earlier load already proposed them: ${peopleAlreadyProposed}`);
}

// -----------------------------------------------------------------------------
// No database: count what the files could propose
// -----------------------------------------------------------------------------

if (!HAVE_DB) {
  const eins = Object.keys(tier1).slice(0, LIMIT);
  const findings = eins.flatMap((ein) => findingsFor({ id: ein, ein }));
  console.log('--dry-run without database env: assuming every field is empty on every record.');
  report(findings, eins.length);
  process.exit(0);
}

// -----------------------------------------------------------------------------
// Read customers (active only), build, insert
// -----------------------------------------------------------------------------

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
  realtime: { transport: ws },
});

const customers = [];
for (let from = 0; ; from += 1000) {
  const { data, error } = await supabase
    .from('customers')
    .select('id, ein, website, filing_phone, website_phone, fit, customer_contacts(first_name, last_name)')
    .eq('charity_id', flags.charity)
    .is('archived_at', null)
    .not('ein', 'is', null)
    .order('id')
    .range(from, from + 999);
  if (error) {
    console.error(`Reading customers failed: ${error.message}`);
    process.exit(1);
  }
  customers.push(...data);
  if (data.length < 1000) break;
}

const matched = customers.filter((c) => tier1[digits(c.ein)]).slice(0, LIMIT);
console.log(`Active customers with an EIN: ${customers.length} | with a filing on file: ${matched.length}`);

// Every person already proposed for this charity, pending or reviewed.
for (let from = 0; ; from += 1000) {
  const { data, error } = await supabase
    .from('research_findings')
    .select('customer_id, proposed_value')
    .eq('charity_id', flags.charity)
    .eq('field', 'contact')
    .order('id')
    .range(from, from + 999);
  if (error) {
    console.error(`Reading earlier suggestions failed: ${error.message}`);
    process.exit(1);
  }
  for (const r of data) {
    const k = nameKey(r.proposed_value?.name);
    if (!k) continue;
    if (!proposedPeople.has(r.customer_id)) proposedPeople.set(r.customer_id, new Set());
    proposedPeople.get(r.customer_id).add(k);
  }
  if (data.length < 1000) break;
}

const findings = matched.flatMap(findingsFor);
report(findings, matched.length);

if (DRY_RUN) {
  console.log('--dry-run: nothing written.');
  process.exit(0);
}
if (findings.length === 0) process.exit(0);

const { data: run, error: runError } = await supabase
  .from('research_runs')
  .insert({ charity_id: flags.charity, label: flags.label ?? `load ${new Date().toISOString().slice(0, 10)}` })
  .select('id')
  .single();
if (runError) {
  console.error(`Creating the run failed: ${runError.message}`);
  process.exit(1);
}

let inserted = 0;
for (let i = 0; i < findings.length; i += 500) {
  const batch = findings.slice(i, i + 500).map((f) => ({ ...f, run_id: run.id }));
  const { data, error } = await supabase
    .from('research_findings')
    .upsert(batch, { onConflict: 'customer_id,field,value_key', ignoreDuplicates: true })
    .select('id');
  if (error) {
    console.error(`Insert failed at ${i}: ${error.message}`);
    process.exit(1);
  }
  inserted += data?.length ?? 0;
}
console.log(`Inserted ${inserted} new findings (${findings.length - inserted} were already proposed). Run ${run.id}.`);
