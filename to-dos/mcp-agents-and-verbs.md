---
name: "MCP server: a person sees and takes back the agents they approved, and an agent gets verbs for a rep's daily work"
number: 15
group: gated
status: listed 2026-12-08 under "Seen and not built" on card #13 · asked for as a card 2026-12-10 by the owner · step 2, the reading verbs, is merged as pull request 122 · the Worker was deployed 2026-12-10 at version 0.3.0, so the reading verbs are live · step 1, Agents in Settings, is merged as pull request 127 and not yet seen with a real agent · step 3, the writing verbs, is merged as pull request 130 · the owner answered the open question with yes on 2026-12-10, and the writing verbs were switched on and deployed the same day · no verb has yet been called by an agent · step 4, card #11's two ways of adding a person, is merged as pull request 152 · the Worker was deployed at version 0.4.0 on 2026-12-10, at the owner's word, so all 28 verbs are live · every step of the card is built · checked again at the end of 2026-12-10, when that day's sessions wound down: still version 0.4.0, still waiting on card #13
summary: >
  The MCP server at mcp.charitytooling.com started with 18 verbs, all about charities and
  accounts. This card added what was left out: a screen where a person sees and takes back
  the agents they approved, and verbs for a rep's daily work (sponsors, notes, follow-ups,
  donations) and for card #11's ways of adding a person. All of it is built, merged and
  deployed. None of it has been used on real data yet.
next: Card #13's live check passed on 2026-12-11 and that card is retired, so the wait is over. The owner signs an agent in again with `/mcp`. Then, in a sandbox charity only, the reading verbs, the three writing verbs and `add_member`; `add_user` with an address the owner gives. "Pick up from here" has the order, whose sign-in each step needs, and what another computer needs.
size: L as a train of four (M · M · M · S); all four are merged
blocker: The owner's sign-in with `/mcp`, as the owner and then as a test account. Card #13's live check, which this card waited on, passed on 2026-12-11.
---

# MCP server: agents and verbs (#15)

## Pick up from here

Written 2026-12-10, for whoever picks this card up next, on any computer. Everything is in the repo: nothing about this card lives only on the computer it was built on.

**Where it is.** All four steps are built, merged to `main` and live. The site has Settings, Agents. The Worker at mcp.charitytooling.com runs version 0.4.0 with 28 verbs, deployed from `main` at `1a3374c`, with notes and follow-ups switched on. Nothing is waiting to be merged or deployed: the one later commit under `mcp/` on `main` changes `mcp/README.md` only. **No agent has signed in yet, so not one verb has been called on real data.** Checked again at the end of 2026-12-10: the check below said 0.4.0, `npm test` in `mcp/` passed 19 of 19, and card #13's check had not been done.

**Check it in one line:** `curl https://mcp.charitytooling.com/` should answer "version 0.4.0. Notes and follow-ups: read and write." If the version is older, `main` has something not yet deployed. A change of code that kept the version shows here: `git log --oneline 1a3374c..origin/main -- mcp/src mcp/wrangler.jsonc mcp/package.json` should list nothing.

**What comes next, in order.** Each is the owner's to do or to ask for. "How to verify" below has the steps for each.

1. **Card #13's live check: passed on 2026-12-11, and the card is retired.** An agent in Claude Code signed in as the owner and called `whoami`, six reading verbs and two settings verbs in a sandbox charity; the owner took it back in Settings, Agents and its next call was refused. `mcp/README.md`, "Proven on the live site", has what passed. Not written down that day: what the Agents row and the approval screen showed. Not tried: anything as a rep, and none of this card's own verbs. The server is still in Claude Code's config on the owner's Mac, so the next sign-in is `/mcp` in a new session.
2. **The reading verbs on real data,** as a rep in a sandbox charity. "Test accounts" in `to-dos/README.md` has the two sandbox charities and the two test accounts, each a Rep in both.
3. **The three writing verbs,** in a sandbox charity only. They are live now, offered to every approved agent.
4. **`add_member`,** with a test account in a sandbox charity. Several cards use the test accounts: ask the owner before touching one, and leave it as it was found.
5. **`add_user`.** With a new address it sends a real invitation email, so it waits for an address the owner gives in chat.

**Whose sign-in, for which step.** A verb runs as whoever approved the agent that calls it, and the agent is the one in the session doing the check. That session needs the server added (`claude mcp add --transport http charitytooling https://mcp.charitytooling.com/mcp`, then a new session) and signed in through `/mcp`. A session never signs in or approves an agent itself.

- **Step 1:** done on 2026-12-11 with the owner's own agent. It ended with Take back; the owner has approved an agent as themselves again since.
- **Steps 2 and 3:** `/mcp` again, approved as a test account, so the agent is held to what a rep is held to. An owner's agent sees more and proves less. `mcp/README.md`, under "Not yet proven", says how an agent is approved as a test account. Not tried: the Test device page sends a visitor who is already signed in to the Ledger, so sign the test account in first in a browser window nobody is signed in to, such as a private window, and open the agent's sign-in there.
- **Steps 4 and 5:** `/mcp` again, as the owner.

If a verb fails on real data, the cause is most likely a column name the stand-in has and the database does not, or a database rule the stand-in plays differently. The fix goes under `mcp/`, with a case in `mcp/test/`, then a deploy.

**To work on the Worker from another computer:**

- Node 22.12 or newer. Wrangler needs it, and `npm ci` and `npm test` in `mcp/` should run with the same Node that will deploy.
- `cd mcp`, `npm ci`, `npm test`. The test runs on a stand-in and touches nothing live.
- A deploy needs a Cloudflare sign-in that can reach the account the Worker is in: `npx wrangler login`, then `npx wrangler whoami`. The two secrets, `SUPABASE_URL` and `SUPABASE_ANON_KEY`, are already set on the Worker and stay set; check with `npx wrangler secret list`. `mcp/README.md`, "Deploying a change", has the rest.
- A merge to `main` deploys the site, never the Worker. The owner's standing go-ahead to commit, push and merge does not cover the Worker's deploy: ask for each one.

**Every pull request of this card,** all merged: 122 (reading verbs), 127 (Settings, Agents), 130 (writing verbs, built switched off), 141 (first deploy recorded), 144 (switch on), 152 (`add_member` and `add_user`), 155 (0.4.0 deploy recorded). Their branches, all named `card-15-…`, are left on GitHub and can be deleted.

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
