---
name: "Research backfill: fill in each sponsor's website, phones and people from public sources, for reps to accept"
number: 2
group: gated
status: asked 2026-12-04 by the owner · pilot, review panel and database change shipped in pull request 5 · the website pass for people and fit, answered for every active sponsor, is loaded in full as of 2026-12-07: a first 30 and then the rest, each on the owner's word, with the loader fixed in pull request 85 in between · every live check passed on 2026-12-07 as the owner · the owner asked for bulk-accept on 2026-12-07, and it is merged as pull request 92 and live · its first press on the live site waits on the owner
summary: >
  Reps look up each donor-advised fund sponsor's website, phone and a person to call by hand.
  Scripts gathered most of that from public sources, and every active sponsor with a public
  filing now carries it as suggestions in the Suggested panel: website, both phones, people and
  fit. Nothing reaches a record until a rep accepts it. Bulk-accept, a way for an admin to accept
  the website and the two phones for many sponsors at once, is built and live. What is left is
  its first press on the live site.
next: The owner signs in on the live site and says yes to the first press of bulk-accept. A session presses it as the owner, reads the result back, and retires this card.
size: L as a run of steps; what is left is S, one press and a read-back
blocker: the owner's sign-in on the live site and the owner's yes to the press.
---

# Research backfill (#2)

## Where this stands on 2026-12-07

Read this before the rest.

- **The website pass is loaded in full.** Every active sponsor with a public filing has its suggestions: a first 30 (see "The second load") and then the rest (see "The third load"), each on the owner's word after a dry run.
- **The loader was fixed in between** (pull request 85), after a look at the live panel. See "What the live panel showed".
- **Every live check passed**, done as the owner on the owner's word for each change. See "How to verify".
- **The owner answered the open questions** on 2026-12-07: build bulk-accept; no web search for now; the database check of the access rule is enough.
- **Bulk-accept is built and live** (pull request 92, merged 2026-12-07). An admin sees a card, "Suggested websites and phones", on the charity's page under Admin. It saves a suggested website or phone only where the record has none and there is a single suggestion, and it leaves people and fit to reps. It needed no database change.
- **Left: its first press on the live site.** It was tested against a stand-in backend, not the live one, because there is no test database. The first press is the real thing, so it waits on the owner's sign-in and the owner's yes. After the press and a read-back the card is retired.
- **Where the working files are.** See "Where the passes are". They stay outside the repo.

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
2. **Review everything, or bulk-accept filing facts?** Answered by the owner on 2026-12-07: build bulk-accept. It accepts the website and the two phones where the record is blank, and keeps people and fit for rep review. Built and merged as pull request 92.
3. **Claude API key.** Answered by the owner on 2026-12-05: no key for now. The Claude step runs through agent sessions on Fable 5.2, using `tier2_judge.py --write-prompts` and `--collect`, as it did in the pilot.
4. **Web search for the remaining kept sponsors.** Answered by the owner on 2026-12-07: not now. If reps later want background on people, it is a new card, and it needs the runner described in step 7.

## Where it plugs in

Built and merged in pull request 5:

- **Database.** `customers.filing_phone` and `customers.website_phone`; `research_runs` and `research_findings`. The file is `supabase/migrations/20261204200000_research_findings.sql`. It was applied to the shared project on 2026-12-04 as migration `research_findings` (version `20261204203402`). Members can read their charity's suggestions and change only `status` and `applied_value`; only the service role can insert. Neither phone counts toward the completeness score.
- **The Suggested panel.** `src/components/SuggestedPanel.tsx`, with `src/state/research.ts` and `src/lib/research.ts`. Accept and Edit save through the same mutations as a value a rep types. A suggested person fills the empty primary contact before adding a new row.
- **The two phone fields.** On the Update form (`PHONE_FIELDS` in `src/routes/Update.tsx`) and on the Contact page (`src/routes/contact/CompanyOverview.tsx`).
- **The loader.** `scripts/load-research-findings.mjs`. Its header explains every flag. It proposes a value only where the record has none, and never repeats a value already proposed or rejected. With `--with-fit` it makes no fit suggestion for a sponsor a rep has already judged (`customers.fit` is set), the way it skips a website the record already has, and its report counts how many it held back. That was merged on 2026-12-06 as pull request 21, checked with a made-up two-sponsor file and no database. On 2026-12-07 the dry run with `--with-fit` read the real database, and the first insert with `--with-fit` ran for 30 sponsors (see "The second load").
- **The pilot scripts.** `scripts/research-pilot/`; the README there has what each one does, the run order and what leaves the machine.

