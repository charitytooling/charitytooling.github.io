---
name: "Add a person from Admin, Users, and set which charities their account is in"
number: 11
group: building
status: asked 2026-12-07 by the owner · what exists was read in the code the same day · two options put to the owner, who chose one account in several charities the same day · step 1 merged as pull request 97 the same evening and is live · step 2, Add a user, merged as pull request 100 on 2026-12-08 and is live · step 3, the mend to the invite function, merged as pull request 102 the same day, and `invite-user` was deployed on the owner's word (version 11) · all three steps are live · nothing was written or sent from the new screens on the live site until 2026-12-10 · the owner took the recommended answer to all four questions on 2026-12-08 · the one that needs code, a filter for accounts in no charity, merged as pull request 109 the same day and is live · everything this card set out to build is built · first use began 2026-12-10, on the owner's word: the first add from the sheet and the first take out passed in a sandbox charity · no invite has been sent yet, from Add a user or through the mended function · the live `invite-user` read back the same day: it runs the mend
summary: >
  Admin, Users lists every account and says nothing about which charities each one is in, and the
  only place to add a person is one charity's own admin page. The owner wants to add a person from
  Users and put them on the right charity, or on several; or, failing that, let a person who holds
  several accounts switch between them. The app already lets one account be in several charities,
  so the recommended build is small and needs no change to the database.
next: Start at "Pick up here": the first invite through the mended function and the first from Add a user, each on an account or address the owner names in chat; then, one person at a time, which account each person keeps.
size: M as a train of three (S · S · S)
blocker: none. The two first invites on the live site are the owner's to press or to ask for, and every account moved or taken out waits for the owner to name it.
---

# Users and their charities (#11)

## Pick up here

Saved 2026-12-10, at a wind-down. All the code is on `main` and live, and nothing is owed for this card: no migration to run and no function to deploy. This section and "First use on the live site" came in with pull request 170, docs only. A session on another computer needs only this repo and the owner.

**Where it stands.**

- **Built, merged and live:** charities on each row and the sheet (pull request 97), Add a user (100), the mend to `invite-user` (102), and the filter for accounts in no charity (109).
- **`invite-user` runs the mend.** Read back on 2026-12-10: it is at version 13, deployed 2026-12-08, and its three files are byte for byte `main`'s at `602cd2b`. Versions 12 and 13 are not in this card's record; they carry the same code. `main` has two later changes to those files that are not deployed, neither of them this card's: pull request 104 (a refusal answers with CORS headers) and pull request 101 (an addition to `_shared/supabase.ts`). A deploy from an up-to-date `main` keeps the mend.
- **Proved on the live site:** the first add from the sheet and the first take out, on 2026-12-10, in a sandbox charity.
- **Not yet true:** no invite has gone from Add a user; the mended function has not run for a real invite; nobody's kept account has been named; no spare account has been taken out.
- **Left on the live site:** one turned-off membership in a sandbox charity, from that first add. It is the only "taken out" line on Users. It is test data and does no harm.

**What is left, in order.** Each is a write or a send on the live site, on the owner's word for that very record, named in chat.

1. **The first real invite through the mended function.** A charity's admin page, Members, Invite a new member, with an address that already signs in, on a charity it is not in. Expect "Added", the person under Members, and nothing new under Pending invitations. On a sandbox charity it can be taken out again from the sheet. The owner picks the account: Users does not show who has ever signed in, and an account that never has gets the invite email again and reads "Invited". Neither test account can be used: each is in both sandbox charities and can go in no other.
2. **The first invite from Add a user.** A new address the owner gives in chat, the charities to tick, and a role. It sends a real email. Expect a new row with each charity "not signed in yet", and the person under Pending invitations of each charity ticked. An address the owner reads, on sandbox charities only, keeps it a test.
3. **The clean-up, one person at a time.** The owner says which account a person keeps. A session adds it to that person's other charities from the sheet and takes the spare accounts out of theirs; their notes and donations stay.
4. **Retire the card** when the owner says the clean-up is done or not wanted: delete this file, take its rows out of the two tables in `to-dos/README.md`, and add #11 to the Retired line. Card #19, joining two accounts, waits on the clean-up being lived with.

Steps 1 and 2 can go in either order. Step 1 sends no email when the account does sign in.

**For a session that picks this up.**

