---
name: "My email with a sponsor: the looks nobody has made yet, and what is left to build"
number: 21
phase: 2
title: Sponsor Gmail
stage: Live checks
group: gated
status: asked 2026-12-11 by the owner, as a punchlist · everything built is merged and live (pull requests 232, 233, 238, 261, 263, 265, 266, 269, 274, 281, 282, 289, 290, 296) · no real mailbox has been read
summary: >
  A rep can see their own Google Mail with a sponsor on the sponsor's page, and save a
  conversation onto that sponsor's History. The function, its tables, the screens, the charity
  mail domains, the Settings section for connecting a mailbox, and the Google side are all in
  place. It was proved only against made-up Gmail answers: nobody has yet read a real mailbox
  through it. This card is the list of looks still to make, one thing to look into, and the
  pieces that were offered and not built.
next: Verify the new mailbox choice on #39 before checking live conversations.
size: M for the looks and the one question; each piece under "Not built" is its own S or M
blocker: The first real look is the owner's own, in their own mailbox. No session reads real mail.
---

# My email with a sponsor: the punchlist (#21)

## Connection check · December 13, 2026

The live sponsor page displayed the mailbox setup prompt for a test sponsor with an
email address. In Settings the personal mail-reading option was on. The current account
had no connected address on a matching charity domain. No conversations were opened,
linked or saved. The owner then encountered an existing-account conflict.
[Card 39](charity-mailboxes.md) adds a separate local mailbox verification flow.
On the local branch at `44168a6`, a fictional renewal opened Alex’s two
messages only after **Look**. Confirmation shared those messages in History.
Removing the copy cleared the sharing notice and left private mail available.
Saving again and fetching newer mail produced no duplicates. This preview
uses a local stand-in. Item 1 still needs a real Google test after setup.


## Pick up here

Written 2026-12-11 by the session that built the feature, at the owner's ask. Tick an item in a
pull request when it is done, with the date and who saw it. Retire the card when the looks are
made and each piece under "Not built" is built or dropped.

**Where it stands.**

- **2026-12-11, later the same day.** The owner picked items 13 and 16 from "Not built" and chose
  to wait on 14, 15 and 17 until the first real look. Item 13 is built and merged (pull request
  289, the site alone: no migration, no deploy). Item 16, a rep's own switch for mail reading,
  is built and merged (pull request 290). It owed the migration
  `20261211200000_sponsor_mail_off.sql` and a deploy of `sponsor-mail`, and both are done:
  - **The deploy is done.** `sponsor-mail` is version 8, deployed 2026-12-11 18:49:23 UTC by the
    session managing that day's run, on the owner's typed word, from a copy of `main` at 6c2edf6.
    Downloaded back, its five files are the same as `main`'s, file for file. (A thread's own
    try at 17:51 UTC was refused by its permission check before it ran.)
  - **The migration is run.** `20261211200000_sponsor_mail_off.sql`, at about 18:55 UTC the same
    day, in the SQL editor, by the session managing the run, once the owner had signed the
    dashboard in and said to. The editor's text was set from the file and its SHA-256 matched
    the file's before Run; the editor answered "Success. No rows returned". Read back with the
    query at the foot of the file and one more column: turned_off 0, rls_on true, policies 0,
    members_can_read false, anon_can_read false. Asked without signing in at 18:55:07 UTC, the
    live API answers "permission denied" for `sponsor_mail_off`, where before it said the table
    was not in the schema cache.
  - So Settings can now show the switch, and nothing is owed for item 16 but look 16a.
- **Next for a session:** nothing to build or switch on. Items 14, 15 and 17 wait on the first
  real look. Look 13a is seen in part (the box, its hint and the word on leaving the box, not a
  charity made with a domain). Look 16a is seen in part: the switch drawn and ticked, not
  pressed. Pressing it, and what then goes from a sponsor's page, the Calls page and the charity
  menu, is the owner's look, on an address on a mail domain, after the first real look.
- **The thread that built 13 and 16 stopped clean on 2026-12-12 at 00:35 UTC.** Nothing of its
  work is unmerged but this note, nothing is owed on the live system, and it left no test row,
  no switch turned and no setting changed there: it made no write on the live site at all.

- **Live:** the function `sponsor-mail` (version 8 on 2026-12-11), the tables `sponsor_mail_threads`,
  `sponsor_mail_messages`, `sponsor_mail_domains`, the set-aside table of pull request 261 and the
  switch's table `sponsor_mail_off` of pull request 290, both
  function secrets, and every screen below.
- **Google:** one Workspace has let the app read mail (a service account with domain-wide
  delegation, the read-only Gmail scope alone). No other organization's Workspace has been set up.