Not in the repo: the pilot output. It sits in `scripts/research-pilot/out/` on the machine that ran the pilot, which is git-ignored. It can be rebuilt (step 2 of the plan). The measurements and pilot results are in a private write-up, "Research backfill: findings and plan"; ask the owner for access.

## The plan

In order. Only steps 3 and 7 need new code.

1. **Check the app.** The Update page shows "Phone on the Form 990" and "Phone on their website" under Website, and a value typed into either sticks. The Suggested panel stays hidden until suggestions are loaded.

2. **Get the pilot output.** If `scripts/research-pilot/out/tier1.json` is not on your machine, rebuild it with the tier 1 run order in `scripts/research-pilot/README.md`. It downloads about 540 MB of public Form 990 files and uses no AI. The sponsor EINs come from the public `daf_eins` list in daftooling's `bootstrap.json`.

3. **Bulk-accept** (open question 2). Done: pull request 92. A card on the charity's page under Admin accepts the website and both phones for many records at once, where the record is blank. Its first press on the live site waits on the owner.

4. **Load the filing facts.** A first batch of 30 is in (see "The first load" below); the rest waits on a rep's look and the owner's OK. Dry-run first. With the database env set it reads customers, writes nothing and prints counts:

   ```bash
   SUPABASE_URL=https://<project>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<key> \
   node scripts/load-research-findings.mjs --charity <charity uuid> \
     --tier1 scripts/research-pilot/out/tier1.json --dry-run
   ```

   Then load a small batch (`--limit 30`), have a rep work through it, and only then load the rest.

5. **Read the rest of the sponsor websites** for the front-door phone. Done for every active sponsor on 2026-12-07 (see "The website pass" below); loaded for the first 30. `scripts/research-pilot/tier2_fetch_sites.py`. It takes a file with one EIN per line (first tab-separated column), honours robots.txt, asks one page a second and reads at most six pages a site. No AI. Pass the pages folder to the loader with `--pages`.

6. **Have Claude read those pages for people**, and for fit. Done on 2026-12-07 for every active sponsor, through subagents (see "The website pass" below); loaded for the first 30. With an API key it is one script: `scripts/research-pilot/tier2_judge.py`. Needs Claude API credentials. Run it with `--dry-run` first to see the token count. Pass the result to the loader with `--tier2`.

7. **Web search for kept sponsors**, if the owner wants the rest. There is no API runner; the first batch ran through agent sessions using `tier3_inputs.py`, `read_page.py` and `verify_tier3.py`. A real runner should enforce the search and page limits in code: two agents in the first batch read more pages than they were told to. Pass verified results to the loader with `--tier3`.

8. **Reps review** in the Suggested panel.

### The first load (2026-12-04)

Steps 2 and 4 were run for a first batch. Step 4 is one script, `scripts/load-research-findings.mjs`, and it needs three things.

