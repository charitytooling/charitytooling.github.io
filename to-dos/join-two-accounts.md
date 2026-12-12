---
name: "Join two accounts into one, with the history moved across"
number: 19
group: gated
status: named 2026-12-07 on card #11 as "not offered" · written as a card 2026-12-10 · the owner said it is wanted the same day · the list of account columns drafted the same day from the migrations in this repo, not from the live schema · the owner said the same day that it will rarely be needed, but may be, and the tool has to be there when it is · a read-only query for the live schema check is in the card, not yet run · not designed, and nothing built · "Pick up here" saved the same day, when the card's first session wound down · on 2026-12-11 the list and the query were checked on a throwaway database built from this repo's migrations: the 48 columns are all there and no others, one column's wording was wrong and is mended, the query runs and was widened · on 2026-12-11 the owner said yes to a session running the query, and it was run once on the live database: 190 lines, every line of the local result among them and agreeing · the other 121 lines are 14 of CharityTooling's own from nine newer migrations, 31 of CaseTooling's, 12 of Supabase's file tables, and 64 on four groups of tables this repo does not name · each has a draft rule, and no existing rule changed · the owner said the same day that CostTooling and CaseTooling are their own, so nobody else has to be told, and picked how the copy is made: a dump of the live schema with no rows, loaded into a Postgres on this Mac · the lines for that dump are in the card and were rehearsed on a throwaway database · the owner asked to see the lines the same day and was shown them · when the card's third session stopped, early on 2026-12-12 UTC, the dump was not made, and so the copy is not made yet
summary: >
  Several people hold more than one account, one for each email address. Card #11 lets the
  owner keep one account for a person and take the spare ones out of their charities, but what
  a spare account wrote stays under its name. Joining two accounts would move that history to
  the account the person keeps. It reaches every app on the shared project. The owner said on
  2026-12-10 that it is wanted: it will rarely be needed, but the tool has to be there when it
  is. A draft list of every column that points at an account is in this card, with a read-only
  query to check it against the live schema. On 2026-12-11 both were checked on a throwaway
  database built from this repo's migrations, and then the query was run once on the live
  database, on the owner's yes. The draft held: every column in it is live. The live project
  also holds CaseTooling's tables and four more groups of tables that no file in this repo
  names. Every live column now has a draft rule. Nothing is designed or built.
next: The owner types the lines under "The owner's pick" in their own terminal, which makes the dump of the live schema. A session then builds the copy from it and checks it with the card's query. The owner also reads the draft rules, and says whose the four groups of tables are that this repo does not name (`cb_`, `ic_`, `kt_`, `ss_`). Design starts only after the copy exists.
size: L
blocker: Step 4 of "Before anything is built": a copy of the database. The way is picked; the dump is the owner's to make. Nothing is built before the copy exists.
---

# Join two accounts into one (#19)

## Pick up here

Saved at 00:33 UTC on 2026-12-12, when the card's third session stopped. Its work is on `main` in docs pull requests 327 and 329, after 171, 195, 197 and 201, and this section's last edit is in one more. It wrote nothing on the live site. The live database was read once, by another session on the owner's yes: the catalogue of tables and columns, and no row ("The live result, set against the draft"). A session on another computer needs only this repo and the owner.

**Where it stands.**

- **Answered:** the owner wants it. A join will rarely be needed, but the tool is to be ready when it is (step 1, under "The ask"). On 2026-12-11 the owner said again that the feature is to be built if it can be.
- **Read: the live schema.** The query in this card was run once in the SQL editor on 2026-12-11. It gave 190 lines on 103 tables.
- **The draft held.** All 48 columns of the draft are live, and every line the local copy gave is in the live result and agrees with it. No rule changed.
- **Every live column has a draft rule** (step 2). 14 lines are CharityTooling's own, from nine migrations newer than the local copy. 31 are CaseTooling's. 12 are Supabase's file tables. Nothing was found that was made live by hand.
- **Found: the project holds more apps than this card knew.** 64 lines are on four groups of tables, `cb_`, `ic_`, `kt_` and `ss_`, that no file in this repo makes or names. One of them has 36 columns that block the delete of an account. Their draft rule is to refuse the join while a row there names the spare account, until their owner gives rules.
- **Answered on 2026-12-11: the owner owns CostTooling and CaseTooling.** Asked who owns the two apps, the owner said "I own both". So no message goes to anybody, and the rules for those apps' tables are the owner's own to read and change with the rest.
- **Answered from CostTooling's code: a project's saved data names no account.** See "CostTooling: a suggestion for its owner".
- **Chosen on 2026-12-11: how the copy is made.** A dump of the live schema with no rows, loaded into a Postgres on this Mac. The lines the owner types are under "The owner's pick", and were rehearsed on a throwaway database. The copy itself is not made.
- **Shown, not yet typed: the dump lines.** On 2026-12-11 the owner asked to see the eight lines and was shown them, as they stand under "The owner's pick". When this session stopped, the folder `~/card19-copy` was not on this Mac, so none had been run. No session has anything to do on step 5 until the owner says the files are there, or pastes an error's text.
- **Kept outside the repo, on this Mac: the live result.** The 190 lines the check on the copy is set against are in this run's shared notes folder as `card-19-live-result.txt`, beside the rules as a five-minute sheet, `card-19-rules-message-copy.md`. On another computer the tallies in "The live result, set against the draft" stand in for the first, and the tables under "Every column that points at an account" for the second.
- **Still open: whose the four groups of tables are**, and what CaseTooling's "who did it" columns hold.
- **Not yet asked: the rest of the sheet.** They are listed under "Waiting for the owner" below, each with this card's pick.
- **Nothing is designed or built.** No migration, no function, no screen.

**What is left, in order.** Every step needs the owner's word or the owner's hands.

1. **The query is run on the live database.** *Done on 2026-12-11.*
2. **A session sets the result against the draft and against the local result.** *Done on 2026-12-11: "The live result, set against the draft".*
3. **The owner reads the draft rules.** The one most in doubt: whether past app time and sponsor visits move to the kept account, which changes past totals on Admin, Users and in the activity digest.
4. **The other apps' owners are told.** *Not needed: on 2026-12-11 the owner said CostTooling and CaseTooling are their own.* Left of it: the owner says whose the four groups of tables are, and what CaseTooling's "who did it" columns hold, since the database does not know that they name an account.
5. **The owner picks how a copy of the database is made, and it is made.** *Picked on 2026-12-11: way 1.* Left of it: the owner types the lines under "The owner's pick" in their own terminal, and a session builds the copy from the files and checks it. Nothing after this step happens before the copy exists.
6. **Only then the design.** As this card reads the owner's answer: one database function, run by a super admin from Admin, Users, one pair of accounts at a time, inside one transaction, with a read-only preview first. It has to answer each point under "What the list found", starting with the spare account that cannot be deleted and the note author that a trigger keeps fixed. Every join is tried on the copy before it runs on the live database.