- Read "First use on the live site" and "How to verify" before pressing anything.
- **Read the top bar and the sheet before each press.** The top bar's charity is shared with every session's pane. After an add, the sheet's Charity choice moves on to the next charity the account is not in, which can be the real one.
- **Take out asks inside the sheet,** not in the app's own dialog: press Take out on the line, then the red Take out in the question under it.
- **The sheet's add is a plain insert** into `charity_members` under the owner's sign-in (`useAddToCharity` in `src/state/usersOverview.ts`) and calls no function. Only Add a user calls `invite-user` (`useAddUser`).
- **The screen shows addresses.** Name a row in a card, commit, pull request or chat by its marks and charities, never by its address.
- **To read what `invite-user` runs:** `supabase functions download invite-user --project-ref <ref> --use-api` from an empty folder outside the repo, since it writes `supabase/functions/` where it is run; then compare each file with `git show <commit>:supabase/functions/<file>`. It changes nothing live.

## The ask

Typed by the owner on 2026-12-07, with a screenshot of Admin, Users:

> when signed in, these are all the listed users, can you help me make it so we can add a user from this screen and not just the charity admin page. this way we can put people on the right charity or with their account multiple charities? or make it easy for a user on a charity to be able to switch between multiple of their accounts so long as their accounts are linked

What the screenshot shows, without the names: about fifteen accounts, most with no activity. Several are plainly one person holding a separate account for each email address, and a few are test accounts. Nothing on the screen says which charity an account is in.

## What exists today

Read in the code on 2026-12-07. None of it was tried on the live site for this card.

### The Users screen

- **Only a super admin sees it.** It is the last section of the Admin page (`src/routes/admin/UsersOverview.tsx`, drawn by `AdminIndex.tsx` only for a super admin). The function behind it, `super_admin_user_overview`, answers nobody else.
- **It lists every account on the project,** one row for each `profiles` row. The project is shared with CostTooling and CaseTooling, so an account that only ever used one of those sites is listed too.
- **It shows activity only:** app time, contact time, active days, notes and calls. No charity, no role, no way to act on a row.

### How a person is added today

| Path | Where | What it does |
|---|---|---|
| Invite by email | Admin, a charity, Members, **Invite a new member** | Sends the invite email. The membership is made when the account is made. |
| One-time code | The same form with the email left empty | A code the person types at `/#/join` with their own address. |
| Team join code | Admin, a charity, **Team join code** | One code for up to 25 people. |
| Sign-in request | Admin, **Sign-in requests** | A person who signed in and is in no charity. The super admin approves them into one charity in one role. |

Each of these puts a person in one charity. None of them starts from the person.

### One account in several charities already works

- **The database allows it.** A membership is one row in `charity_members`: an account, a charity, a role. An account can have as many as there are charities.
- **The app shows it.** When an account is in more than one charity, the name in the top bar becomes a picker (`src/components/CharitySwitcher.tsx`). Choosing another charity starts the app again on it.
- **Card #6 is built on it.** "One rep, one charity, one sponsor" warns a rep who is locked in at a sponsor for one charity when they open the same sponsor under another of their charities. It knows the rep by their account.

### Adding an account that already exists to a second charity

It can be done today, by three paths, none of them on the Users screen:

1. **Invite a new member, with the address the account already signs in with.** The function (`supabase/functions/invite-user/index.ts`) is told by the sign-in service that the address is already registered, and adds the account to the charity at once. No email goes to the person. Card #6 describes this under "Before the live check".
2. **A code at `/#/join`, typed with that address.** `join-with-code` finds the account and adds it at once.
3. **Sign-in requests,** but only for a person who has a request waiting or rejected.

Three faults in path 1, found while reading:

- **An account that was invited and has never signed in is not added.** The sign-in service sends the invite email again and reports no error, so the function writes a line under Pending invitations and no membership. Nothing reads that line later: memberships are made from invitations only at the moment an account is made. Card #6's session met this on the live site on 2026-12-07.
- **The line under Pending invitations stays** for an account that has already signed in, until someone presses Revoke or it expires. Only a first sign-in clears those lines.
- **The screen says "Invited"** and shows a code whether the person was emailed or added at once.

### What the database already allows

A super admin can read every membership row and can add, change and remove them, under their own sign-in. The rule on `charity_members` is "an admin of the charity, or a super admin", for every action. A super admin can also read every profile. So the recommended option needs no migration and no new function for its first step.

## The choice

The ask names two different things. **The owner chose Option A on 2026-12-07:** one account, several charities. Option B is kept here so the reasons are not worked out again.

### Option A: one account, several charities (chosen)

On Admin, Users:

- each row shows the charities the account is in, with the role;
- a row opens a sheet to add the account to another charity, change its role, or take it out;
- an **Add a user** control takes an email address, one or more charities and a role.