- **`tier1.json`.** Rebuilt with the tier 1 run order in the pilot README: the three IRS index files (about 250 MB together), the public `daf_eins` list (1,594 EINs), then one filing each for the 1,581 that have an e-filing (about 540 MB). The data lake had 1,328 of them and `fetch_from_irs.py` picked up the other 253; all 1,581 parsed. All public, no AI. Each website pass rebuilt its own on 2026-12-07; the one to use is the second pass's, with the rest of its `out/`.
- **The service role key** for this app's Supabase project, and the charity's id for `--charity`. The key in `.env.local` is the publishable one and cannot insert suggestions. The owner puts the key in `.env.research.local` in the main checkout (git-ignored) of each account that runs a load or a dry run, pasted at a hidden prompt in a terminal, and each command reads it into the environment; it is never pasted into a chat, printed or committed. The project is shared with other apps, so this key reaches their tables too: use it for this script and nothing else. The charity id can be read from `charities` with the key.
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

**Three passes were started, each in a different macOS account on the owner's Mac. Only the second finished, and it is the one in use.**

- **The first, on 2026-12-05,** answered slices 01 to 05 of 10 and stopped.
- **The second, on 2026-12-07,** was run from the start, because the first pass's `out/` could not be read from the account it ran in. It answered every active sponsor.
- **The third, later on 2026-12-07,** was started in yet another account for the same reason, and stopped after one pilot chunk. It is not needed now. What it left that is still useful is under "Where the passes are".

One account cannot read another's `Documents`, which is why each pass looked lost from the next account. Earlier versions of this card said "a second Mac" and "a third Mac"; both were wrong.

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

### Where the passes are

- **The pass in use** is the second pass's `out/`, without `xml/` and `irs/` (about 56 MB), in two places in the account the sessions ran in on 2026-12-07: the git-ignored `scripts/research-pilot/out/` of the main checkout, and a spare, whole copy in `research-passes/`, a folder beside the checkout and outside the repo. It holds `pages/`, `prompts/`, `slices/`, `chunks/`, `answers/` (one `<ein>.json` per sponsor), `notes/` (with `README.md` for the counts and `make_notes.py`), `tier1.json`, `active_eins.tsv` and the collected `tier2_fable-5-2-sessions.jsonl`. None of it is in the repo, and none of it may be: the lists say which sponsors are customers.
- **`research-passes/` also holds** the third pass's folder (for `charity_id`, the chunk cutter and the chunk brief), the project's address, a copy of `pages/` with `website_phone` taken out of the files the notes flag as `website_phone_looks_wrong`, and the log of the second load with its run id.
- **The originals** are untouched, in the accounts that ran them, each under that account's own checkout at `scripts/research-pilot/out/`, with the downloaded filings (about 780 MB a pass, which can be fetched again).
- **The key.** The main checkout in the account in use has `.env.research.local` with the service role key, which the owner pasted at a hidden prompt. The main checkout has `node_modules`, so run the loader from there.

**To find and copy a pass from another account again.** The account needs to be an admin, and the owner types the password; a session does not. With `sudo`, `find` under `/Users` for folders whose path ends in `scripts/research-pilot/out`, leaving out `Library` and `node_modules` (it took about 25 minutes over every account), then `rsync -a` the chosen folder without `xml/` and `irs/` and hand the copy to the account in use. Use `rsync -a` or `cp -p` for any later copy too: the loader records a page's file date as the time it was fetched. The app's safety check did not let a session start the copy; the owner ran it from the terminal.

**To load, from a checkout that has the files.** From the repo root, with the env set as under "The first load". Dry-run again first, because records change:

```bash
node scripts/load-research-findings.mjs --charity <charity uuid> \
  --tier1 scripts/research-pilot/out/tier1.json --pages scripts/research-pilot/out/pages \
  --tier2 scripts/research-pilot/out/tier2_fable-5-2-sessions.jsonl --with-fit --dry-run
```

The dry run counts rows that are already loaded again; the insert skips them. Show the owner the counts and load only on their OK. `--limit 30` takes the first 30 active sponsors with a filing, in record-id order.

### The second load (2026-12-07)

The first 30 sponsors of the website pass, on the owner's word after the dry run. The owner chose to leave out the website phones the reader flagged as wrong, so `--pages` was the copy with those taken out:

