---
name: "Switch on what is merged: the migrations to run and the functions to deploy, so the code already on main does what it says"
number: 10
group: gated
status: written 2026-12-07 at the owner's ask, after cards #4, #7 and #8 were merged · numbered #10 because pull request 60 had already taken #9 · the three email functions in Part 2 were deployed the same day from `main` at `e86d51a`, by the card #4 session on the owner's word, and twice more that day (see Part 2) · card #8's two migrations (Part 1) were run the same day by the card #9 session on the owner's word, the checks read 16 and 1, and what they switch on was seen on the live site · card #7's meeting link was merged later the same day as pull request 65, and its one migration (Part 4) was run that evening by the card #10 session on the owner's word, the check read 1, and what it switches on was seen on the live site · card #7's phone steps (Part 3) are not done · one email went through `send-email` on 2026-12-07 at 18:31, sent by the card #4 session, and its note names the person · this card's own test email was tried twice that evening on the owner's word and refused by the mail service both times: the first charity's own sender address was at a domain the mail key may not send from · the owner said to clear that address, and the test email then went at 20:26, with its note in History naming the person · whether it arrived is the owner's to say
summary: >
  Merging to main changes the site, not the database or the server functions. Card #8's two
  migrations and card #7's meeting link migration are run and checked, and the three email
  functions are deployed. The one test email went on 2026-12-07 at 20:26, after a fault that was
  not in the code was found and cleared: the first charity's own sender address. Card #7's phone
  calls still wait on Twilio.