- **Sign-in settings:** "manual linking" is switched on for the shared backend, so "Connect a
  Google mailbox" reaches Google.
- **Each charity has one mail domain** on its Mail domains card.
- **Checked:** `node scripts/sponsor-mail-replay.mjs` (73 checks against made-up Gmail answers),
  `npm run lint`, `npm run build`.

**The rules that hold.** A session reads no real mailbox: the looks at real mail are the owner's,
and a session helping in a browser reads only whether a part is there, never the mail. The Google
key is a function secret the owner set; it is never asked for, opened or written anywhere. No real
address, domain or organization name goes in the repo.

## Looks to make

Each is built and live and has never been seen working with real mail.

- [ ] **1. The first real look.** Signed in with the Google button as an address on the charity's
  mail domain, open a sponsor that has an email address. "My email with this sponsor" shows above
  History, says "Reading (address)", and lists the conversations with that sponsor's addresses.
  If it does not show, the function's log line for `status` gives `why`: not-set-up, no-address,
  domain, connect, sign-in, google-refused, google-busy or other-mailbox.
- [ ] **2. Open a conversation.** Its messages read in order, with who, when and the text.
  Attachments show by name only.
- [ ] **3. Save a conversation** onto the sponsor. It shows in History as Gmail lines, and a
  teammate in the same charity sees it there.
