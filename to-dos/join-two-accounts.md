---
name: "Join two accounts into one, with the history moved across"
number: 19
group: gated
status: named 2026-12-07 on card #11 as "not offered" · written as a card 2026-12-10 · the owner said it is wanted the same day · the list of account columns drafted the same day from the migrations in this repo, not from the live schema · the owner said the same day that it will rarely be needed, but may be, and the tool has to be there when it is · a read-only query for the live schema check is in the card, not yet run · not designed, and nothing built · "Pick up here" saved the same day, when the card's first session wound down
summary: >
  Several people hold more than one account, one for each email address. Card #11 lets the
  owner keep one account for a person and take the spare ones out of their charities, but what
  a spare account wrote stays under its name. Joining two accounts would move that history to
  the account the person keeps. It reaches every app on the shared project. The owner said on
  2026-12-10 that it is wanted: it will rarely be needed, but the tool has to be there when it
  is. A draft list of every column that points at an account is in this card, with a read-only
  query to check it against the live schema. Nothing is designed or built.
next: The owner pastes the read-only query under "The check against the live schema" into the SQL editor and gives the result to a session, which sets it against the draft list. The owner also reads the draft rules, tells the other apps' owners, and says how a copy of the database is to be made. Design starts only after all of that.
size: L
blocker: Steps 2 to 4 of "Before anything is built": the live schema check, the other apps' owners, and a copy of the database. Nothing is built before the copy exists.
---

# Join two accounts into one (#19)

## Pick up here

Saved on 2026-12-10, when the session that took this card from parked to gated wound down. Everything it changed is on `main`: pull requests 171 and 195, and the one that added this section. It wrote nothing on the live site and never read the live database. A session on another computer needs only this repo and the owner.

**Where it stands.**

- **Answered:** the owner wants it. A join will rarely be needed, but the tool is to be ready when it is (step 1, under "The ask").
- **Drafted, not checked:** the list of 48 columns that point at an account, each with a rule, from this repo's migrations only (step 2, under "Every column that points at an account: a draft"). CaseTooling's columns are missing.
- **Written, never run:** the read-only query that checks the list against the live schema ("The check against the live schema"). There was no Postgres server on the Mac it was written on to try it against.
- **Not started:** telling the other apps' owners (step 3), and a copy of the database (step 4).
- **Nothing is designed or built.** No migration, no function, no screen.

**What is left, in order.** Every step needs the owner's word or the owner's hands.

1. **The owner runs the query** in the Supabase SQL editor and pastes the result into a session. It reads the catalogue of tables and columns and no row, so the result holds no person's details. If the editor reports an error, nothing has changed, and the session mends the query.
2. **A session sets the result against the draft**, in a docs-only pull request. A column in the result and not in the draft gets a draft rule. A column in the draft and not in the result is marked as never made live. CaseTooling's columns are added, with rules suggested for its owner.
3. **The owner reads the draft rules.** The one most in doubt: whether past app time and sponsor visits move to the kept account, which changes past totals on Admin, Users and in the activity digest.
4. **The owner tells CostTooling's and CaseTooling's owners**, with the rules for their tables as suggestions.
5. **The owner says how a copy of the database is made** (see "A copy of the database"), and it is made. Nothing after this step happens before the copy exists.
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
2. **Every column that points at an account is listed**, from the live schema and not from memory, for all the apps on the project, with its rule. *Drafted on 2026-12-10 from the migrations in this repo. Not checked against the live schema, and CaseTooling's columns are missing. The query that checks it is under "The check against the live schema"; it has not been run.*
3. **The other apps' owners are told**, since their tables are touched. *Not done.*
4. **A copy of the database to try it on** exists. Without one nothing here is built. *There is none. "A copy of the database" below says what one would need.*

## Every column that points at an account: a draft

Drafted on 2026-12-10 from the 47 files under `supabase/migrations/` and from nothing else. The live database was not read.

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
| `notes.created_by` | emptied | Move. Two foreign keys sit on this column, one to the account and one to its profile. A trigger refuses any change to it: see "What the list found". |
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

Read in the migrations, not tried anywhere.