next: The owner says whether the test email arrived, and gives the word to delete the made-up sponsor it was sent to. Then this card is retired. Part 3 (card #7's phone calls) stays with card #7.
size: S
blocker: The owner's word that the test email arrived, and the yes to delete the made-up sponsor.
---

# Switch on what is merged (#10)

## The ask

On 2026-12-07, after everything open was merged, the owner asked for help to run the migrations and deploy the functions, then said: "save the rest to a punchlist card". This is that card.

## Why there is anything left to do

A merge to `main` deploys the site. It does not touch the database or the server functions.

- **A migration** is a file under `supabase/migrations/`. It is run by pasting it into the SQL editor in the Supabase dashboard, with the owner's OK. Never `supabase db push`: the project is shared with CostTooling, and a push would try to apply everything it thinks is missing.
- **A function** is a folder under `supabase/functions/`. It runs the code it was last deployed with, not what is on `main`, until it is deployed again.

Every new screen from these cards hides itself until its columns or tables exist. So the site is safe as it is; the new parts are just not there yet.

## Before you start

- **The CLI.** `supabase` is installed on the Mac that wrote this card (version 2.72.7). Whether it is signed in was not checked. In a terminal:

  ```bash
  supabase projects list
  ```

  If it asks you to sign in, run `supabase login`. It opens a browser for the owner to sign in; a session never does this step.
- **The project ref.** `supabase projects list` shows it: the id beside CharityTooling. Below it is written `<ref>`. It is not written in this public repo.
- **Deploy from `main`, at the repo's top folder.** The functions share code in `supabase/functions/_shared/`, and a deploy from an old branch puts old code back.

  ```bash
  git checkout main && git pull
  ```

## Part 1: card #8's two migrations (SQL editor)

**Done 2026-12-07.** The card #9 session ran both in the SQL editor on the owner's word, each pasted whole from its file, and read the two checks back: 16 and 1. The card #10 session read them back again the same day, in the SQL editor with the owner signed in: 16 and 1. It then looked at the live site, signed in, after two reloads, and each thing the run switches on is there: **Charity facts** and **Standard FAQ, script and email** on a charity's page, "n facts empty" beside each charity on the charities list, and **Email signature** in Settings. Nothing was typed or saved in that look. What follows is kept as the record of what was run.

Run them in one visit, in this order. Each only adds empty columns and is safe to run twice.

1. Paste all of `supabase/migrations/20261207120000_charity_facts.sql` and run it. It adds 16 columns to `public.charities`: 15 `fact_*` columns and `facts_updated_at`.
2. Paste all of `supabase/migrations/20261207130000_profile_email_signature.sql` and run it. It adds `email_signature` to `public.profiles`.

Check, in the same editor. The first should say 16, the second 1:

```sql
select count(*) from information_schema.columns
 where table_schema = 'public' and table_name = 'charities'
   and (column_name like 'fact\_%' or column_name = 'facts_updated_at');

select count(*) from information_schema.columns
 where table_schema = 'public' and table_name = 'profiles'
   and column_name = 'email_signature';
```

What it switches on, after a reload of the site: on the charity's page, **Charity facts** and **Standard FAQ, script and email**; on the charities list, "n facts empty"; in Settings, **Email signature**. If the site does not show them after a reload, run `notify pgrst, 'reload schema';` and reload again.

## Part 2: the three email functions (deployed; one test left)

**Done 2026-12-07.** The card #4 session deployed these on the owner's word, from `main` at `e86d51a`: `send-email` as version 10, `send-card-instructions` and `send-payment-instructions` as version 6 of each. That commit comes after card #8's step 5 (pull request 54) and pull request 43, so the deploy carries both:

| Function | What the deploy switched on |
|---|---|
| `send-email` | Card #8, step 5: refuses an email with a field left unfilled. Card #4, pull request 43: the History note names the person. |
| `send-card-instructions` | Card #4, pull request 43: the note names the person. |
| `send-payment-instructions` | Card #4, pull request 43: the note names the person. |

**Deployed twice more the same day**, each time on the owner's word:

- from `main` at `daf7cd2`, by the card #6 session: `send-email` as version 11, the other two as version 7. It carries pull request 70, which takes out the refusal of a rep who is locked in elsewhere.
- from `main` at `d12e555`, by the card #9 session: `send-email` as version 12, the other two as version 8, and `activity-digest` as version 5. It carries pull request 76, the footer's wording. These are the versions the server listed on 2026-12-07.

Each answered a browser's preflight after each deploy, so each starts. A signed-out request to `send-email` with a field left unfilled is refused with `unfilled-field`, which the card #8 session saw on 2026-12-07, so step 5 is there. Nothing more was checked: no email was sent, and these functions were never run or type-checked before (the Macs that built them had no Deno). **What is left** is one ordinary email from the app, by a member, to an address the owner controls:

- it arrives;
- History on that sponsor shows the note, "With" the person it went to (card #4's live check, step 7);
- if it was sent from a template, nothing in it reads "not filled in yet".

### The first charity could not send email (found and cleared 2026-12-07)

The test was set up on the owner's word: a made-up sponsor, "ZZ Test Sponsor (card 10, made up)", in the first charity's ledger, with one made-up person at an address the owner holds, and the standard "After a call" email to that person. The owner read the email and said to send it. Send was pressed twice, at 19:55 and about 20:02, signed in as the owner's own account. That account is a super admin and not a member of the charity; the function lets it through.

Both times the app said only "Edge Function returned a non-2xx status code". The function had answered 502, `resend-failed`, and passed on the mail service's own words: the key is "not authorized to send emails from" the charity's domain, with its code 403. Nothing was sent, nothing was written to `email_log`, and no note was written.

- **Why.** `send-email` sends from the charity's own "Resend from email" when it has one, and from the default sender when it has none. The first charity has one, at its own domain, and the mail key is not allowed to send from that domain. The two newer charities have none. The box is under Settings on the charity's admin page.
- **How far it reaches.** Every email from the first charity: ordinary ones, the card and payment instructions, and receipts. All four read the same box.
- **It worked earlier the same day.** `email_log` holds one row: an email the card #4 session sent from the same charity at 18:31, marked sent, with the mail service's id. So at 18:31 the box was empty or the domain was allowed. No column says when the box was filled or by whom.
- **What does work, seen in this run.** The function (version 12) took the request, found the charity, the sponsor and the person, and reached the mail service. In the composer, with the sender's own signature empty, the template's last line read "not filled in yet", the app said "This email is not ready to send" and Send stayed off until the line was typed over. Every other field in the template was filled from the charity's facts.
- **What the card #4 email shows.** It was written from nothing, not from a template, to a made-up sponsor. That sponsor has one email note, and the note names a person. That is the first real test of pull request 43, on version 11. Whether it arrived is in card #4.

There were two ways out: clear the box, so the charity sends from the default sender as the other two do, or get the domain allowed at the mail service. **The owner said to clear it.** The box was cleared on the admin page and saved, and read back in the SQL editor: empty, with the form's ten other settings unchanged.

**To send from the charity's own address again**, the domain is first verified at the mail service and the key the functions hold is allowed to send from it. The key lives in the functions' secrets and never goes in this repo or in chat. Only then is the address typed back into the box. Typed back sooner, every email from that charity fails as above.

### The test email, sent 2026-12-07 at 20:26

With the box cleared, the same email was sent again, signed in as the owner's own account. The function (version 12) answered 200 with the mail service's id.

- **It arrives:** the owner's to say. Not yet heard.
- **History shows the note, "With" the person:** yes. The made-up sponsor's History reads EMAIL, "With Test Recipient", "Email sent: Our details for your files", and the person's row reads "Last spoke Dec 7, email, you".
- **From a template, nothing reads "not filled in yet":** yes. Every field came from the charity's facts except the sender's own signature, which was empty and was typed over by hand before the app would send.

The send also opened an approach on the made-up sponsor, "Account man: you", as card #6 built it. The made-up sponsor is still in the first charity's ledger and is deleted on the owner's word once the email is seen.

**How the reason was read.** The app does not show the function's answer, and the function's Logs page in the dashboard shows only "POST | 502". A read-only hook in the page, on the answer's `ok`, caught the body on the second press. Worth a small change one day: the composer could show the reason the function gives.

If one of them is deployed again later, use the same command for each, from an up-to-date `main`. Each keeps `verify_jwt = true`, which the CLI reads from `supabase/config.toml`:

```bash
supabase functions deploy send-email --project-ref <ref>
```

If the test email does not arrive, read the function's logs in the dashboard first. The quickest way back is to deploy the same function from `c9883cd`, the commit before the card #8 and card #4 merges. That also puts back the refusal that pull request 70 took out and the old footer, so deploy from `main` again once the fault is found.

## Part 3: card #7's phone calls (later)

Card #7's step 1 is merged as pull request 52 and is not switched on. It needs more than the steps above, and calls cannot be placed until a Twilio number is bought. The order and the detail are under "Step 1 as built" in [card #7](calls-texts-and-history/README.md). In short:

1. Run `supabase/migrations/20261207150000_phone_calls.sql` in the SQL editor. It is safe to run twice.
2. Put `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` in the functions' secrets, in the dashboard. The values never go in this repo or in chat.
3. Deploy the two functions. `phone-webhook` is called by Twilio, not by a signed-in person, so it must not check for a sign-in:

   ```bash
   supabase functions deploy phone-call --project-ref <ref>
   ```

   ```bash
   supabase functions deploy phone-webhook --project-ref <ref> --no-verify-jwt
   ```

4. Once a number is bought, add the charity's line in the SQL editor, as card #7 shows.
5. Prove a phone in Settings, then place one real call.

## Part 4: card #7's meeting link (SQL editor)

Card #7's step 4 is merged as pull request 65. It needs one migration, no secret and no function. It does not wait on Part 3.

**Done 2026-12-07.** The card #10 session ran it in the SQL editor on the owner's word, with the owner signed in. The file was pasted whole: what the editor held was compared with the file before the run, and matched byte for byte. The editor asked first, "Potential issue detected", because the file drops a trigger and four rules before making them again; all of that is on the new table only. The check below read 1. A second look, read only, found row security on, four rules, one trigger, no rows, and nothing granted to a signed-out visitor. On the live site, signed in, after two reloads: **Meeting link** is in Settings, and the email composer has a **Meeting link** block that says no link is saved yet and points to Settings. **Add a meeting link** is the button that block shows once a link is saved; no link was saved in that look, because the link is the owner's own. What follows is kept as the record of what was run.

1. Paste all of `supabase/migrations/20261207180000_meeting_links.sql` and run it. It adds one table, `meeting_links`, with a row for each person that only that person reads and writes. It is safe to run twice.

Check, in the same editor. It should say 1:

```sql
select count(*) from information_schema.tables
 where table_schema = 'public' and table_name = 'meeting_links';
```

What it switches on, after a reload of the site: in Settings, **Meeting link**; in the email composer, **Add a meeting link**. If the site does not show them after a reload, run `notify pgrst, 'reload schema';` and reload again. The live check is under "How to verify" in [card #7](calls-texts-and-history/README.md).

## Then

- **Card #8:** the facts are typed in and the standard set is added for the three charities, by the card #9 session on 2026-12-07. What is left is "How to verify" in [card #8](charity-facts/README.md).
- **Card #4:** the live check in [card #4](relationships-and-my-calendar/README.md), step 7.
- **Card #7, step 4:** the migration is run. The owner saves a meeting link in Settings and sends one email with it, as card #7's "How to verify" says.
- **This card** is retired, in a pull request, once Parts 1 and 4 are done and checked and the test email in Part 2 has gone, with what is left of Part 3 moved to card #7.

## Gotchas

- **Run a migration file whole.** Pasting part of one can leave a table half made. Each file here is written to be run again safely if that happens.
- **The SQL editor asks before a file that drops anything.** "Potential issue detected" comes up for `drop trigger if exists` and `drop policy if exists`, which the files here use so they can be run twice. Read what the file drops before pressing "Run query".
- **The SQL editor runs as the service role.** It is not refused by the app's rules, so a typo in a statement typed by hand, rather than pasted from a file, reaches everything.
- **A deploy from a stale checkout undoes merged work.** `git pull` on `main` first, every time.
- **`supabase db push` is never used here.** The project is shared with CostTooling.
