---
name: "MCP server: the first real sign-in, and a live check of the verbs an agent is given"
number: 13
group: gated
status: asked 2026-12-07 by the owner · built and merged as pull request 101 on 2026-12-08 · switched on the same day on the owner's word - the two functions are deployed, Supabase's OAuth server is on, and the Worker answers at mcp.charitytooling.com · walked from 2026-12-10 - step 1 passed again at version 0.4.0, the server is added to Claude Code on the owner's Mac, and the sign-in waits on the owner · no agent has signed in yet
summary: >
  An agent can connect to https://mcp.charitytooling.com/mcp, be approved by a person on
  charitytooling.com, and then act as that person through 28 verbs: 18 when this card was written,
  and ten more from card #15. Every piece is deployed and answers from outside. What nobody has done is walk it: connect an agent, sign in, approve it,
  and call a verb. This card is that walk, then a check of what a rep's agent is refused.
next: Start at "Pick up here". The owner signs in with /mcp and approves the agent; then a session calls whoami and goes on with steps 3 to 7. A session never does the sign-in itself.
size: S
blocker: A person's sign-in, at the approval screen. A session never types a password or a code.
---

# MCP server: the live check (#13)

## Pick up here

### Start here, 2026-12-10 evening

Written by the session that started the walk on 2026-12-10, as it stopped, for whoever picks it up next on any computer. Nothing of this card has changed in the code since pull request 101. This card's own edits are in a docs-only pull request that waits on the owner's yes. "The walk, from 2026-12-10", below, has each step's result as it was seen.

**Where it stands**

| Step | State |
|---|---|
| 1. From outside | Passed again on 2026-12-10, at version 0.4.0. The Worker's own test passes on `main`. |
| 2. Connect and sign in | Half done. The server is added to Claude Code on the owner's Mac. When the session stopped, its `/mcp` still read "needs authentication": no agent was approved, and nothing was handed over. |
| 3 to 7 | Not started. No verb has been called on live data. |

**On the owner's Mac**

- **The server is kept for the repo's top folder.** `claude mcp add` was run from a worktree of the repo, and Claude Code saved it at local scope under the repo's top folder, in `~/.claude.json`. Every session in that folder or one of its worktrees lists `charitytooling`, the desktop app's Code tab included.
- **A Code-tab session that was already running picked the server up without a restart,** and listed it as needing authentication. So the sign-in can be done with `/mcp` in such a session, and the same session can then call the verbs. Not yet tried.
- **The terminal route has a detour.** The desktop app's bundled Claude Code, started in a terminal for the first time, asks for a colour theme and then a Claude account sign-in, before anything else. That sign-in is Claude's own, at claude.ai, not CharityTooling's. Two terminal tabs were left at those two screens; neither is needed.
- **If a sign-in was started and not finished,** Supabase may hold a registered OAuth client for Claude Code, under Authentication, OAuth Apps. A client with no approval gives no access.
- **To take the server back out,** run `claude mcp remove charitytooling -s local` in the repo's top folder.

**On any other computer**

1. Pull `main` and run step 1's three `curl` checks. They must still pass.
2. Add the server to Claude Code in the repo's folder, with step 2's command (`--scope user` keeps it for every folder). Where only the desktop app is installed, `claude` is the app's bundled one: see "The walk".
3. The owner signs in: `/mcp`, choose charitytooling, sign in at charitytooling.com, read the approval screen, and press Approve only if "Returns to" names `localhost`. Write down the agent's name word for word, and anything unexpected with the address at the hop where it showed.
4. Call `whoami`, then steps 3 to 7. The writes in step 4 go in a sandbox charity only. `invite_user` goes to a new address only if it is one the owner gives in chat. Leave alone the five verbs step 4 names unless the owner names the record.
5. Card #15's session waits on this check: its ten verbs are its own to try, after `whoami` and step 3 pass here.

## The ask

On 2026-12-07 the owner asked: "I would like to build MCP verbs to assist an agent like us. Updating charities, adding users, changing users and finding information. I would like to use Cloudflare to make it mcp.charitytooling.com".

## The decision

The owner chose, the same day:

- **An agent signs in as a person.** It acts as whoever approved it. The server holds no master key.
- **Any account may connect,** and its agent can do only what that account can do in the app.
- **The code lives in this repo,** in `mcp/`.