The person signs in once and changes charity with the picker in the top bar.

- **Size:** three small pull requests. The first is the site only: no migration, no function to deploy.
- **Risk:** low. It writes the same rows the charity's own Members screen writes, under the same rules.
- **For a person who holds several accounts today:** the owner picks the one they keep and adds it to their other charities. The spare accounts are turned off in each charity with Deactivate, which keeps their notes and donations. What a spare account wrote stays under that account's name.

### Option B: linked accounts (not chosen)

A person keeps several accounts, one for each email address, and changes between them without typing a password again.

What it would take, in this app's sign-in (Supabase Auth):

- **The sign-in service has no such thing.** An account is one id with one email address, and a browser holds one sign-in at a time. What the service calls linking adds a second way in, such as Google, to one account. It does not join two accounts.
- **So it would be built by hand.** A new table saying which accounts are one person. A new server function that gives a signed-in account a sign-in for another account. A change to how the app keeps its sign-in, and to Sign out, which today signs the account out everywhere.
- **That function is the risk.** It makes a sign-in for an account without that account's password. A mistake in it lets one account become another. The accounts are shared with CostTooling and CaseTooling, so a mistake reaches those sites too.
- **It leaves the person split.** Notes, time on the Users screen, follow-ups, the calendar feed, the email signature and Settings all stay with each account. Card #6's lock is by account, so a person approaching one sponsor for two charities from two accounts is never warned.
- **Size:** L or more, with a migration, a function and a change to sign-in.

### Why Option A

It was the recommendation. The app already works this way, it is small, and it is what card #6 assumes. Option B costs far more, carries the one real risk in this card, and leaves each person's work spread over several accounts.

Not offered: **joining two accounts into one**, with the history moved across. About forty columns across the tables of the three sites point at an account. It is a card of its own if the owner wants it after Option A.

## The design, for Option A

There is no mock-up file. Step 1 is small enough that the screen itself is the drawing: its pull request shows it against a stand-in with made-up accounts.

### On each row

Under the name, the account's charities, each with its role: "First Charity · Rep". Marks where they apply:

- **Super admin**, for an account that can open every charity without being a member of any;
- **In no charity**, for an account with no membership. This is where an account from another site, a spare account and a test account all show;
- **Turned off**, for a membership that is deactivated;
- **Suspended**, for an account that cannot sign in anywhere.

### The sheet

Pressing a row opens "Charities for (name)":

- each charity the account is in, with a Rep or Admin choice and **Take out**. Take out is the Members screen's Deactivate: the person loses that charity, and their notes and donations stay. A turned-off membership shows **Put back**;
- **Add to a charity**: a charity the account is not in, a role, and a button. The person is in at once, and the charity is in their picker the next time the app loads. Nothing is emailed, and the sheet says so;
- no Take out on the row of the account that is signed in. The Members screen does not offer it on a person's own row either. Since 2026-12-08 the Members screen does offer a super admin "Remove my membership" on their own row, and Settings lets a member leave a charity once its migration has run; the sheet is unchanged.

### Add a user

A button beside the Users heading: an email address, one or more charities, and a role.

- **An address that is already on the list** opens that row's sheet. No invite is sent.
- **A new address** gets the invite email for the first charity, as today. The other charities are added to the new account straight after, by the same write the sheet uses, so the fault in "Invite a new member" for an account that has not signed in yet is not met.

### What this does not do

- **Change what a charity's admin sees.** Users stays for a super admin. A charity's admin keeps the Members screen of their own charity.
- **Send an email** when an existing account is added to a charity.
- **Delete an account**, or move anything from one account to another.
- **Change the picker in the top bar.**

## Where it plugs in

