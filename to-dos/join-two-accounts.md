---
name: "Join two accounts into one, with the history moved across"
number: 19
group: gated
status: named 2026-12-07 on card #11 as "not offered" · written as a card 2026-12-10 · the owner said it is wanted the same day · the list of account columns drafted the same day from the migrations in this repo, not from the live schema · the owner said the same day that it will rarely be needed, but may be, and the tool has to be there when it is · a read-only query for the live schema check is in the card, not yet run · not designed, and nothing built · "Pick up here" saved the same day, when the card's first session wound down · on 2026-12-11 the list and the query were checked on a throwaway database built from this repo's migrations: the 48 columns are all there and no others, one column's wording was wrong and is mended, the query runs and was widened · the live schema is still unread
summary: >
  Several people hold more than one account, one for each email address. Card #11 lets the
  owner keep one account for a person and take the spare ones out of their charities, but what
  a spare account wrote stays under its name. Joining two accounts would move that history to
  the account the person keeps. It reaches every app on the shared project. The owner said on
  2026-12-10 that it is wanted: it will rarely be needed, but the tool has to be there when it
  is. A draft list of every column that points at an account is in this card, with a read-only
  query to check it against the live schema. On 2026-12-11 both were checked on a throwaway
  database built from this repo's migrations; the live schema, which holds the other apps'
  tables too, has not been read. Nothing is designed or built.
next: The owner pastes the read-only query under "The check against the live schema" into the SQL editor and gives the result to a session, which sets it against the draft list and against the local result kept beside this card. The owner also reads the draft rules, tells the other apps' owners, and picks how a copy of the database is made from the ways under "A copy of the database". Design starts only after all of that.
size: L
blocker: Steps 2 to 4 of "Before anything is built": the live schema check, the other apps' owners, and a copy of the database. Nothing is built before the copy exists.
---

# Join two accounts into one (#19)

## Pick up here

Saved on 2026-12-11, when the card's second session stopped. Its work is on `main` in one docs pull request, after 171, 195 and 197. It wrote nothing on the live site and never read the live database: no SQL editor, no connector, no API read. A session on another computer needs only this repo and the owner.

**Where it stands.**

- **Answered:** the owner wants it. A join will rarely be needed, but the tool is to be ready when it is (step 1, under "The ask").
- **Checked on a local copy, a first pass:** the list of 48 columns matches a database built from this repo's 51 migrations, column for column. One line was wrong and is mended: an account that wrote a note cannot be deleted. See "Checked on a local copy".
- **Proven to run, and widened:** the read-only query. The one in the card now also follows chains of foreign keys, lists arrays and JSON columns, and says for each column what must be unique and which triggers fire on a change.
- **Still unread: the live schema.** The local copy holds only what this repo's migrations make. CaseTooling's tables, anything made live by hand, and Supabase's real sign-in and file tables are not in it.
- **Read, not chosen:** the ways to make a copy of the database, each with what it needs from the owner ("A copy of the database").
- **Not started:** telling the other apps' owners (step 3).
- **Nothing is designed or built.** No migration, no function, no screen.

**What is left, in order.** Every step needs the owner's word or the owner's hands.

1. **The owner runs the query** in the Supabase SQL editor and pastes the result into a session. It reads the catalogue of tables and columns and no row, so the result holds no person's details. If the editor reports an error, nothing has changed, and the session mends the query.
2. **A session sets the result against the draft and against the local result** (`join-two-accounts/local-result.txt`), in a docs-only pull request. A column in the live result and not in the local one is another app's, or was made live by hand: it gets a draft rule. A column in the local result and not in the live one was never made live. CaseTooling's columns are added, with rules suggested for its owner.
3. **The owner reads the draft rules.** The one most in doubt: whether past app time and sponsor visits move to the kept account, which changes past totals on Admin, Users and in the activity digest.
4. **The owner tells CostTooling's and CaseTooling's owners**, with the rules for their tables as suggestions. CostTooling's owner is also asked whether a project's saved data names an account inside it.
5. **The owner picks how a copy of the database is made** (see "A copy of the database"), and it is made. Nothing after this step happens before the copy exists.
6. **Only then the design.** As this card reads the owner's answer: one database function, run by a super admin from Admin, Users, one pair of accounts at a time, inside one transaction, with a read-only preview first. It has to answer each point under "What the list found", starting with the spare account that cannot be deleted and the note author that a trigger keeps fixed. Every join is tried on the copy before it runs on the live database.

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
2. **Every column that points at an account is listed**, from the live schema and not from memory, for all the apps on the project, with its rule. *Drafted on 2026-12-10 from the migrations in this repo, and checked on 2026-12-11 against a throwaway database built from them: a first pass. Not checked against the live schema, and CaseTooling's columns are missing. The query that checks it is under "The check against the live schema"; it has been run on the local copy only.*
3. **The other apps' owners are told**, since their tables are touched. *Not done.*
4. **A copy of the database to try it on** exists. Without one nothing here is built. *There is none. "A copy of the database" below lists the ways one can be made and what each needs from the owner. The throwaway database of 2026-12-11 was not one: it held this repo's tables only, and it is deleted.*

