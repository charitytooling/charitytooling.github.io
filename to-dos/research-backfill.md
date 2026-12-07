---
name: "Research backfill: fill in each sponsor's website, phones and people from public sources, for reps to accept"
number: 2
group: gated
status: asked 2026-12-04 by the owner · pilot, review panel and database change shipped in pull request 5 · first batch of filing facts for 30 sponsors loaded 2026-12-04, still waiting for a rep · the website pass for people and fit was answered in full on 2026-12-07, but in another macOS account whose files the owner's account cannot read · rebuilt the same day in the owner's account up to the answering, with one pilot chunk answered and checked · nothing from the website pass is loaded
summary: >
  Reps look up each donor-advised fund sponsor's website, phone and a person to call by hand.
  Scripts can gather most of that from public sources and put each fact in front of a rep as a
  suggestion. The scripts, the two phone fields, the holding tables and the Suggested panel are
  built. A first batch of filing facts for 30 sponsors is loaded and waiting for a rep. A pass
  over every active sponsor's website, for people and fit, was answered once where it cannot be
  reached, and a rebuild in the owner's account stops just before the answering.
next: The owner picks one of two ways to finish the website pass (see "The third pass, stopped short of answering"). Copy the earlier pass's folder over from the other account, or answer the rest of the chunks in the owner's account. Then a session checks, collects and runs the dry run, and the owner says whether to load a small batch.
size: L as a run of steps, most of them running scripts that exist (only bulk-accept and a web-search runner need new code)
blocker: The owner's choice between copying the earlier pass (it needs that account's sign-in or an admin password, which only the owner can type) and answering again (about 26 million tokens, as a workflow of subagents, which needs the owner's word). After that, the owner's OK, which every load needs. A signed-in rep has still not looked at the first batch.
---

# Research backfill (#2)

## Where this stopped on 2026-12-07

Read this before the rest. Nothing was loaded, and nothing was run that writes to the database.

- **The website pass was answered once, and its files cannot be reached.** It most likely ran in another macOS account on the Mac that holds the owner's main checkout, and that account's home folder cannot be read from the owner's account. Every place the owner's account can read was searched with the owner's say, including the one other account it can read and the Mac's shared folder; no copy was found. "A second Mac" and "a third Mac" in earlier versions of this card were wrong.
- **A rebuild in the owner's account stopped before the answering.** It has the downloads, the site fetch, the prompts, the chunks and one checked pilot chunk. See "The third pass, stopped short of answering".
- **The owner's choice.** Copy the earlier pass's `out/` folder over from the other account (about 50 MB, needing that account's sign-in or an admin password), or have the rest answered in the owner's account (roughly 26 million tokens, as a workflow).
- **Then, as before:** the dry run (reads only), the counts and reviewer notes to the owner, and a small batch loaded only on the owner's word.


## The ask

Typed by the owner on 2026-12-04:

> take a look at how research is currently done and I'm thinking that there's a good chance we can set our own agents to go backfill some of that research.

On what the research is for:

> What most people do is they Google a charity and then they research the people who are in that charity and they call based on that research. [...] The benefit of research is that when one of our guys calls later, they're talking to someone At that charity and we're saving them the effort of having to research the public door

On phone numbers:

> There is a phone rep for a public filing and there is separately a phone for their front door when you want to call their website. I want to capture both

And when it was set aside the same day:

> We're not going to do the backfill now, please save a punchlist card to the repo so another user can know what to do and pickup where we left off

## The decision

**Picked.** Three tiers of sources, each checked against where it came from, and nothing reaches a record unless a rep accepts it.

1. **Public Form 990 filings**, read by code, no AI: website, the phone on the filing, officers.
2. **The sponsor's own website**, fetched by our code: the front-door phone is picked in code; Claude reads the page text for named people, and code checks every quote, email and phone against the page.
3. **Web search**, only for sponsors reps have kept: background on people and corrections to out-of-date facts.

Each fact lands in a holding table as a suggestion with its source, evidence and confidence. A rep accepts, edits or rejects it in the Suggested panel on the Update page. A sponsor has two general phone numbers, kept apart: the one on the filing and the one on its website. A person only gets a phone when a page lists a direct line for them.

**Rejected.**

- Writing found facts straight onto records. Everything goes through review.
- Archiving on a fit suggestion. A fit suggestion only records whether the rep agrees.
- Judging fit from where a sponsor's grants go. It did not separate the sponsors reps kept from the ones they archived well enough to use.
- Web search for every sponsor. It is approved only for kept sponsors, and in the pilot it found no more emails than reading the sponsor's own site.

**Open questions.** These are the owner's to answer.

1. **The fit rule.** Answered by the owner on 2026-12-05: use the rule already in `FIT_RULE` in `scripts/research-pilot/tier2_judge.py` (keep a sponsor whose funds can grant outside its own area and that is not tied to one institution or cause), and judge fit for every sponsor the charity works with, not only the ones with a readable website. So the website pass covers every active sponsor, and its results are loaded with `--with-fit`. In the pilot this rule agreed poorly with reps on the sponsors they kept, so watch how often reps disagree in the first batch. Fit is now a field on the record (pull requests 10 and 13; that was card #3, retired 2026-12-06 after its live check): agreeing with a fit suggestion saves the verdict, scope and note to the sponsor's record, and disagreeing asks the rep for their own verdict.
2. **Review everything, or bulk-accept filing facts?** One-by-one review is several clicks a sponsor. The alternative is to bulk-accept the website and the two phones where the record is blank, and keep people for rep review. Bulk-accept is not built.
3. **Claude API key.** Answered by the owner on 2026-12-05: no key for now. The Claude step runs through agent sessions on Fable 5.2, using `tier2_judge.py --write-prompts` and `--collect`, as it did in the pilot.
4. **Web search for the remaining kept sponsors.** A first batch was done; whether to run the rest.

## Where it plugs in

Built and merged in pull request 5:

- **Database.** `customers.filing_phone` and `customers.website_phone`; `research_runs` and `research_findings`. The file is `supabase/migrations/20261204200000_research_findings.sql`. It was applied to the shared project on 2026-12-04 as migration `research_findings` (version `20261204203402`). Members can read their charity's suggestions and change only `status` and `applied_value`; only the service role can insert. Neither phone counts toward the completeness score.
- **The Suggested panel.** `src/components/SuggestedPanel.tsx`, with `src/state/research.ts` and `src/lib/research.ts`. Accept and Edit save through the same mutations as a value a rep types. A suggested person fills the empty primary contact before adding a new row.
- **The two phone fields.** On the Update form (`PHONE_FIELDS` in `src/routes/Update.tsx`) and on the Contact page (`src/routes/contact/CompanyOverview.tsx`).
- **The loader.** `scripts/load-research-findings.mjs`. Its header explains every flag. It proposes a value only where the record has none, and never repeats a value already proposed or rejected. With `--with-fit` it makes no fit suggestion for a sponsor a rep has already judged (`customers.fit` is set), the way it skips a website the record already has, and its report counts how many it held back. That was merged on 2026-12-06 as pull request 21, checked with a made-up two-sponsor file and no database. On 2026-12-07 the dry run with `--with-fit` read the real database (see "The website pass"). An insert with `--with-fit` has not run.
- **The pilot scripts.** `scripts/research-pilot/`; the README there has what each one does, the run order and what leaves the machine.

Not in the repo: the pilot output. It sits in `scripts/research-pilot/out/` on the machine that ran the pilot, which is git-ignored. It can be rebuilt (step 2 of the plan). The measurements and pilot results are in a private write-up, "Research backfill: findings and plan"; ask the owner for access.

## The plan

In order. Only steps 3 and 7 need new code.

1. **Check the app.** The Update page shows "Phone on the Form 990" and "Phone on their website" under Website, and a value typed into either sticks. The Suggested panel stays hidden until suggestions are loaded.

2. **Get the pilot output.** If `scripts/research-pilot/out/tier1.json` is not on your machine, rebuild it with the tier 1 run order in `scripts/research-pilot/README.md`. It downloads about 540 MB of public Form 990 files and uses no AI. The sponsor EINs come from the public `daf_eins` list in daftooling's `bootstrap.json`.

3. **Bulk-accept, if the owner picks it** (open question 2). New code: a way to accept the website and both phones for many records at once, where the record is blank.

4. **Load the filing facts.** A first batch of 30 is in (see "The first load" below); the rest waits on a rep's look and the owner's OK. Dry-run first. With the database env set it reads customers, writes nothing and prints counts:

   ```bash
   SUPABASE_URL=https://<project>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<key> \
   node scripts/load-research-findings.mjs --charity <charity uuid> \
     --tier1 scripts/research-pilot/out/tier1.json --dry-run
   ```

   Then load a small batch (`--limit 30`), have a rep work through it, and only then load the rest.

5. **Read the rest of the sponsor websites** for the front-door phone. Done for every active sponsor, twice on 2026-12-07 (see "The website pass" below); not loaded. `scripts/research-pilot/tier2_fetch_sites.py`. It takes a file with one EIN per line (first tab-separated column), honours robots.txt, asks one page a second and reads at most six pages a site. No AI. Pass the pages folder to the loader with `--pages`.

6. **Have Claude read those pages for people**, and for fit. Done on 2026-12-07 for every active sponsor, through subagents, in a place the owner's account cannot reach; in the owner's account only a pilot chunk is answered (see "The website pass" below); not loaded. With an API key it is one script: `scripts/research-pilot/tier2_judge.py`. Needs Claude API credentials. Run it with `--dry-run` first to see the token count. Pass the result to the loader with `--tier2`.

7. **Web search for kept sponsors**, if the owner wants the rest. There is no API runner; the first batch ran through agent sessions using `tier3_inputs.py`, `read_page.py` and `verify_tier3.py`. A real runner should enforce the search and page limits in code: two agents in the first batch read more pages than they were told to. Pass verified results to the loader with `--tier3`.

8. **Reps review** in the Suggested panel.

### The first load (2026-12-04)

Steps 2 and 4 were run for a first batch. Step 4 is one script, `scripts/load-research-findings.mjs`, and it needs three things.

- **`tier1.json`.** Rebuilt with the tier 1 run order in the pilot README: the three IRS index files (about 250 MB together), the public `daf_eins` list (1,594 EINs), then one filing each for the 1,581 that have an e-filing (about 540 MB). The data lake had 1,328 of them and `fetch_from_irs.py` picked up the other 253; all 1,581 parsed. All public, no AI. A copy of `tier1.json` is in the git-ignored `scripts/research-pilot/out/` of the owner's main checkout on the Mac that ran this load. The second and third website passes each rebuilt their own on 2026-12-07.
- **The service role key** for this app's Supabase project, and the charity's id for `--charity`. The key in `.env.local` is the publishable one and cannot insert suggestions. The owner put the key in `.env.research.local` in the main checkout (git-ignored) on each Mac that has run a load or a dry run, and each command reads it into the environment; it is never pasted into a chat, printed or committed. The project is shared with other apps, so this key reaches their tables too: use it for this script and nothing else. The charity id can be read from `charities` with the key.
- **A batch.** `--limit N` takes the first N active sponsors that have a filing in `tier1.json`, in record-id order, which is as good as random. To choose the sponsors instead, cut `tier1.json` down to the chosen EINs in a second file kept outside the repo and pass that to `--tier1`; no code change is needed. Removing `contact_candidates` from that file the same way leaves out the Form 990 officer.

With only `--tier1`, each sponsor gets at most three suggestions: a website, the phone on the filing, and one officer named on the filing (a person suggestion with no email or phone). The phone on their website needs step 5.

The commands, run from the repo root with `<main>` standing for the main checkout:

```bash
export SUPABASE_URL=$(grep -E '^VITE_SUPABASE_URL=' <main>/.env.local | cut -d= -f2-)
export SUPABASE_SERVICE_ROLE_KEY=$(grep -E '^SUPABASE_SERVICE_ROLE_KEY=' <main>/.env.research.local | cut -d= -f2-)

# reads customers, writes nothing, prints counts
node scripts/load-research-findings.mjs --charity <charity uuid> \
  --tier1 scripts/research-pilot/out/tier1.json --limit 30 --dry-run

# the load itself, only after the owner has seen the dry-run counts
node scripts/load-research-findings.mjs --charity <charity uuid> \
  --tier1 scripts/research-pilot/out/tier1.json --limit 30 \
  --label "first batch 2026-12-04, filing facts, 30 sponsors"
```

The load inserted exactly what the dry run counted. Read back from the database, every row is pending, carries the charity (set by the trigger) and a link to its source, and the run is in `research_runs` under that label. The row counts and the run id are with the owner, not in this repo.

To load the rest, run the same command without `--limit`: the 30 already loaded are skipped by the table's unique key, so nothing is proposed twice.

To take a load back out, use the run id the loader prints (or look it up by label in `research_runs`). Run this as the service role (the SQL editor in the Supabase dashboard does):

```sql
delete from public.research_findings where run_id = '<run id>';
delete from public.research_runs where id = '<run id>';
```

A value a rep already accepted stays on the record; deleting the suggestion only removes the row that proposed it.

### The website pass (steps 5 and 6)

The owner decided three things on 2026-12-05: no API key, so the reading is done by agents on Fable 5.2; fit is judged in the same read, by the rule in `FIT_RULE`; and it covers every active sponsor, including the ones with no readable website, which are judged from the filing alone.

**Three passes were started. Only the second finished, and its files cannot be reached from the owner's account.**

- **The first, on 2026-12-05,** answered slices 01 to 05 of 10 on the Mac that ran the pilot, and stopped. Its files never left that Mac.
- **The second, on 2026-12-07,** was run from the start because the first pass's `out/` was not there. This card first called that place "a second Mac". The owner later said the last account used for it was another macOS account on the Mac that holds the owner's main checkout. That account's home folder cannot be read from the owner's account, so nothing below about the second pass has been seen since; it is what the session that ran it wrote here.
- **The third, later on 2026-12-07,** was started in the owner's own account on that Mac, because the second pass's files could not be reached. The owner chose to rebuild rather than sign in to the other account. It stopped after one pilot chunk; see "The third pass, stopped short of answering" below.

An answer is checked against the pages it was read from, so answers from one pass do not carry over to another pass's fetch. Never mix two passes' folders: use one `out/` whole.

**What the second pass did**, as recorded by the session that ran it.

- **Rebuilt `tier1.json`** with the tier 1 run order. The public list still has 1,594 sponsors, 1,581 have an e-filing, and all 1,581 parsed. The data lake had 1,328 and `fetch_from_irs.py` picked up the other 253, the same as on 2026-12-04.
- **Listed the charity's active sponsors** with `active_eins.mjs`.
- **Fetched every active sponsor's website** (no AI) and picked a main phone where the site shows one. The fetch was first started over the whole public list and then cut down to the active sponsors. So `pages/` also holds pages for some sponsors that are not customers. The loader matches by customer and ignores them.
- **Wrote one prompt per active sponsor**, dealt them into ten even slices, and cut each slice into chunks of five. A chunk is one file in `out/chunks/`, named `s<slice>_c<chunk>.txt`.
- **Answered every chunk.** One subagent took one chunk file. It was briefed with all ten rules in `session-brief.md` from the start, and it ran `check_answers.py` on its own chunk file until that was clean. A one-chunk pilot ran first. The rest ran as one workflow in a single session, ten subagents at a time. It took about 35 minutes and about 30 million tokens.
- **Checked and collected.** Every slice passes `check_answers.py` with nothing missing or invalid. `tier2_judge.py --collect` took every answer, with no email or phone dropped.
- **Wrote reviewer notes.** See "Before loading" below.
- **Ran the loader's dry run** with `--pages`, `--tier2` and `--with-fit` against the database. Nothing was loaded.

**Where the second pass's files are.** In the git-ignored `scripts/research-pilot/out/` of the checkout it ran in, most likely in that other account. It is about 830 MB, of which the downloaded filings in `xml/` and `irs/` are about 780 MB and can be fetched again. The rest: `pages/`, `prompts/`, `slices/`, `chunks/`, `answers/` (one `<ein>.json` per sponsor), `notes/`, `tier1.json`, `active_eins.tsv` and the collected `tier2_fable-5-2-sessions.jsonl`. None of it is in the repo, and none of it may be: the lists say which sponsors are customers. The counts are in `notes/README.md`. That checkout also has its own `.env.local` and `.env.research.local`.

On 2026-12-07 the owner's account was searched for any copy of it, and none was found: the whole home folder, the main checkout and every worktree, earlier Claude sessions, the one other account whose files the owner's account can read (it holds only an old checkout from before the research scripts), and the Mac's shared folder. Only file names were listed in the other account.

### The third pass, stopped short of answering (2026-12-07)

Run in the owner's account, from the run order under "Tier 2 without an API key" in `scripts/research-pilot/README.md`, by a session that changed only this card in the repo.

**Done.**

- **`tier1.json` rebuilt**, with the same public counts as above (1,594 sponsors on the list, 1,581 with an e-filing, all parsed).
- **Active sponsors listed** with `active_eins.mjs`, using the service role key.
- **Every active sponsor's website fetched** (no AI), only for active sponsors this time, so `pages/` holds nothing else.
- **One prompt per active sponsor**, dealt into ten slices, and each slice cut into chunks of five by `out/make_chunks.py`. A chunk is one file in `out/chunks/`, named `s<slice>_c<chunk>.txt`.
- **A brief for one answering subagent**, `out/chunk-brief.md`. It holds the ten rules from `session-brief.md`, the reviewer-note codes, the paths and the checker command. Below its `---` line it is the whole prompt, with `<CHUNK>` replaced by a chunk name.
- **The pilot chunk `s01_c01` answered** by one subagent on Fable 5.2 with no model override. `check_answers.py` on it was clean, and a code check of its contact details (every email and direct line printed on the page, none the sponsor's general number) found nothing wrong. It took about 120,000 tokens and two minutes, so the rest of the chunks come to about 26 million tokens.

**Not done.** The rest of the chunks, the collect, the reviewer notes (`make_notes.py` was never written here) and the dry run. Nothing was loaded, and the only database calls were reads.

**Where its files are.** In the git-ignored `scripts/research-pilot/out/` of the owner's main checkout in the owner's account, about 830 MB with `xml/` and `irs/`. Beside it, `out/charity_id` holds the charity's id for `--charity`. The main checkout also has `.env.local` with the project's address and `.env.research.local` with the service role key, which the owner pasted in through a hidden prompt in a terminal. It has `node_modules`, so run the loader and `active_eins.mjs` from there.

**Two ways to finish. The owner picks.**

1. **Copy the second pass over.** The owner signs in to that account, or uses an admin password, and copies its `out/` without `xml/` and `irs/` (about 50 MB) into the main checkout's `scripts/research-pilot/`, after moving the third pass's `out/` aside. Use the copy whole; do not mix its answers with the third pass's pages. Then run `check_answers.py` on each slice, read `out/notes/`, and dry-run as below.
2. **Answer the rest in the owner's account.** One general-purpose subagent per chunk file, briefed from `out/chunk-brief.md`, skipping `s01_c01`. Ten at a time as a workflow, which needs the owner's word because it starts that many agents. Then, from `scripts/research-pilot/`:

   ```bash
   for f in out/slices/slice_*.txt; do python3 -I check_answers.py "$f"; done
   python3 -I tier2_judge.py out/tier1.json out/active_eins.tsv out/pages out \
     --collect out/answers --label fable-5-2-sessions
   ```

   Gather each chunk's reviewer notes from `out/notes/chunks/` into one file per slice and a `README.md` of counts, and write the code checks described under "Before loading" again. Then dry-run as below.

**To load, from a checkout that has the files.** From the repo root, with the env set as under "The first load". Dry-run again first, because records change:

```bash
node scripts/load-research-findings.mjs --charity <charity uuid> \
  --tier1 scripts/research-pilot/out/tier1.json --pages scripts/research-pilot/out/pages \
  --tier2 scripts/research-pilot/out/tier2_fable-5-2-sessions.jsonl --with-fit --dry-run
```

The dry run counts the first batch's rows again; the insert skips them. Show the owner the counts and load only on their OK. Load a small batch first: add `--limit 30` and a `--label`, and drop `--dry-run`. `--limit` takes the first 30 active sponsors with a filing, in record-id order. Those are the same sponsors as the first batch, unless one has been archived or a sponsor whose id sorts earlier has been added since. They gain the website phone, the people and the fit suggestion. A rep works through them before the rest goes in.

The small batch, in full. Run the same line with `--dry-run` added first, and show the owner its counts:

```bash
node scripts/load-research-findings.mjs --charity <charity uuid> \
  --tier1 scripts/research-pilot/out/tier1.json --pages scripts/research-pilot/out/pages \
  --tier2 scripts/research-pilot/out/tier2_fable-5-2-sessions.jsonl --with-fit --limit 30 \
  --label "website pass 2026-12-07, first 30 sponsors"
```

What the loader does with the pass, read from its code on 2026-12-07:

- **People.** At most two per sponsor, and none already on the record. People from the site are taken only when the answer says the site is the sponsor's own; otherwise the Form 990 officer is the only one offered.
- **Fit.** One suggestion per sponsor, only when the quoted reason was found in the material, and none for a sponsor a rep has already judged.
- **The website phone.** Taken from `pages/<ein>.json` whenever the fetch picked one. It is not checked against the answer, so a sponsor whose site turned out to be a parent organization's still gets that site's number as a suggestion.
- **No flag leaves a sponsor or a field out.** To drop the phones marked `website_phone_looks_wrong`, pass `--pages` a copy of the folder, kept outside the repo, with `website_phone` removed from those files.

**To pick it up anywhere else.** Ask the owner for a copy of one pass's `out/` folder, without `xml/` and `irs/` (about 50 MB), put into `scripts/research-pilot/out/` of the checkout. The loader itself reads only `tier1.json`, `pages/` and `tier2_fable-5-2-sessions.jsonl`; `notes/` is what the owner reads first. Keep `prompts/` and `answers/` with them, so an answer can still be checked. The owner also puts the service role key in `.env.research.local` and the project's address in `.env.local` there, by hand and never through a chat, and the checkout needs `npm ci`. Without a folder the whole pass starts again from the run order under "Tier 2 without an API key" in `scripts/research-pilot/README.md`. The downloads and the site fetch run about an hour; the answering took about 35 minutes and about 30 million tokens in the second pass. It needs the service role key, which only the owner has, to list the active sponsors and again to load. The chunk cutter and the chunk brief are in the third pass's `out/`, not in the repo; `make_notes.py` is only in the second pass's.

A session in a git worktree that rebuilds `out/` should keep it in the main checkout, or move it there before the worktree is cleaned up: the worktree's ignored files go with it.

**Before loading, read `out/notes/`.** This describes the second pass's notes. There is one file per slice, by identifier only, and a `README.md` with the counts. A line is one of two kinds. Most are what the answering subagent reported, as a code and a few plain words. Lines marked `[code check]` were found in code over every answer, by `make_notes.py`, which sits in `out/notes/` beside them and is not in the repo. The checker cannot see any of these:

- **Emails paired with a person by inference: none this time.** The first pass met these. The second was briefed against them from the start, and a code check looked for any email that appears in the prompt only on a page's unnamed "Linked addresses and numbers" line. It found none.
- **Some website phones are the wrong number**: a fax, a branch office, a third party's number quoted on the page. `front_door()` in `tier2_fetch_sites.py` picked them, so they would be loaded as "Phone on their website" suggestions. The notes carry them as `website_phone_looks_wrong`. Whether to drop those before loading, or let reps judge them, is the owner's call.
- **A few answers give a person the sponsor's general number.** The code check `phone_is_general_number` lists them. They were left as written.
- **`geographic_scope` means one thing this time**: where the sponsor's grants can go. The rule was in the brief from the start.
- **Some sites belong to a parent organization**, not the sponsor. Those answers judged fit from the filing alone, and so did the answers for sponsors with no site text.
- **Many keeps rest on the filing's grants-by-state line**, which covers all of a sponsor's grants, not only donor-advised ones. They are marked medium or low confidence.
- **Names taken from a filing stay in capitals** in these answers; the loader only re-cases the officer it takes from tier 1 itself. The code check `name_in_capitals` lists them.
- **A few pages carry text addressed to a reader or a page editor**: a form's hidden-field label, a site-builder placeholder. They are flagged as `page_text_reads_like_instructions`. None was followed.

Rules agreed with the owner, which hold for every step:

- Apply schema changes one migration at a time. Never run `supabase db push`: the repo's migration history does not match the shared project.
- The service role key is passed on the command line only and never committed.
- Files derived from the customer list (which sponsors were kept or archived, websites reps typed) and all script output stay out of this repo. So do counts and figures about customers.
- What may leave the machine: requests for public filings, page requests to a sponsor's own site, and public filing facts and public page text sent to Claude. Web search naming a sponsor is approved only for sponsors reps have kept. Rep notes and contact rows are never sent anywhere.
- Loading suggestions writes to the database, so it needs the owner's OK each time.

## How to verify

What was checked:

- The Update and Contact pages were exercised in a browser against an in-memory stand-in for the database with one made-up record: accept a website, edit a phone, accept the second phone, accept two people (the first fills the empty primary contact, the second adds a row), disagree with a fit suggestion (nothing archived).
- After the migration was applied, its columns, tables, policies, grants and triggers were read back from the database and match the file.

- On 2026-12-04, before the first load: the files named under "Where it plugs in" are all on `main` as described. The loader's no-database dry run counted a made-up two-record file correctly, and it refuses to run without the key unless `--dry-run` is passed. Asked with the publishable key and no sign-in, the live database answers "permission denied" for `research_findings` and `research_runs` (so both exist and are closed to the public) and knows the two phone columns.

- **The loader's insert path**, on 2026-12-04: the dry run with the database env, then `--limit 30`. The inserted rows match the dry-run counts and were read back as described under "The first load".

What was not checked, and is the live-test recipe now that the first batch is in:

- **The Suggested panel against the real backend.** Nobody signed in has looked yet; the session that loaded the batch could not sign in. Open one of the loaded sponsors on the Update page (`/#/update?id=<customer id>`), accept one suggestion and reject another, and confirm the record changed and both suggestions left the panel.
- **The access rules with a real member sign-in.** A member of another charity should see no suggestions for this one, and can neither see nor change a sponsor's fit.
- **A fit suggestion against the real backend**, passed on from card #3. Fit set by hand was checked on the live site on 2026-12-06 (the Update and Contact pages, the Ledger filter and label, the queue order, Clear). No fit suggestion was loaded then, so these three are still to run once a load with `--with-fit` is in: Agree on one sponsor and check the record took the verdict, scope and note, with "From a suggestion a rep agreed with"; Disagree on another, pick a verdict, and check the record took only the verdict; Disagree and Skip on a third and check the record did not change. In all three the suggestion leaves the panel.
- **Who set a fit, in the database**, also from card #3. After any of the three above, the row's `fit_set_by` should be the person who pressed and `fit_set_at` the time, with an entry in `audit_log`. The live check on 2026-12-06 saw the date and "Set by a rep" on the page but did not read the row.

Gotchas met along the way:

- There is no `.env` in the repo and no test framework, so the app cannot reach a backend locally. The browser check used a temporary page that answered the Supabase calls from memory; it was not committed.
- A browser that had the site open before can serve the old build on its first load. Reload once before judging.
- A sponsor with no public Form 990 e-filing gets no suggestions and needs a rep.
- Some sponsor sites refuse automated readers; those sponsors get filing facts only.
- The Form 990 has no email field. Emails only come from a sponsor's site or a web search, and only when the page lists one for that person.
- `tier2_fetch_sites.py` and `tier2_judge.py` read the EIN as the first tab-separated column and do not trim the line, so a list with one bare EIN per line matches nothing and every sponsor is reported as "no website in filing". Give the list a second column (any word after a tab).
- `verify_tier3.py` matches a person by the last word of the name, so a trailing credential ("Esq.", "CAP") can cause a false "name not on page".
- The fix for typed letters being lost on the Update form (pull request 6) was checked the same way, not on the live site. Type a name letter by letter into a contact once to confirm.
