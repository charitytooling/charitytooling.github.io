# mcp.charitytooling.com

CharityTooling's verbs for an agent: find things, read a rep's daily work, change a charity, let people in and change what they may do. It is a Cloudflare Worker that speaks the Model Context Protocol (MCP) at `https://mcp.charitytooling.com/mcp`.

**Status: switched on on 2026-12-08, and first used on 2026-12-11.** An agent signed in as the owner that day and the live check passed (card #13, now retired), apart from what a rep's agent is refused, which the owner chose to skip. "Proven on the live site" has what passed and "Not yet proven" what is left; card #15, `to-dos/mcp-agents-and-verbs.md`, has the next steps. On 2026-12-13 card #15's own verbs were called for the first time, as a test Rep and then as the owner, in a sandbox charity: every one but `add_user`.

**Version 0.4.1 is running, deployed 2026-12-13.** It mends two faults the first live calls of the reading verbs found, a sponsor's name with a comma that was never found and a giving total that read 0. `curl`, below, says which version is running. Over 0.1.0, version 0.3.0 added five verbs that read sponsors, notes, follow-ups and donations, and three that write a note or a follow-up (card #15). The three that write were switched on the same day, after the owner said yes: see "The switch for notes and follow-ups". Version 0.4.0 added two verbs that let a person in, from card #11: `add_member`, which puts an account that exists straight into a charity, and `add_user`, which adds one person to several charities. So an agent is offered 28 verbs.

A merge changes this folder only; the Worker at mcp.charitytooling.com runs what it was last deployed with. "Deploying a change", below, has the steps. `curl https://mcp.charitytooling.com/` names the version from 0.2.0 on, and from 0.3.0 says whether notes and follow-ups are read only or read and write; an answer with no version in it is 0.1.0.

## How it works

An agent connects. Its person is sent to charitytooling.com, signs in the usual way, and sees a screen asking whether to let that agent act as them. If they approve, every verb the agent calls runs **as that person**.

- **The agent can do only what its person can do in the app.** The Worker passes the person's own sign-in to the database and to the account functions, so the same row-level security and the same checks decide. A rep's agent is refused what a rep is refused.
- **The Worker holds no master key.** It is given the project's address and its publishable key, the same two values the site ships. It refuses to start if it is handed a service role key by mistake.
- **Supabase does the signing in.** Supabase Auth is the OAuth server: it shows the sign-in, issues the token and can take it back. The Worker checks each token with Supabase on every request, so a suspended account stops working here at once.
- **No way in ever passes through an agent.** No verb returns a password, a sign-in link or a join code.

```
agent ──▶ mcp.charitytooling.com/mcp ──▶ Supabase (database and functions), as the person
   │              │
   │              └─ no token: "sign in at Supabase"
   └─▶ Supabase sign-in ──▶ charitytooling.com/#/oauth/consent ──▶ Approve
```

## The verbs

Every one is limited to what the signed-in account may do. "Admin" means an admin of that charity or a super admin.

| Verb | What it does | Who |
|---|---|---|
| `whoami` | The account this connection acts as, and its role in each charity | anyone |
| `list_charities` | Charities the account can see | anyone |
| `get_charity` | One charity's settings and facts | a member |
| `list_members` | The people in a charity and their status | admin |
| `list_invitations` | Invitations not yet accepted | admin |
| `find_user` | A person by part of a name or email, and the charities they are in | admin |
| `list_access_requests` | Sign-in requests and what was decided | super admin |
| `find_sponsors` | Sponsors in one charity's list, by name | a member |
| `list_sponsors` | One charity's sponsors by state, tag, fit and part of the name, a page at a time, with the total that match | a member |
| `get_sponsor` | One sponsor's record: address, phones, filing figures, tags, fit, the people there, the charity's extra fields, its open follow-ups, and the rep locked in on it | a member |
| `list_notes` | A sponsor's notes, newest first, with who wrote each and who it was with | a member |
| `list_follow_ups` | The follow-ups still to do in a charity: the account's own and those that belong to nobody, a teammate's, or everyone's | a member |
| `list_donations` | The gifts recorded from a sponsor, with receipt numbers and totals | a member |
| `add_note` | Writes a note on a sponsor. Its first line says an agent wrote it. A call, email or meeting note also marks the sponsor as contacted and can lock the person in on it. Behind the switch. | a member |
| `add_follow_up` | Sets a follow-up on a sponsor for a day, with an optional time and person. It belongs to the signed-in person. Behind the switch. | a member |
| `complete_follow_up` | Marks a follow-up done: the person's own, or one that belongs to nobody. Behind the switch. | a member |
| `update_charity_settings` | Name, EIN, address, time zone, sender name, receipt wording | admin |
| `update_charity_facts` | The facts reps quote | admin |
| `create_charity` | Add a charity | super admin |
| `invite_user` | Invite a person by email. **Sends an email** to a new address; an account that already signs in is added at once, with none. | admin |
| `add_member` | Puts an account that exists straight into a charity, as Admin, Users does. The person is in at once and **nobody is emailed**. Works on an account the signed-in person can see: every account for a super admin, the members of their own charities for a charity's admin. A membership that is already there is left as it is. | admin |
| `add_user` | Adds one person, by email address, to up to ten charities in one role. A new address gets **one invitation email**, for the first charity, and a place in the others to show at their first sign-in. An account that already signs in is put in each at once, with no email. Says what happened in each charity. | admin of each charity |
| `revoke_invitation` | Take back an invitation not yet accepted | admin |
| `change_member_role` | Admin or rep | admin |
| `set_member_active` | Turn a member's access to one charity off or on | admin |
| `remove_member` | Delete a membership | admin |
| `decide_access_request` | Approve or reject a sign-in request. **Approving sends an email.** | super admin |
| `set_account_suspended` | Suspend or reinstate a whole account, in both apps | super admin |

Left out on purpose, and done in the app:

- **Bank details, Stripe and the donation email templates.** `get_charity` does not return them and no verb writes them. The sending email address is the other way round: `get_charity` shows it and no verb changes it.
- **The address a charity's email is sent from.** A wrong one stops every email the charity sends, receipts included.
- **Sign-in links, temporary passwords and join codes.**
- **A person's own access.** An agent cannot demote, deactivate, remove or suspend the account it is acting as, nor add it to a charity.
- **Anything that changes a sponsor or a donation, and editing or deleting a note or a follow-up.** The three verbs that write only add a note, add a follow-up and mark a follow-up done. A teammate's follow-up is not marked done from here, though the app lets any member do it.
- **Recording a donation,** which sends a receipt to a donor. **Sending an email, placing a call, and deleting or archiving a sponsor.**
- **Stripe's payment id on a card gift, and the receipt file.** `list_donations` does not ask the database for either. A card gift's `reference` holds Stripe's id, so it comes back empty; a check number or wire id a rep typed is shown.

## The switch for notes and follow-ups

Whether an agent may write a rep's work at all is the owner's to answer: it was card #15's open question. **On 2026-12-10 the owner said yes,** so `REP_WORK_WRITES` in `wrangler.jsonc` is committed as `"on"`, and the Worker was deployed with it that day. `add_note`, `add_follow_up` and `complete_follow_up` are offered only while it reads `"on"`.

- **On:** the three are offered to every approved agent. This is what a deploy of `main` gives.
- **Off:** every verb about sponsors, notes, follow-ups and donations only reads. To go back to it, change `"on"` to `"off"` in `wrangler.jsonc`, merge that, and deploy; or, for one deploy without changing the file, `npx wrangler deploy --var REP_WORK_WRITES:off`. What was already written stays.

The verbs that change a charity or its people are not behind the switch; they were switched on with the server.

What "on" means for teammates, which is why it is asked:

- **A note is read by everyone in the charity.** Every note written from here opens with the line "Written by an agent.", above the words the agent was given. The note is still its person's: their name is on it, and they can edit or delete it in the app for 24 hours.
- **A call, email or meeting note does more than record words.** As in the app, it marks the sponsor as contacted today, and if nobody holds the sponsor it opens an approach, which locks the person in on that sponsor and tells teammates so (card #6). The verb says this to the agent before and after. A research or other note does neither.
- **A follow-up shows on the person's Calendar and in the top bar's count.** Its words are not marked as an agent's.
- **Nothing here reaches a sponsor.** No email, no call, no gift.

## What approving an agent means

Read this before switching it on. The token an agent is given is a sign-in of its person's own. The Worker's verbs are a short, careful list, but the token itself is not limited to them: an agent that chose to could call the database directly and do anything its person can do in the app, in CharityTooling and in CostTooling, which share accounts.

So the lock is the approval screen, and two things behind it:

- **A person approves each agent by name**, on charitytooling.com, signed in. The screen says what is being handed over.
- **The screen names the account first** (since pull request 392, 2026-12-13): "You are signed in as …", with Continue and "Not you? Use a different account". The request is read only after Continue, because Supabase's OAuth server ties a pending request to the first account that reads it and answers any other account "authorization not found" (`internal/api/oauthserver/authorize.go` in `supabase/auth`). "Not you?" signs out in this browser only and goes to sign in; after any sign-in (Google, the emailed link, a password, or Test device for a test account) the browser lands back on the same request, unread, and names the new account. A browser signed out when the request opens goes to sign in the same way. After Continue a switch is too late: start again from the agent.
- **A person sees the agents they approved, and takes one back,** in the app under Settings, Agents. Taking one back ends that agent's sign-in as them and its way of renewing it. Built on 2026-12-10. The owner took an agent back there on 2026-12-11 and that agent's next call was refused.
- **Two functions refuse an agent's token** (`isOAuthClientToken` in `supabase/functions/_shared/supabase.ts`): `admin-reset`, for a sign-in link or a temporary password, and `test-sign-in`, for approving a test device. Those are the three calls that get into *someone else's* account, and they are now answered only to a person in the app. Both changes are in the same pull request and take effect when each function is deployed. A new function that hands out a sign-in needs the same line.

Supabase lets a database rule read which agent a token belongs to (its `client_id`), so a table can be closed to every agent, or opened to one. Nothing uses that yet.

## Switching it on

In this order. Each step is the owner's, or done on the owner's word. Steps 1 to 5 were done on 2026-12-08; they stay here for the day it has to be done again.

1. **Merge the pull request.** That deploys the approval page with the site. Reload twice, then open `https://charitytooling.com/oauth/consent`: it should land on a screen that says there is nothing to approve.
2. **Deploy `admin-reset` and `test-sign-in`**, from the repo's top folder on an up-to-date `main`: `supabase functions deploy admin-reset --project-ref <ref>`, then the same for `test-sign-in`. Do this before step 3, so no agent's token ever meets the old functions.
3. **Switch on Supabase's OAuth server.** In the Supabase dashboard: Authentication, OAuth Server.
   - Enable it. It is in beta, and it is for the whole project, so CostTooling accounts can approve an agent too.
   - Authorization Path: `/oauth/consent`. Supabase adds it to the Site URL, which is `https://charitytooling.com`.
   - Allow dynamic client registration. Agents such as Claude register themselves; without it each one has to be added by hand under OAuth Apps. With it, any agent can ask, and the approval screen is what stops one nobody started.
4. **Deploy the Worker.** Wrangler needs Node 22.12 or newer.
   ```bash
   cd mcp
   npm ci
   npx wrangler login
   npx wrangler secret put SUPABASE_URL        # the same value as the site's VITE_SUPABASE_URL
   npx wrangler secret put SUPABASE_ANON_KEY   # the same value as VITE_SUPABASE_ANON_KEY, never the service role key
   npx wrangler deploy
   ```
   charitytooling.com's DNS is already at Cloudflare, so the deploy makes the `mcp` record and its certificate itself.
5. **Check it from outside.**
   ```bash
   curl https://mcp.charitytooling.com/
   curl -i -X POST https://mcp.charitytooling.com/mcp
   curl https://mcp.charitytooling.com/.well-known/oauth-protected-resource/mcp
   ```
   The first says what the server is. The second answers `401` with a `WWW-Authenticate` line that names the third. The third names Supabase as the place to sign in. A `503` on the third means step 3 is not done.
6. **Connect an agent** and call `whoami`. In Claude Code:
   ```bash
   claude mcp add --transport http charitytooling https://mcp.charitytooling.com/mcp
   ```
   Then `/mcp` in a session to sign in. First try it as a rep on a made-up charity: `list_members` should come back empty and `update_charity_settings` should say nothing was changed.

### Deploying a change

A merge to `main` deploys the site and not the Worker. After a change under `mcp/` is merged, the owner deploys it, from an up-to-date `main`, with Node 22.12 or newer:

```bash
cd mcp
npm ci
npx wrangler login
npx wrangler deploy
```

If `node -v` is older than that and a newer Node is installed beside it, put the newer one first for the one command, as the deploy of 2026-12-10 did: `PATH="/usr/local/opt/node@23/bin:$PATH" npx wrangler deploy`. `npx wrangler whoami` says whether the sign-in is still good, in which case `wrangler login` can be skipped.

The two secrets stay set from the first deploy. Then `curl https://mcp.charitytooling.com/` should name the new version, and the three checks in step 5 should still pass. An agent that is already connected sees the new verbs when it next lists them, which for most is its next session.

To switch it off: turn the OAuth server off in the Supabase dashboard (every agent's token stops at once), or `npx wrangler delete` in this folder. To stop one agent of one person, that person presses Take back under Settings, Agents.

## Proven on the live site

On 2026-12-11, from Claude Code on the owner's Mac, signed in as the owner, who is a super admin. Every call that took a charity was made in a sandbox charity.

- **The sign-in.** `claude mcp add --transport http charitytooling https://mcp.charitytooling.com/mcp`, a new session, `/mcp`, the sign-in in the browser, Approve. The tools loaded and `whoami` answered with the account. A server added after a session has started is not listed by that session's `/mcp`: start a new one, in the folder the server was added from.
- **The reading verbs** `list_charities`, `get_charity`, `list_members`, `list_invitations`, `find_user` and `find_sponsors` each answered with rows of the right shape. `get_charity` carried no bank details, nothing from Stripe and no email templates; `list_invitations` carried no join code.
- **`update_charity_facts` and `update_charity_settings`.** One empty fact was filled and emptied again, and the time zone was changed and changed back. Each answer's `changed` block gave the old and new value, and a read afterwards showed both as they had been. The charity's "facts updated" time moves each time and cannot be put back.
- **An agent cannot change its own person's access.** `change_member_role` and `set_member_active` with the caller's own id each answered "That is your own account. Change your own access in the app, not through an agent." Claude Code's own permission check stopped both calls until the owner said yes to them in chat.
- **Take back.** The owner pressed Take back in Settings, Agents; the agent's next call, a few minutes later, was refused and the server went back to needing a sign-in.
- **Refuse.** On a second sign-in the owner pressed Refuse; the agent got no tools and its call was turned away.

On 2026-12-13, from Claude Code on the owner's Mac, 02:17 to 02:33 UTC, on version 0.4.0. Every call was made in a sandbox charity, on a test sponsor. Card #15, `to-dos/mcp-agents-and-verbs.md`, has each answer.

Signed in as a test account that is a Rep:

- **The five reading verbs** `list_sponsors`, `get_sponsor`, `list_notes`, `list_follow_ups` and `list_donations` each answered with the right shape, and no read was refused for a column the database lacks. `list_donations` showed a typed check number and a total that matched the gifts.
- **Two faults in them, mended in 0.4.1.** `find_sponsors` and `list_sponsors` found nothing for a name typed whole with its comma. `get_sponsor` gave a giving total of 0 for a sponsor with gifts, from a column nothing fills.
- **The three writing verbs.** `add_note` with kind research wrote a note whose first line is "Written by an agent.", and the sponsor was not marked contacted and nobody was locked in. `add_follow_up` wrote a follow-up that belongs to the signed-in person. `complete_follow_up` marked it done.
- **What a rep's agent is refused.** `list_members` came back empty, `update_charity_settings` said "Nothing was changed.", and `invite_user`, to an address at example.com, said the account is not allowed.

Signed in as the owner, with a sandbox charity's id on every call:

- **`add_member`.** For an account already in, for a membership that is turned off and for the owner's own account it changed nothing and said why. Its insert was tried on a test account that `remove_member` had just taken out of a sandbox charity: the account was back in at once, as a rep, with today's date, and nobody was emailed.
- **`remove_member`** deleted that one membership and nothing else.
- **A super admin's agent cannot tell a sandbox charity from a real one.** `list_charities` lists every charity and carries no sandbox mark. The ids came from a test Rep's `whoami`, which names only sandbox charities.
- **Calls go one at a time.** Four sent at once dropped the connection, and a write in that batch was not made.

After the deploy of 0.4.1, about 04:24 UTC the same day, as the owner in the same sandbox charity:

- **Both mends.** `find_sponsors` with a name typed whole with its comma found the sponsor, and `get_sponsor` gave its giving total as the sum of its gifts.
- **The three checks** under "Switching it on", step 5, passed again.

## Not yet proven

- **`invite_user`, `revoke_invitation`, `set_account_suspended`, `decide_access_request` and `create_charity` have not been called on live data** by an account allowed to use them. `invite_user` was refused to a rep on 2026-12-13. It sends a real email, so its first try waits for an address the owner gives.
- **What the approval screen and the Agents list show with a real agent is still not written down,** after the sign-ins of 2026-12-11 and 2026-12-13: the name beside "Agent", the host beside "Returns to" (from the Claude desktop app it reads `claude.ai`, the host of the address that agent asks to be sent back to, by the owner's screenshot of 2026-12-13), and the row in Settings, Agents. It is on the Owner's list, card #24.
- **`admin-reset` refusing an agent's token has not been tried on the live site.** It needs the agent's own token, which Claude Code does not show; a client that shows it (the MCP Inspector does) can try it with made-up ids and should get `403` and `not-through-an-agent`.
- **`add_user` has never met the real database or the invite function,** though it is deployed. With a new address it sends a real email, so its first try is the owner's to ask for, with the address given in chat. `add_member` was proved on 2026-12-13.
- **A call, email or meeting note from an agent has not been tried on the live site.** It marks the sponsor as contacted and can open an approach, which the test plays by hand. `add_note` with kind research, `add_follow_up` and `complete_follow_up` were proved on 2026-12-13. Also not tried: `complete_follow_up` on a teammate's follow-up, which should be refused, and a person named on a note or a follow-up.
- **A gift paid by card has not been read through `list_donations` on the live site,** so its emptied reference was not seen. Neither were a tag or a fit filter on `list_sponsors`, a sponsor with extra fields, or one somebody is locked in on: the test sponsor had none.
- **Which shape Settings, Agents gets from the live OAuth server has not been written down.** The section worked on 2026-12-11: the owner took an agent back from it. It asks Supabase Auth for the signed-in person's grants (`GET /auth/v1/user/oauth/grants`) and takes one back with `DELETE` on the same address, through `supabase.auth.oauth.listGrants()` and `revokeGrant()`. Supabase's guide and the installed library describe the answer's shape differently, so the screen reads both; which one the project sends was not looked at. Until an agent is approved the section is hidden.
- **How fast Take back bites on the database itself has not been seen.** Supabase says it deletes the agent's sessions and refresh tokens. This Worker asks Supabase about the token on every request, and on 2026-12-11 the agent's next call through it was refused. An access token the agent already holds is good for up to an hour if it is used on the database directly and not through this Worker.
- **A token is not tied to this server.** The protocol lets a token be marked as issued for one server only; Supabase's are marked for the whole project. That is the same point as "What approving an agent means".

## Working on it

```bash
cd mcp
npm ci
npm run typecheck
npm test
```

`npm test` starts the Worker's code and a stand-in for Supabase on this machine, connects the official MCP client, and checks the sign-in challenge, the list of verbs, an admin's changes, that a rep is refused, and that no join code reaches the agent. For the verbs that read sponsors, notes, follow-ups and donations it checks what a rep gets, that a member of another charity gets nothing, that nothing is written, and that no bank detail, Stripe id, receipt path or join code is in an answer or was even asked for. For the three that write it checks what is written and by whom, that a note opens with the agent's line, each refusal, that a member of another charity can write nothing, and that with the switch off they are not offered at all. For the two that add a person it checks, as a super admin and as a charity's admin, what is written and that it is what Admin, Users writes; that one email goes for several charities and none for an account that already signs in; that a membership already there is left alone; that a person is held to the accounts they can see and the charities they run; and that neither join code reaches the agent. It touches nothing live, and every person in it is made up.

The test listens on two fixed ports, 58731 and 58732. Two runs at once on one machine collide, and the second says the address is in use: run it again.

Run `npm ci` and `npm test` with the same Node. The test bundles the Worker with esbuild, which installs a program for one kind of processor. On a Mac with two Nodes of different kinds (one for Apple silicon, one for Intel under Rosetta), packages installed by one do not run under the other, and the test stops at once with esbuild's own message saying so.

There is no test database, so a verb cannot be tried against real data without being signed in as a real person. Try a new verb as a rep on a made-up charity first.

| File | What is in it |
|---|---|
| `src/index.ts` | The Worker: routes, the token check, the server's instructions to an agent |
| `src/auth.ts` | Checking a token with Supabase, and telling a client where to sign in |
| `src/context.ts` | The database client that acts as the caller, and how a verb answers |
| `src/verbs/find.ts` | Verbs that only read: accounts, charities, and finding a sponsor by name |
| `src/verbs/sponsors.ts` | Verbs that only read a rep's daily work: sponsors, notes, follow-ups, donations |
| `src/verbs/work.ts` | Verbs that write a rep's own work: a note, a follow-up, a follow-up done. Offered only when `REP_WORK_WRITES` is `"on"` |
| `src/verbs/charities.ts` | Verbs that change a charity |
| `src/verbs/users.ts` | Verbs that let people in and change what they may do, card #11's two ways of adding a person among them |
| `test/` | The end-to-end test and the stand-in |

To add a verb: register it in the right file under `src/verbs/`, make it do exactly what the app's own screen does (the same table, the same function), ask for the changed rows back so "nothing changed" is said out loud, and add it to the table above and to the list in the test.