## Every column that points at an account: a draft

Drafted on 2026-12-10 from the 47 files then under `supabase/migrations/` and from nothing else. Checked on 2026-12-11 against a throwaway database built from the 51 files there by then: the same 48 columns, no more and no fewer (see "Checked on a local copy"). The live database was not read.

- **The live schema may differ.** A migration here does nothing until it is pasted into the SQL editor, and a table or column can exist live that no file here made. Step 2 is done only when this list has been checked against the live schema, which is the owner's to read in the Supabase dashboard.
- **CostTooling's tables are CostTooling's.** Six columns on its five `ct_` tables are in this repo's migrations. Their rules are for that app's owner; the ones below are a suggestion to take to them.
- **CaseTooling has no table in these migrations.** Its columns can only come from the live schema or from its own repo. Until they are listed, this list is not complete.
- **Every rule is a draft.** The owner changes any of them.

The count is 48 columns: 42 on CharityTooling's tables and 6 on CostTooling's.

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
| `ct_projects.updated_by` | blocks | Move. Whether `ct_projects.data` names an account inside it cannot be told from here. |

### Places that name an account and are not on the list

- **Supabase Auth's own tables**: the ways in, the sessions, and the agents a person approved (card #15). They are Supabase's, not a migration's.
- **Stored files.** Each file in storage carries the account that put it there. Supabase sets it.
- **Copies inside other rows.** `audit_log.diff` holds old rows whole, and for a membership the log's `entity_id` is the account. Addresses and names are copied as text into `profiles.email`, `charity_access_requests` and `invitations.email`. All of these would be kept.
- **CaseTooling**, as said above.

### What the list found

Read in the migrations on 2026-12-10. The lines marked *tried* were tried on 2026-12-11 with made-up rows on the throwaway local database, in a transaction that was rolled back.

- **The spare account could not simply be deleted.** 23 of the 48 columns block a delete while a row names the account, and `audit_log.actor_id` is one of them with the rule "keep". An account that ever did anything the log recorded would stay, with no way in. What "the spare account is gone" means is a question for the design, after step 4. *Tried: the delete is refused while a note names the account, with or without its audit lines. An account that never did anything is deleted, and its profile goes with it.*
- **A note's author cannot be changed.** `notes_block_immutable_fields` raises "notes.created_by is immutable" on every update. Notes are the heart of the history, so the join has to pass a rule written to stop exactly this. *Tried: that error.*
- **Who set a sponsor's fit would not move.** `customers_stamp_fit` puts the old `fit_set_by` back, with no error. *Tried: the update reports success and the column still names the spare account.*
- **A verification check cannot be re-attributed.** `charity_verifications_no_edit` refuses every edit except emptying `checked_by`. Hence "keep". *Tried: the move raises "a check is never edited: enter a new one"; emptying it is allowed.*
- **Card #6's lock can stand in the way.** The unique index `approaches_open_per_rep` allows one open approach for each sponsor and rep. *Seen in the built schema: one row for each sponsor's EIN and rep while the approach is open. Not tried.*
- **A move is itself recorded.** Sponsors, donations, memberships and custom fields each have an audit trigger, so every moved row adds a line to the audit log. Sponsors, contacts, custom fields, the call script and the FAQ each stamp "updated at" on any change, so every moved row would read as updated at the moment of the join. *Tried on a sponsor: moving who made it adds one audit line.*
- **A gift would not read "edited".** Since `20261210170000_donation_edit_stamp.sql` the stamp is set only when the gift itself changes. *Read again in the built schema: so it is.*
- **A test account is fenced in.** Two triggers hold a test account to sandbox charities. Hence "refuse".
- **Two memberships cannot be folded by a plain move.** *Tried: with both accounts in one charity, moving the spare membership is refused by the table's primary key. The draft rule already leaves the spare row as it is.*
- **The database does not stop a person getting two digests.** *Seen in the built schema: nothing makes `activity_digest_recipients.user_id` unique, so the "otherwise keep" in its rule is the join's own check to make.*

## Checked on a local copy

