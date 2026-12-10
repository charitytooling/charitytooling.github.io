---
name: "MCP server: a person sees and takes back the agents they approved, and an agent gets verbs for a rep's daily work"
number: 15
group: gated
status: listed 2026-12-08 under "Seen and not built" on card #13 · asked for as a card 2026-12-10 by the owner · step 2, the reading verbs, is merged as pull request 122 · the Worker was deployed 2026-12-10 at version 0.3.0, so the reading verbs are live and have not yet been called by an agent · step 1, Agents in Settings, is merged as pull request 127 and not yet seen with a real agent · step 3, the writing verbs, is merged as pull request 130, switched off, and waits on the owner's answer · step 4 is not built
summary: >
  The MCP server at mcp.charitytooling.com gives an agent 18 verbs, all about charities and
  accounts. Two things were left out. A person has no screen that shows the agents they
  approved or lets them take one back. And an agent can do nothing with sponsors, notes,
  follow-ups or donations beyond finding a sponsor by name, nor use card #11's ways of adding
  a person. This card is those.
next: The owner answers the open question below. Card #13's live check, which is also the first sight of Settings, Agents with a real agent on it and the first call of a reading verb on the real database.
size: L as a train of four (M · M · M · S); the first three are merged
blocker: The owner, twice over. The answer to whether an agent may write notes and follow-ups. And card #13's live check, which has not passed, so nothing here has a proven base yet.
---

# MCP server: agents and verbs (#15)

## The ask

On 2026-12-07 the owner asked for the server itself: "I would like to build MCP verbs to assist an agent like us. Updating charities, adding users, changing users and finding information." Card #13's session listed what that build left out. On 2026-12-10 the owner asked whether there were punch list items for things still to build, was shown that list, and said: "Write the cards and then open sessions to do them".

## What exists today

- **The server** is `mcp/`: a Cloudflare Worker. `mcp/README.md` has how it works, the table of 18 verbs, what is left out on purpose and "What approving an agent means". Read all of it first.
- **The verbs** are in `mcp/src/verbs/`: `find.ts`, `charities.ts`, `users.ts`. Every verb runs as the person who approved the agent, so the database's own rules decide.
- **The approval screen** is `src/routes/OAuthConsent.tsx`, at `#/oauth/consent`. It uses `supabase.auth.oauth.getAuthorizationDetails`, `approveAuthorization` and `denyAuthorization`.
- **Taking an approval back** is done today in the Supabase dashboard, under Authentication, OAuth Apps, or by switching the OAuth server off for everyone.
- **The sign-in library may already have what the screen needs.** The copy of `@supabase/auth-js` installed with the site mentions `listGrants` and `revokeGrant`. Whether the project's OAuth server answers them for a signed-in person has not been tried. Read Supabase's documentation for the OAuth server before building on it.
- **Card #13 is the live check** of what is already built. Nobody has signed in through the server yet.

## What waits on the owner

1. **Card #13's live check:** connect an agent, sign in, approve it, call `whoami`. Nobody has signed in through the server yet. The same sitting is the first sight of Settings, Agents with a real agent on it, and of Take back. It is now also the first call of the reading verbs on the real database.
2. **The open question,** under "The decision": may an agent write notes and follow-ups? The recommended answer is built and switched off. A yes is a one-word change to `mcp/wrangler.jsonc` and another deploy.

Done on 2026-12-10, at the owner's word: the Worker's deploy. `curl https://mcp.charitytooling.com/` says "version 0.3.0. Notes and follow-ups: read only."

Left for a session after that: step 4, card #11's two ways of adding a person.

## Where it stands, 2026-12-10

