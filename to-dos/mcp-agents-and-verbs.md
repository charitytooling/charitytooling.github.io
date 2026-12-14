---
name: "MCP server: a person sees and takes back the agents they approved, and an agent gets verbs for a rep's daily work"
number: 15
phase: 2
title: Approved agents
stage: Live checks
group: gated
status: listed 2026-12-08 under "Seen and not built" on card #13 · asked for as a card 2026-12-10 by the owner · step 2, the reading verbs, is merged as pull request 122 · the Worker was deployed 2026-12-10 at version 0.3.0, so the reading verbs are live · step 1, Agents in Settings, is merged as pull request 127 and not yet seen with a real agent · step 3, the writing verbs, is merged as pull request 130 · the owner answered the open question with yes on 2026-12-10, and the writing verbs were switched on and deployed the same day · no verb has yet been called by an agent · step 4, card #11's two ways of adding a person, is merged as pull request 152 · the Worker was deployed at version 0.4.0 on 2026-12-10, at the owner's word, so all 28 verbs are live · every step of the card is built · checked again at the end of 2026-12-10, when that day's sessions wound down: still version 0.4.0, still waiting on card #13 · on 2026-12-13 an agent signed in as a test Rep and then as the owner, and every verb of the card but `add_user` was called in a sandbox charity: all answered rightly but for two faults in the reading verbs, mended in pull request 364 as version 0.4.1 · a session deployed it from `main` at about 04:24 UTC on 2026-12-13, and both mends were read back on the live site · left: a call note and the refusal of a teammate's follow-up, untried
summary: >
  The MCP server at mcp.charitytooling.com started with 18 verbs, all about charities and
  accounts. This card added what was left out: a screen where a person sees and takes back
  the agents they approved, and verbs for a rep's daily work (sponsors, notes, follow-ups,
  donations) and for card #11's ways of adding a person. All of it is built, merged and
  deployed. All of it but `add_user` was tried on the live site on 2026-12-13, in a sandbox
  charity; two faults in the reading verbs were mended in version 0.4.1, deployed and read back the same day.
next: Use a test account to verify a call note and the teammate task restriction.
size: L as a train of four (M · M · M · S); all four are merged
blocker: One more `/mcp` sign-in, as a test account, for the two things left untried.
---

# MCP server: agents and verbs (#15)

## 2026-12-13 · Two teammates in the offline test

The Worker test in `mcp/test/e2e.test.mjs` now follows one sponsor across two accounts. Ada sees Rex’s agent-written call note, the new contact time and Rex’s lock. The Worker refuses Rex’s attempt to complete Ada’s follow-up. Ada can still complete it, and Rex sees the change. All 19 scenarios passed with fictional records. The live check stays open for both steps with a test Rep in a sandbox charity.

## Pick up from here

Written 2026-12-10 and brought up to date on 2026-12-13, after the live check, for whoever picks this card up next, on any computer. Everything is in the repo: nothing about this card lives only on the computer it was built on.

**Where it is.** All four steps are built, merged and live. On 2026-12-13 every verb of this card but `add_user` was called on the live site, in a sandbox charity, by an agent in Claude Code. All answered rightly but for two faults in the reading verbs. Both are mended in pull request 364, as version 0.4.1, with a case each in `mcp/test/`. **Version 0.4.1 is deployed,** at about 04:24 UTC on 2026-12-13, and both mends were read on the live site.

**Check it in one line:** `curl https://mcp.charitytooling.com/` answers "version 0.4.1. Notes and follow-ups: read and write." since the deploy of 2026-12-13.

**The live check of 2026-12-13,** 02:17 to 02:33 UTC, from Claude Code on the owner's Mac, on version 0.4.0. Calls went one at a time: four sent at once dropped the connection, and the note sent in that batch had to be read back to learn it had not been written.

As a test account that is a Rep, in the first sandbox charity, on "Test sponsor, card 17":