- **The screen:** `src/routes/admin/UsersOverview.tsx` and `src/state/usersOverview.ts`.
- **Reading:** every `charity_members` row, the list of charities from `useMyCharities`, and `is_super_admin` and `suspended_at` from `profiles`. A super admin's sign-in may read all three. They are joined to the activity rows by account id in the browser.
- **Writing:** `charity_members` directly, under the super admin's sign-in, as `MembersPanel.tsx` does for a role change and Deactivate. The table's audit trigger records the super admin as the one who did it. The sign-in request trigger settles a waiting request when a membership appears, so a person approved this way leaves the Pending tab by themselves.
- **The joined date.** The Members screen leaves out a member with no joined date and no turned-off date. A membership written from Users is stamped as joined now, the way an approved sign-in request is, or it would not show under Members. For a brand-new account made by Add a user it is left empty, and the first sign-in stamps it.
- **Add a user:** `edgeFunctions.inviteUser` for a new address, which answers with the new account's id.
- **The sheet:** `src/components/Modal.tsx`, as the approve sheet in `AccessRequests.tsx` uses it, with the same charity and role controls.
- **Not touched:** `src/components/TopBar.tsx` and `BottomNav.tsx`, which pull request 95 (card #1) changes.

## The plan

For Option A. Each step is one pull request with `npm run lint` and `npm run build` passing.

1. **Charities on each row, and the sheet (S). Merged as pull request 97 and live.** The site only. It covers every account that already exists. The sheet is `src/routes/admin/UserCharitiesSheet.tsx`, and the reads and writes are in `src/state/usersOverview.ts`. Seen on the live site after the deploy, signed in as the owner, reading only: every row carries its marks and a Change button. No sheet was used there that day; the first write from it came on 2026-12-10, under "First use on the live site".
2. **Add a user (S). Merged as pull request 100 and live.** The site only. `src/routes/admin/AddUserSheet.tsx`, and `useAddUser` in `src/state/usersOverview.ts`. A new address gets the invite function, as deployed today, for the first charity ticked; the other charities are written for the new account directly, each with a line under that charity's Pending invitations (`create_invite_code`). An address already on the list is handed to step 1's sheet with no invite. A row now reads "not signed in yet" beside a charity whose membership has no joined date. Checked against a stand-in at phone and desktop width. Seen on the live site after the deploy, reading only: the button shows and its sheet opens with the charities to tick. No address was typed there and no invite was sent.
3. **Mend "Invite a new member" (S). Merged as pull request 102, and the function is deployed.** `supabase/functions/invite-user/index.ts`, and the two screens that read its answer (`MembersPanel.tsx`, and `useAddUser`). The function now answers with `added` and `emailed`:
   - **A new address:** as before. An invite line, the invite email, and the trigger writes the membership. `added: false, emailed: true`.
   - **An account that was invited before and never signed in:** the email goes again and the function writes the membership itself, to show at the first sign-in. Before, it wrote nothing. `added: false, emailed: true`.
   - **An account that already signs in:** in the charity at once, no email, and every waiting invite line for that address in that charity is settled. Before, the line stayed for ever. `added: true, emailed: false`, and the screen says "Added".
   - A membership that is already there keeps the date it was accepted, one that was taken out is put back, and a failed email leaves no pending line.

   The site half also reads the answer of the older copy of the function, so the order of merge and deploy did not matter. `invite-user` was deployed from `main` at `602cd2b` on 2026-12-08, on the owner's word: version 10, from 2026-10-13, became version 11. Nothing else in the function's files had changed since version 10. After the deploy the function answered a preflight and refused a call with no sign-in; no invite was sent, so its three paths have not run on Supabase yet. A deploy of `invite-user` from a branch older than `602cd2b` undoes the mend. No migration. CostTooling calls the same function with `app: 'ct'` and gets the same mend; that side was read, not run.

## The owner's answers

The four questions the card left open. On 2026-12-08 the owner said to go with the recommended answer on all four.

1. **Which account does each person keep?** The owner says in chat, one person at a time, and a session or the owner adds that account to the person's other charities from the sheet. No name or address goes in this repo. Nobody has been named yet.
2. **What happens to the spare and test accounts?** They are taken out of their charities and left as they are. They are then found under the "In no charity" filter; a row that was taken out reads "{charity} · taken out". Suspending one is already on the Members screen, account by account. Each one is a write on the live site, so it waits for the owner to name the account. The test accounts cards #6 and #12 use are not spare: ask those cards before touching one.
3. **Should a person be emailed when they are added to another charity?** No. The owner tells them. That is how the sheet already works, so nothing was built.
4. **Should accounts that are in no charity be hidden from Users?** No. Everyone stays listed, with a filter: Everyone, In a charity, In no charity, each with its count. **Merged as pull request 109 and live.** `src/routes/admin/UsersOverview.tsx` only. Seen on the live site after the deploy, reading only: Everyone 15, In a charity 10, In no charity 5, and each filter lists that many rows. On 2026-12-10 the counts read 16, 10 and 6. "In no charity" is an account with no membership that is still on, so one taken out of every charity counts; a super admin does not.

## First use on the live site

Each of these is a write or a send on the live site, made on the owner's word for that very record. No name or address is kept here.

| Proof | Where it stands |
|---|---|
| The first add from the sheet, and the first take out | **Passed on 2026-12-10**, in a sandbox charity |
| The first invite from Add a user | Waiting for a new address from the owner. It sends a real email |
| The first invite through the mended `invite-user`, for an account that already signs in | Waiting for the owner to name the account and the charity |

### The first add and take out, 2026-12-10

Signed in as the owner, a super admin, with a sandbox charity in the top bar. The owner named the account: a test-labelled one that had been invited to one sandbox charity and had not signed in yet. It was added to the other sandbox charity as a Rep and then taken out again.

- **The add went through.** This was the first time a super admin's sign-in inserted a membership straight from the browser, and the database allowed it: no red line. The sheet showed the second charity at once, with its role and Take out.
- **The row** then listed both charities: the first with "not signed in yet", the second without it, because a membership written from the sheet is stamped as joined now.
- **That charity's Members screen** listed the account as "Rep · joined" with the day's date.
- **Closing the sheet put the page back on the row.** The page sat at the top while the sheet was open and returned to the row when it closed, both times.
- **Take out asks first,** in the sheet itself: the person loses the charity, their notes and donations stay, and they can be put back. After the yes, the sheet read "Taken out" with the date and offered Put back. The row reads "{charity} · taken out", and the Members screen reads "Rep · deactivated" with the date.
- **The counts did not move:** 16, 10 and 6 before and after. The account stayed in its first charity throughout.
- **Not checked:** that no email went out. The sheet says none does and the code calls no function, but nobody read an inbox.
- **Left behind:** that account's turned-off membership in the second sandbox charity. It is the only "taken out" line on Users.

### What was read on Users the same day

- **Both test accounts are a Rep in both sandbox charities** (card #12 put them there on 2026-12-08), and the database refuses a test account in a real charity. So a test account has no charity left to be added to, and the low-stakes add this card used to suggest cannot be run with one.
- **The sheet offers every charity the account is not in, the real one included.** After an add, the Charity choice moves on to the next one; read it before pressing Add again.
- **The six accounts in no charity show no activity,** so the screen does not say which of them has ever signed in. The proof of the mended function needs an account that does.

## How to verify

There is no test database.

- **Before a merge:** `npm run lint` and `npm run build`, then the screen at phone width and wide, light and dark, against a stand-in API on this Mac with made-up accounts, charities and memberships. `to-dos/new-user-tutorial/README.md`, while that card exists, describes such a stand-in under "How to verify".
- **On the live site, as the owner:** Admin, Users shows each account's charities. Read the top bar first: every session's browser pane shares one sign-in and one remembered charity.
- **The function can be run on this Mac without Supabase.** Bundle `supabase/functions/invite-user/index.ts` with esbuild, with `npm:@supabase/supabase-js@2.45.4` pointed at the copy in `node_modules`; set `globalThis.Deno` to an `env.get` and a `serve` that keeps the handler; and answer its calls from a small server holding made-up rows. Step 3 was checked that way, 21 checks. It copies what the sign-in service is understood to do, refusing an invite to a confirmed address and resending one to an unconfirmed address, so the first real invite after the deploy is the proof.
- **`invite-user` is deployed, and its first real invite is the proof.** Invite an address that already signs in, on a charity it is not in: the screen says "Added", the person is under Members, and nothing new is under Pending invitations.
- **The first invite from Add a user sends a real email.** It is the owner's to press, or to ask a session for with the address given in chat. Afterwards the new row shows each charity with "not signed in yet", and each of those charities shows the person under Pending invitations.
- **The first add on the live site passed on 2026-12-10.** A super admin's sign-in may insert a membership straight from the browser. A refusal would show as a red line in the sheet.
- **Any sheet throws the page behind it back to the top** (`src/components/Modal.tsx`). Users goes back to the row when its sheet closes; it did on the live site on 2026-12-10. Mended for every dialog in pull request 312 and seen mended on the live site on 2026-12-11 by the browser walker ("Easy to lose" in `to-dos/README.md`): the page behind a dialog now keeps its place.
- **A write on the live site needs the owner's word for that very account.** The two test accounts are in both sandbox charities and can go in no other, so neither can be used to try an add. They are in "Test accounts" in `to-dos/README.md`, which was card #12: ask the owner before taking one out of a charity or changing its role. An account that is in one sandbox charity, or in none, can be added to a sandbox charity and taken out again; that leaves a "taken out" line on its row.
- **The person's side:** signed in as an account that was just added to a second charity, the top bar shows a picker after a reload. That sign-in is the owner's to type.
