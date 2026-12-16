# Research for Prepared for You

A rep opens Today → Prepared for You → Research queue. The team can see the estimate of morning coverage, follow a pending suggestion to Update, check the evidence and accept, edit or reject it. No research operation opens an approach, sends a message or changes the team's saved contacts. A rep's explicit acceptance or edit adds a contact.

## How much research is needed?

The initial target is 14 days of five named email matches per active rep. Two reps need ten each morning and 140 in reserve. A pool of 24 covers two full mornings. Counts are estimates, since preferences, new contact activity and passes can change who qualifies. A phone or a pending agent suggestion does not buy a day of email coverage.

1. At minute 7 each hour, the database measures supply across saved organizations, using matching, eligibility and hold rules from the morning job. An eligible organization without a named email can become a research assignment. A team below target can claim work. Higher fit and nearby organizations get priority among unchecked records.
2. At minutes 12 and 42, the staff reader checks at most two assignments per run across teams. It revisits a limited list of previously researched public staff pages frozen at migration time. The sponsor's current domain must still match. It checks robots rules and skips redirects, ambiguous listings and pages exceeding the time or size limit. It looks for a previously known person and role with a published same-domain work email in the same short block. This is a conservative recheck of known pages. A new site needs a connected agent.
3. An approved agent can take other assignments. The copyable brief in the queue gives it a five-sponsor stopping point. Each reservation expires after 30 minutes. The assigned account alone can return its ticket. Unavailable pages and unsuccessful searches get a cooldown. Other agents can check a sponsor where the automated reader failed.
4. A matching name, role, direct address, source and excerpt create a pending research finding with attribution. Suppressed, duplicate and previously rejected addresses are excluded. Agent suggestions have low confidence until reviewed. They cannot appear as morning recipients by themselves. Accepting a suggestion in the app locks the finding and saves its title and contact together. A reviewed address can count on the next measurement and enter a future batch. Existing scheduled batches are left alone.

## Operations

Use the established Charity Tooling release procedure. Apply the agent_research_queue migration and deploy staff-reader with JWT verification enabled. Deploy the MCP Worker separately from the released main checkout. Run private.measure_research() once to initialize. Check private.research_supply, aggregate task counts and recent cron results. Invoke private.start_staff_reader() to check the service path. Verify only response status and counts. A successful cron dispatch alone does not prove the reader ran.

To pause automatic checks, pause charity-staff-reader in Cron. The existing REP_WORK_WRITES switch also governs agent reservations and submissions through MCP. The independent hourly measurement and the original morning job can continue. The reader uses the existing scheduler channel. No model subscription or additional user connection is required for its limited page checks.

A full reserve is a target. If the eligible list is too short, source additional suitable sponsors or have an approved agent research official pages using the queue. Watch the number reviewed and accepted before expanding the reader's source list. Never relax holds or manufacture contact information to meet the target.

## Rehearsal

Run the database suites, offline scripts, MCP typecheck and tests, and the prepared phone walkthrough. They cover team separation, exclusive tickets, source checks, stale reviews, duplicate suppression, ambiguous pages, a browser review decision and the transition to a saved email. Use the fictional preview to check the layout. Never contact a sponsor as a release test.