- **`whoami`** named the test account and its two charities, a rep in both.
- **`list_sponsors` with a state, `list_notes`, `list_follow_ups` and `list_donations`: right.** `list_donations` showed the check number a rep typed, and its total matched the two gifts. No gift paid by card was there, so the emptied reference was not seen.
- **`get_sponsor`: right in shape, with one fault.** Address, the people, fit, open follow-ups and nobody locked in were all there. **It gave a giving total of 0 for a sponsor whose gifts came to $37.00.** It passed on `customers.giving_total_cents`, a column nothing fills; the sponsor's page adds up the gifts. Mended: the verb adds them up too.
- **`find_sponsors` and `list_sponsors` by part of the name: right, with one fault.** "Test sponsor" found three sponsors. **"Test sponsor, card 17", typed whole, found none,** because the verbs turned the comma into a space. Mended: a comma, a parenthesis, `%`, `_` and `*` each match any one character.
- **`add_note`, kind research:** written, its first line "Written by an agent." Afterwards the sponsor was not marked contacted and nobody was locked in on it.
- **`add_follow_up`:** written, belonging to the test account, and `list_follow_ups` showed it.
- **`complete_follow_up`** on it: open to done, and gone from the sponsor's open follow-ups.
- **What a rep's agent is refused:** `list_members` came back empty; `update_charity_settings` answered "Nothing was changed."; `invite_user`, to an address at example.com, answered that the account is not allowed, and nothing was sent.
- **A note's author can come back with no name.** A note written by a super admin who is not a member of the charity had no name and no email under `written_by`: a Rep cannot read that account. The database's rule, not a fault of the verb.

As the owner, a super admin, with a sandbox charity's id on every call:

- **`list_members`** on both sandbox charities: both test accounts an active Rep in both.
- **`add_member`, three answers that change nothing.** For an account already in: "Already a member as rep. Nothing was changed." For a membership that is turned off: "Already a member as rep, and turned off. set_member_active lets them back in. Nothing was changed." For the owner's own account: "That is your own account. Change your own access in the app, not through an agent."
- **`add_member`'s insert, and `remove_member`,** on the owner's yes in chat. `remove_member` took the second test account out of the second sandbox charity, `add_member` put it back as a rep, with nobody emailed, and `list_members` showed it active. Its joined date in that charity is now 2026-12-13; nothing else changed.
- **An owner's agent cannot tell a sandbox charity from a real one.** `list_charities` lists every charity and carries no sandbox mark, and no note or card holds a charity's id. The two ids came from the test Rep's `whoami`. So a check as the owner starts as a test account, or with an id the owner gives.

**The deploy and read-back of 2026-12-13,** about 04:24 UTC, on the run's standing yes to a Worker deploy from `main` after its pull request merged. The owner signed Wrangler in on the Mac; the session never did. Wrangler 4.171.1 on Node 23.7 deployed a copy of `main`'s `mcp/`, checked identical to the merged 0.4.1, to the custom domain. Then the three checks passed: `curl` names version 0.4.1, a `POST` to `/mcp` with no sign-in gets `401` with `WWW-Authenticate` pointing at the metadata, and the metadata names the project's Supabase Auth. Through the agent still signed in as the owner, in the first sandbox charity: `find_sponsors` with "Test sponsor, card 17", comma and all, found it and "Test sponsor, card 17, no email"; `get_sponsor` on it gave a giving total of 3700, the two check gifts' sum.

**Left on the live site,** in the first sandbox charity, on "Test sponsor, card 17": one follow-up, done, "TEST follow-up from card 15's live check". It stays: nothing in the app deletes a follow-up, and no verb does. Marked done, it counts nowhere, and shows only on that sponsor's timeline as "Done". The test note was deleted in the app by a walker at about 02:42 UTC on 2026-12-13.

**What is left, in order.**

1. **The Worker's deploy of 0.4.1.** Done 2026-12-13: `curl` reads 0.4.1.
2. **A second look at the two mends on the live site.** Done 2026-12-13: the comma name is found, and the giving total is 3700.
3. **Two things not tried.** They need one more `/mcp` sign-in as a test account: as the owner, a super admin, the refusal cannot be seen. A call, email or meeting note, which marks the sponsor contacted and can lock the person in: left alone on 2026-12-13 because walkers were using the test sponsors. And `complete_follow_up` on a teammate's follow-up, which should be refused: no such follow-up existed.
4. **`add_user`** waits for an address the owner types in chat, because it sends a real invitation. Also not written down: what the approval screen and the row in Settings, Agents showed. Both are on the Owner's list, card #24.

