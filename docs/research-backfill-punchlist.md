# Research backfill: punchlist

Status on 4 December 2026. The backfill is paused here. This page says what
exists, what is left, and in what order, so someone else can pick it up.

## The goal

Reps research each donor-advised fund sponsor by hand: find its website, a
phone number and a person to call. Most of that is in public sources. The
backfill gathers it with scripts and puts each fact in front of a rep as a
suggestion to accept, edit or reject. Nothing a script finds reaches a record
unless a rep accepts it, and nothing is ever archived automatically.

## Where things stand

| Piece | State |
|---|---|
| Fix for typed letters being lost on the Update form | Merged and deployed (pull request 6) |
| Database change: `customers.filing_phone`, `customers.website_phone`, `research_runs`, `research_findings` | **Applied** to the shared Supabase project on 4 Dec 2026 as migration `research_findings` (version `20261204203402`). Both tables are empty |
| App: two phone fields, Suggested panel, loader script, pilot scripts | In pull request 5, **not merged** |
| Suggestions loaded into the database | None |
| Pilot output (public filing facts for every public DAF sponsor, pages for a sample of sites) | On one machine only, in `scripts/research-pilot/out/`, which is git-ignored. Can be regenerated (step 2) |

## What is left, in order

1. **Merge pull request 5.** The database change it needs is already applied.
   After the deploy, the Update page should show "Phone on the Form 990" and
   "Phone on their website" under Website. The Suggested panel stays hidden
   until suggestions are loaded.

2. **Get the pilot output.** If `scripts/research-pilot/out/tier1.json` is not
   on your machine, rebuild it with the run order in
   `scripts/research-pilot/README.md` (tier 1 section). It downloads about
   540 MB of public Form 990 files and uses no AI. The list of sponsor EINs
   comes from the public `daf_eins` list in daftooling's `bootstrap.json`.

3. **Decide how filing facts get reviewed.** Reviewing every suggestion one by
   one is several clicks per sponsor. The alternative is to bulk-accept the
   website and the two phones where the record is blank, and keep people for
   rep review. Bulk-accept is not built. See "Decisions still open".

4. **Load the filing facts.** Run the loader with `--dry-run` first: with the
   database env set it reads customers, writes nothing and prints counts.

   ```bash
   SUPABASE_URL=https://<project>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<key> \
   node scripts/load-research-findings.mjs --charity <charity uuid> \
     --tier1 scripts/research-pilot/out/tier1.json --dry-run
   ```

   Then load a small batch (`--limit 30`), have a rep work through it in the
   Suggested panel, and only then load the rest. The loader proposes a value
   only where the record has none, and never repeats a value that was already
   proposed or rejected.

5. **Read the rest of the sponsor websites** for the front-door phone:
   `scripts/research-pilot/tier2_fetch_sites.py`. It takes a file with one EIN
   per line (first tab-separated column), honours robots.txt, asks one page a
   second and reads at most six pages a site. No AI. Pass the pages folder to
   the loader with `--pages`.

6. **Have Claude read those pages for people** (and for fit, once there is a
   rule): `scripts/research-pilot/tier2_judge.py`. Needs Claude API
   credentials. Run it with `--dry-run` first to see the token count. Pass the
   result to the loader with `--tier2`.

7. **Web search for sponsors reps have kept.** A first batch was done.
   There is no API runner for this tier yet; the first batch ran through
   Claude Code subagents using `tier3_inputs.py`, `read_page.py` and
   `verify_tier3.py`. Pass verified results to the loader with `--tier3`.

8. **Reps review** in the Suggested panel on the Update page.

## Decisions still open

- **The fit rule.** One or two sentences on which sponsors are worth keeping.
  `FIT_RULE` in `tier2_judge.py` is a guess and scored poorly on kept
  sponsors. Until it is replaced, leave fit suggestions out (the loader only
  includes them with `--with-fit`).
- **Bulk-accept for filing facts**, or review everything by hand (step 3).
- **Claude API key.** Who holds it and where the scripts run. Without one,
  step 6 has to go through subagents as in the pilot.
- **Web search for the remaining kept sponsors.** In the pilot it added
  background on people and caught out-of-date facts, but found no more emails
  than reading the sponsor's own site.

## Rules that were agreed

- Apply schema changes one migration at a time. Never run `supabase db push`:
  the repo's migration history does not match the shared project.
- The service role key is passed on the command line only and never
  committed.
- This repo is public. Files derived from the customer list (which sponsors
  were kept or archived, websites reps typed) and all script output stay out
  of it. So do counts and figures about customers.
- What may leave the machine: requests for public filings, page requests to a
  sponsor's own site, public filing facts and public page text sent to Claude.
  Web search naming a sponsor is approved **only for sponsors reps have
  kept**. Rep notes and contact rows are never sent anywhere.
- Auth is out of scope for this work.

## Not yet checked

- The loader's insert path against the real database (it has only run with
  `--dry-run` and no database).
- The access rules with a real member sign-in. The definitions were read back
  after applying: members can read their charity's suggestions and change
  only `status` and `applied_value`; only the service role can insert.
- The Suggested panel against the real backend. It was exercised in a browser
  against an in-memory stand-in with one made-up record.
- The typing fix on the live site (it needs a sign-in). Type a name letter by
  letter into a contact once to confirm.

## Known limits

- A sponsor with no public Form 990 e-filing gets no suggestions and needs a
  rep.
- Some sponsor sites refuse automated readers; those get filing facts only.
- The Form 990 has no email field. Emails only come from a sponsor's site or
  a web search, and only when the page lists one for that person.
- `verify_tier3.py` matches a person by the last word of the name, so a
  trailing credential ("Esq.", "CAP") can cause a false "name not on page".
- In the web-search batch two agents read more pages than the limit. A real
  runner should enforce the limits in code.
- Neither phone field counts toward the completeness score.

## Where to look

- `scripts/research-pilot/README.md`: what each script does, run order, what
  leaves the machine.
- `scripts/load-research-findings.mjs`: the loader; its header explains every
  flag.
- `supabase/migrations/20261204200000_research_findings.sql`: the database
  change as applied.
- `src/components/SuggestedPanel.tsx`, `src/state/research.ts`,
  `src/lib/research.ts`: the review panel and how accepting saves.
- The measurements and pilot results are in a private write-up, "Research
  backfill: findings and plan". Ask the project owner for access.