Done on 2026-12-11. **A first pass, not step 2.** The copy was built from this repo's migrations, so it can only show what they make. The live database also holds other apps' tables, and may hold changes made by hand. Step 2 is still done only by the live query.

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
```

`query` takes the query out of this card, so the card stays the one place it is kept. `trials` runs `join-two-accounts/trials.sql`: made-up accounts, a made-up charity, sponsor and note, in a transaction that is rolled back. The result of `query` on 2026-12-11 is kept as `join-two-accounts/local-result.txt`, for setting beside the live result.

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
| `ct_projects.data` | JSON, CostTooling's. Whether it names an account inside cannot be told from this repo. | An open question for CostTooling's owner. No rule until it is answered. |
| `storage.buckets.owner`, `owner_id`; `storage.objects.owner`, `owner_id`, `metadata`, `user_metadata` | On the copy these are stand-ins. Live, they are Supabase's. Every file path in this repo's rules starts with a charity's id, not an account's. | Keep: a file stays where it is. To be read again from the live result. |

**What the copy cannot say.**

- Whether a table or column exists live. A migration here does nothing until it is pasted into the SQL editor.
- Anything of CaseTooling's, or of any app whose tables this repo does not make.
- Anything about Supabase's own sign-in and file tables.
- Which version of Postgres the live project runs. The query uses nothing newer than version 15, and was tried on 15 only.

## The check against the live schema

Step 2 asks for the list from the live schema. This query gives it. It reads the database's own catalogue of tables and columns and no row of any table, so its result holds no person's details and can be pasted into a chat.

- **It is the owner's to run**: Supabase dashboard, SQL editor, paste the whole of it, Run. A session does not read the live database.
- **It has been run on a local copy only**, on 2026-12-11, on Postgres 15 ("Checked on a local copy"). It has not been run on the live database. It changes nothing; if the editor reports an error, nothing has happened, and a session mends the query.
- **It was widened on 2026-12-11.** The first one listed foreign keys to an account or a profile, and uuid columns with an account-like name. It could not see a foreign key that reaches an account through another table, an array, or a JSON column, and it said nothing of what stands in the way of a move.
- **What it lists**, for every app's tables:
  - every column with a foreign key that leads to an account (`auth.users`), directly or through a profile or any other table, and what the database does with the row if that account is deleted;
  - every `uuid` or `uuid[]` column that no foreign key speaks for, apart from a table's own made-up id, since such a column can name an account without the database knowing;
  - every text column whose name reads like an account (`user_id`, `owner_id`, anything ending `_by`, and the like);
  - every JSON column, since an account id can sit inside one. These are read by hand.
- **What it says of each**: its type; whether it can be empty; `one_row_for_each`, the unique rules the column is part of, which is where two accounts can collide; and `triggers_on_a_change`, the triggers that fire when the column is updated, which is where a move can be refused or quietly undone.
- **`row` and `of`**: each line carries its number and the total. If the editor shows fewer lines than `of` says, the result was cut: raise the editor's row limit or export the result, and paste it again.
- **Left out**: Supabase's own sign-in tables (`auth`) from every part, since they are Supabase's to change. Its other housekeeping schemas (`realtime`, `vault`, `cron`, `net` and the like) are left out of the three looser parts only; a foreign key from them to an account would still show. `storage` is kept in.
- **What to do with the result**: a session sets it against the draft above and against `join-two-accounts/local-result.txt`. A column in the result and not in the draft needs a rule. A column in the draft and not in the result was never made live. CaseTooling's columns arrive this way.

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

## A copy of the database

Step 4, and the one nothing gets past. How it is made is the owner's choice. The ways below were read in Supabase's documents on 2026-12-11 and none was tried against the live project. Prices and labels are as the documents gave them that day.

- **What it has to hold**: every table, rule, trigger and function as they are live, for all the apps, and made-up rows. No real person's data needs to be in it: a join is tried on made-up accounts with made-up notes and donations.
- **Why the migrations here are not enough**: they do not hold CaseTooling's tables, and the live schema may differ from them. The local copy of 2026-12-11 was built from them and is good for a first pass only.
- **What differs between the ways**: whether every app's tables are in the copy, whether Supabase's real sign-in service is (the join has to take away the spare account's way in, and only a real one can show what that does), whether real people's rows come along, what it costs, and what the owner has to do.

**1. A dump of the live schema with no rows, loaded into a Postgres on a Mac.**

- *What it gives*: every app's tables, rules, triggers and functions as they are live, and no row. Free, and on one Mac only. No real sign-in service: `auth` and `storage` are either left out of the dump, with stand-ins like this card's in their place, or dumped as tables with nothing running behind them.
- *How, as Supabase documents it*: `supabase db dump` once for the roles and once for the schema, then `psql` to load the two files. The default dump "does not contain any data or custom roles", and leaves out Supabase's own schemas. The command runs inside a container, so Docker has to be running. Docker is off on this Mac.
- *How, without Docker*: `pg_dump --schema-only` from the Postgres client tools. Version 18.4 of them is on this Mac. Not in Supabase's guide, and not tried.
- *Tried on 2026-12-11, locally only*: a schema-only dump of the throwaway database, loaded into a second empty database beside it, gave the same 69 rows from the query. So the dump-and-load half works on this Mac with Postgres 15.14.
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

**What was on the Mac on 2026-12-11.** A Postgres 15.14 server program (Homebrew's `postgresql@15`), the client tools at 18.4, the Supabase CLI at 2.72.7, and Docker installed but not running. The server program is not on the shell's path, which is how the card's first session, if it ran on this Mac, came to write that there was none: it has been here since 2025.

## How to verify

Not written. It starts with the list above, checked against the live schema, and a copy of the database. Every join is then tried on the copy first, with made-up accounts. `join-two-accounts/trials.sql` is a start on the made-up rows: it shows what the database refuses today, on a schema built from this repo.