- **Step 2, the reading verbs, is merged as pull request 122 and live since the deploy of 2026-12-10.** Five verbs in `mcp/src/verbs/sponsors.ts`: `list_sponsors` (by state, tag, fit and part of the name), `get_sponsor`, `list_notes`, `list_follow_ups` and `list_donations`. All read-only, each run as the signed-in person. `npm test` in `mcp/` passes with cases for what a rep gets, what another charity's member cannot see, and what is left out.
- **The Worker runs version 0.3.0, deployed 2026-12-10 from `main` with the switch off.** Seen after the deploy: `curl https://mcp.charitytooling.com/` says "version 0.3.0. Notes and follow-ups: read only.", a call to `/mcp` with no sign-in is refused with 401 and points at the sign-in metadata, that metadata answers, and the two secrets are still set. Not seen: any verb called by a signed-in agent.
- **Nothing here has met the real database.** The test's stand-in plays the row rules by hand. The first live call of each verb is its proof, as a rep in a sandbox charity, after card #13's check.
- **Step 1, Agents in Settings, is merged as pull request 127 and live with the site.** `src/routes/settings/AgentsSection.tsx` and `src/state/agents.ts`. Each agent the signed-in person approved, by the name it gave, with the day it was approved, the site it named and **Take back**, which asks first. Hidden when the person has approved none and when the server does not answer, so today nobody sees it: no agent has been approved yet.
- **It can be built, and this is what was found.** The installed `@supabase/auth-js` (2.106.1) has `supabase.auth.oauth.listGrants()` and `revokeGrant({ clientId })`. They call Supabase Auth at `GET` and `DELETE /auth/v1/user/oauth/grants` with the person's own sign-in, and Supabase's guide for the OAuth server has a section, "Managing user grants", that says a user lists and revokes their own. No master key and no function of ours is involved. Revoking "marks consent as revoked, deletes active sessions for that OAuth client, and invalidates associated refresh tokens".
- **What has not been seen:** the project's real answer. Supabase's guide shows a grant as `client_id`, `client_name`, `created_at`; the library's types say `client: { id, name, uri }`, `granted_at`. The screen reads both. It was checked at phone width against a local stand-in with no agent, one and several, a refusal, and both themes.
- **Step 3, the writing verbs, is merged as pull request 130 and switched off.** `mcp/src/verbs/work.ts`: `add_note`, `add_follow_up` and `complete_follow_up`. They are built to the recommended answer to the open question below, which is a recommendation and not the owner's answer. So they are not offered to any agent until `REP_WORK_WRITES` in `mcp/wrangler.jsonc` reads `"on"`; it is committed as `"off"`, and a deploy of `main` gives the reading verbs only. `mcp/README.md`, "The switch for notes and follow-ups", has what "on" means for teammates and how to turn it on.
- **Step 4, card #11's two ways of adding a person, is not built.**

## The decision

Not made. Recommended:

1. **"Agents" in Settings.** Each agent the person approved, by the name it gave, with when it was approved and **Take back**. Hidden when the person has approved none, and when the server does not answer.
2. **Reading verbs first.** One sponsor's record; a charity's sponsors by filter (state, tag, fit); a sponsor's notes; a person's open follow-ups; a sponsor's donations. All read-only.
3. **Then writing verbs for a rep's own work:** add a note, add a follow-up, mark a follow-up done. Each writes what the app's own screen writes, under the same rules, and says in its answer what changed.
4. **Card #11's two ways of adding a person:** put an account that exists straight into a charity, and add one person to several charities.

Left out on purpose, and to stay out unless the owner says otherwise:

- **Recording a donation.** It sends a receipt to a donor.
- **Sending an email, placing a call, or anything else that reaches a sponsor.**
- **Deleting or archiving a sponsor.**
- **Bank details, Stripe, sender addresses, sign-in links and join codes**, as `mcp/README.md` already says.

Open, for the owner:

