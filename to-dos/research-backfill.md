---
name: "Research backfill: fill in each sponsor's website, phones and people from public sources, for reps to accept"
number: 2
group: open
status: asked 2026-12-04 by the owner · pilot run, review panel and database change shipped the same day (pull request 5) · paused by the owner before anything was loaded
summary: >
  Reps look up each donor-advised fund sponsor's website, phone and a person to call by hand.
  Scripts can gather most of that from public sources and put each fact in front of a rep as a
  suggestion. The scripts, the two phone fields, the holding tables and the Suggested panel are
  built. No suggestions have been loaded yet, and four of the owner's decisions are open.
next: Load the public-filing facts for a small batch of sponsors and have a rep work through them in the Suggested panel. Whoever picks this up, with the owner's OK to write to the database.
size: L as a run of steps, most of them running scripts that exist (only bulk-accept and a web-search runner need new code)
blocker: None for loading filing facts. People and fit suggestions wait on a Claude API key and the owner's fit rule.
---

# Research backfill (#2)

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

1. **The fit rule.** One or two sentences on which sponsors are worth keeping. `FIT_RULE` in `scripts/research-pilot/tier2_judge.py` is a guess and agreed poorly with reps on kept sponsors. Until it is replaced, fit suggestions stay out (the loader only includes them with `--with-fit`).
2. **Review everything, or bulk-accept filing facts?** One-by-one review is several clicks a sponsor. The alternative is to bulk-accept the website and the two phones where the record is blank, and keep people for rep review. Bulk-accept is not built.
3. **Claude API key.** Who holds it and where the scripts run. Without one, the Claude step has to go through agent sessions, as it did in the pilot.
4. **Web search for the remaining kept sponsors.** A first batch was done; whether to run the rest.

## Where it plugs in

Built and merged in pull request 5:

- **Database.** `customers.filing_phone` and `customers.website_phone`; `research_runs` and `research_findings`. The file is `supabase/migrations/20261204200000_research_findings.sql`. It was applied to the shared project on 2026-12-04 as migration `research_findings` (version `20261204203402`). Members can read their charity's suggestions and change only `status` and `applied_value`; only the service role can insert. Neither phone counts toward the completeness score.
- **The Suggested panel.** `src/components/SuggestedPanel.tsx`, with `src/state/research.ts` and `src/lib/research.ts`. Accept and Edit save through the same mutations as a value a rep types. A suggested person fills the empty primary contact before adding a new row.
- **The two phone fields.** On the Update form (`PHONE_FIELDS` in `src/routes/Update.tsx`) and on the Contact page (`src/routes/contact/CompanyOverview.tsx`).
- **The loader.** `scripts/load-research-findings.mjs`. Its header explains every flag. It proposes a value only where the record has none, and never repeats a value already proposed or rejected.
- **The pilot scripts.** `scripts/research-pilot/`; the README there has what each one does, the run order and what leaves the machine.

Not in the repo: the pilot output. It sits in `scripts/research-pilot/out/` on the machine that ran the pilot, which is git-ignored. It can be rebuilt (step 2 of the plan). The measurements and pilot results are in a private write-up, "Research backfill: findings and plan"; ask the owner for access.

## The plan

In order. Only steps 3 and 7 need new code.

1. **Check the app.** The Update page shows "Phone on the Form 990" and "Phone on their website" under Website, and a value typed into either sticks. The Suggested panel stays hidden until suggestions are loaded.

2. **Get the pilot output.** If `scripts/research-pilot/out/tier1.json` is not on your machine, rebuild it with the tier 1 run order in `scripts/research-pilot/README.md`. It downloads about 540 MB of public Form 990 files and uses no AI. The sponsor EINs come from the public `daf_eins` list in daftooling's `bootstrap.json`.

3. **Bulk-accept, if the owner picks it** (open question 2). New code: a way to accept the website and both phones for many records at once, where the record is blank.

4. **Load the filing facts.** Dry-run first. With the database env set it reads customers, writes nothing and prints counts:

   ```bash
   SUPABASE_URL=https://<project>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<key> \
   node scripts/load-research-findings.mjs --charity <charity uuid> \
     --tier1 scripts/research-pilot/out/tier1.json --dry-run
   ```

   Then load a small batch (`--limit 30`), have a rep work through it, and only then load the rest.

5. **Read the rest of the sponsor websites** for the front-door phone: `scripts/research-pilot/tier2_fetch_sites.py`. It takes a file with one EIN per line (first tab-separated column), honours robots.txt, asks one page a second and reads at most six pages a site. No AI. Pass the pages folder to the loader with `--pages`.

6. **Have Claude read those pages for people**, and for fit once there is a rule: `scripts/research-pilot/tier2_judge.py`. Needs Claude API credentials. Run it with `--dry-run` first to see the token count. Pass the result to the loader with `--tier2`.

7. **Web search for kept sponsors**, if the owner wants the rest. There is no API runner; the first batch ran through agent sessions using `tier3_inputs.py`, `read_page.py` and `verify_tier3.py`. A real runner should enforce the search and page limits in code: two agents in the first batch read more pages than they were told to. Pass verified results to the loader with `--tier3`.

8. **Reps review** in the Suggested panel.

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

What was not checked, and is the live-test recipe for whoever loads the first batch:

- **The loader's insert path.** It has only run with `--dry-run` and no database. Run the dry-run with the database env, then `--limit 30`.
- **The Suggested panel against the real backend.** After the first load, open one of the loaded sponsors on the Update page, accept one suggestion and reject another, and confirm the record changed and both suggestions left the panel.
- **The access rules with a real member sign-in.** A member of another charity should see no suggestions for this one.

Gotchas met along the way:

- There is no `.env` in the repo and no test framework, so the app cannot reach a backend locally. The browser check used a temporary page that answered the Supabase calls from memory; it was not committed.
- A browser that had the site open before can serve the old build on its first load. Reload once before judging.
- A sponsor with no public Form 990 e-filing gets no suggestions and needs a rep.
- Some sponsor sites refuse automated readers; those sponsors get filing facts only.
- The Form 990 has no email field. Emails only come from a sponsor's site or a web search, and only when the page lists one for that person.
- `verify_tier3.py` matches a person by the last word of the name, so a trailing credential ("Esq.", "CAP") can cause a false "name not on page".
- The fix for typed letters being lost on the Update form (pull request 6) was checked the same way, not on the live site. Type a name letter by letter into a contact once to confirm.