**Waiting for the owner**, to be asked one at a time. The pick is this card's draft rule, and the owner's word changes it.

1. Whose are the `ic_`, `cb_`, `kt_` and `ss_` tables? *Pick: a join is refused while a row there names the spare account, until this is answered.*
2. Do past app time and sponsor visits move to the kept account? It changes past totals on Admin, Users and in the activity digest. *Pick: move.*
3. After a join, is the spare account blocked, or does its address become a second way into the kept account? *Pick: blocked.*
4. Where the two accounts hold different roles in a charity, does the kept account's role stand? *Pick: yes.*
5. Do CaseTooling's "who did it" columns hold account ids? The database does not say so. *Guess: yes.*
6. May a join put a CaseTooling case's record under the kept account? *Pick: move.*
7. Does a sponsor conversation the spare account saved move with it? *Pick: yes, as the table under "CharityTooling, made since the draft" says.*
8. Does the owner have the database password? If not, a reset is a change on the live project, to be said before it is done.

## The ask

Card #11 (`to-dos/users-and-charities.md`) set this aside in one line: "Not offered: joining two accounts into one, with the history moved across. About forty columns across the tables of the three sites point at an account. It is a card of its own if the owner wants it after Option A." On 2026-12-10 the owner asked for cards for what was still unbuilt, and this one was written, parked, so the idea was not lost.

**The owner said it is wanted, on 2026-12-10.** The decision was put with what card #11 already gives, what joining adds, and what it costs and risks; the answer was "Yes, wanted". Asked for how many people, and whether their spare accounts hold work worth moving, the owner said the same day:

> This is going to rarely happen, but it might happen. And if it does happen, we need to have the tools for it

So nobody is waiting for a join today, and the tool is to exist before somebody is. What that means for its shape is this session's reading, not the owner's words: one pair of accounts at a time, run by a super admin, with the preview first, and a join refused whenever a rule is in doubt. Nothing for many accounts at once, and nothing a member does for themselves.

The yes is to having the tool. It does not lift the steps under "Before anything is built": the list is checked against the live schema, the other apps' owners are told, and a copy of the database exists, before a design, a migration, a function or a screen.

## Why it was parked, and what still holds

- **It is not needed for card #11 to work.** A person keeps one account, the owner adds it to their other charities, and the spare accounts are taken out. Their old notes and donations stay readable, under the spare account's name. On 2026-12-10 that clean-up had not started: no person's kept account had been named.
- **It is the riskiest change on the list.** It rewrites who did what, across every table that points at an account, in a production database shared by several apps. A mistake cannot be put right from the app.
- **It cannot be tried first.** There is no test database.

## What it would take

Read on 2026-12-07 for card #11, not worked out further:

- **About forty columns point at an account**, across CharityTooling, CostTooling and CaseTooling: who wrote a note, who owns a follow-up, who made a donation row, who was invited by whom, each app's memberships, the audit log, app sessions, and more. Each needs a rule: move it, keep it, or refuse the join when both accounts have a row that must be unique. The draft below counts 48 in this repo's migrations.
- **Some rows would collide.** Two accounts in the same charity, each with settings of their own, a calendar feed, a meeting link, notification choices. The account that is kept wins, or the join is refused.
- **The sign-in side is Supabase Auth's.** The spare account's way in is removed or the account is deleted, and a deleted account cascades through anything not moved first.
- **The audit log should keep the truth**: who did a thing at the time, and that the two accounts were later joined by a named super admin.
- **It would be one database function, run by a super admin from Admin, Users**, inside one transaction, with a read-only preview first: what would move, and what stands in the way.

## Before anything is built

1. **The owner says it is wanted**, and for whom: how many people, and whether their spare accounts hold work worth moving. *Done on 2026-12-10: wanted, for the rare person it happens to, so the tool is ready when it does.*
2. **Every column that points at an account is listed**, from the live schema and not from memory, for all the apps on the project, with its rule. *Drafted on 2026-12-10 from the migrations in this repo, checked on 2026-12-11 against a throwaway database built from them, and then against the live schema the same day: "The live result, set against the draft". Every live column has a draft rule. The rules for other apps' tables are suggestions until their owners answer, and four groups of tables have no known owner yet.*
3. **The other apps' owners are told**, since their tables are touched. *Not needed for CostTooling and CaseTooling: the owner said on 2026-12-11 that both are their own. Whose the four other groups of tables are is not yet known.*
4. **A copy of the database to try it on** exists. Without one nothing here is built. *There is none yet. The owner picked the way on 2026-12-11: "The owner's pick", under "A copy of the database", which also lists the other ways. The throwaway database of 2026-12-11 was not one: it held this repo's tables only, and it is deleted.*

## Every column that points at an account: a draft

Drafted on 2026-12-10 from the 47 files then under `supabase/migrations/` and from nothing else. Checked on 2026-12-11 against a throwaway database built from the 51 files there by then: the same 48 columns, no more and no fewer (see "Checked on a local copy"). Checked against the live schema later that day: all 48 are live, and the columns the live schema adds are in the tables marked *live* below (see "The live result, set against the draft").

- **The live schema was read on 2026-12-11.** A migration here does nothing until it is pasted into the SQL editor, and a table or column can exist live that no file here made. The live result showed neither: every account column the migrations make is live, and no account column was found on CharityTooling's or CostTooling's tables that no migration makes.
- **CostTooling's tables are CostTooling's.** Six columns on its five `ct_` tables are in this repo's migrations. Their rules are for that app's owner.
- **CaseTooling's tables are CaseTooling's.** No migration here makes them. Their columns come from the live result, with rules for that app's owner.
- **Both apps are the owner's own**, as the owner said on 2026-12-11. So the rules under the two headings below are drafts for the same person to read and change, and nothing has to be sent to anybody.
- **Four more groups of tables are live, and this repo does not say whose they are.** They are listed by prefix and count, not by name.
- **Every rule is a draft.** The owner changes any of them.

The first count was 48 columns: 42 on CharityTooling's tables and 6 on CostTooling's. Live, 108 columns have a foreign key that leads to an account: 54 on CharityTooling's tables, 6 on CostTooling's, 2 on CaseTooling's and 46 on the four other groups. The database does not know of the rest: CaseTooling keeps 21 more columns that say who did a thing with no foreign key on them.

**The rules.** *Move*: the row names the kept account from then on. *Keep*: the row is left as it is, under the spare account. *Refuse*: the join does not happen while this stands.

**"If the spare account were deleted"** is what the database does to the row, from the column's own definition. *Goes*: the row is deleted with the account. *Emptied*: the row stays and the column becomes empty. *Blocks*: the delete is refused while any row still names the account.

### The account and its ways in