- **May an agent write notes and follow-ups at all**, or read only? A note opens a locked-in approach (card #6), so an agent's note has an effect on teammates. Recommended: yes, and the note's words say an agent wrote it. **Not answered as of 2026-12-10.** What is built is that recommendation, behind a switch that is off:
  - **Yes:** set `REP_WORK_WRITES` to `"on"` in `mcp/wrangler.jsonc`, merge and deploy. Then try the three verbs in a sandbox charity before anywhere else.
  - **No:** nothing to do. The verbs stay out of what an agent is offered. They can be deleted later (`mcp/src/verbs/work.ts`, its line in `src/index.ts`, its tests).
  - Choices made inside the recommendation, for the owner to change: the line is "Written by an agent." and is the note's first line; a follow-up's words are not marked; a call, email or meeting note is allowed and does what it does in the app (marks the sponsor contacted, can open an approach); a teammate's follow-up is not marked done by an agent, though the app lets any member do it; a note cannot be edited or deleted from here.

## The plan

Each step is one pull request. The site's check is `npm run lint` and `npm run build`; the server's is `npm test` in `mcp/`, which runs on a stand-in and touches nothing live.

1. **Agents in Settings (M).** Done: pull request 127. The site only. Not yet seen with a real agent.
2. **Reading verbs (M).** Done: pull request 122. `mcp/src/verbs/sponsors.ts`, with cases added to `mcp/test/e2e.test.mjs` and `mock-supabase.mjs`. Deployed 2026-12-10.
3. **Writing verbs for notes and follow-ups (M).** Done: pull request 130, with a case for each refusal. Switched off until the owner answers.
4. **Card #11's verbs (S).**

A merge deploys the site and not the Worker. The Worker is deployed by hand: `mcp/README.md`, "Switching it on", step 4.

## How to verify

- `npm test` in `mcp/` for every verb: what a member gets, what a rep is refused, what another charity's member cannot see.
- The Agents screen against a stand-in, with no agent, one and several.
- On the live site, as part of card #13's check or after it: approve an agent, reload Settings and see it under Agents with its name and today's date, press Take back and answer the question, see the row go, and see the agent refused on its next call. Write down the shape of the row if the name or the date is missing: that is the server answering in a shape the screen does not read.
- If Settings shows no Agents section for a person who has just approved an agent, the server did not answer the list. In the browser's network panel, look at the request to `/auth/v1/user/oauth/grants`.

- Now that the Worker is deployed, as a rep in a sandbox charity: `list_sponsors` with a state, `get_sponsor` on one of them, then `list_notes`, `list_follow_ups` and `list_donations`, each read against the app. A gift paid by card shows no reference; a check shows its number.

- When the switch is turned on, in a sandbox charity only, as a rep: `add_note` with kind research, read it on the sponsor's page and see its first line; `add_note` with kind call on a sponsor nobody holds, and see the lock and "last contacted" in the app; `add_follow_up`, see it on the Calendar; `complete_follow_up` on it; then `complete_follow_up` on an admin's follow-up, which is refused. Delete the test notes in the app afterwards, within 24 hours or as an admin.

Gotchas:

- **A card gift's `reference` is Stripe's payment id.** The Stripe webhook writes it there. `list_donations` blanks a reference that looks like one, and never asks for `stripe_payment_intent_id` or `receipt_storage_path`.
- **A read that names a column the database lacks is refused whole.** The reading verbs ask for the newer columns (fit, a person's title, a follow-up's person, owner and time) and ask again without them if the database says one is missing.
- **Every agent that registers itself gets its own entry.** With dynamic registration on, two installs of the same agent are two rows with the same name; the day approved tells them apart.
- **Take back does not reach a token already handed out for up to an hour,** if the agent uses it on the database directly. Through the Worker it should stop on the next call, because the Worker asks Supabase about the token every time. Neither has been seen.
- **A session was not let ask the live API which migrations have run,** even signed out with the site's public key. The owner can, in the Supabase dashboard.

- **Wrangler needs Node 22.12 or newer.** The Mac this card was written on answers `node` with 20.0.0, and also has Node 23 from Homebrew. The deploy of 2026-12-10 ran with that one first on the path, for the one command: `PATH="/usr/local/opt/node@23/bin:$PATH" npx wrangler deploy`.
- **An approved agent holds its person's own sign-in.** The verbs are a short list, the token is not. Nothing built here should hand out a way into another account: see `isOAuthClientToken` in `supabase/functions/_shared/supabase.ts`.
- **Writes on the live site go in a sandbox charity only** (card #12 has the two).
