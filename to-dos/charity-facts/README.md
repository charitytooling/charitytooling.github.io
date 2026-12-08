---
name: "Charity facts: an admin saves a charity's facts once, and the FAQ, the call script and the emails fill them in for whichever charity is active"
number: 8
group: gated
status: asked 2026-12-07 by the owner · all five steps merged that day (pull requests 48, 49, 50, 51, 53 and 54) · both migrations run that day (card 9, on the owner's word) · `send-email` confirmed to carry step 5 · the live check walked that day as the owner, at phone width: everything that only reads passed, and two fixes came out of it · three checks left, each waiting on the owner
summary: >
  Every charity has its own FAQ, call script and email templates, and today each one is typed from
  nothing with the charity's facts written into the wording. This card gives each charity one form
  for its facts, lets FAQ answers, script steps and emails name a fact instead of repeating it, and
  adds one button that gives a charity the standard questions, script and email with those names
  already in them. A fact that is still empty is shown as empty, so nobody reads a blank out to a
  sponsor or sends one.
next: The owner answers the three things under "The live check": a rep to look at the form as, a yes to saving a signature on the owner's own profile, and one test email to an address the owner holds. A session then finishes the check and retires the card.
size: L as a train of five (M · M · S · M · S)
blocker: The owner, for the three checks that change something or need a second person. Nothing waits on a migration or a deploy any more.
---

# Charity facts (#8)

The mock-up is [mock-up.html](mock-up.html). Every charity, sponsor, person, number and address in it is made up. Its switch at the top changes the active charity, and the same FAQ answer and the same email read right for each.

## Where it stands

Written 2026-12-07, after the build and the merges. The owner answered the six questions with "the recommended ones", the five steps were built that day on those answers, and the owner then said to merge. All of the code is on `main`.

| Step | Pull request | On `main` | Still needs from the owner |
|---|---|---|---|
| The composer fix | 48 | yes | Nothing. |
| 1. Fields from what is stored | 49 | yes | Nothing. It is live as soon as the site deploys. |
| 2. The facts form | 50 | yes | Nothing. The migration was run on 2026-12-07. |
| 3. The signature | 51 | yes | Nothing. The migration was run on 2026-12-07. |
| 4. The standard set | 53 | yes | Nothing of its own: it appears with step 2's migration. |
| 5. The server check | 54 | yes | Nothing. Deployed from `main` at `e86d51a` and confirmed, both on 2026-12-07. |

- **Live now, with no migration:** `{{charity.name}}`, `{{charity.legal_name}}`, `{{charity.ein}}`, `{{charity.check_payable_to}}`, `{{charity.grant_address}}`, `{{charity.ach}}` and `{{rep.name}}` fill in FAQ answers, script steps and emails; an empty one shows as a gap and stops an email; "Insert a fact"; and a chosen template no longer overwrites what is typed.
- **Both migrations are run** (2026-12-07, by the card 9 session on the owner's word, read back by card 10). The facts form, the count, the standard set and the signature box are on the live site.
- **The deployed `send-email` carries step 5.** Checked 2026-12-07 by calling the live function signed out, with the site's public key and made-up ids. It answered `unfilled-field`, naming the field, for a `{{charity.ein}}` in the body, for a `[[EIN: not filled in yet]]` marker, for a `[[charity.eni: not a field here]]` marker and for a field left in the subject. A clean body was turned away as not signed in, so the refusal is the rule and not a blanket error. The rule runs before the function looks at who is calling, so nothing was sent and nothing was written. Pull request 43 (card #4) changed the same file; the one deploy carries both.
- **The facts are in the form for all three charities, and the standard set is on all three** (card 9, retired in pull request 82). What each charity still has empty is the owner's to supply.
- **The live check is walked** as far as it can go without changing anything. "The live check" below has what passed and what is left.

What was checked: `npm ci` and `npm run build` on every step; scripts over the filling rules, the standard wording and the server's rule; and every new screen clicked through at phone width against a stand-in with made-up records, with and without the new columns. What was not: anything against the real database or the live site, and the changed function was neither run nor type-checked (no Deno on the machine that built it).

Settled while building, and easy to change:

- **Fields for the sponsor and the person follow the same rule as facts.** An email with `{{contact.first_name}}` for a person with no first name shows a marker and does not send until it is typed over. Before, it sent with a gap.
- **"Insert a fact" in the call script is on the box for a new step only.** An existing step is edited by typing the field's name; a line under the list says so.
- **The EIN look-up shows the IRS address for reference only.** It offers the registered name, the filing year and the revenue. The address is still changed under Settings or Donation instructions.
- **The standard email ends with `{{rep.signature}}`.** If step 3's migration has not been run, it shows "Your signature: not filled in yet" and the rep types over it.
- **A standard question added later lands at the top of the FAQ,** because the FAQ is newest first. A step added later lands at the end of the script.

This card does not hold up card #5. The owner can still type the first charity's facts in chat and have a session add the held entries by hand. When this card ships, those entries are edited once to name the facts, and the second charity gets them from the button.

## The live check

Walked 2026-12-07 on the live site, with the owner signed in as super admin of three charities, in a browser at phone width (375 wide). Nothing was saved and nothing was sent.

Passed:

- **The form (step 2).** It is on each charity's page, second, under Settings. The values card 9 saved read back after fresh loads. The count on the card agrees with the boxes that are empty, and with the charities list. "Use the standard answer" fills its box and shows "unsaved"; after a reload the saved answer is back, so nothing is kept until Save.
- **The EIN look-up (step 2).** It answers "The IRS list the app holds has no organization with this EIN" for these charities, which were ruled exempt after that list was loaded. So the offers and their Use buttons were not seen on the live site: no charity here has an EIN in the list.
- **The standard set (step 4).** On a charity that started empty: fourteen questions in the standard order, nine steps in the order of a call, one email, and the card says "This charity has all 24 already. There is nothing to add", with no button. On the first charity the card says how many it has already and still offers the rest, which the owner chose not to add.
- **Fields in the FAQ and the script (step 1).** The same standard answer shows each charity's own legal name and EIN under each charity, and so does the script step that names the EIN. Searching the FAQ for part of the EIN finds the two answers that hold it. "Insert a fact" puts the field at the cursor.
- **An empty fact (step 1).** A question whose fact is empty carries "needs a fact" before it is opened. Opened, it shows the amber "Story: not filled in yet" and "Not ready to read out", with the admin's "Fill it in" link. The empty optional second story leaves no trace. This was seen on facts that are empty today; no EIN was emptied to see it.
- **The email (step 1).** With "After a call" picked, the body holds the charity's values, and a marker for the person's missing first name and for the missing signature. The notice lists both and Send is off. Words typed into the body stay. With the markers gone, the notice goes and Send comes on. The composer was then cancelled.
- **The signature box (step 3).** It is in Settings, and its preview fills `{{charity.name}}` from the active charity. Not saved.
- **The server (step 5).** "Where it stands" has it.

Found, and fixed in the pull request that added this section:

- **The count was on a page nothing links to.** "n facts empty" showed on `/admin/charities`, and not on Admin itself, which is the list an admin sees. It is on both now.
- **The email notice pointed at the wrong page.** For a person's missing first name it said to fill the fact in on the charity's page. It now says where each kind of gap is closed: a fact on the charity's page, a person's name under People, the signature in Settings.

Found, not fixed:

- **`{{rep.name}}` has nowhere to be filled in.** It reads `profiles.full_name`, which no screen edits, and which is empty for a person who did not sign in with Google. "Your name" in a signature then shows a marker, in the preview and in the email. Until Settings has a box for it, a rep types their name into the signature.

Left, each waiting on the owner:

1. **As a rep (step 2).** The form read-only, with no Save. This needs a sign-in that is a member and not an admin; the owner is super admin everywhere.
2. **A saved signature (step 3).** Save one with `{{charity.name}}` on the owner's profile, then open a blank email under two charities and read each charity's name in it.
3. **One email (step 5).** From a template, to an address the owner holds. Card 10's Part 2 asks for the same email.

Not possible any more: seeing the charity's page before the migration (step 2). It was run before anyone looked.

## The ask

Typed by the owner on 2026-12-07, after reading the ten facts card #5 waits for:

> there are multiple charities, we need to offer tools in the app for someone to load in and save these 10 facts so it can be easy to jump between charities

The ten facts are listed in card #5 under "Held for the owner's facts": who the charity serves and where; one or two true stories; the legal name and EIN; the Form 990 year, revenue and people helped; who a sponsor speaks to next; the check payee, mailing address and ACH; the tax-receipt answer; the reporting promise; a link to the Form 990; how a rep signs.

## What is true today

Read in the code on 2026-12-07.

- **Each charity already has its own set.** FAQ entries, call script steps, email templates and materials each carry a `charity_id`. The switcher in the top bar changes the active charity, and the Contact page hands the sponsor's charity to the FAQ, the script and the email composer.
- **A new charity starts empty.** No FAQ, no script, no templates. Everything is typed again, with the facts inside the wording.
- **Some facts already have a field.** The `charities` row holds `name`, `ein`, an address, `check_payable_to`, the `check_mail_to_*` lines and the ACH details. An admin edits them under Admin, the charity: Settings and Donation instructions. Any member of the charity can read the row; only its admins and the super admin can change it.
- **Most facts have no field.** Who is served and where, the stories, the Form 990 figures, the next person to speak to, the tax-receipt answer, the reporting promise and the Form 990 link exist only as words inside an FAQ answer.
- **Emails fill in only the sponsor and the person.** The composer knows `{{customer.*}}` and `{{contact.*}}`. There is nothing for the charity or the rep. A name it does not know, or a value that is empty, is replaced with nothing and the email sends with the gap.
- **FAQ answers and script steps are shown exactly as typed.** Nothing is filled in.
- **The app adds no signature.** How a rep signs is typed into every email.
- **Donation instruction emails have their own fill-in names**, such as `{{charity_name}}` and `{{ein}}`, filled on the server. They are a separate system and stay as they are.

### Found while reading

- **With a template chosen, the email body cannot be edited.** In `src/routes/contact/EmailComposer.tsx` the composer fills the subject and body from the template again after every screen update, because the list it watches is rebuilt each time. A typed letter, or a link added from the library, is put back at once. Read in the code, not seen on the live site: no template exists there yet, so nobody has met it. Card #5's "After a call" template will be the first. Step 1 below fixes it, and it can be fixed sooner as a few lines of its own.
- **The live FAQ says "99%, per our most recent Form 990" in two answers**, typed by hand and not confirmed by the owner (card #5). That figure is a fact like the others and gets a field here.
- **The standard wording says what the charity does.** Each charity needs a sentence or two of its own for that, so it is a fact too.

## The decision

1. **The facts are new columns on `charities`,** shown as one "Charity facts" form under Admin, the charity. The fields that exist already (name, EIN, check payee, mailing address, ACH) are shown in the same form, read from where they live, with a link to where they are edited. Nothing is stored twice.
2. **A fill-in field names a fact:** `{{charity.ein}}`. It works in email templates, FAQ answers and call script steps, and is filled when shown, from the active charity. One piece of code does all three.
3. **An empty fact is never a blank.** In the FAQ it shows as an amber "not filled in yet" and the answer is marked not ready to read out. In an email it shows as a marker in the body, and Send is off until the fact is filled or the marker is typed over.
4. **A starter set is one button** on the charity's page. It adds the standard questions, script steps and "After a call" email, with fields in them. It shows the list first, adds only what is missing, and never changes or deletes what is there.
5. **A rep's signature is saved once per rep** in Settings and used as `{{rep.signature}}`.

### What was rejected

- **A separate facts table with one row per fact.** It would take any fact a charity invents, but it needs security rules of its own, the starter set could not count on a fact being there, and the code would not know the names. The `charities` row already has the right rules: members read, admins write. Donation instructions and their templates were added the same way, as columns.
- **One catch-all JSON column.** Same loss of names, and two admins saving at once overwrite each other's whole set.
- **Typing the facts into the wording**, which is today, and what the owner asked to end.
- **Copying the FAQ from another charity.** It would carry one charity's own wording and its test entries into the next. A standard set kept in the code is read once and is the same for everyone. Copying can be added later for an admin of both charities.
- **Showing the standard set to every charity without copying it.** Every charity's FAQ would change whenever the code did, and a charity could not delete a standard question without yet another table. After the button, each charity owns its wording.
- **Hiding an FAQ question while a fact is missing.** The rep should know the question is coming, and what to say when it does.
- **A signature per rep per charity.** A rep cannot change their own membership row, and one signature that names `{{charity.name}}` covers a rep who works for two.

## The design

### The facts

One form, "Charity facts", second on the charity's page, under Settings. It is open while facts are missing and says how many. Each fact is typed the way it should be said to a sponsor: "about 140 people", not 140.

| Owner's fact | Field | Where it is kept |
|---|---|---|
| What the charity does, in a sentence or two | `{{charity.what_we_do}}` | new |
| 1. Who it serves | `{{charity.who_we_serve}}` | new |
| 1. Where | `{{charity.where_we_serve}}` | new |
| 2. A true story, and a second one | `{{charity.story_1}}`, `{{charity.story_2}}` | new; the second may be left empty |
| 3. Legal name | `{{charity.legal_name}}` | `charities.name`, or a new "legal name, if different" |
| 3. EIN | `{{charity.ein}}` | `charities.ein`, edited in Settings |
| 4. Year of the latest Form 990 | `{{charity.form_990_year}}` | new |
| 4. Revenue that year | `{{charity.revenue}}` | new |
| 4. People helped that year | `{{charity.people_helped}}` | new |
| Share of income that goes to the work | `{{charity.program_percent}}` | new |
| 5. Who a sponsor speaks to next, and their title | `{{charity.next_contact_name}}`, `{{charity.next_contact_title}}` | new |
| 6. Who checks are payable to | `{{charity.check_payable_to}}` | exists, edited in Donation instructions |
| 6. Mailing address for grants | `{{charity.grant_address}}` | the `check_mail_to_*` lines, joined into one line |
| 6. Whether ACH is taken | `{{charity.ach}}` | worked out: yes when Donation instructions says ACH is enabled |
| 7. The tax-receipt answer | `{{charity.tax_receipt_answer}}` | new; the form offers the standard wording to start from |
| 8. The reporting promise | `{{charity.reporting_promise}}` | new |
| 9. Link to the latest Form 990 | `{{charity.form_990_url}}` | new |
| 10. How a rep signs | `{{rep.signature}}` | new, on the rep, not the charity |

Also `{{charity.name}}`, the name the app shows, and `{{rep.name}}`.

- **Look up by EIN.** The app already holds the IRS list of exempt organizations for Search (`bmf_orgs`). A button in the form reads the charity's EIN there and offers what it finds: the registered name, the address, and the revenue and tax period where the IRS has them. The admin accepts each one or types over it. Revenue is often missing in that file. People helped is never in it.
- **Bank numbers are never a field.** `{{charity.ach}}` says yes or no and nothing else.
- **Who reads and who edits.** Every member of the charity reads the facts: a rep's screen has to fill them in. Only the charity's admins and the super admin change them. A rep who opens the charity's page sees the form read-only.
- **Several charities.** The list under Admin, Charities shows each charity's count of facts still empty, so an admin of several sees which one is unfinished.

### Fill-in fields

- **Where they work.** Email templates, FAQ answers, call script steps. Sponsor and person fields (`{{contact.first_name}}`) stay email-only: the FAQ is about the charity, not the sponsor on screen.
- **Nobody has to remember a name.** The three edit forms get an "Insert a fact" row under the text box. Tapping a fact puts its field at the cursor.
- **The edit form shows the field. Everyone else sees the value.** An admin editing an answer sees `{{charity.ein}}`. A rep reading it sees the number.
- **FAQ search looks at the filled-in words**, so searching for the EIN finds the answer that holds it.
- **A misspelt field is treated like an empty fact**, and named as unknown. Today it vanishes without a word.
- **An optional fact that is empty leaves no trace.** The second story is the one case in the starter set. Its paragraph is dropped.

### When a fact is empty

In the **FAQ**:

- The question shows a "needs a fact" tag before it is opened.
- In the answer, the gap reads "EIN: not filled in yet", in amber.
- Under the answer: "Not ready to read out. If you are asked, say you will send it today, and log a follow-up." An admin also gets a "Fill it in" link to the form. A rep is told an admin fills it in.

In the **call script**: the same amber gap in the step.

In an **email**:

- The body shows `[[EIN: not filled in yet]]` where the value would be.
- A notice above the body lists what is missing.
- Send is off while a marker is left. The rep can type the value over the marker for this one email, or an admin fills in the fact.
- The function that sends the email refuses a body that still holds a marker or an unfilled `{{...}}`, so the rule does not rest on the screen (step 5).

### The starter set

A button under the facts form: "Add the standard FAQ, script and email". Admins only, because only an admin can save a template.

- **What it holds.** Fourteen questions: the six that are live for the first charity and the eight card #5 holds. The nine call script steps. The "After a call" email. The wording is written so that it is true of any charity: everything particular is a field. It lives in the code, in one file, and holds no charity's details.
- **It shows the list first,** in a dialog of the app's own, with what will be added and what is already there. Each item to add has a tick box.
- **It adds only what is missing.** A question the charity already has, matched on its wording, is left exactly as it is. So is a script step with the same words and a template with the same name. Nothing is changed and nothing is deleted. Pressing the button twice adds nothing the second time.
- **Script steps are added after the charity's own.** Questions keep the standard order.
- **For the first charity,** the six live answers stay as typed. An admin edits the two that say "99%" to use `{{charity.program_percent}}`, or deletes them and presses the button again.
- **"Already there" goes by the wording.** Capitals, spacing and a last full stop or question mark do not count; any other difference does. The repo does not record how the first charity's six live questions and nine live steps are worded, so the standard wording may differ from them. Where it does, the dialog offers the standard one as new: the admin unticks it, or adds it and deletes the older one.
- **Later changes to the standard wording do not reach a charity that already has it.** Each charity owns its copy.

Which fields the held questions use:

| Question | Fields |
|---|---|
| Can you give me an example? | `story_1`, `story_2` |
| Who do you serve, and where? | `who_we_serve`, `where_we_serve` |
| Are you a 501(c)(3)? What is your EIN? | `legal_name`, `ein` |
| How big are you? What is your annual budget? | `form_990_year`, `revenue`, `people_helped`, `program_percent` |
| Who runs the organization? | `next_contact_name`, `next_contact_title` |
| What do you need from us to receive a grant? | `legal_name`, `ein`, `check_payable_to`, `grant_address`, `ach` |
| Will you send the donor a tax receipt? | `tax_receipt_answer` |
| Do you report back on how a grant was used? | `reporting_promise` |

The email uses `contact.first_name`, `legal_name`, `ein`, `grant_address`, `form_990_url`, `what_we_do`, `program_percent` and `rep.signature`.

### How a rep signs

- **Settings gets an "Email signature" box.** A few lines: name, title, phone. It may hold `{{charity.name}}`, so one signature reads right under each charity the rep works for. A preview shows it for the active charity.
- **Templates use `{{rep.signature}}`.** An empty signature is an empty fact: a marker, a link to Settings, and Send off until it is filled or typed over.
- **A blank email starts with the signature** under an empty line, so an email written from nothing is signed too (question 5).

### What this does not do

- **Change donation instruction emails.** They keep their own names and their own server code.
- **Stop a rep editing an FAQ answer or a script step.** Any member can, as today (card #5, "Not cards yet"). A rep can change the wording around a fact, not the fact.
- **Give the FAQ an order.** It stays newest first.
- **Make a link in an FAQ answer clickable.** The FAQ is plain text.
- **Take facts a charity invents.** A charity with something extra to say types it into its own answer.
- **Fill in the facts.** Each charity's admin types them. The EIN look-up only suggests.

## Questions for the owner

**Answered 2026-12-07.** The owner's answer to all six: "The recommended ones". The build follows the recommendation in each.

Each has a recommendation, and the design above assumes it.

1. **Who may change a charity's facts?** Recommended: its admins only. Reps read them. That is how the charity's page works already.
2. **A fact is empty. Warn, or stop?** Recommended: the FAQ still shows the question, marked not ready to read out. An email will not send until the gap is filled or typed over. The other choice is a warning on both, which gets ignored on a busy day.
3. **The standard set on a charity that already has entries?** Recommended: show the list, add only what is missing, change and delete nothing.
4. **Is the name the app shows the legal name?** Recommended: keep one name, and add an optional "legal name, if different" that `{{charity.legal_name}}` uses when it is filled.
5. **How does a rep sign?** Recommended: one signature per rep, in Settings, which may name the charity. Templates place it, and a blank email starts with it.
6. **May the form look a charity up by EIN in the IRS list the app already holds?** Recommended: yes, as suggestions the admin accepts one by one.

Decided in the design without asking, and easy to change: the 99% figure and "what we do" are facts with fields; ACH is a yes or no worked out from Donation instructions; the second story is optional; the check payee has no fallback to the charity's name, because a wrong payee costs a returned check; the starter set is the fourteen questions, nine steps and one email from card #5.

## Where it plugs in

- **Database, step 2.** New text columns on `public.charities`: `fact_what_we_do`, `fact_who_we_serve`, `fact_where_we_serve`, `fact_story_1`, `fact_story_2`, `fact_legal_name`, `fact_form_990_year`, `fact_revenue`, `fact_people_helped`, `fact_program_percent`, `fact_next_contact_name`, `fact_next_contact_title`, `fact_tax_receipt_answer`, `fact_reporting_promise`, `fact_form_990_url`, and `facts_updated_at`. All `add column if not exists`, all empty to start. No new security rule: "members read their charities" and "admins update their charity" in `supabase/migrations/20260522000000_init.sql` already say who reads and who writes.
- **Database, step 3.** One text column, `profiles.email_signature`. "update own profile" already lets a person change their own row and nobody else's. `profiles` is shared with CostTooling; an extra empty column changes nothing there.
- **Filling in.** A new `src/lib/fields.ts`: the list of fields with their labels, and one function that takes text and the values and returns the filled text plus what was missing. `renderTemplate` in `src/state/templates.ts` becomes a call to it. Today it turns anything unknown or empty into nothing.
- **Emails.** `src/routes/contact/EmailComposer.tsx`: the `vars` list gets the charity and rep values. Its charity query reads only `stripe_charges_enabled` today and widens. The fill happens once, when a template is picked or the person changes, not after every screen update. Send is off while a marker is left.
- **FAQ.** `src/routes/contact/FaqModal.tsx`: `FaqCard` shows the filled answer, the search reads filled text, the two forms get "Insert a fact", and the empty state points an admin at the starter set.
- **Call script.** `src/routes/contact/CallScriptModal.tsx`: the step text is filled the same way.
- **The form.** A new card in `src/routes/admin/CharityDetail.tsx`, after `SettingsCard`, built like it. The template editor's hint, which names only `{{customer.first_name}}`, lists the new fields. `src/routes/admin/CharitiesList.tsx` shows the count.
- **ACH yes or no.** `isGateOpen('ach', charity)` in `src/lib/donationGate.ts`, the same test the Donation instructions card and the Donation modal use.
- **EIN look-up.** A read of `bmf_orgs` by EIN. Signed-in people can already read that table (`src/state/orgs.ts`).
- **Signature.** A card in `src/routes/Settings.tsx`. The new column is read by a query of its own, `useEmailSignature` in `src/state/fields.ts`, and not by `useProfile`: `useProfile` names its columns, and naming one that does not exist yet would stop the whole app before the migration is run.
- **Starter set.** A new `src/lib/starterSet.ts` with the wording, and a dialog on the charity's page that inserts through the existing `faq_entries`, `call_script_items` and `email_templates` rules.
- **Server.** `supabase/functions/send-email/index.ts` refuses an unfilled body (step 5).
- **Types.** `src/lib/database.types.ts`, edited by hand like the rest of that file.

As with cards #4, #6 and #7, a probe hides the new parts until the columns exist, so a pull request can merge before its migration is run.

## The plan

Smallest first. Each step is useful when it lands. All five are built and merged: step 1 was pull request 49, step 2 was 50, step 3 was 51, step 4 was 53 and step 5 was 54. "Where it stands" has what is left.

1. **Fields from what is already stored (M). No migration.** `src/lib/fields.ts`. `{{charity.name}}`, `{{charity.legal_name}}` (the name, for now), `{{charity.ein}}`, `{{charity.check_payable_to}}`, `{{charity.grant_address}}`, `{{charity.ach}}` and `{{rep.name}}`, in emails, FAQ answers and script steps. The empty-fact behaviour on all three. "Insert a fact". The fix for the body that cannot be edited. This alone covers facts 3 and 6 for every charity.
2. **The facts form (M). One migration.** The columns, the form with the existing fields shown beside the new ones, the EIN look-up, the count on the charities list, and the new fields.
3. **The signature (S). One migration.** The Settings box, `{{rep.signature}}`, and the blank email. Its migration is one line and can be run in the same visit to the SQL editor as step 2's.
4. **The starter set (M).** The wording file, the button, the dialog, and the pointers from the empty FAQ, script and template lists.
5. **The server check (S). One function deployed.** `send-email` refuses a body with a marker or an unfilled field.

After step 2 the owner types the first charity's facts into the form. After step 4 a second charity is: New charity, fill in the facts, press the button, invite the reps.

## How to verify

There is no test database and no test framework. For each step: `npm ci`, `npm run build`, then `git checkout -- tsconfig.app.tsbuildinfo`. Each screen is clicked through at phone width against a stand-in with made-up records, including with the new columns missing. Then the live site, with an admin signed in.

On the live site, with two charities the signed-in person administers:

- **Step 1.** Add a test FAQ entry whose answer is "Our EIN is {{charity.ein}}." Close and reopen the FAQ: it shows the number. Switch charity in the top bar, open a sponsor there, add the same entry: it shows that charity's number. Empty one charity's EIN in Settings: the entry shows the amber gap and the "not ready" line. Put the EIN back.
- **Step 1, email.** Make a template with `{{charity.ein}}` in it. In the composer, pick it, then type in the body: the typing stays. With the EIN emptied, the body shows the marker and Send is off. Type over the marker: Send comes on. Do not send.
- **Step 2.** Before the migration, the charity's page looks as it did. After it, the form is there. Fill a fact, save, reload twice, read it back. As a rep, the form is read-only and a save is refused. Press the EIN look-up on a charity with a real EIN and check that nothing is saved until Save.
- **Step 3.** Save a signature with `{{charity.name}}` in it. Open a blank email under each charity: each is signed with its own charity's name.
- **Step 4.** On a charity with no entries, press the button, read the list, add. The FAQ shows fourteen questions in the standard order, the script nine steps, the templates one email. Press again: the card says there is nothing to add and has no button. On the first charity, read the list before adding: a live question or step worded as the standard one is listed as already there, and one worded differently is offered as new, so untick it.
- **Step 5.** The refusal was checked on 2026-12-07 by calling the deployed function from outside the app ("Where it stands"). What is left is the same email card 10 asks for in its Part 2: one ordinary email from a template to a test address the owner controls. It goes, and History shows the note.

Gotchas already known:

- **The app's yes-or-no questions use the browser's own dialog**, and a session's browser pane always answers Cancel (card #5). The starter set's list is a dialog of the app's own, so a session can press it. Deleting test entries afterwards is still the owner's.
- **The FAQ sorts by the time an entry was made.** Rows inserted together share one time, so their order is not kept. The starter set gives each question its own time, a second apart, in reverse of the order wanted.
- **The composer must not offer a template before the facts have loaded**, or the first fill shows every fact as empty.
- **A person who can open a charity without belonging to it exists on the live site** (card #4). They read the facts like a member, and that is as it should be.
- **Opening a sponsor's Contact page logs a visit** under the signed-in person (card #5).
- **If the app is refused the new columns right after the migration,** the database's API has not picked them up yet. Run `notify pgrst, 'reload schema';` in the SQL editor.