| Column | If the spare account were deleted | Draft rule |
|---|---|---|
| `profiles.id` | goes | Keep. The kept account's own name, signature, queue order and picture stand; nothing is copied from the spare row. Refuse if either account is a test account, or if the spare account is a super admin. |
| `charity_members.user_id` | goes | Move where the kept account is not in that charity. Where both are, the kept account's row stands and the spare one stays as it is. One row for each account and charity. |
| `charity_members.invited_by` | blocks | Move. |
| `invitations.invited_by` | blocks | Move. The column cannot be empty. |
| `join_codes.created_by` | blocks | Move. |
| `charity_access_requests.user_id` | goes | Keep. One request for each account, with the address and name it was made under. |
| `charity_access_requests.decided_by` | emptied | Move. |
| `test_sign_ins.user_id` | goes | Keep. A test account is never joined. |
| `test_sign_ins.approved_by` | emptied | Move. |

### A person's work: the history this card is about

| Column | If the spare account were deleted | Draft rule |
|---|---|---|
| `notes.created_by` | blocks | Move. Two foreign keys sit on this column, one to the account and one to its profile. The one to the profile would empty the column, but the one to the account refuses the delete first: tried on 2026-12-11. This line read "emptied" until then. A trigger refuses any change to the column: see "What the list found". |
| `follow_ups.created_by` | blocks | Move. |
| `follow_ups.assigned_to` | emptied | Move. A trigger requires the kept account to be in the same charity, so memberships move first. |
| `donations.created_by` | blocks | Move. |
| `donations.edited_by` | blocks | Move. |
| `email_log.sent_by` | blocks | Move. |
| `customers.created_by` | blocks | Move. |
| `customers.archived_by` | blocks | Move. |
| `customers.fit_set_by` | emptied | Move. A trigger puts the old value back without a word: see "What the list found". |
| `customer_contacts.created_by` | blocks | Move. |
| `customer_field_defs.created_by` | blocks | Move. |
| `customer_field_values.updated_by` | blocks | Move. |
| `call_script_items.created_by` | blocks | Move. |
| `call_script_ticks.ticked_by` | blocks | Move. |
| `faq_entries.created_by` | blocks | Move. |
| `materials.created_by` | emptied | Move. |
| `research_findings.reviewed_by` | emptied | Move. |
| `approaches.rep_id` | emptied | Move. Refuse while both accounts hold an open approach on the same sponsor: card #6 allows one for each rep and sponsor, across charities. |
| `approaches.opened_by` | emptied | Move. |
| `approaches.closed_by` | emptied | Move. |
| `calls.rep_id` | emptied | Move. |
| `charity_verifications.checked_by` | emptied | Keep. A check is never edited; a trigger refuses it. |

### Time and activity

| Column | If the spare account were deleted | Draft rule |
|---|---|---|
| `customer_visits.user_id` | goes | Move, so the Users screen and the digest count the person once. The owner's to confirm: it changes past totals. |
| `app_sessions.user_id` | goes | Move, with the same question. |

### One account's own settings

| Column | If the spare account were deleted | Draft rule |
|---|---|---|
| `notification_preferences.user_id` | goes | Keep. One row for each account; the kept account's choices stand. |
| `push_subscriptions.user_id` | goes | Keep. It belongs to a browser signed in as the spare account. The person turns notifications on again. |
| `rep_phones.user_id` | goes | Keep. One row for each account. The person proves their phone again on the kept account. |
| `meeting_links.user_id` | goes | Move where the kept account has none. Otherwise keep. |
| `calendar_feeds.user_id` | goes | Move where the kept account has no feed for that charity, so the person's calendar keeps its address. Otherwise keep. |
| `activity_digest_recipients.user_id` | goes | Move where the kept account is not a recipient. Otherwise keep, or the person gets two digests. |
| `activity_digest_recipients.created_by` | blocks | Move. |

### The record of what happened

| Column | If the spare account were deleted | Draft rule |
|---|---|---|
| `audit_log.actor_id` | blocks | Keep. The log says who did a thing at the time. The join is written as a new line naming both accounts and the super admin. |
| `activity_digest_log.recipient_user_id` | emptied | Keep. It records what was sent to which address; one row for each recipient and period, so a move could collide. |

### CostTooling: a suggestion for its owner

| Column | If the spare account were deleted | Draft rule |
|---|---|---|
| `ct_company_members.user_id` | goes | As `charity_members.user_id`. One row for each account and company. |
| `ct_company_members.invited_by` | blocks | Move. |
| `ct_companies.created_by` | blocks | Move. |
| `ct_invitations.invited_by` | blocks | Move. The column cannot be empty. |
| `ct_join_codes.created_by` | blocks | Move. |
| `ct_projects.updated_by` | blocks | Move. |

**Does a project's saved data name an account inside it? No, as far as CostTooling's own code shows.** Read on 2026-12-11 in CostTooling's front end, `clickconstruction/costtooling.github.io` at commit `5e41c4f` of 2026-11-26, the only writer this repo knows of. A project is built from the job's own fields: its name, who is paying, the address, the dates, the parts with their costs, the day's entries with their photos, and the choices for the picture to send. The app adds the company's id and saves the whole of it as `ct_projects.data`. The account goes into `updated_by`, beside it, and nowhere inside. So `data` needs no rule. What this does not show: the rows themselves were not read, so a project saved by an older version of the app, or by anything else, is not ruled out.

### CharityTooling, made since the draft: live

Nine migrations are newer than the local copy: calls coming in, texts, a rep's saved mail with a sponsor, and the phone lines' admin. Their columns are live, and each was read in its migration.

| Column | If the spare account were deleted | Draft rule |
|---|---|---|
| `calls.filed_by` | emptied | Move. |
| `calls.set_aside_by` | emptied | Move. |
| `calls.rang_user_ids` | stays, naming nobody: an array with no foreign key | Keep. It records whose phones a call rang, and only the phone function reads it, while the call rings. |
| `text_messages.rep_id` | emptied | Move, as `calls.rep_id`. |
| `text_messages.filed_by` | emptied | Move. |
| `text_messages.set_aside_by` | emptied | Move. |
| `text_numbers.agreed_by` | emptied | Move. Who ticked that a person agreed to get texts. |
| `phone_lines.added_by` | emptied | Move. |
| `phone_lines.retired_by` | emptied | Move. |
| `sponsor_mail_domains.added_by` | emptied | Move. |
| `sponsor_mail_threads.user_id` | emptied | Move, so the person who saved a conversation can still take it off. One row for each account, sponsor and conversation: where the kept account saved the same one, keep. In doubt: the conversation was read from the mailbox of the spare account's Google address, and the kept account may sign in to Google with another. |
| `sponsor_mail_set_aside.user_id` | goes | Keep. It remembers "not a sponsor" for a conversation in the spare address's own mailbox, by Google's id for it there. |
| `sponsor_mail_off.user_id` | goes | Keep. One row for each account; the kept account's choice stands. |

