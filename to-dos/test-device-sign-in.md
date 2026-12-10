---
name: "Test device: a super admin signs a waiting device in as a test account from the Admin page, with nothing typed"
number: 12
group: gated
status: asked 2026-12-07 by the owner · built the same day and merged as pull request 98 on 2026-12-08 · switched on the same day on the owner's word - the migration is run, the function is deployed, two small charities are sandboxes and two accounts are test accounts · the first live sign-ins passed, in the simulator's Safari and in the installed app · live-run step 6 passed the same day, an ask dismissed and an ask that ran out · step 7 passed on 2026-12-10, so the whole live run has passed
summary: >
  A session never types a password or a sign-in code, so every check that needs a second or third
  person has waited on the owner typing a sign-in into the simulator. With this, a device opens
  "Test device" on the sign-in screen and shows a label. The owner, or a session working in the
  owner's signed-in pane, picks that label on the Admin page and a test account, and the device is
  signed in. It works only for accounts marked as test accounts, and those can belong only to
  charities marked as sandboxes. Both marks are set in the SQL editor.
next: The owner answers the one open question, the Test device link on the public sign-in screen. Then the card is retired.
size: M
blocker: The owner's answer about the link on the sign-in screen.
---

# Test device (#12)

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

One pull request, 98, merged on 2026-12-08. Its commit on `main` is titled "(card 11)": the card was renumbered to #12 while the pull request was open, and the squash kept the old title.

## Switch it on

Done on 2026-12-08, each step on the owner's word, and read back: the two small charities with no real members are sandboxes, and the two accounts made for card #6's live check are test accounts, each a Rep in both. The charity with real members is not a sandbox. What follows is the recipe, for the next account or charity.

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

Proved by the first live run, on 2026-12-08:

- **The Auth server accepts the hand-over.** Two real sign-ins, one in Safari and one in the installed app.
- **A first sign-in.** Both accounts had been invited and had never signed in. Each came out signed in, and is listed under Members with the day it joined, not under Pending invitations.
- **The approval is used once.** Read back after the first one: approved, collected, and the sign-in wiped.

The live run. Steps 1 to 6 passed on 2026-12-08, and step 7 on 2026-12-10:

1. Before any account is marked: `#/test-sign-in`, "Ask to sign in" says "Test sign-in is not switched on", and Admin shows no Test sign-ins card.
2. After the marks: in the simulator's Safari, sign-in screen, Test device, "Ask to sign in". A label and a countdown show.
3. In the owner's signed-in pane, Admin: the card shows that label with "iPhone, browser". Pick the account; its address and charities show under the chips. Press "Sign in as ...".
4. Within about three seconds the simulator is on the Ledger as the test account, in its sandbox charity.
5. The same in the app on the Home Screen. The card says "iPhone, installed app".
6. Let one ask run out, and dismiss another: the device says the ask is over and offers "Ask again". Passed, in a signed-out Private Browsing tab of the simulator's Safari. Dismissed from Admin, the device said "This ask is over. It ran out, or an admin dismissed it." within a few seconds. Asked again and left alone, it counted down from five minutes and said "Nobody approved it in time.", and the Admin card went from one waiting device back to "No device is waiting". Both times the button read "Ask again". Nothing was approved.
7. Admin, a charity that is not a sandbox, Invite a new member, a test account's address: refused. The app will say only that the function failed; the reason is the database's. Passed on 2026-12-10, on the owner's word, with one press of "Send invite" as a Rep, for a test account that already signs in. The form said "Edge Function returned a non-2xx status code". The function's log shows one call, answered 500, and the Postgres log has the guard's words in the same second: "a test account can only belong to a sandbox charity". After a reload the charity had the same five members and no pending invitation, and the test account was still in its two sandbox charities only. No email goes out on this path: the address already signs in, so the function tries to add the account at once, is refused, and deletes the invitation row it had just written.

What step 7 taught about reading a refusal:

- **The pane's network log recorded nothing,** before or after a reload, so the function's answer could not be read there.
- **The reason is in the Postgres log.** A `raise exception` from a trigger is written there with its words. The function's own log has only the status. Both can be read in the Supabase dashboard under Logs, a read that changes nothing.
- **Had the guard not held,** the form would have said "Added", with the account under Members as a Rep. The undo is Remove on that row, which deletes the membership; the invitation row, marked accepted, would be left for the SQL editor.

## Now that it is on

`to-dos/README.md` says so in two places, "Phone checks" and "A session cannot sign in to a real account": a sign-in is the owner's for a real account, and a test account is signed in from the Admin page. The note that every pane shares one sign-in stays true. The pane stays the owner's; test accounts live in the simulator.

A session still never signs out in the pane, and never approves a label it did not just put on a screen itself.

What a session does to use it:

1. In the simulator, on the sign-in screen, Test device, "Ask to sign in". Read the label.
2. In the owner's signed-in pane, Admin, Test sign-ins: the same label, with "iPhone, browser" or "iPhone, installed app". Pick the account and press "Sign in as ...".
3. The simulator is on the Ledger within a few seconds. Safari and the installed app keep separate storage, so they can hold two different test accounts at once.

To put a test account into a second sandbox charity: Admin, Users, the account, add it to the charity. An invite to an account that has never signed in adds nothing until its first sign-in.

## Driving the simulator

Learned on 2026-12-08, on the iPhone 17 Pro simulator with iOS 26.2, while running card #6's live check with the two test accounts.

- **The Search page crashes the simulator's browser.** Five times in one morning, in Safari and in the installed app, with and without typing. Each crash was inside the JavaScript engine's compiler threads. After it, no web page starts on that simulator until it is restarted: `xcrun simctl shutdown <udid>`, `xcrun simctl boot <udid>`, `xcrun simctl bootstatus <udid> -b`. Sign-ins survive the restart. Card #18 looked into it on 2026-12-10: the fault is the iOS 26.2 simulator's, not the page's, and an iOS 26.4 simulator does not crash. That card has the way around; one try on a real iPhone settles it.
- **After a restart, Safari reopens the tab that crashed.** Open another page first, such as `https://charitytooling.com/#/ledger`, or it crashes again.
- **A menu ignores a plain tap on one of its items.** The charity switcher and Safari's own menus are iOS menus. Tap to open the menu, then make one touch that presses on the first item, drags to the wanted one and lets go.
- **Long text arrives cut short.** Type in pieces of seven characters or fewer, and read the field before saving. Text can take several seconds to show.
- **A tap right after a scroll or an animation is often dropped.** Look, then tap once more. A second tap made without looking can land on the keyboard and type a letter.
- **The installed app can show an old Ledger when it is reopened.** Pressing another tab and coming back loads the current one.
- **For a signed-out page, use a Private Browsing tab in Safari.** Safari and the installed app each hold a test account, and a session never signs out. The Test device page sends a signed-in visitor to the Ledger, so a check of the page itself needs the private tab. A private tab that sits on its start page and never loads does load after the simulator is restarted.