```bash
node scripts/load-research-findings.mjs --charity <charity uuid> \
  --tier1 scripts/research-pilot/out/tier1.json --pages <pages without the flagged phones> \
  --tier2 scripts/research-pilot/out/tier2_fable-5-2-sessions.jsonl --with-fit --limit 30 \
  --label "website pass 2026-12-07, first 30 sponsors"
```

The dry run was run again just before, and matched what the owner had seen. The insert reported exactly the dry run's total, split into new rows and rows already proposed by the first load, which it skipped. The run id and the counts are with the owner, not in this repo. To take a load back out, see "The first load".

### What the live panel showed, and the reload

A look at the Suggested panel on the live site, signed in as the owner and before anything was accepted, showed three faults in those 30 that came from the loader, not from the answers:

- **A person twice.** The officer the first load proposed came back from the website pass with other capitals or another title, and the table's unique key only catches the same value letter for letter.
- **Capitals.** Names and titles copied from a filing were loaded as written.
- **The wrong source.** A reading can take a person, or the reason for its fit suggestion, from the filing facts in its prompt, and it then cites "form 990" in place of a link. The loader stored those as "Their website" with no link.

Pull request 85 fixed all three in `scripts/load-research-findings.mjs`: a reading that cites "form 990" is stored as the public Form 990 with the filing's page as its link, names and titles are re-cased, and a person an earlier load already proposed for that sponsor is held back and counted in the report. On the owner's word the second load was then deleted by its run id in the Supabase SQL editor, where every one of its rows was still pending, and the same 30 were loaded again with the same line and label. Read back in the SQL editor: every row of the new run has a link, no name is in capitals, and no sponsor has the same person twice. The 30 gained the website phone, people read from the site, and a fit suggestion each.

### The third load (2026-12-07)

The rest of the pass, every other active sponsor with a filing, on the owner's word. The owner chose to load it before a rep had worked through the 30, since nothing reaches a record until a rep accepts it and a load can be taken out by its run id. It was the same line without `--limit`, with its own label, and with two copies kept outside the repo in place of the originals: the pages without the flagged website phones, and the collected file with a person's phone blanked wherever it is really the sponsor's general number (found in code by comparing it with the filing phone and the website phone; the notes list the same sponsors under `phone_is_general_number`).

The dry run was run again just before and matched what the owner had seen. Read back in the SQL editor: every row of the run is pending, has a link to its source and belongs to the one charity; no name is in capitals; no sponsor has the same person twice. The loader held back the fit suggestion for the sponsors judged in the live checks, and the people the earlier loads had proposed. The run id and the counts are with the owner.

**To load a later pass**, dry-run first, show the owner the counts, and load on their word with a new `--label`.

What the loader does with the pass, read from its code on 2026-12-07:

- **People.** At most two per sponsor, and none already on the record. People from the site are taken only when the answer says the site is the sponsor's own; otherwise the Form 990 officer is the only one offered.
- **Fit.** One suggestion per sponsor, only when the quoted reason was found in the material, and none for a sponsor a rep has already judged.
- **The website phone.** Taken from `pages/<ein>.json` whenever the fetch picked one. It is not checked against the answer, so a sponsor whose site turned out to be a parent organization's still gets that site's number as a suggestion.
- **No flag leaves a sponsor or a field out.** To drop the phones marked `website_phone_looks_wrong`, pass `--pages` a copy of the folder, kept outside the repo, with `website_phone` removed from those files.

**To pick it up in another account or on another Mac.** Copy one pass's `out/` folder, without `xml/` and `irs/`, into `scripts/research-pilot/out/` of that checkout. The loader itself reads only `tier1.json`, `pages/` and `tier2_fable-5-2-sessions.jsonl`; `notes/` is what the owner reads first. Keep `prompts/` and `answers/` with them, so an answer can still be checked. The owner also puts the service role key in `.env.research.local` there, by hand and never through a chat, and the checkout needs `npm ci`. The project's address is public: it is in the built site.