`sponsor_mail_messages.attachments` is JSON: the names of a mail's attachments. Not an account, and no rule.

### CaseTooling: a suggestion for its owner. Live

16 tables, 31 lines. Two columns have a foreign key to an account. The other 29 have none, so the database does not know whether they name one: the names say so, and only CaseTooling's owner can confirm it.

| Columns | If the spare account were deleted | Draft rule |
|---|---|---|
| `cs_accounts.user_id` | goes | As `profiles.id`: keep. One row for each account. Where the kept account has none, move. |
| `cs_members.user_id` | goes | As `charity_members.user_id`. One row for each account and case. |
| 21 `uuid` columns that say who did a thing, on 13 tables: `cs_amendments.written_by`; `cs_cases.created_by`; `cs_connections.made_by`, `ended_by`; `cs_drafts.drafted_by_user`, `decided_by`; `cs_entries.written_by`, `kept_by`; `cs_entry_papers.added_by`; `cs_paper_changes.written_by`; `cs_paper_words.written_by`; `cs_papers.added_by`, `withdrawn_by`, `words_by`; `cs_theme_changes.written_by`; `cs_theme_marks.marked_by`, `removed_by`; `cs_theme_needs.added_by`, `dropped_by`; `cs_themes.added_by`, `set_aside_by` | stays, naming nobody: no foreign key. 13 of them cannot be empty. | Move, if they hold account ids and CaseTooling lets its record be re-attributed. Both are its owner's to say. Until then, refuse the join while a row names the spare account. No trigger fires on a change to any of them. |
| 7 text columns: `cs_asks.told_by`; `cs_drafts.drafted_by`, `told_by`; `cs_entries.drafted_by`, `told_by`; `cs_themes.said_by`; `cs_theme_changes.was_said_by` | stays | Keep. Text, not an id. What it holds is a question for CaseTooling's owner. |
| `cs_drafts.paper_ids` | stays | None: by its name an array of papers, not accounts. |

### Four more groups of tables, not this repo's: live

No migration, function or document in this repo makes or names them, and the live result does not say whose they are. They are given here by prefix and count only.

| Prefix | Tables and lines | What the lines are |
|---|---|---|
| `ic_` | 27 tables, 56 lines | 42 columns with a foreign key to an account: 36 block a delete, 5 go with the account, 1 is emptied. 2 `uuid` columns and 1 array with no foreign key, and 11 JSON columns. Five rules of one row for each account. A trigger fires on a change to 48 of the 56. |
| `cb_` | 3 tables, 3 lines | 1 membership column that goes with the account, one row for each account. 2 text columns named as an account, each with a stamp trigger. |
| `kt_` | 2 tables, 3 lines | 1 membership column that goes with the account, one row for each account. 1 text column named as an account, with a stamp trigger. 1 JSON column. |
| `ss_` | 2 tables, 2 lines | 1 membership column that goes with the account, one row for each account and desk. 1 author column that is emptied. |

**Draft rule for all four: refuse.** The join does not happen while any row in these tables names the spare account. This repo cannot read what the rows mean or what the triggers do, so it cannot draft a "move" or a "keep" for them. The rule changes when the owner of each app gives its own.

**The same rule for anything not on this list.** A table made after today is not here either. So the draft rule for any column with a foreign key to an account that the join has no rule for is the same: refuse while a row in it names the spare account. The join reads the database's own catalogue when it runs, as the query does.

### Places that name an account and are not on the list

- **Supabase Auth's own tables**: the ways in, the sessions, and the agents a person approved (card #15). They are Supabase's, not a migration's.
- **Stored files.** Each file in storage carries the account that put it there. Supabase sets it. Read live on 2026-12-11: no foreign key ties it to the account, so a file outlasts the account and keeps its id. Kept.
- **Copies inside other rows.** `audit_log.diff` holds old rows whole, and for a membership the log's `entity_id` is the account. Addresses and names are copied as text into `profiles.email`, `charity_access_requests` and `invitations.email`. All of these would be kept.
- **Inside JSON.** 12 JSON columns on the `ic_` and `kt_` tables may name an account inside. Not readable from here. CostTooling's `ct_projects.data` does not, by its own code.

### What the list found

Read in the migrations on 2026-12-10. The lines marked *tried* were tried on 2026-12-11 with made-up rows on the throwaway local database, in a transaction that was rolled back.