The card stays open until 3 is done. Then it can be retired under "When a card counts as shipped" in `to-dos/README.md`; 4 is already the owner's.

**Whose sign-in, for which step.** A verb runs as whoever approved the agent that calls it, and the agent is the one in the session doing the check. That session needs the server in Claude Code's config and a sign-in through `/mcp`. A session never signs in or approves an agent itself. What 2026-12-13 taught:

- **The server is in the owner's user config on the owner's Mac** (`claude mcp add --transport http -s user charitytooling https://mcp.charitytooling.com/mcp`), so every new session there lists it. `claude mcp remove charitytooling -s user` takes it out. The agent approved last, as the owner, stays approved until the owner presses Take back in Settings, Agents.
- **To approve as a test account,** sign the test account in first in a private browser window (`#/test-sign-in`, "Ask to sign in", and the label approved on Admin, Test sign-ins), then open the address `/mcp` gives in that window. `/mcp` also opens that address in the usual browser by itself, and Approve pressed there approves as the owner: that happened on the first try, and `whoami` showed it.
- **To change who the agent is,** clear the server's authentication in `/mcp` and sign in again.
- **The approval screen names the account first** (pull request 392, 2026-12-13, at the owner's ask: "I'd rather be signed in as a different account"): "You are signed in as …", Continue, and "Not you? Use a different account". "Not you?" signs out in that browser only and goes to sign in; after any sign-in, Test device included, the browser comes back to the same request and names the new account. The request is read only after Continue, because Supabase ties a pending request to the first account that reads it and answers any other "authorization not found". So a test account can now be reached from the window `/mcp` opened: "Not you?", "Test device", the label approved on Admin, Test sign-ins, then Continue and Approve as the test account. Not yet seen live.
- **The sign-in was lost once** between two steps a few minutes apart; `/mcp` and a new sign-in brought it back.
- **Steps as the owner come after the steps as a test account,** for the charity ids: see above.

If a verb fails on real data, the cause is most likely a column name the stand-in has and the database does not, or a database rule the stand-in plays differently. The fix goes under `mcp/`, with a case in `mcp/test/`, then a deploy.

**To work on the Worker from another computer:**

- Node 22.12 or newer. Wrangler needs it, and `npm ci` and `npm test` in `mcp/` should run with the same Node that will deploy.
- `cd mcp`, `npm ci`, `npm test`. The test runs on a stand-in and touches nothing live.
- A deploy needs a Cloudflare sign-in that can reach the account the Worker is in: `npx wrangler login`, then `npx wrangler whoami`. The two secrets, `SUPABASE_URL` and `SUPABASE_ANON_KEY`, are already set on the Worker and stay set; check with `npx wrangler secret list`. `mcp/README.md`, "Deploying a change", has the rest.
- A merge to `main` deploys the site, never the Worker. The owner's standing go-ahead to commit, push and merge does not cover the Worker's deploy: ask for each one.

**Every pull request of this card,** all merged: 122 (reading verbs), 127 (Settings, Agents), 130 (writing verbs, built switched off), 141 (first deploy recorded), 144 (switch on), 152 (`add_member` and `add_user`), 155 (0.4.0 deploy recorded), 364 (the two mends, version 0.4.1). Their branches, all named `card-15-…`, are left on GitHub and can be deleted.

## The ask

On 2026-12-07 the owner asked for the server itself: "I would like to build MCP verbs to assist an agent like us. Updating charities, adding users, changing users and finding information." Card #13's session listed what that build left out. On 2026-12-10 the owner asked whether there were punch list items for things still to build, was shown that list, and said: "Write the cards and then open sessions to do them".

## What existed when the card was written

Kept so the reasons are not worked out again. Each point is now out of date; "Where it stands" has what is true.

- **The server** is `mcp/`: a Cloudflare Worker. `mcp/README.md` has how it works, the table of verbs (18 then, 28 now), what is left out on purpose and "What approving an agent means". Read all of it first.
- **The verbs** were in `mcp/src/verbs/`: `find.ts`, `charities.ts`, `users.ts`. `sponsors.ts` and `work.ts` were added by this card. Every verb runs as the person who approved the agent, so the database's own rules decide.
- **The approval screen** is `src/routes/OAuthConsent.tsx`, at `#/oauth/consent`. It uses `supabase.auth.oauth.getAuthorizationDetails`, `approveAuthorization` and `denyAuthorization`.
- **Taking an approval back** was done only in the Supabase dashboard, under Authentication, OAuth Apps, or by switching the OAuth server off for everyone. Settings, Agents now does it for one person's own agents; the dashboard still works.
- **The sign-in library** mentioned `listGrants` and `revokeGrant`. They are what Settings, Agents is built on: see "Where it stands".
- **Card #13 was the live check** of what was built before this card. It passed on 2026-12-11, signed in as the owner, and is retired.

## What waits on the owner

Out of date since 2026-12-13: the first tries below were made that day, all but `add_user`. "Pick up from here" has what passed and what is left. Kept for the reasons.

1. **Card #13's live check:** done on 2026-12-11. An agent signed in as the owner and called `whoami`; Take back was pressed in Settings, Agents and bit on the next call. This card's five reading verbs were not among the verbs called, so their first call on the real database is still to come.
2. **The first try of the three writing verbs,** after that check, as a rep in a sandbox charity only: "How to verify" has the recipe. They are offered to every approved agent from the deploy on, so until this is done they are live and unproven.
3. **The first try of step 4's two verbs,** after card #13's check: `add_member` with a test account in a sandbox charity; `add_user` with a new address sends a real email, so the address comes from the owner, in chat.

Done on 2026-12-10, at the owner's word: the Worker's deploy, three times; the answer to the open question, which was yes; and step 4. `curl https://mcp.charitytooling.com/` says "version 0.4.0. Notes and follow-ups: read and write."

Nothing is left for a session to build: all four steps are merged.

## Where it stands, 2026-12-10

- **Step 2, the reading verbs, is merged as pull request 122 and live since the deploy of 2026-12-10.** Five verbs in `mcp/src/verbs/sponsors.ts`: `list_sponsors` (by state, tag, fit and part of the name), `get_sponsor`, `list_notes`, `list_follow_ups` and `list_donations`. All read-only, each run as the signed-in person. `npm test` in `mcp/` passes with cases for what a rep gets, what another charity's member cannot see, and what is left out.
- **The Worker runs version 0.4.0, deployed on 2026-12-10.** That day it was deployed three times: 0.3.0 with the switch off, 0.3.0 with it on after the owner's yes, then 0.4.0 for step 4. Seen after the last deploy: `curl https://mcp.charitytooling.com/` says "version 0.4.0. Notes and follow-ups: read and write.", a call to `/mcp` with no sign-in is refused with 401 and points at the sign-in metadata, that metadata answers, and the two secrets are still set. Not seen: any verb called by a signed-in agent.
- **Nothing here has met the real database.** The test's stand-in plays the row rules by hand. The first live call of each verb is its proof, as a rep in a sandbox charity, after card #13's check.
- **Step 1, Agents in Settings, is merged as pull request 127 and live with the site.** `src/routes/settings/AgentsSection.tsx` and `src/state/agents.ts`. Each agent the signed-in person approved, by the name it gave, with the day it was approved, the site it named and **Take back**, which asks first. Hidden when the person has approved none and when the server does not answer, so today nobody sees it: no agent has been approved yet.
- **It can be built, and this is what was found.** The installed `@supabase/auth-js` (2.106.1) has `supabase.auth.oauth.listGrants()` and `revokeGrant({ clientId })`. They call Supabase Auth at `GET` and `DELETE /auth/v1/user/oauth/grants` with the person's own sign-in, and Supabase's guide for the OAuth server has a section, "Managing user grants", that says a user lists and revokes their own. No master key and no function of ours is involved. Revoking "marks consent as revoked, deletes active sessions for that OAuth client, and invalidates associated refresh tokens".
- **What has not been seen:** the project's real answer. Supabase's guide shows a grant as `client_id`, `client_name`, `created_at`; the library's types say `client: { id, name, uri }`, `granted_at`. The screen reads both. It was checked at phone width against a local stand-in with no agent, one and several, a refusal, and both themes.
- **Step 3, the writing verbs, is merged as pull request 130 and switched on since 2026-12-10.** `mcp/src/verbs/work.ts`: `add_note`, `add_follow_up` and `complete_follow_up`. They were built to the recommended answer to the open question below and kept behind a switch until the owner answered. The owner said yes, so `REP_WORK_WRITES` in `mcp/wrangler.jsonc` reads `"on"` and the Worker was deployed with it: every approved agent is offered the three. None has been called on the real database. `mcp/README.md`, "The switch for notes and follow-ups", has what "on" means for teammates and how to turn it off.
- **Step 4, card #11's two ways of adding a person, is merged as pull request 152 and live since the deploy of 2026-12-10.** The owner asked for it, and for its deploy, that day. `mcp/src/verbs/users.ts`, version 0.4.0, 28 verbs in all:
  - `add_member` puts an account that exists straight into one charity. It writes the row Admin, Users writes, joined now, and emails nobody. It works on an account the signed-in person can see: every account for a super admin, their own charities' members for a charity's admin, who is pointed at `invite_user` for anyone else. A membership already there is left as it is. It refuses the person's own account.
  - `add_user` adds one person by email address to up to ten charities in one role, as Add a user does: `invite-user` for the first charity, then the others written directly, each with a waiting line (`create_invite_code`) when the address is new. One email for a new address, none for an account that already signs in. It answers with what happened in each charity.
  - Neither is behind the switch. Neither passes on a join code: the test looks for both codes in every answer.
  - `npm test` passes 19 of 19 on a stand-in. Neither verb has met the real database or the real `invite-user`, and card #11's own screens have not written on the live site yet either.

## The decision

Made: the owner took all four steps and the recommended answer to the open question below. What was recommended:

1. **"Agents" in Settings.** Each agent the person approved, by the name it gave, with when it was approved and **Take back**. Hidden when the person has approved none, and when the server does not answer.
2. **Reading verbs first.** One sponsor's record; a charity's sponsors by filter (state, tag, fit); a sponsor's notes; a person's open follow-ups; a sponsor's donations. All read-only.
3. **Then writing verbs for a rep's own work:** add a note, add a follow-up, mark a follow-up done. Each writes what the app's own screen writes, under the same rules, and says in its answer what changed.
4. **Card #11's two ways of adding a person:** put an account that exists straight into a charity, and add one person to several charities.

Left out on purpose, and to stay out unless the owner says otherwise:

- **Recording a donation.** It sends a receipt to a donor.
- **Sending an email, placing a call, or anything else that reaches a sponsor.**
- **Deleting or archiving a sponsor.**
- **Bank details, Stripe, sender addresses, sign-in links and join codes**, as `mcp/README.md` already says.

Asked of the owner, and answered:

- **May an agent write notes and follow-ups at all**, or read only? A note opens a locked-in approach (card #6), so an agent's note has an effect on teammates. Recommended: yes, and the note's words say an agent wrote it. **Answered 2026-12-10: yes.** The owner was asked "May an agent add notes and follow-ups, as card #15 recommends?" and answered "Yes, switch on".
  - **What that did:** `REP_WORK_WRITES` is `"on"` in `mcp/wrangler.jsonc`, and the Worker was deployed with it the same day. Still to do: try the three verbs in a sandbox charity before anywhere else.
  - **To go back to read only:** set it to `"off"`, merge and deploy. Notes and follow-ups already written stay.
  - Choices made inside the recommendation, which the owner has not been asked about one by one and can change: the line is "Written by an agent." and is the note's first line; a follow-up's words are not marked; a call, email or meeting note is allowed and does what it does in the app (marks the sponsor contacted, can open an approach); a teammate's follow-up is not marked done by an agent, though the app lets any member do it; a note cannot be edited or deleted from here.

## The plan

Each step is one pull request. The site's check is `npm run lint` and `npm run build`; the server's is `npm test` in `mcp/`, which runs on a stand-in and touches nothing live.

1. **Agents in Settings (M).** Done: pull request 127. The site only. Not yet seen with a real agent.
2. **Reading verbs (M).** Done: pull request 122. `mcp/src/verbs/sponsors.ts`, with cases added to `mcp/test/e2e.test.mjs` and `mock-supabase.mjs`. Deployed 2026-12-10.
3. **Writing verbs for notes and follow-ups (M).** Done: pull request 130, with a case for each refusal. Switched on and deployed 2026-12-10, after the owner's yes.
4. **Card #11's verbs (S).** Done: pull request 152. `add_member` and `add_user` in `mcp/src/verbs/users.ts`. Deployed 2026-12-10.

A merge deploys the site and not the Worker. The Worker is deployed by hand: `mcp/README.md`, "Switching it on", step 4.

## How to verify

- `npm test` in `mcp/` for every verb: what a member gets, what a rep is refused, what another charity's member cannot see.
- The Agents screen against a stand-in, with no agent, one and several.
- On the live site, as part of card #13's check or after it: approve an agent, reload Settings and see it under Agents with its name and today's date, press Take back and answer the question, see the row go, and see the agent refused on its next call. Write down the shape of the row if the name or the date is missing: that is the server answering in a shape the screen does not read.
- If Settings shows no Agents section for a person who has just approved an agent, the server did not answer the list. In the browser's network panel, look at the request to `/auth/v1/user/oauth/grants`.

- Now that the Worker is deployed, as a rep in a sandbox charity: `list_sponsors` with a state, `get_sponsor` on one of them, then `list_notes`, `list_follow_ups` and `list_donations`, each read against the app. A gift paid by card shows no reference; a check shows its number.

- The switch is on, so once card #13's check has passed, in a sandbox charity only, as a rep: `add_note` with kind research, read it on the sponsor's page and see its first line; `add_note` with kind call on a sponsor nobody holds, and see the lock and "last contacted" in the app; `add_follow_up`, see it on the Calendar; `complete_follow_up` on it; then `complete_follow_up` on an admin's follow-up, which is refused. Delete the test notes in the app afterwards, within 24 hours or as an admin.

- Version 0.4.0 is deployed, so once card #13's check has passed, as the owner: `find_user` for a test account, `add_member` to put it in a sandbox charity as a rep, see it under that charity's Members with today's date and on Admin, Users; then `set_member_active` to take it out. Ask the owner before touching a test account. `add_user` is tried with an address the owner gives in chat: it sends a real invitation email.

Gotchas:

- **A card gift's `reference` is Stripe's payment id.** The Stripe webhook writes it there. `list_donations` blanks a reference that looks like one, and never asks for `stripe_payment_intent_id` or `receipt_storage_path`.
- **A read that names a column the database lacks is refused whole.** The reading verbs ask for the newer columns (fit, a person's title, a follow-up's person, owner and time) and ask again without them if the database says one is missing.
- **Every agent that registers itself gets its own entry.** With dynamic registration on, two installs of the same agent are two rows with the same name; the day approved tells them apart.
- **Take back does not reach a token already handed out for up to an hour,** if the agent uses it on the database directly. Through the Worker it should stop on the next call, because the Worker asks Supabase about the token every time. Neither has been seen.
- **A session was not let ask the live API which migrations have run,** even signed out with the site's public key. The owner can, in the Supabase dashboard.

- **`add_user` changes more in the first charity than in the others.** The first goes through `invite-user`, which for an account that already signs in sets the role to the one asked for and puts a taken-out member back. The others are plain inserts, so a membership already there is left as it is. The verb says so to the agent.
- **Wrangler needs Node 22.12 or newer.** On a computer with an older `node`, put a newer one first on the path for the deploy.
- **Two Nodes of different kinds on one Mac do not share packages.** One for Apple silicon and one for Intel under Rosetta install different builds of esbuild, so `npm ci` and `npm test` in `mcp/` go with the same Node. The test used to hang on that; it now stops with esbuild's own message. The Mac this card was built on was such a Mac: `node` 20.0.0 for Apple silicon and Homebrew's Node 23 for Intel at `/usr/local/opt/node@23/bin`, which ran the deploys. Its `/usr/local/opt/node@22` is a link to the same Node 23.7.0: there is no Node 22 on it.
- **An approved agent holds its person's own sign-in.** The verbs are a short list, the token is not. Nothing built here should hand out a way into another account: see `isOAuthClientToken` in `supabase/functions/_shared/supabase.ts`.
- **Writes on the live site go in a sandbox charity only** ("Test accounts" in `to-dos/README.md` has the two).