A session in a git worktree should keep `out/` in the main checkout: a worktree's ignored files go with it when it is cleaned up.

**Before loading, read `out/notes/`.** There is one file per slice, by identifier only, and a `README.md` with the counts. A line is one of two kinds. Most are what the answering subagent reported, as a code and a few plain words. Lines marked `[code check]` were found in code over every answer, by `make_notes.py`, which sits in `out/notes/` beside them and is not in the repo. The checker cannot see any of these:

- **Emails paired with a person by inference: none this time.** The first pass met these. The second was briefed against them from the start, and a code check looked for any email that appears in the prompt only on a page's unnamed "Linked addresses and numbers" line. It found none.
- **Some website phones are the wrong number**: a fax, a branch office, a third party's number quoted on the page. `front_door()` in `tier2_fetch_sites.py` picked them, so they would be loaded as "Phone on their website" suggestions. The notes carry them as `website_phone_looks_wrong`. The owner chose on 2026-12-07 to leave them out of the first 30.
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

- **The Suggested panel against the real backend: passed on 2026-12-07**, as the owner in the browser pane, on the owner's word for each change. Accepting a suggested website put it on the record, raised the completeness score, marked the suggestion accepted with who and when, and took it out of the panel. Rejecting a suggested person marked that suggestion rejected and wrote nothing to the record.
- **The access rules: passed on 2026-12-07 in the database**, not through a second sign-in. In the SQL editor, a read-only query run as a real member of another charity (the `authenticated` role with that member's id) saw no suggestions, no runs and none of this charity's sponsors, so that member can neither see nor change a sponsor's fit. The owner's own account is a super admin and sees every charity, so it cannot stand in for this check.
- **A fit suggestion against the real backend: all three passed on 2026-12-07**, on three sponsors the owner named. Agree: the record took the verdict, scope and note, and the page shows "From a suggestion a rep agreed with". Disagree with a verdict picked: the record took only the verdict, and the page shows "Set by a rep". Disagree and Skip: the record did not change and still shows "Not judged yet". In all three the suggestion left the panel.
- **Who set a fit, in the database: passed on 2026-12-07.** Read as the signed-in owner after the checks above: `fit_set_by` is the person who pressed, `fit_set_at` the time, `fit_source` is `suggestion` after Agree (with the suggestion's id) and `rep` after a picked verdict, and `audit_log` has an update on the sponsor by that person at that time.

Gotchas met along the way:

- Every session's browser pane shares one sign-in to the live site and one active charity. The app's Sign out ends the account's sessions everywhere, so a sign-out in one pane or simulator drops the others within the hour. Read the charity in the top bar right before any change.
- The app's safety check does not let a session change a live record, or run a delete in the SQL editor, until the owner has said yes to that change in so many words.
- There is no `.env` in the repo and no test framework, so the app cannot reach a backend locally. The browser check used a temporary page that answered the Supabase calls from memory; it was not committed.
- A browser that had the site open before can serve the old build on its first load. Reload once before judging.
- A sponsor with no public Form 990 e-filing gets no suggestions and needs a rep.
- Some sponsor sites refuse automated readers; those sponsors get filing facts only.
- The Form 990 has no email field. Emails only come from a sponsor's site or a web search, and only when the page lists one for that person.
- `tier2_fetch_sites.py` and `tier2_judge.py` read the EIN as the first tab-separated column and do not trim the line, so a list with one bare EIN per line matches nothing and every sponsor is reported as "no website in filing". Give the list a second column (any word after a tab).
- `verify_tier3.py` matches a person by the last word of the name, so a trailing credential ("Esq.", "CAP") can cause a false "name not on page".
- The fix for typed letters being lost on the Update form (pull request 6) was checked the same way, not on the live site. Type a name letter by letter into a contact once to confirm.