- **The spare account could not simply be deleted.** 23 of the 48 columns block a delete while a row names the account (live: the same 23 of CharityTooling's and CostTooling's 60, none of CaseTooling's, and 36 on the `ic_` tables), and `audit_log.actor_id` is one of them with the rule "keep". An account that ever did anything the log recorded would stay, with no way in. What "the spare account is gone" means is a question for the design, after step 4. *Tried: the delete is refused while a note names the account, with or without its audit lines. An account that never did anything is deleted, and its profile goes with it.*
- **A note's author cannot be changed.** `notes_block_immutable_fields` raises "notes.created_by is immutable" on every update. Notes are the heart of the history, so the join has to pass a rule written to stop exactly this. *Tried: that error.*
- **Who set a sponsor's fit would not move.** `customers_stamp_fit` puts the old `fit_set_by` back, with no error. *Tried: the update reports success and the column still names the spare account.*
- **A verification check cannot be re-attributed.** `charity_verifications_no_edit` refuses every edit except emptying `checked_by`. Hence "keep". *Tried: the move raises "a check is never edited: enter a new one"; emptying it is allowed.*
- **Card #6's lock can stand in the way.** The unique index `approaches_open_per_rep` allows one open approach for each sponsor and rep. *Seen in the built schema: one row for each sponsor's EIN and rep while the approach is open. Not tried.*
- **A move is itself recorded.** Sponsors, donations, memberships and custom fields each have an audit trigger, so every moved row adds a line to the audit log. Sponsors, contacts, custom fields, the call script and the FAQ each stamp "updated at" on any change, so every moved row would read as updated at the moment of the join. *Tried on a sponsor: moving who made it adds one audit line.*
- **A gift would not read "edited".** Since `20261210170000_donation_edit_stamp.sql` the stamp is set only when the gift itself changes. *Read again in the built schema: so it is.*
- **A test account is fenced in.** Two triggers hold a test account to sandbox charities. Hence "refuse".
- **Two memberships cannot be folded by a plain move.** *Tried: with both accounts in one charity, moving the spare membership is refused by the table's primary key. The draft rule already leaves the spare row as it is.*
- **CaseTooling's record would be left naming nobody.** *Seen in the live result: 21 of its columns say who did a thing and have no foreign key. A delete of the spare account is not stopped by them and does not empty them. A join that moved nothing there would leave them pointing at an account that is gone.*
- **A saved conversation belongs to a mailbox.** *Read in the migrations: `sponsor_mail_threads` and `sponsor_mail_set_aside` carry Google's id for a conversation in one person's mailbox. A spare account exists because the person has a second address, so its mailbox is usually not the kept account's.*
- **The database does not stop a person getting two digests.** *Seen in the built schema: nothing makes `activity_digest_recipients.user_id` unique, so the "otherwise keep" in its rule is the join's own check to make.*

## Checked on a local copy

Done on 2026-12-11. **A first pass, not step 2.** The copy was built from this repo's migrations, so it can only show what they make. The live database also holds other apps' tables, and may hold changes made by hand. Step 2 was done by the live query later the same day: "The live result, set against the draft".

**What was built.** A Postgres 15.14 server on the Mac, in a folder of its own, listening on a socket in that folder and not on the network. All 51 files under `supabase/migrations/` were replayed in name order, and every one ran clean at the first try. It held no row. It was stopped and deleted when the check was done.

**What stood in for Supabase.** A plain Postgres lacks what Supabase gives a project. `join-two-accounts/supabase-stand-ins.sql` makes just enough of it for the migrations to replay:

- the roles `anon`, `authenticated`, `service_role` and `authenticator`;
- an `auth` schema: a `users` table and an `identities` table with a few columns each, and `auth.uid()`, `auth.role()`, `auth.jwt()` and `auth.email()`, each reading a session setting as the real ones do;
- a `storage` schema: `buckets`, `objects` and `storage.foldername()`;
- `vault`, `cron` and `net`: a secrets view, a job table and functions that take the same arguments and do nothing;
- an empty `extensions` schema. The two lines that install `pg_cron` and `pg_net` are skipped in the replayed copy of each file. `pgcrypto` and `pg_trgm` are real.

So nothing the copy says about `auth` or `storage` is evidence. The real tables have more columns, rules and triggers.

**To repeat it.** A Postgres server program has to be on the Mac; nothing else is installed. From the repo:

```
to-dos/join-two-accounts/local-schema.sh build  /path/to/an/empty/folder
to-dos/join-two-accounts/local-schema.sh query  /path/to/an/empty/folder
to-dos/join-two-accounts/local-schema.sh trials /path/to/an/empty/folder
to-dos/join-two-accounts/local-schema.sh remove /path/to/an/empty/folder
to-dos/join-two-accounts/local-schema.sh load   /path/to/an/empty/folder /path/to/the/dump/files
```

`query` takes the query out of this card, so the card stays the one place it is kept. `trials` runs `join-two-accounts/trials.sql`: made-up accounts, a made-up charity, sponsor and note, in a transaction that is rolled back. The result of `query` is kept as `join-two-accounts/local-result.txt`, for setting beside the live result. It was taken again late on 2026-12-11 from all 60 migrations then in the repo: 83 lines, the 69 of that morning and the 14 that nine newer migrations add. All 83 are in the live result and agree with it. `load` builds the database from a schema dump in place of the migrations: see "The owner's pick".

**The query as it stood on 2026-12-10 ran at the first try**, with no error. It gave 50 rows: the 48 columns of the draft, and the two `owner` columns of the stand-in storage tables.

**The draft against the copy.**

- **In the draft and not in the copy: none.**
- **In the copy and not in the draft: none.** The four newest migrations (talking in the browser, the receipt lines, the notice switch and the receipt edits) made no column that points at an account.
- **One "if the spare account were deleted" was wrong: `notes.created_by`.** The draft read "emptied". The column has two foreign keys, and the one to the account blocks. Mended in the table above; the count of blocking columns is 23, not 22.
- **Every other line agrees**, for the 47 other columns: goes, emptied or blocks.

**What the first query could not see, and the widened one lists.** The widened query gave 69 rows on the copy: the same 48, and 21 that no foreign key ties to an account. Each was read in the migrations and functions. None needs a new "move".

| Column | What it holds | Proposed rule |
|---|---|---|
| `audit_log.entity_id` | The id of the row a log line is about. For a membership it is the account. | Keep, as the log is kept. Already under "Places that name an account". |
| `audit_log.diff` | JSON: the old and new row, whole, so it holds whatever account ids the row held. | Keep. The log says what the row was at the time. |
| `audit_log.charity_id` | A charity. | None: not an account. |
| `activity_digest_recipients.charity_ids` | An array of charities. | None: not an account. It travels with its row. |
| `activity_digest_log.detail` | JSON: the mail service's answer when a send failed. | Keep. No account id is written into it. |
| `calls.transcript` | JSON: turns marked "rep" or "other", with no id. | None: not an account. `calls.rep_id` carries the person, and has its rule. |
| `charities.check_data_block`, `cash_data_block`, `card_data_block`, `ach_data_block` | JSON: wording for payment instructions. | None: not an account. |
| `donations.receipt_overrides` | JSON: a gift's own receipt wording, with the donor's name and address. | None: the donor is not an account. |
| `research_findings.proposed_value`, `applied_value` | JSON: a value suggested for a sponsor's field. | None: not an account. |
| `stripe_events.payload` | JSON: Stripe's event as sent. The app puts a charity and a sponsor in it, no account. | Keep. |
| `ct_projects.data` | JSON, CostTooling's. By CostTooling's own code it holds the job and the company's id, and no account: see "CostTooling: a suggestion for its owner". | None: not an account. |
| `storage.buckets.owner`, `owner_id`; `storage.objects.owner`, `owner_id`, `metadata`, `user_metadata` | On the copy these are stand-ins. Live, they are Supabase's. Every file path in this repo's rules starts with a charity's id, not an account's. | Keep: a file stays where it is. To be read again from the live result. |

**What the copy cannot say.**

- Whether a table or column exists live. A migration here does nothing until it is pasted into the SQL editor.
- Anything of CaseTooling's, or of any app whose tables this repo does not make.
- Anything about Supabase's own sign-in and file tables.
- Which version of Postgres the live project runs. The query uses nothing newer than version 15, and was tried on 15 only.

## The check against the live schema

Step 2 asks for the list from the live schema. This query gives it. It reads the database's own catalogue of tables and columns and no row of any table, so its result holds no person's details and can be pasted into a chat.

- **It is the owner's to run, or to say yes to**: Supabase dashboard, SQL editor, paste the whole of it, Run. A session does not read the live database without the owner's word for that one read.
- **It was run on a local copy** on 2026-12-11, on Postgres 15 ("Checked on a local copy"), **and once on the live database** the same day, on the owner's yes ("The live result, set against the draft"). It changes nothing; if the editor reports an error, nothing has happened, and a session mends the query.
- **It was widened on 2026-12-11.** The first one listed foreign keys to an account or a profile, and uuid columns with an account-like name. It could not see a foreign key that reaches an account through another table, an array, or a JSON column, and it said nothing of what stands in the way of a move.
- **What it lists**, for every app's tables:
  - every column with a foreign key that leads to an account (`auth.users`), directly or through a profile or any other table, and what the database does with the row if that account is deleted;
  - every `uuid` or `uuid[]` column that no foreign key speaks for, apart from a table's own made-up id, since such a column can name an account without the database knowing;
  - every text column whose name reads like an account (`user_id`, `owner_id`, anything ending `_by`, and the like);
  - every JSON column, since an account id can sit inside one. These are read by hand.
- **What it says of each**: its type; whether it can be empty; `one_row_for_each`, the unique rules the column is part of, which is where two accounts can collide; and `triggers_on_a_change`, the triggers that fire when the column is updated, which is where a move can be refused or quietly undone.
- **`row` and `of`**: each line carries its number and the total. If the editor shows fewer lines than `of` says, the result was cut: raise the editor's row limit or export the result, and paste it again.
- **Left out**: Supabase's own sign-in tables (`auth`) from every part, since they are Supabase's to change. Its other housekeeping schemas (`realtime`, `vault`, `cron`, `net` and the like) are left out of the three looser parts only; a foreign key from them to an account would still show. `storage` is kept in.
- **What to do with the result**: a session sets it against the draft above and against `join-two-accounts/local-result.txt`. A column in the result and not in the draft needs a rule. A column in the draft and not in the result was never made live. CaseTooling's columns arrive this way. *Done once, on 2026-12-11. It is done again whenever a table is added, and before the design is final.*

```sql
with recursive
acct (relid, attnum, points_at, if_deleted) as (
  -- start at the account itself, then follow every foreign key that leads back to it
  select a.attrelid, a.attnum, null::text collate "C", null::text
  from pg_attribute a
  where a.attrelid = 'auth.users'::regclass and a.attname = 'id'
  union
  select con.conrelid, k.child, fn.nspname || '.' || fc.relname,
         case con.confdeltype
           when 'c' then 'goes'
           when 'n' then 'emptied'
           when 'd' then 'set to its default'
           else 'blocks'
         end
  from acct
  join pg_constraint con on con.contype = 'f' and con.confrelid = acct.relid
  cross join lateral unnest(con.conkey, con.confkey) as k (child, parent)
  join pg_class fc on fc.oid = con.confrelid
  join pg_namespace fn on fn.oid = fc.relnamespace
  where k.parent = acct.attnum
),
fk as (
  select relid, attnum,
         string_agg(points_at || ': ' || if_deleted, '; ' order by points_at) as points_at
  from acct
  where points_at is not null
  group by relid, attnum
),
cols as (
  select c.oid as relid, n.nspname, c.relname, a.attnum, a.attname, a.atttypid, a.attnotnull,
         format_type(a.atttypid, a.atttypmod) as coltype
  from pg_attribute a
  join pg_class c on c.oid = a.attrelid and c.relkind in ('r', 'p', 'm') and not c.relispartition
  join pg_namespace n on n.oid = c.relnamespace
  where a.attnum > 0
    and not a.attisdropped
    and n.nspname not in ('auth', 'pg_catalog', 'information_schema')
    and n.nspname !~ '^pg_(toast|temp)'
),
listed as (
  select cols.*,
         case
           when fk.relid is not null then fk.points_at
           when cols.atttypid in ('uuid'::regtype, 'uuid[]'::regtype)
             then 'no foreign key: a uuid that could be an account'
           when cols.atttypid in ('json'::regtype, 'jsonb'::regtype)
             then 'json: may name an account inside, read by hand'
           else 'no foreign key: text whose name reads like an account'
         end as points_at
  from cols
  left join fk on fk.relid = cols.relid and fk.attnum = cols.attnum
  where fk.relid is not null
     or (cols.nspname not in ('realtime', '_realtime', 'vault', 'pgsodium', 'cron', 'net',
                              'supabase_functions', 'supabase_migrations', 'graphql',
                              'graphql_public', 'extensions', 'pgbouncer')
         and (
           -- a uuid no foreign key speaks for, unless it is the row's own made-up id
           (cols.atttypid in ('uuid'::regtype, 'uuid[]'::regtype)
             and not exists (select 1 from pg_constraint con
                             where con.contype = 'f' and con.conrelid = cols.relid
                               and cols.attnum = any (con.conkey))
             and not exists (select 1 from pg_index i
                             join pg_attrdef d on d.adrelid = i.indrelid and d.adnum = cols.attnum
                             where i.indrelid = cols.relid and i.indisprimary
                               and i.indnatts = 1 and i.indkey[0] = cols.attnum))
           or cols.atttypid in ('json'::regtype, 'jsonb'::regtype)
           or (cols.atttypid in ('text'::regtype, 'varchar'::regtype, 'text[]'::regtype)
             and cols.attname ~ '(^|_)(user|rep|actor|owner|member|author|profile)(_ids?)?$|_by$|^assigned_to$')
         ))
)
select row_number() over (order by l.nspname, l.relname, l.attname) as "row",
       count(*) over () as "of",
       l.nspname as "schema",
       l.relname as "table",
       l.attname as "column",
       l.coltype as "type",
       l.points_at,
       case when l.attnotnull then 'no' else 'yes' end as can_be_empty,
       (select string_agg(
                 '(' || (select string_agg(ka.attname, ', ' order by k.ord)
                         from unnest(i.indkey::int2[]) with ordinality as k (attnum, ord)
                         join pg_attribute ka on ka.attrelid = i.indrelid and ka.attnum = k.attnum)
                     || ')' || coalesce(' where ' || pg_get_expr(i.indpred, i.indrelid), ''),
                 '; ')
        from pg_index i
        where i.indrelid = l.relid and i.indisunique and l.attnum = any (i.indkey::int2[])
       ) as one_row_for_each,
       (select string_agg(t.tgname, ', ' order by t.tgname)
        from pg_trigger t
        where t.tgrelid = l.relid and not t.tgisinternal and (t.tgtype & 16) <> 0
          and (cardinality(t.tgattr::int2[]) = 0 or l.attnum = any (t.tgattr::int2[]))
       ) as triggers_on_a_change
from listed l
order by l.nspname, l.relname, l.attname;
```

## The live result, set against the draft

Step 2, done on 2026-12-11.

**How the live schema was read.** The owner said yes to a session running the query. It was run once, in the Supabase SQL editor, at about 20:44 UTC on 2026-12-11. The text in the editor was this card's query as it stood on `main`, and its checksum matched before Run. It read the catalogue only, and no row of any table. This card's session never touched the live database: it was handed the result as a text file.

**The result is not in this repo.** It names other apps' tables, and this repo is public. What the card needs from it is written here. To see it again, the query is run again: it is read-only and takes a moment.

**What came back.** 190 lines of 190, on 103 tables: 172 lines in `public` and 18 in `storage`. The local result had 69 lines when the two were set side by side.

**In the local result or the draft, and not live: none.** All 69 lines of the local result are in the live result, and so all 48 columns of the draft are live. Nothing in the draft was "never made live".

**Every line both results hold agrees**: the type, where the column points and what a delete does, whether it can be empty, the unique rules, and the triggers. The one difference is on Supabase's own `storage.objects`: live, its four lines carry Supabase's "updated at" trigger, which the stand-in table did not have.

**`one_row_for_each` and `triggers_on_a_change` change no rule.** They were read again, line by line, for the 48.

- *Unique rules.* Ten of the 48 columns are part of one: the profile's own id, a membership for each account and charity or company, one access request, one meeting link, one set of notification choices and one proven phone for each account, a calendar feed for each account and charity, a digest log line for each recipient and period, and one open approach for each sponsor and rep. Each is already in its column's rule.
- *Triggers.* The ones that refuse or undo a move are already in the rules and under "What the list found": on a note's author, on who set a sponsor's fit, on a verification check, on a follow-up's owner, and the two that fence in a test account. Three were read for the first time and change nothing. `research_findings_stamp_review` rewrites who reviewed a finding only when its status changes, so a plain move stands. `meeting_links_updated_at` and `activity_digest_recipients_updated_at` stamp "updated at", so a moved row reads as changed at the moment of the join, as sponsors and contacts do.

**In the live result and not in the local one: 121 lines.**

| Whose | Lines | Where the rules are |
|---|---|---|
| CharityTooling's own, from the nine migrations newer than the local copy | 14 | "CharityTooling, made since the draft" |
| CaseTooling's (`cs_`) | 31 | "CaseTooling: a suggestion for its owner" |
| Four groups of tables this repo does not name (`ic_` 56, `cb_` 3, `kt_` 3, `ss_` 2) | 64 | "Four more groups of tables, not this repo's" |
| Supabase's file tables (`storage`) | 12 | Below |
| Made live by hand | none seen | |

- **Nothing was found that was made by hand.** Every new line on a CharityTooling table is made by one of the nine newer migrations. Seven of the nine make such a column, and all seven show as run; the other two make none, so the result says nothing of them. CostTooling's `ct_` tables gave the same seven lines as the local copy. The query lists only columns that could name an account, so a table or column of another kind made by hand would not show in it.
- **Every foreign key leads straight to the account.** No column reaches one through another table, apart from `notes.created_by`, which also points at the profile, as the local copy showed.
- **Supabase's file tables.** 18 lines on six tables. `storage.objects.owner` and `owner_id`, and the same on `storage.buckets`, have no foreign key live: a file outlasts the account that put it there and keeps its id. The rule stands: keep, a file stays where it is. The other 12 lines are Supabase's housekeeping for buckets and for uploads in parts. An upload in parts carries its owner as text for as long as it lasts. No rule.
- **The project is shared more widely than this card knew.** The card was written for three apps. The live schema holds tables for at least six: CharityTooling, CostTooling, CaseTooling, and the four prefixes above. `docs/multi-app-tenancy.md` says this repo owns every migration; the live result shows at least 50 tables that no migration here makes.

**What the live result cannot say.**

- Whose the four groups of tables are, and what their rows mean.
- Whether a column with no foreign key holds account ids. The names say so; the rows were not read.
- What sits inside a JSON column.
- Anything about Supabase's sign-in tables (`auth`), which the query leaves out.

## A copy of the database

Step 4, and the one nothing gets past. How it is made is the owner's choice. The ways below were read in Supabase's documents on 2026-12-11 and none was tried against the live project. Prices and labels are as the documents gave them that day.

- **What it has to hold**: every table, rule, trigger and function as they are live, for all the apps, and made-up rows. No real person's data needs to be in it: a join is tried on made-up accounts with made-up notes and donations.
- **Why the migrations here are not enough**: they do not hold CaseTooling's tables, and the live schema may differ from them. The local copy of 2026-12-11 was built from them and is good for a first pass only.
- **What differs between the ways**: whether every app's tables are in the copy, whether Supabase's real sign-in service is (the join has to take away the spare account's way in, and only a real one can show what that does), whether real people's rows come along, what it costs, and what the owner has to do.

**1. A dump of the live schema with no rows, loaded into a Postgres on a Mac.**

- *What it gives*: every app's tables, rules, triggers and functions as they are live, and no row. Free, and on one Mac only. No real sign-in service: `auth` and `storage` are either left out of the dump, with stand-ins like this card's in their place, or dumped as tables with nothing running behind them.
- *How, as Supabase documents it*: `supabase db dump` once for the roles and once for the schema, then `psql` to load the two files. The default dump "does not contain any data or custom roles", and leaves out Supabase's own schemas. The command runs inside a container, so Docker has to be running. Docker is off on this Mac.
- *How, without Docker*: `pg_dump --schema-only` from the Postgres client tools. Version 18.4 of them is on this Mac. Not in Supabase's guide, and not tried.
- *Tried on 2026-12-11, locally only*: a schema-only dump of the throwaway database, loaded into a second empty database beside it, gave the same 69 rows from the query. So the dump-and-load half works on this Mac with Postgres 15.14. Tried again that evening with the owner's lines: see "The owner's pick".
- *Needs from the owner*: the database password or connection string, typed by the owner into a terminal and never into a chat or this repo; a word on who runs the dump, the owner or a session, since it connects to the live database, though it reads no row; the live project's Postgres version, from the dashboard, since a dump from a newer server may not load into version 15; and Docker switched on, if Supabase's own command is the one used.

**2. A branch of the project, made by Supabase.**

- *What it gives*: "a separate environment with its own Supabase instance and API credentials", so a real sign-in service and real file storage. No rows unless "Include data" is ticked, which copies production data and is not wanted here.
- *What it is built from, and the doubt*: with GitHub connected, a branch is "built from the migrations in your repository", so it would lack CaseTooling's tables and anything made live by hand. Made from the dashboard, it "reads your base project's migration history", and only where there is none does it dump the live schema. This project's migrations are pasted into the SQL editor, so whether it has a migration history is not known from here. Until the owner has looked, what a branch would hold is not known either.
- *Cost and standing*: no fixed fee. Billed by the hour of compute, from $0.01344 an hour for the smallest size, which is about $10 for a month left running, plus disk and traffic, and outside the spend cap. Which plan it needs was not stated on the pages read. One page calls branching a beta and another a public alpha.
- *Needs from the owner*: a look at the project's migration history in the dashboard; the feature switched on and the branch made, by an owner or administrator; a yes to the cost; and the branch deleted afterwards. Then the query in this card is run on the branch and set against the live result, to see what the branch lacks.

**3. A second, empty Supabase project, loaded with the dump from way 1.**

- *What it gives*: every app's tables as they are live, and a real sign-in service and file storage, with no real person in it. It does not depend on branching. Functions, sign-in settings and keys are not carried by a dump.
- *Needs from the owner*: everything way 1 needs, and a new project made in the owner's Supabase account. Whether one more project is free on the owner's plan was not stated on the pages read.

**4. Supabase's "restore to a new project".**

- *What it gives*: a full clone: the schema, "all data and indexes", the roles and the sign-in accounts. That is every real person's rows in a second place, which this card says the copy does not need. Files, functions, sign-in settings and keys are not copied.
- *Needs from the owner*: a paid plan with physical backups switched on, and the new project's monthly cost. Listed so that it is not taken for way 3.

**5. Supabase's local stack on the Mac (`supabase start`), loaded with the dump from way 1.**

- *What it gives*: the tables as live, with sign-in and storage services running locally in containers. Free.
- *Needs from the owner*: everything way 1 needs, and Docker running, with about 7 GB of memory by Supabase's own advice. Docker is off on this Mac, and the Mac was under heavy load on 2026-12-11.

### The owner's pick: way 1, on 2026-12-11

Asked which way, with way 1 recommended, the owner chose "Schema only, on this Mac": a dump of the live schema with no rows, loaded into a Postgres on this Mac, the database password typed by the owner into their own terminal.

**`pg_dump`, not `supabase db dump`.** Supabase's command runs inside a container and Docker is off on this Mac. `pg_dump` 18.4 is on the path and needs nothing else.

**Where things live.** All of it outside the repo, since the files name other apps' tables and may hold the project's address inside a function.

- `~/card19-copy/`: the dump files. `roles.sql`, `schema.sql`, and `supabase-own.sql` if the last line below works.
- `~/card19-copy/db/`: the local database, made by `local-schema.sh load`. It listens on a socket in that folder and not on the network, holds no row, and is deleted with `local-schema.sh remove`.

**What the owner types, in order.** First, in the Supabase dashboard: open the project, press **Connect**, and copy the **Session pooler** connection string. Then, in a terminal on this Mac:

1. Make the folder and go into it. It prints nothing.

   ```
   mkdir -p ~/card19-copy && cd ~/card19-copy
   ```

2. Give the terminal the connection string. Paste it at the prompt as it was copied, then Return. The line takes the `:[YOUR-PASSWORD]` out of it, and typing it at a prompt keeps it out of the shell's history. It prints nothing.

   ```
   read -r "LIVE?Connection string, then Return: " && LIVE=${LIVE/:\[YOUR-PASSWORD\]/}
   ```

3. Give the terminal the database password. Nothing shows as it is typed, and it is in no file and no history: it lasts until line 7, or until the window closes.

   ```
   read -rs "PGPASSWORD?Database password, then Return: " && export PGPASSWORD && echo
   ```

4. The roles: their names and what each may do, and no password. Good: the prompt comes back within seconds and nothing is printed. `password authentication failed` means line 3 again. A host that cannot be found means line 2 again.

   ```
   pg_dumpall --roles-only --no-role-passwords -d "$LIVE" -f roles.sql
   ```

5. Every app's tables, rules, triggers and functions, and no row. Supabase's own schemas are left out. Good: nothing is printed, in under a minute. It takes the lightest lock on each table, waits at most ten seconds for one, and if it cannot get it stops with nothing changed. No migration should be run while it runs.

   ```
   pg_dump --schema-only --no-owner --lock-wait-timeout=10000 -N auth -N storage -N extensions -N realtime -N _realtime -N vault -N pgsodium -N pgsodium_masks -N graphql -N graphql_public -N pgbouncer -N cron -N net -N supabase_functions -N supabase_migrations -N _analytics -N _supavisor -f schema.sql "$LIVE"
   ```

6. Supabase's own sign-in and file tables, as empty tables with nothing running behind them. This one may be refused with `permission denied`. If it is, nothing is lost: the copy uses this card's stand-ins for them.

   ```
   pg_dump --schema-only --no-owner --lock-wait-timeout=10000 -n auth -n storage -f supabase-own.sql "$LIVE"
   ```

7. Forget the connection string and the password.

   ```
   unset LIVE PGPASSWORD
   ```

8. Look at what was made. Good: `roles.sql` of a few thousand bytes, `schema.sql` of several hundred thousand or more, and `supabase-own.sql` if line 6 worked.

   ```
   ls -l ~/card19-copy
   ```

**What a session does next**, touching nothing live:

```
to-dos/join-two-accounts/local-schema.sh load  ~/card19-copy/db ~/card19-copy
to-dos/join-two-accounts/local-schema.sh query ~/card19-copy/db
```

- `load` starts an empty Postgres 15 in `~/card19-copy/db` and loads the roles, Supabase's own tables if they were dumped, this card's stand-ins for whatever is still missing, and then every app's schema. It prints the Postgres version the dump came from, how many tables `public` has, and how many statements did not load, with the list.
- **The check: the card's query on the copy gives the same lines as the live result.** With `supabase-own.sql`, all 190. Without it, the 172 lines in `public`, and the stand-ins' six in `storage`. The live result is kept outside the repo. A session does not read the live database to make this check.
- **Then the list of what did not load is read**, line by line. Each line is either harmless (a setting a Postgres 15 does not know, an extension a plain Postgres lacks whose work a stand-in does) or a gap in the copy that is mended and written here.

**Rehearsed on 2026-12-11, on throwaway databases only.** Lines 4, 5 and 6 were run with `pg_dump` 18.4 against a database built from this repo's 60 migrations, and `load` put the three files into a second, empty one. The card's query gave the same 83 lines on both, and both held the same number of rules, triggers, functions and constraints. Two statements did not load, both the setting `transaction_timeout`, which a Postgres 15 does not know and nothing needs. Lines 2 and 3 were tried with a made-up string and a made-up password. Both databases were deleted afterwards. Not rehearsed: the connection to Supabase itself, and a dump from a newer Postgres than 15.

**Two doubts that the dump settles.**

- *The live Postgres version.* The first lines of `schema.sql` say it. If it is newer than 15 and more than a setting or two fails to load, Postgres of that version is installed on the Mac, which is the owner's yes.
- *Extensions a plain Postgres lacks.* The dump asks for each one the live schema uses. Where one is missing, a stand-in is written for it, as this card already does for `vault`, `cron` and `net`.

**The dump is taken again** before the design is final, and after any migration that adds a table: the copy is only as fresh as its dump.

**What was on the Mac on 2026-12-11.** A Postgres 15.14 server program (Homebrew's `postgresql@15`), the client tools at 18.4, the Supabase CLI at 2.72.7, and Docker installed but not running. The server program is not on the shell's path, which is how the card's first session, if it ran on this Mac, came to write that there was none: it has been here since 2025. Read again at 20:53 UTC the same day, starting nothing: the same programs, the server program in `/usr/local/opt/postgresql@15/bin`, Docker still not running, a load average above 40, and 23 GB free on the disk.

## How to verify

Not written. It starts with the list above, checked against the live schema, and a copy of the database. Every join is then tried on the copy first, with made-up accounts. `join-two-accounts/trials.sql` is a start on the made-up rows: it shows what the database refuses today, on a schema built from this repo.
