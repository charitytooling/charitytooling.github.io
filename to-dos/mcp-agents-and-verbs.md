---
name: "MCP server: a person sees and takes back the agents they approved, and an agent gets verbs for a rep's daily work"
number: 15
group: open
status: listed 2026-12-08 under "Seen and not built" on card #13 · asked for as a card 2026-12-10 by the owner · not designed
summary: >
  The MCP server at mcp.charitytooling.com gives an agent 18 verbs, all about charities and
  accounts. Two things were left out. A person has no screen that shows the agents they
  approved or lets them take one back. And an agent can do nothing with sponsors, notes,
  follow-ups or donations beyond finding a sponsor by name, nor use card #11's ways of adding
  a person. This card is those.
next: A session builds step 1, the screen, and step 2, the reading verbs. Deploying the Worker needs Node 22.12 or newer and the owner's Cloudflare sign-in.
size: L as a train of four (M · M · M · S)
blocker: none to build. A deploy of the Worker waits on the owner. Card #13's live check has not passed, so nothing here has a proven base yet.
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

- **May an agent write notes and follow-ups at all**, or read only? A note opens a locked-in approach (card #6), so an agent's note has an effect on teammates. Recommended: yes, and the note's words say an agent wrote it.

## The plan

Each step is one pull request. The site's check is `npm run lint` and `npm run build`; the server's is `npm test` in `mcp/`, which runs on a stand-in and touches nothing live.

1. **Agents in Settings (M).** The site only, if the library's calls work as a signed-in person.
2. **Reading verbs (M).** `mcp/src/verbs/`, with cases added to `mcp/test/e2e.test.mjs` and `mock-supabase.mjs`.
3. **Writing verbs for notes and follow-ups (M).** The same, with a case for each refusal.
4. **Card #11's verbs (S).**

A merge deploys the site and not the Worker. The Worker is deployed by hand: `mcp/README.md`, "Switching it on", step 4.

## How to verify

- `npm test` in `mcp/` for every verb: what a member gets, what a rep is refused, what another charity's member cannot see.
- The Agents screen against a stand-in, with no agent, one and several.
- On the live site, only after card #13's check has passed: approve an agent, see it under Agents, take it back, and see the agent refused on its next call.

Gotchas:

- **Wrangler needs Node 22.12 or newer.** The Mac this card was written on has Node 20.0.0, so the Worker cannot be deployed from it as it stands.
- **An approved agent holds its person's own sign-in.** The verbs are a short list, the token is not. Nothing built here should hand out a way into another account: see `isOAuthClientToken` in `supabase/functions/_shared/supabase.ts`.
- **Writes on the live site go in a sandbox charity only** (card #12 has the two).