- **The spare account could not simply be deleted.** 22 of the 48 columns block a delete while a row names the account, and `audit_log.actor_id` is one of them with the rule "keep". An account that ever did anything the log recorded would stay, with no way in. What "the spare account is gone" means is a question for the design, after step 4.
- **A note's author cannot be changed.** `notes_block_immutable_fields` raises "notes.created_by is immutable" on every update. Notes are the heart of the history, so the join has to pass a rule written to stop exactly this.
- **Who set a sponsor's fit would not move.** `customers_stamp_fit` puts the old `fit_set_by` back, with no error.
- **A verification check cannot be re-attributed.** `charity_verifications_no_edit` refuses every edit except emptying `checked_by`. Hence "keep".
- **Card #6's lock can stand in the way.** The unique index `approaches_open_per_rep` allows one open approach for each sponsor and rep.
- **A move is itself recorded.** Sponsors, donations, memberships and custom fields each have an audit trigger, so every moved row adds a line to the audit log. Sponsors, contacts, custom fields, the call script and the FAQ each stamp "updated at" on any change, so every moved row would read as updated at the moment of the join.
- **A gift would not read "edited".** Since `20261210170000_donation_edit_stamp.sql` the stamp is set only when the gift itself changes.
- **A test account is fenced in.** Two triggers hold a test account to sandbox charities. Hence "refuse".

## The check against the live schema

Step 2 asks for the list from the live schema. This query gives it. It reads the database's own catalogue of tables and columns and no row of any table, so its result holds no person's details and can be pasted into a chat.

- **It is the owner's to run**: Supabase dashboard, SQL editor, paste the whole of it, Run. A session does not read the live database.
- **It has not been run anywhere.** There was no Postgres on the Mac it was written on to try it against. It changes nothing; if the editor reports an error, nothing has happened, and a session mends the query.
- **What it lists**: every column, in every app's tables, with a foreign key to an account (`auth.users`) or to a profile (`public.profiles`), and what the database does with the row if that account is deleted. It also lists every `uuid` column whose name reads like an account (`user_id`, `rep_id`, anything ending `_by`, and the like) and has no foreign key, since such a column can name an account without the database knowing.
- **What to do with the result**: a session sets it against the draft above. A column in the result and not in the draft needs a rule. A column in the draft and not in the result was never made live. CaseTooling's columns arrive this way.

```sql
with fk as (
  select con.conrelid,
         a.attname,
         fn.nspname || '.' || fc.relname as points_at,
         case con.confdeltype
           when 'c' then 'goes'
           when 'n' then 'emptied'
           when 'd' then 'set to its default'
           else 'blocks'
         end as if_deleted
  from pg_constraint con
  join pg_class fc on fc.oid = con.confrelid
  join pg_namespace fn on fn.oid = fc.relnamespace
  join pg_attribute a on a.attrelid = con.conrelid and a.attnum = any (con.conkey)
  where con.contype = 'f'
    and ((fn.nspname = 'auth' and fc.relname = 'users')
      or (fn.nspname = 'public' and fc.relname = 'profiles'))
)
select n.nspname as "schema",
       c.relname as "table",
       a.attname as "column",
       coalesce(string_agg(fk.points_at || ': ' || fk.if_deleted, '; ' order by fk.points_at),
                'no foreign key') as points_at
from pg_attribute a
join pg_class c on c.oid = a.attrelid and c.relkind in ('r', 'p')
join pg_namespace n on n.oid = c.relnamespace
left join fk on fk.conrelid = c.oid and fk.attname = a.attname
where a.attnum > 0
  and not a.attisdropped
  and n.nspname not in ('auth', 'pg_catalog', 'information_schema', 'pg_toast')
  and (fk.conrelid is not null
    or (a.atttypid = 'uuid'::regtype
        and a.attname ~ '(^|_)(user|rep|actor|owner|member|author|profile|account)(_id)?$|_by$|^assigned_to$'))
group by n.nspname, c.relname, a.attname
order by 1, 2, 3;
```

Supabase's own sign-in tables are left out on purpose: they are Supabase's to change, not a migration's.

## A copy of the database

Step 4, and the one nothing gets past. Not looked into beyond this; how it is made is the owner's choice.

- **What it has to hold**: every table, rule, trigger and function as they are live, for all the apps, and made-up rows. No real person's data needs to be in it: a join is tried on made-up accounts with made-up notes and donations.
- **Why the migrations here are not enough**: they do not hold CaseTooling's tables, and the live schema may differ from them.
- **One way, and this session's suggestion**: a dump of the live schema with no rows, loaded into a Postgres on a Mac. It carries every app's tables. It needs the database password, which is the owner's to type, and a Postgres to load it into; the owner's Mac had none on 2026-12-10.
- **Another way**: a branch of the project made by Supabase. It is a paid feature, and as far as this session knows it is built from the migrations in the repo, so it would lack whatever those lack. To be read in Supabase's documents before it is chosen.

## How to verify

Not written. It starts with the list above, checked against the live schema, and a copy of the database. Every join is then tried on the copy first, with made-up accounts.