- [ ] **4. Take a saved conversation off.** It leaves History for everyone.
- [ ] **5. A connect that works.** On Settings, "Connect a Google mailbox" with a Google address
  that has no account of its own here. It comes back to Settings with "Connected (address)" and
  the address in the list. This also settles whether the sign-in server accepts a second Google
  address on one account. If it refuses, the fallback is a Google ID-token proof: the page gets a
  Google token for the address, the function checks it and keeps the proof in a table of its own
  (a migration, and the site's address allowed on the Google sign-in client).
- [ ] **6. A connect that is refused** (pull request 282). Choose an address that already has an
  account of its own. The app comes back to Settings, the Google mailboxes card scrolls into view
  and reads the reason. The first try, before 282, landed on the Ledger with no words.
- [ ] **7. Disconnect** a connected mailbox. It leaves the list, and that charity's fold says to
  connect again.
- [ ] **8. Two charities, two mailboxes.** With a mailbox on each charity's domain, switching
  charity switches which mailbox is read. On a computer the charity menu shows "Mail: (address)"
  under each charity, or "Connect a mailbox on (domain)" (pull request 266).
- [x] **9. Settings in three parts** (pull request 281): three jumps at the top, each landing on
  its part, every card still there, Google mailboxes second under Your account. On a phone too.
  Seen in part 2026-12-11 by a session, as the owner on a computer: the three jumps, the three
  headings, and Google mailboxes under Your account. Not yet: pressing each jump, and a phone.
  Seen 2026-12-11 17:49 UTC by the browser walker, as the owner, on the build before pull
  request 290: at 1050 wide, light, each of the three jumps lands its heading 80 px down, 23 px
  under the top bar; at 375 wide, light and dark, the jumps wrap to two rows and each lands its
  heading at 80 to 82. Every card is there for this sign-in but "Your charities" and "Calendar
  feed", which have nothing to show it. A browser at phone width, not an iPhone.
  Seen on an iPhone 2026-12-13, 01:50 to 01:51 UTC, by the phone walker (iPhone 17 Pro
  simulator, iOS 26.4, Safari, dark, build `index-5huNYszU.js`, a rep in the first sandbox
  charity): it holds. The three jumps wrap to two rows; each pressed from the top of the page
  lands its heading whole, 60 px (33 points) under the top bar, with its first card under it;
  Google mailboxes is second under Your account. No mail was read. Not seen: the installed
  app, and light on the iPhone. Small: the
  Password card still says "magic-link email" where the sign-in page has said "sign-in link"
  since pull request 208.
- [ ] **10. Unfiled mail** on the Calls page (pull request 261): mail from an address that is on
  no sponsor can be filed under one or set aside.
- [ ] **11. A rep who is not on a mail domain** sees no fold, no Settings section and no menu
  line.
  **Cannot be made with the test accounts, seen 2026-12-13 02:25 to 02:27 UTC** by the Chrome walker (the person's own Chrome on a Mac, signed in as the second test account, a Rep, through Test device; live build `index-BygadvjO.js` until 02:28 UTC, then `index-D_6BnAXk.js`; first sandbox charity; the window would not go narrower than 1512, so every look is at 1512 wide, not 1280 or 1050), dark. Both sandbox
  charities have mail domains of their own, so the app offers every member who has no mailbox
  there a connect (the 'connect' state in `src/state/sponsorMail.ts`), as built. As a Rep with no
  mailbox: Settings shows Google mailboxes with the switch ticked, "No Google mailbox is
  connected to your account.", the charity's domains and "Connect a Google mailbox"; the charity
  menu has "Connect a mailbox on (domain)" under each sandbox charity; a sponsor's page has "My
  email with this sponsor" saying to connect a mailbox on the charity's domains in Settings. The
  look wants a charity with no mail domain, or a sandbox charity's domains taken off by an admin
  and put back after.
- [ ] **11a. One wording for the link that signs a person in.** Found 2026-12-11 by a walker, as
  the owner on the live site: Settings' Password card said "magic-link email" where the sign-in
  page says "sign-in link". Mended the same day: Settings and the "set a
  password" card both say "sign-in link" now. Seen 2026-12-11 18:25 UTC by the browser walker,
  1050 wide, light: Settings' Password card reads "sign-in link" twice and "magic" is nowhere
  on the page. The "set a password" card shows only after an invite or a reset and is not seen.

- [ ] **16a. A rep's own switch** (pull request 290; its migration is run and `sponsor-mail`
  deployed, both 2026-12-11). On Settings, Google mailboxes shows "Read my Google Mail with
  sponsors", ticked. Unticked: a sponsor's page has no "My email with this sponsor", the Calls
  page no "My mail to file", the charity menu no "Mail:" line; Settings still shows the card,
  and a conversation saved before stays in History. Ticked again: all of it comes back. The
  card shows only to someone the charity in view offers mail to, so the whole look needs an
  address on a mail domain: it is the owner's, after the first real look. A session can see
  only whether the switch is drawn.
  Seen drawn 2026-12-11 18:55 to 18:56 UTC by the browser walker, as the owner, first sandbox
  charity, at 1050 and 375 wide, light and dark, after the deploy and the migration: under
  Google mailboxes, a tick box "Read my Google Mail with sponsors", ticked, with "On. Only you
  see your mail, and nothing is kept until you save a conversation on a sponsor. Turn this off
  and the app reads none of your mailboxes, in any charity. Nobody else sees whether this is on
  or off." under it. The words and the box are one label, 68 px tall on a computer and 100 at
  375; nothing runs off. Not pressed: it changes the owner's own account in every charity. The
  rest of this look stays the owner's.
  Seen drawn again 2026-12-13 at 01:45 UTC by the browser walker, as the owner, first sandbox
  charity, 1280 by 800, dark, on the build `index-5huNYszU.js`: the same box, ticked, the same words,
  the label 68 px tall, nothing running off. Not pressed, and the rest is still the owner's.
  Seen drawn a third time 2026-12-13 at 17:13 UTC by the browser walker, as the owner, first
  sandbox charity, on the build `index-D2GXRJjv.js`, at 1280 by 800 dark and 375 by 812 light:
  the same box, ticked, the same words, the label 606 by 68 and 309 by 100, nothing running
  off. Not pressed: the owner's line for it was not given this run, so the rest stays the
  owner's. The Calls page shows no "My mail to file", which is right with no mailbox connected.
- [ ] **13a. The mail domain box on New charity** (pull request 289). As the owner, Admin, New
  charity shows "Mail domain (optional)" under the receipt disclaimer. Typing something that is
  not a domain stops the form with the reason and makes nothing. Making a charity is a live
  write that cannot be undone from the app, so the full look (a charity made with a domain
  typed opens with that domain on its Mail domains card) waits until the owner next adds a real
  charity, or says to make a sandbox one for it.
  Seen in part 2026-12-11 18:11 UTC by the browser walker, as the owner, 1050 wide light and
  375 wide dark: the box is the last on the form, under the receipt disclaimer, 50 px tall,
  with "example.org" in it and its hint under it; nothing runs off at 375. With "not a domain"
  typed, nothing is said while typing or on leaving the box: the reason comes only from
  "Create charity", which was not pressed, so the refusal is not seen. The words were deleted
  and nothing was made. Small: a click on this form's labels, this one included, does not put
  the cursor in the box.
  Both faults were mended the same day in pull request 296: every label of the form now puts
  the cursor in its box, and a mail domain that is not one is now said on leaving the box, and
  goes as soon as it is put right. Seen 2026-12-11 18:26 UTC by the browser walker, 1050 wide,
  light: all twelve labels hold their boxes, and a click on four of them (Name, Resend 'from'
  name, Receipt disclaimer, Mail domain) put the cursor in its box; "not a domain" typed and
  the box left: "That is not a domain. Type what comes after the @ in an address, like
  example.org." in red under the hint; "example.org" typed over it: the words go at once. The
  box was emptied and "Create charity" was not pressed: the owner's answer on 2026-12-11 is
  that the walker makes no charity for this look, so the last half waits on the owner's next
  real charity.
  Seen again 2026-12-13 at 01:45 UTC by the browser walker, as the owner, 1280 by 800, dark,
  on the build `index-5huNYszU.js`: a click on the label puts the cursor in the box; "not a domain"
  typed and the box left: "That is not a domain. Type what comes after the @ in an address,
  like example.org." in red under it; nothing runs off. "Create charity" was not pressed, the
  form was left by the app's own address, and Admin still lists three charities. The last
  half cannot be made by a walker: it stays with the owner's next real charity.
  Seen drawn again 2026-12-13 at 17:13 UTC by the browser walker, as the owner, 375 by 812,
  light, on the build `index-D2GXRJjv.js`: the box is the last of twelve on the form, 309 by
  50, with "example.org" in it; all twelve labels are tied to their boxes; nothing runs off.
  Nothing was typed and "Create charity" was not pressed. The last half still waits on the
  owner's next real charity.

Seen drawn on 2026-12-11 by a session, as the owner on the live site, and not on this list: the
Admin list's routing line on each charity's row (pull request 269), a charity's admin page in
four parts (274), the Mail domains card with a domain added, and Settings' Google mailboxes
section before any connect.
All four were still there on 2026-12-11 at 17:50 UTC, at 1050 wide, light, seen by the browser
walker; on a charity's page the "Number and mail" jump lands its part 80 px down. The charity
menu's line under each charity (pull request 266) reads "Connect a mailbox on (domain)" for all
three of this sign-in's charities, which has no mailbox connected.

## To look into

- [x] **12. One charity in view, three domains named.** Answered 2026-12-11 by a session, as the
  owner on the live site: the Admin list's routing line shows that the charity in view has all
  three domains on its own Mail domains card, and the other two charities one each. The function
  filters by charity (`charityDomains`), so Settings said what the card holds. Nothing to mend.
  If that charity should read one domain only, take the other two off on its card.

## Not built

Offered to the owner. Each is its own pull request. On 2026-12-11 the owner picked 13 and 16 to
build, and chose to wait on 14, 15 and 17 until the first real look (item 1) is made: do not
start those three before it.

- [x] **13. A mail domain box on the new-charity form** (`src/routes/admin/CharityNew.tsx`), so
  the domain goes on as the charity is made. Built 2026-12-11 by a session, on the owner's pick
  (pull request 289): an optional box, written through the function's `domain_add` once the
  charity exists, for a super admin alone. If the add is refused the charity stays and its page
  says so on the Mail domains card. Checked by `npm run lint` and `npm run build` only: nobody
  has yet seen the box on the live site (look 13a, below).
- [ ] **14. Send mail from a charity's address.** Today the app only reads. It needs a second
  Google scope on the delegation entry, which the owner grants, and a composer. M, and a design
  first: which address sends, and what is kept. Waits on the first real look (the owner,
  2026-12-11).
- [ ] **15. Follow a saved conversation for 60 days**, so later replies are picked up without a
  new save. M: a scheduled function and a "followed until" date. Waits on the first real look
  (the owner, 2026-12-11).
- [x] **16. A switch for each rep** to turn mail reading off for themselves. Built 2026-12-11 by
  a session (pull request 290), on the owner's three picks of that day: the choice is kept in a
  table of its own (`sponsor_mail_off`, one row per person who turned it off, read and written
  only by the function); it is one switch for the whole account, and it turns off "My mail to
  file" on the Calls page too; nobody but the rep sees it. The switch is "Read my Google Mail
  with sponsors", on Settings under Google mailboxes. With it off the function asks Google
  nothing for that person, and what is already saved on sponsors stays. Proved by 12 new checks
  in the replay script, against made-up answers. Not yet seen on the live site (look 16a).
- [ ] **17. Attachments' files.** Today only their names show. M: a size limit and where a file
  is kept. Waits on the first real look (the owner, 2026-12-11).

## What waits on the owner

- The looks above that read real mail: 1 to 8 and 10.
- The key file made on 2026-12-11 was still in the owner's Downloads folder when this was
  written: delete it, or keep it in a password manager.
- Whether another organization's Workspace can grant the same access without Google's review is
  not known until one is set up.

## How to verify

- `node scripts/sponsor-mail-replay.mjs`: 73 checks pass.
- `supabase functions list`: `sponsor-mail` is ACTIVE, deployed after the last commit on `main`
  under `supabase/functions/sponsor-mail/`.
- The read-back queries for the two migrations are in pull requests 233 and 263. The one for
  the switch's table is at the foot of `20261211200000_sponsor_mail_off.sql`.
