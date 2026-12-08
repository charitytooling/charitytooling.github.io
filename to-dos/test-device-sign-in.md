---
name: "Test device: a super admin signs a waiting device in as a test account from the Admin page, with nothing typed"
number: 11
group: gated
status: asked 2026-12-07 by the owner · built the same day on branch claude/test-device-sign-in · not switched on - the migration is not run, the function is not deployed and no account is marked
summary: >
  A session never types a password or a sign-in code, so every check that needs a second or third
  person has waited on the owner typing a sign-in into the simulator. With this, a device opens
  "Test device" on the sign-in screen and shows a label. The owner, or a session working in the
  owner's signed-in pane, picks that label on the Admin page and a test account, and the device is
  signed in. It works only for accounts marked as test accounts, and those can belong only to
  charities marked as sandboxes. Both marks are set in the SQL editor.
next: The owner says yes to four things, in this order - run the migration, deploy the function, mark the sandbox charities, mark the test accounts. A session then signs one test account in on the simulator and reports what it saw.
size: M
blocker: The owner's word for the migration, the function deploy and the marks. Until then the page says "not switched on" and the Admin card is hidden.
---

# Test device (#11)

## The ask

On 2026-12-07, while card #6 waited on two test accounts being signed in, the owner asked: "I want to add infra so that you can log in for a user into the future, what do we need to build to enable this?" The session proposed what is below and the owner answered "Yes, build it".

What it is for: a live check that needs two or three people (a rep, a second rep, a member of two charities) can be run by a session from start to end. The owner's own sign-in stays the owner's.

## The decision

**A device asks, a super admin approves.** Nobody types or carries a password, a code or a link.

1. The device opens **Test device**, a small link under the sign-in card, and presses "Ask to sign in". It makes a secret, sends only the secret's hash, and shows a label such as `amber-falcon-42`.
2. On the Admin page a super admin sees **Test sign-ins**: each waiting device with its label, what kind of device it is and how long ago it asked. They pick a test account and press "Sign in as ...".
3. The server makes a one-time sign-in for that account and keeps it for the device. The device, which asks every few seconds, shows its secret, is handed the sign-in once, and is in.

What keeps it from being a way into a real account:

- **Only an account marked `is_test` can be picked.** The function checks the mark again at the moment of approval.
- **A test account can belong only to charities marked `is_sandbox`.** The database refuses the rest, whoever asks: marking a member of a real charity as a test account, adding a test account to a real charity, taking the sandbox mark off a charity with a test account in it, and a test account that is a super admin.
- **Both marks are set in the SQL editor only.** The app's roles are refused by a trigger, so no screen and no signed-in person can set them.
- **The approver must be a super admin, signed in.** The function asks the Auth server who is calling.
- **The hand-over goes to the device that asked.** Only the hash of its secret is stored. An approval lasts two minutes, is collected once, and is wiped as it is handed over.
- **An ask lasts five minutes,** at most five devices wait at once, asks are rate-limited by address, and no two waiting devices share a label.
- **Every approval writes an `audit_log` row:** who approved, which account, the label and the device.
- **Nothing is stored at all until one account is marked.** Before that, the device is told "Test sign-in is not switched on" and the Admin card does not show.

Rejected:

- **A shared test password** kept in a file or a secret. A session would be typing a password, and a password works from anywhere.
- **A session reading the emailed link** from a mailbox and opening it. It carries a sign-in from one place to another, and needs the owner's mailbox.
- **"Sign in as anyone" for a super admin.** It would reach real accounts. This reaches test accounts only.

Open, for the owner:

- **The "Test device" link is on the public sign-in screen.** It has to be reachable there because the app on the Home Screen has no address bar. It is small and muted, and the page it opens does nothing until an account is marked. If the owner would rather it were not there, the Safari half still works from the address `#/test-sign-in`, and the installed app needs another way in.

## Where it plugs in

New:

- `supabase/migrations/20261208010000_test_sign_ins.sql`: `profiles.is_test`, `charities.is_sandbox`, the three guards, and the table `test_sign_ins` (no rule, no grant: only the function reaches it).
- `supabase/functions/test-sign-in/index.ts`: `ask` and `collect` for the device; `list`, `approve` and `dismiss` for a super admin. `verify_jwt = false` in `supabase/config.toml`, since a device that asks is not signed in.
- `src/routes/TestSignIn.tsx`: the page at `#/test-sign-in`.
- `src/routes/admin/TestSignInsCard.tsx`: the Admin card, shown to a super admin once the function answers and an account is marked.
- `scripts/test-sign-in-replay.mjs`: plays the function through with made-up rows in memory.

Touched: `src/App.tsx` (the route), `src/auth/SignIn.tsx` (the link), `src/routes/admin/AdminIndex.tsx` (the card), `src/lib/edgeFunctions.ts` (the calls), `src/lib/database.types.ts` (`is_test`).

## The plan

One pull request, this one. A merge before the migration is safe: the page says "not switched on" and the card stays hidden.

## Switch it on

Each step on the owner's word.

1. **Run the migration.** Paste `20261208010000_test_sign_ins.sql` whole into the SQL editor. The editor will ask about three `drop trigger if exists` lines; they are there so the file can be run twice. To check without signing in, ask the live API for `charities?select=is_sandbox&limit=1` with the site's public key: an answer, even an empty list, means run.
2. **Deploy the function** from an up-to-date `main`: `supabase functions deploy test-sign-in --project-ref <ref>`.
3. **Mark the sandbox charities, then the accounts,** in the SQL editor, in that order. The database refuses the other order.
   ```sql
   update public.charities set is_sandbox = true where id = '<charity id>';
   update public.profiles  set is_test    = true where id = '<account id>';
   ```
   A test account is made the usual way first: Admin, the sandbox charity, Invite a new member, at an address the owner controls. The address never goes in this repo.

To switch it off: set `is_test = false` on every test account. The page goes back to "not switched on" and the card hides.

## How to verify

Done before the pull request, with nothing live:

- `node scripts/test-sign-in-replay.mjs`: 14 checks. Among them: nothing is stored when no account is marked; a rep cannot list or approve; an account that is not marked, is suspended, or is in a charity that is not a sandbox is refused; the wrong secret gets nothing; the sign-in is handed over once and the second ask gets "gone"; a sixth waiting device is told to come back.
- The migration, run twice on a throwaway database with made-up rows: 21 cases, among them each refusal listed under "The decision".
- `npm run build`, and the page and the card looked at at phone width against a stand-in function.

Not proved yet, and what the first live run is for:

- **That the Auth server accepts the hand-over.** The replay stands in for it. One real sign-in proves it.
- **A first sign-in.** An invited account that has never signed in should come out signed in and listed as accepted, like after its emailed link.

The live run, once switched on:

1. Before any account is marked: `#/test-sign-in`, "Ask to sign in" says "Test sign-in is not switched on", and Admin shows no Test sign-ins card.
2. After the marks: in the simulator's Safari, sign-in screen, Test device, "Ask to sign in". A label and a countdown show.
3. In the owner's signed-in pane, Admin: the card shows that label with "iPhone, browser". Pick the account; its address and charities show under the chips. Press "Sign in as ...".
4. Within about three seconds the simulator is on the Ledger as the test account, in its sandbox charity.
5. The same in the app on the Home Screen. The card says "iPhone, installed app".
6. Let one ask run out, and dismiss another: the device says the ask is over and offers "Ask again".
7. Admin, a charity that is not a sandbox, Invite a new member, a test account's address: refused. The app will say only that the function failed; the reason is the database's.

## When it is on

Three lines in `to-dos/README.md` then change, in the pull request that reports the first live run:

- "Phone checks": a sign-in is the owner's for a real account; a test account is signed in from the Admin page.
- "Notes for any session", "A session cannot sign in": the same.
- The note that every pane shares one sign-in stays true. The pane stays the owner's; test accounts live in the simulator.

A session still never signs out in the pane, and never approves a label it did not just put on a screen itself.