What that became is written up in `mcp/README.md`: how it works, the table of verbs (18 then, 28 since card #15), what is left out on purpose, and "What approving an agent means". Read that section before the check. An approved agent holds its person's own sign-in, which reaches more than the verbs.

## Where it plugs in

- `mcp/`: the Worker. `src/index.ts` (routes and the token check), `src/auth.ts`, `src/context.ts`, `src/verbs/` (find, charities, users), `test/` (an end-to-end test on a stand-in).
- `src/routes/OAuthConsent.tsx`: the approval screen, at `#/oauth/consent`. `public/oauth/consent/index.html` passes Supabase's plain-path redirect on to it.
- `supabase/functions/admin-reset` and `supabase/functions/test-sign-in`: each refuses an agent's token for the call that hands out a way into someone else's account (`isOAuthClientToken` in `_shared/supabase.ts`).
- Supabase Auth's OAuth server, a setting on the project: it signs people in and issues the token.
- Cloudflare: the Worker `charitytooling-mcp`, on the custom domain `mcp.charitytooling.com`.

## Where it stands, 2026-12-08

Done, and each seen from outside:

- **Pull request 101 is merged and live.** `https://charitytooling.com/oauth/consent` forwards to the approval screen, and a request's id in the address survives the redirect (tried with a made-up id). Signed out, the screen sends a person to sign-in and back.
- **`admin-reset` (version 6) and `test-sign-in` (version 2) are deployed.** Both start, and both refuse a caller who is not signed in. `test-sign-in` refuses a made-up agent token for `approve` with `403` and `not-through-an-agent`.
- **Supabase's OAuth server is on:** Authorization Path `/oauth/consent`, dynamic registration allowed. Its description answers at `/.well-known/oauth-authorization-server/auth/v1` on the project's address.
- **The Worker is deployed** from `main`, with a valid certificate. The three outside checks in step 1 below pass.

Not done:

- **Nobody has signed in.** Supabase's own redirect to the approval screen, the screen with a real request on it, Approve, Refuse, and an agent's client accepting the token are all unseen.
- **No verb has been called on live data.**
- **`admin-reset`'s refusal of an agent has not been seen.** Supabase turns a made-up token away before the function runs, so it takes a real agent's token (step 6).

## The walk, from 2026-12-10

Each step's result, written down as it is seen. The steps themselves are under "How to verify".

**Step 1 passed,** 2026-12-10 at about 20:35 UTC.

- `/` answers `200`: "CharityTooling MCP server, version 0.4.0. Notes and follow-ups: read and write."
- A `POST` to `/mcp` with no token answers `401`, with `WWW-Authenticate: Bearer error="invalid_token", error_description="Missing Authorization header"` and a `resource_metadata` that is the third address.
- The third answers `200`. It names `https://mcp.charitytooling.com/mcp` as the resource and the project's `/auth/v1` as the one place to sign in.
- Supabase's own description, at `/.well-known/oauth-authorization-server/auth/v1` on the project's address, answers `200` and still carries a `registration_endpoint`, so an agent can register itself.
- `npm ci`, `npm run typecheck` and `npm test` in `mcp/` pass on `main` at `253f690`, with Node 23.7 for all three. Every case in the test passes. It touches nothing live.

**Step 2 waits on the owner.** Before it, no server named `charitytooling` was in Claude Code's configuration on the owner's Mac. Two things about that Mac the step does not say:

- **There is no `claude` command on its path.** The desktop app carries its own Claude Code, at `~/Library/Application Support/Claude/claude-code/<version>/<id>/claude.app/Contents/MacOS/claude`. `claude mcp add` and `claude` are run by that full path, in quotes because of the spaces, unless the command-line tool is installed first.
- **`claude mcp add` keeps a server for the folder it is run in,** unless `--scope user` is given. Add the server and start the new session in one and the same folder, or `/mcp` will not list it.

What the approval screen is written to show, read from `src/routes/OAuthConsent.tsx` and not yet seen with a real request:

- The heading "Let an agent act as you?".
- "<the agent's name> is asking to act as <your email>."
- Two lines in a grey box: "Agent", and "Returns to", which is the host the browser is sent back to. For Claude Code on the same computer that should be `localhost`. Any other host there is a reason to press Refuse.
- "Refuse" and "Approve".
- With no request in the address, it says instead: "This page is reached from an agent that is asking to connect. There is nothing to approve here."

## How to verify

Use an account of your own. Do the writes in step 4 only in a charity marked as a sandbox (the to-dos README, "Test accounts", says how to find them). Nothing below needs a real person's details, and none belong in this card.

**1. From outside, no sign-in.** Still true on the day you pick this up?

```bash
curl https://mcp.charitytooling.com/
curl -i -X POST https://mcp.charitytooling.com/mcp
curl https://mcp.charitytooling.com/.well-known/oauth-protected-resource/mcp
```

The first says what the server is. The second answers `401` with a `WWW-Authenticate` line that names the third. The third answers `200` and names the project's `/auth/v1` as the place to sign in. A `503` on the third means Supabase's OAuth server is off.

**2. Connect an agent and sign in.** In Claude Code:

```bash
claude mcp add --transport http charitytooling https://mcp.charitytooling.com/mcp
```

Start a new session, since servers are read when a session starts. Type `/mcp`, choose charitytooling, and sign in. Expect, in order:

- A browser opens at Supabase, then at `charitytooling.com/oauth/consent` with an `authorization_id` in the address, then at `#/oauth/consent`.
- If that browser is not signed in to charitytooling.com: the sign-in screen, then back to the approval screen with the request still there.
- "Let an agent act as you?", the agent's name, your own email, and what is being handed over.
- Approve sends the browser back to the agent, and the agent shows as connected.

Write down anything else you see, word for word. If the approval screen says there is nothing to approve, the id was lost on the way: note the address in the bar at each hop.

Then ask the agent to call `whoami`. It answers with your account and your role in each charity.

**3. The reading verbs.** As an admin or a super admin: `list_charities`, `get_charity`, `list_members`, `list_invitations`, `find_user`, `find_sponsors`. Check against the app, and check what must not be there:

- `get_charity` has no bank details, nothing from Stripe, no donation email templates and no sending address.
- `list_invitations` has no join code.

**4. The writing verbs, in a sandbox charity only.**

- `update_charity_facts`: change one fact, read the answer's `changed` block, see it on the charity's page in the app, then change it back.
- `update_charity_settings`: the same, with the time zone or the sender name.
- `invite_user` sends a real email to a new address, and puts an account that already signs in straight into the charity with no email. Use an address you own. The answer says `added` or `emailed`, and never carries the join code.
- `revoke_invitation` on that invitation, if one was made.
- Leave `remove_member`, `set_member_active`, `set_account_suspended`, `decide_access_request` and `create_charity` alone unless the owner names the record.

**5. What a rep's agent is refused.** Connect as an account that is a Rep. A test account works: open `#/test-sign-in` in the browser the agent's sign-in will open in, and have a super admin approve it from Admin, Test sign-ins (the to-dos README, "Test accounts"). Then:

- `list_members` comes back empty.
- `update_charity_settings` says "Nothing was changed."
- `invite_user` says the account is not allowed.

And as any account, on yourself: `change_member_role` and `set_member_active` with your own user id answer "That is your own account."

**6. `admin-reset` refuses an agent. Optional.** It needs the agent's own token, which Claude Code does not show. A client that shows it after signing in (the MCP Inspector does) gives you one. Call `admin-reset` on the project's functions address with that token as the bearer, the site's public key as `apikey`, and a body with `method: "magic_link"` and made-up ids for `user_id` and `charity_id`. Expect `403` and `not-through-an-agent`. The refusal comes before anything is looked up, so made-up ids are enough and nothing is written.

**7. Refuse, and taking an approval back.** Connect a second time and press Refuse: the agent is told no and has no access. Then take back the approval that was given: in the app, Settings, Agents lists the approved agent (card #15 built it, and it has never been seen with a real agent); press Take back, and the agent's next call should be refused.

## When the check has passed

- Bring `mcp/README.md` up to date: its "Not yet proven" section and the status line at the top.
- Retire this card: delete the file, take its two rows out of `to-dos/README.md`, add #13 to the Retired line.

## Gotchas met on the way

- **A machine that looked the name up before the record existed is told "no such name" for up to 30 minutes.** The record was made at 19:49 UTC on 2026-12-08. The stale answer can sit in the router, where flushing the computer's own cache does nothing. `dig +short @1.1.1.1 mcp.charitytooling.com` shows the truth.
- **Wrangler needs Node 22.12 or newer.** Run `npm ci` and Wrangler with the same Node, or its binaries do not match the machine.
- **The Worker's two values are the ones the site ships:** the project's address and its publishable key. `npx wrangler deploy --secrets-file <file>` sets them with the deploy; keep the file out of the repo. The Worker refuses to start on a service role key.
- **The dashboard's OAuth Server page can show the switch off for a moment as it loads.** The outside check in step 1 is the one to trust.
- **`npm test` in `mcp/` touches nothing live.** It is not a substitute for this check.

## Seen and not built

Card #15 was written from the first three of these on 2026-12-10, and has built them: Settings, Agents with Take back, `add_member` and `add_user`, and verbs that read sponsors, notes, follow-ups and donations and add a note or a follow-up. They are kept here as they were seen on 2026-12-08.

- **A person has no screen to see the agents they approved, or to take one back.** Today the owner does it in the Supabase dashboard, under Authentication, OAuth Apps, or by switching the OAuth server off, which stops every agent at once. Deleting one app there has not been tried.
- **Card #11's ways to add a person have no verb:** putting an existing account straight into a charity from Admin, Users, and adding one person to several charities at once. `invite_user` invites to one charity at a time.
- **Sponsors, notes, follow-ups and donations** have no verbs beyond finding a sponsor by name.
- **A token is not tied to this server.** Supabase marks it for the whole project.
- **The app now lets a member leave a charity from Settings** (pull request 106). An agent still cannot remove or demote the account it acts as. That is on purpose.
