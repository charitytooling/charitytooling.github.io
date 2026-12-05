# Research backfill pilot

Scripts for the pilot described in "Research backfill: findings and plan".
They test whether public filings and a sponsor's own website can fill what
reps look up by hand. Nothing in this folder writes to the database.

## What leaves this machine

| Step | Goes out | To |
|---|---|---|
| Tier 1 | Requests for public Form 990 files, by IRS filing ID | GivingTuesday's public 990 data lake, IRS |
| Tier 2 fetch | Page requests | Each sponsor's own website |
| Tier 2 judge | Public 990 facts and public page text about a sponsor | Claude API |
| Tier 3 | Search queries naming a sponsor, and sometimes its staff | Claude and its search provider |

Tier 3 is approved for sponsors reps have kept, and only those.

Tier 1 runs over the whole public list of DAF sponsors, not the customer
list, so the requests do not show which sponsors are customers. Rep notes and
contact rows are never read or sent.

## Files that must stay out of the repo

`reviewed.tsv` and `sample.tsv` come from the app's database (which sponsors
were kept or archived, and the websites reps typed). Keep them and all output
outside the repo or in `out/`, which is git-ignored.

## Run order

Python 3.10+, standard library only until the last step. Run with `-I` so
downloaded files cannot shadow a module.

```bash
# Tier 1: public filings, no AI
python3 -I build_filing_index.py <irs_dir> <daf_eins.txt> out/filing_index.json
python3 -I fetch_filings.py out/filing_index.json <xml_dir>
python3 -I fetch_from_irs.py out/filing_index.json <xml_dir>   # picks up what the data lake lacks
python3 -I tier1_parse.py <xml_dir> out/filing_index.json out/tier1.json
python3 -I score_tier1.py out/tier1.json <reviewed.tsv>

# Pilot sample: every kept sponsor + 100 archived, seeded
python3 -I pilot_sample.py <reviewed.tsv> <sample.tsv>

# Tier 2: sponsor's own site, then one Claude call each
python3 -I tier2_fetch_sites.py out/tier1.json <sample.tsv> <pages_dir>
python3 tier2_judge.py out/tier1.json <sample.tsv> <pages_dir> out --dry-run
pip install anthropic
python3 tier2_judge.py out/tier1.json <sample.tsv> <pages_dir> out --model claude-opus-5-5
python3 -I score_tier2.py <sample.tsv> out/tier2_claude-opus-5-5.jsonl
```

Tier 3 (web search, kept sponsors only) has no API runner yet. The first batch
ran through Claude Code subagents:

```bash
python3 -I tier3_inputs.py out/tier1.json <kept_eins.txt> <briefs_dir> <pages_dir> out/tier2_<label>.jsonl
# an agent with web search answers each brief, reading pages with read_page.py
python3 -I verify_tier3.py <answers_dir> out/tier3.jsonl   # re-reads every cited page
```

`out/filing_index.json` maps each sponsor EIN to its latest filing. It is
built from the IRS index files (`index_2024.csv` to `index_2026.csv`).

`tier2_judge.py` takes `--model claude-opus-5-5`, `claude-sonnet-5-5` or
`claude-haiku-5-5`, and `--batch` for the Batch API at half price. It needs
Claude API credentials: `ant auth login`, or `ANTHROPIC_API_KEY` in the
environment.

## Tier 2 without an API key

The same prompts can be answered by agent sessions. This is how the pass over
every active sponsor was started on 2026-12-05.

```bash
# from the repo root: which sponsors (reads customers, writes nothing to the database)
SUPABASE_URL=https://<project>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<key> \
node scripts/research-pilot/active_eins.mjs <charity uuid> \
  scripts/research-pilot/out/tier1.json scripts/research-pilot/out/active_eins.tsv

# from scripts/research-pilot: pages, prompts, slices
python3 -I tier2_fetch_sites.py out/tier1.json out/active_eins.tsv out/pages 8
python3 -I tier2_judge.py out/tier1.json out/active_eins.tsv out/pages out --write-prompts out/prompts
python3 -I make_slices.py out/prompts out/answers out/slices 10

# one agent session per slice, briefed from session-brief.md; each runs
python3 -I check_answers.py out/slices/slice_01.txt

# when the slices are done: the same checks as an API run, into one .jsonl
python3 -I tier2_judge.py out/tier1.json out/active_eins.tsv out/pages out \
  --collect out/answers --label fable-5-2-sessions
```

`make_slices.py` leaves out any sponsor that already has an answer, so it can
be run again to cut up what is left. `--collect` checks each answer against
the prompt built from the pages on disk, so answer a sponsor from the same
`out/pages` and `out/prompts` its answer will be collected against: do not
fetch the sites again halfway through a pass.

## Two phone numbers

A sponsor has two general numbers and they are kept apart:

- `filing_phone` in `tier1.json`: the number on the Form 990.
- `website_phone` in each `<pages_dir>/<ein>.json`: the main number shown on
  the sponsor's own site, picked in code by `front_door()` in
  `tier2_fetch_sites.py`, with the page it came from.

A contact only gets a phone when a page lists a direct line for that person.

## Before the tier 2 run

Read `FIT_RULE` at the top of `tier2_judge.py`. It began as the pattern in
the reps' archive notes and the owner adopted it as the team's rule on
2026-12-05. Change it there if the team's rule changes.

## Loading results for review

`scripts/load-research-findings.mjs` (one folder up) turns this output into
rows in `research_findings`, where each one waits for a rep to accept, edit or
reject it in the app's Suggested panel. It needs the migration
`20261204200000_research_findings.sql` applied first, and the service role
key. It never writes to `customers` or `customer_contacts`.

```bash
# counts only, no database
node scripts/load-research-findings.mjs --tier1 scripts/research-pilot/out/tier1.json \
  --pages <pages_dir> --tier2 out/tier2_<label>.jsonl --tier3 out/tier3.jsonl --dry-run
```

Fit suggestions are left out unless `--with-fit` is passed.
