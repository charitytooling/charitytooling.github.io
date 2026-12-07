---
name: "Relationships: a follow-up with a named person, owned by a rep, on that rep's own calendar"
number: 4
group: gated
status: asked 2026-12-06 by the owner · what exists was read in the code and on the live site the same day · designed with a mock-up · step 1 of five merged as pull request 18 and checked live the same day · steps 2 to 4 built the same day on the recommended answers, checked against a stand-in database, and merged as pull request 19 on the owner's word · step 5 merged as pull request 20 · the migration was applied through the SQL editor on 2026-12-06 with the owner signed in, and checked · the reminder function was deployed the same day · the live site was looked at the same day, signed in, without changing a record · that look found that someone who is not a member of the charity gets an empty Mine, fixed in pull request 27 and seen fixed on the live site · the tutorial's last card says "your follow-ups" since pull request 26 · the seven answers were not confirmed one by one · read again against the code on 2026-12-07, after cards 6 and 7 landed: `main` builds and what the card says was built is there · that read corrected two steps of the live check, and found that an email sent from the app leaves a note with no person, fixed in pull request 43, merged on 2026-12-07, with its three functions deployed the same day on the owner's word · the ten steps of the live check were run in a phone simulator on 2026-12-07, on made-up sponsors, signed in as someone who is not a member: eight passed, step 7 in part with no email sent, and the hand-over in step 2 was not run
summary: >
  The owner's long-term process is keeping a relationship with each sponsor: recording the specific
  people there, each rep knowing when to follow up with which person, and each rep keeping their
  own calendar. Before this card a follow-up named a sponsor and not a person, belonged to nobody,
  and the Calendar showed the whole charity's list and hid anything more than 30 days overdue.
  Built and live since 2026-12-06: a follow-up is tied to a person and to a rep, the Calendar opens
  on the rep's own, and the app asks "when next?" after a note. The live check was run in a phone
  simulator on 2026-12-07 by someone who is not a member. What is left is what that could not show
  (Mine and "Me", the hand-over, an email sent, the dialer, the 8am push) and the owner's word on
  seven answers.
next: A member of the charity, signed in inside the iPhone simulator (see "Phone checks" in the to-dos README), makes a follow-up and sees it under Mine as "Me", hands it to a teammate the owner names, and sends one email from a Calendar row to an address the owner holds. The app is then added to the simulator's Home Screen, Enable is pressed under Settings, Notifications, and the 8am push is looked for. The owner says whether the two made-up sponsors are deleted. Then this card is retired.
size: L as a train of five (S · M · M · M · S)
blocker: A sign-in by a member of the charity (the run on 2026-12-07 was by an account that is not one), a teammate to hand a follow-up to, and the owner's word on seven answers. Not known: whether the simulator's installed app can be given a push. The dialer cannot be seen in a simulator and is not waited on.
---

# Relationships and my calendar (#4)

## The ask

Typed by the owner on 2026-12-06, the day the charity's first hired rep was being onboarded:

> long term our process is going to be about maintaining a relationship with these charities and recording specific people at these charirits and a person knowing when they should follow up with particular people and maintaining their own charity calander. are we set

and then:

> help me add this into our build plan and help me comeup with a mockup and plan

A note on words. The owner says "charities" here for the organizations a rep calls. The app calls those sponsors (the `customers` table), and keeps "charity" for the organization the rep works for. This card uses the app's words.

So the ask is four things:

1. A lasting relationship with each sponsor, not one call.
2. The specific people at each sponsor, on record.
3. A rep knowing when to follow up with which person.
4. Each rep keeping their own calendar.

## What was true before this card

Read in the code on 2026-12-06, at commit `43461dd`, and on the live site the same day signed in as a charity admin. This is the starting point, kept for the record. Everything under "Where it falls short" has since been built, except an owner on the sponsor and a feed for a phone's calendar; see "Built on 2026-12-06".

What was already there:

- **People on a sponsor.** `customer_contacts`: any number per sponsor, one marked primary, each with a first and last name, email, phone and a free-text note. Added and edited on the Update page, listed on the Contact page. The primary person drives the Call and Email buttons.
- **Follow-ups on a sponsor.** `follow_ups`: a due date, an optional reason and a status (open, snoozed, done). Made with "+ Follow-up" on the Contact page. Each one has +7d and Done.
- **A Calendar page** (`src/routes/Calendar.tsx`), reached from the icon in the top bar: follow-ups grouped by day, with Open, Done and All, and a "Show overdue" tick.
- **A morning reminder.** `cron-digest` runs hourly and at 8am in the charity's time zone sends a push, "N follow-ups due today", to members who turned that on.
- **History.** Notes by kind (call, email, meeting, research, other), each with its author and time.

Where it fell short of the ask:

- **A follow-up names a sponsor, not a person.** `follow_ups` has no link to `customer_contacts`. "Call the donor services manager on the 12th" can only be typed into the reason.
- **A follow-up belongs to nobody.** It stores who created it (`created_by`) and nothing shows or uses that. The Calendar lists every follow-up in the charity, the badge in the top bar counts the charity's, and the morning push tells every opted-in member the charity's total. There is no "mine".
- **Overdue follow-ups disappear from the Calendar after 30 days.** The page asks for due dates from 30 days back to 90 days ahead. Seen on the live site: the top bar's badge said the next follow-up was 174 days overdue, and the Calendar said "0 follow-ups. No follow-ups in this window." The badge has no such limit (`useNextFollowUpDays` in `src/state/notes.ts`), so the two disagree. A follow-up more than 90 days out is also not shown.
- **A person has no title.** Only the free-text note. Nothing says who is the grants officer and who is the front desk.
- **A note is about a sponsor, not a person.** `notes` has no link to a person, so nothing can say when a given person was last spoken to.
- **Nothing asks for the next date.** A rep can log a call and leave the sponsor with no follow-up. Nothing lists sponsors that were contacted and then left with no next date.
- **Later is always seven days.** +7d is the only way to move a follow-up; there is no other date and no way to hand it to a teammate.
- **A sponsor has no owner.** Nothing says which rep holds the relationship, so two reps can work the same sponsor without knowing.
- **Nothing leaves the app.** There is no calendar feed for a phone's own calendar.

## The design

The mock-up shows all of it: [`mock-up.html`](mock-up.html), beside this card. One self-contained file; open it in any browser. It has three phones: a rep's calendar, a sponsor's people, and the question after a note. Mine and Everyone, Done, Later, the chips, and light and dark all work. A yellow "New" marks each thing the app does not do today. `mock-up.html#dark` opens it dark; `mock-up.html#everyone` opens the calendar on Everyone. The charity, the sponsors and the people in it are made up.

### What is stored

Four new columns. All start empty, so nothing already saved changes meaning.

| Column | Holds | Why it is needed |
|---|---|---|
| `follow_ups.contact_id` | The person to follow up with. Empty when there is no person yet. Cleared if that person is deleted. | Point 3 of the ask. Lets the Calendar say a name and put Call and Email on the row. |
| `follow_ups.assigned_to` | The rep whose follow-up it is. | Point 4 of the ask. This is what "mine" means. Set by the database to the person who made it unless the form names a teammate. |
| `customer_contacts.title` | The person's job at the sponsor, one line. | Point 2. Tells a rep who to ask for. |
| `notes.contact_id` | The person the call, email or meeting was with. Empty for research and for notes about nobody. Cleared if that person is deleted. | Lets each person show when they were last spoken to, and by whom. |

Existing follow-ups get `assigned_to` filled from `created_by` in the same migration, so nobody's calendar starts empty. Where `created_by` is empty the follow-up stays unassigned and shows under Everyone.

No new access rules. A member of the charity can read and change these like every other field on a sponsor's record. A check keeps a follow-up's or a note's person on the same sponsor.

### The Calendar becomes mine

- Opens on **Mine**: follow-ups assigned to the signed-in rep. **Everyone** is one tap away and shows each row's owner. An unassigned follow-up shows under Everyone only.
- **Overdue is its own section at the top, oldest first, with no cut-off.** Then Today, then each coming day. The 90-day limit ahead goes too.
- Each row leads with the **person and their title**, then the sponsor, then the reason. A follow-up with no person leads with the sponsor.
- **Call and Email on the row**, using that person's phone and email, so a rep can work down the list without opening each record.
- **Later** offers Tomorrow, 1 week, 1 month and a date, in place of +7d.
- A small month at the top, with a dot on each day that has a follow-up. Tapping a day scrolls to it.
- The badge in the top bar counts the rep's own.

### People on a sponsor

- Each person shows their **title**, a **last spoke** line (date, kind and who, from the newest note with that person), and their **next follow-up** with its owner.
- A person with no follow-up says so, with a "+ Follow-up" beside it.
- The follow-up form asks **With** (a person on this sponsor, or nobody yet), **When** (Tomorrow, 1 week, 1 month, 3 months, a date), **Why**, and **Whose** (me, or a teammate).
- The title is one more field on the Update page's People block. It does not count toward the completeness score.

### After every note: when next?

- Log a note gains **With**: the people on this sponsor, starting on the primary person, or Nobody.
- Saving a call, email or meeting note asks **"When do you speak to them next?"** with the same When chips and a reason. One tap sets it, on that rep's calendar, under that person. "No follow-up needed" closes it.
- If that person already had an open follow-up, the question offers to mark it done first, so one call does not leave two.
- The Ledger's Contact filter gains **"Contacted, no next date"**: sponsors with a note and no open follow-up. That is the list of relationships going quiet.

### The morning reminder

`cron-digest` sends each rep their own count, and names the first one: "3 follow-ups due today. First: a name at a sponsor." It also counts what is overdue, which today's reminder leaves out. An Edge Function change, deployed by hand.

### What it must not do

- **Change the completeness score.** The ten scored fields are not touched.
- **Hide a teammate's work.** Everyone always shows everything; Mine is a filter, not a permission.
- **Write a follow-up nobody chose.** No repeating rule creates dates by itself. The question after a note is how the next date gets set, and a person answers it.
- **Send anything to a sponsor.** Nothing here emails or calls anyone.

## Questions for the owner

Each has a recommendation. The design above assumes the recommendation, and steps 2 to 5 were built on the recommendations on 2026-12-06: the owner asked for everything that could be built that day and said the questions would be answered afterwards. An answer that differs is a change to make to what is built.

None of the seven has been confirmed. Under each is what is live today, read in the code on 2026-12-07, so the owner can say yes or change it in one pass.

1. **Does a follow-up belong to a rep?** Recommended: yes. It goes to whoever made it, and the form can hand it to a teammate.
   *Built:* yes. The database gives a new follow-up to the member who made it. The form's Whose names a teammate instead, and Later, Whose hands an existing one over. Any member can do that to any follow-up. The open ones that existed before went to the charity's admin.
2. **Does the Calendar open on Mine or on Everyone?** Recommended: Mine, for everyone, with Everyone one tap away. An admin who supervises taps Everyone.
   *Built:* Mine, for every member, an admin included. One thing more than the recommendation: the phone remembers the last choice, so someone who taps Everyone finds Everyone the next time, until they tap Mine.
3. **Should a sponsor have an owner too, one rep per relationship?** Recommended: not in this train. Follow-up ownership answers "who calls next", and History already shows who wrote each note. Add a sponsor owner when two reps first collide, as its own card.
   *Built:* nothing in this card. Card #6 (pull request 31) has since covered most of it another way: the first call, email or meeting note opens an approach, and the sponsor's page names the one rep approaching it for the charity.
4. **Is a note tied to a person?** Recommended: yes, optional, starting on the primary person. Without it "last spoke" cannot be shown per person.
   *Built:* yes, optional. A call, email or meeting note has With, starting on the primary person, with Nobody as a choice. Research and Other name nobody. The note the Call button leaves names the person rung. An email sent from the app names the person it went to since pull request 43, deployed on 2026-12-07. Emails sent before that name nobody.
5. **Ask "when next?" after every call, email and meeting note?** Recommended: yes, with "No follow-up needed" one tap away. It costs a tap and is the only thing here that keeps a relationship from going quiet.
   *Built:* yes, after a call, email or meeting note saved under Log a note. It starts on 1 month, and offers, ticked, to finish the open follow-up with the same person. It is not asked after the two notes the app writes by itself: "Initiated call" when Call is pressed, and "Email sent" when an email goes from the app. Say if those should ask too.
6. **A time of day on a follow-up?** Recommended: no, a date only. Reps call when they can, and a time adds a field to every form.
   *Built:* a date only.
7. **A feed for a phone's own calendar?** Recommended: park it. It needs a public address per rep that anyone holding it can read, and a new Edge Function. The morning push and the app's own calendar cover the ask until a rep asks for it.
   *Built:* nothing. Parked.

Decided in the design without asking, and easy to change: a person's title does not count toward completeness; any member can reassign any follow-up; an unassigned follow-up shows under Everyone only.

## Where it plugs in

- **Database.** One migration: the four columns, the same-sponsor check, the default for `assigned_to`, and the fill-in for existing follow-ups. This repo's migrations are applied through the SQL editor in the Supabase dashboard with the owner's OK, never `supabase db push` (see how card #3's was applied, in pull request 12). The project is shared with CostTooling; these tables belong to CharityTooling only.
- **Types.** `follow_ups`, `customer_contacts` and `notes` in `src/lib/database.types.ts`, edited by hand like the rest of that file.
- **Follow-ups.** `src/state/notes.ts` (`useFollowUps`, `useFollowUpsInRange`, `useCreateFollowUp`, `useUpdateFollowUp`, `useNextFollowUpDays`), `src/routes/contact/FollowUpList.tsx`, `src/routes/Calendar.tsx`, and the badge in `src/components/TopBar.tsx`.
- **People.** `src/state/contacts.ts`, the People block in `src/routes/Update.tsx`, and the person rows in `src/routes/Contact.tsx`.
- **Notes.** `src/routes/contact/NoteForm.tsx` and `NoteList.tsx`; the question after a note is new, on `src/routes/Contact.tsx`.
- **Ledger.** The Contact filter in `src/routes/Ledger.tsx`.
- **Reminder.** `supabase/functions/cron-digest/index.ts`.
- **Tutorial.** The last card of the walk (`src/components/Tutorial.tsx`) said "Calendar, at the top: follow-ups that are due". It says "Your follow-ups that are due" since pull request 26.

Each screen hides its new parts while the columns do not exist, the way the Fit block did, so a pull request can merge before the migration is applied.

## The plan

Smallest shippable first. All five steps are merged. Steps 2 to 4 went in as one pull request, 19, because all three change the same files. The migration is applied and the reminder function is deployed, both on 2026-12-06. What is left is the live check by a member.

1. **Overdue follow-ups stop disappearing (S). Done: pull request 18, merged 2026-12-06.** The Calendar shows every open overdue follow-up, oldest first, in its own section, and drops the 90-day limit ahead. On an overdue row +7d now counts from today. Front end only, no database change. The grouping is in `src/lib/followUpAgenda.ts`, and the query is `useCalendarFollowUps` in `src/state/notes.ts`.
2. **The migration, and a follow-up with a person and an owner (M).** The columns and types; With and Whose on the follow-up form; the person on Calendar rows and in the Contact page's follow-up list; Later with four choices. Then apply the migration. **Merged 2026-12-06 as pull request 19.** The migration is `supabase/migrations/20261206120000_follow_up_person_and_owner.sql`, applied on 2026-12-06 (pull requests 23 and 24 changed it before it ran).
3. **My calendar (M).** Mine and Everyone, the owner on each row under Everyone, Call and Email on the row, the month with dots, and the top bar's badge counting mine. **Merged 2026-12-06 in pull request 19.**
4. **People and "when next?" (M).** The title field; With on a note; last spoke and next follow-up on each person; the question after a note; the Ledger's "Contacted, no next date". **Merged 2026-12-06 in pull request 19.**
5. **The morning reminder per rep (S).** `cron-digest` sends each rep their own count with overdue included. Deployed by hand after the merge. **Merged 2026-12-06 as pull request 20, and deployed the same day.** The wording is in `supabase/functions/_shared/followup_digest.ts`. A rep's push reads "2 follow-ups due today, 1 overdue" and then "First: a person at a sponsor." A follow-up that belongs to nobody is mentioned to every rep who asked for the reminder, since nobody else is told. A member who has been deactivated gets none. On a database without the migration the function sends what it sent before, one count for the whole charity, and writes a line in its log saying so.

Parked, each its own card if asked for: an owner on the sponsor (question 3), a phone calendar feed (question 7), a time of day (question 6).

## Built on 2026-12-06

Steps 2 to 4, merged as pull request 19. The rules are in `src/lib/relationships.ts`, free of React and the database. The shared form pieces are in `src/components/FollowUpParts.tsx`.

**The merge and the migration can happen in either order.** `useRelationshipColumns` in `src/state/relationships.ts` asks the database once whether `follow_ups` has the new columns. While it does not, the app shows no Mine and Everyone, no With, no Whose, no title and no owner, sends none of the new columns, and the badge counts the charity's as before. The question after a note is asked either way, since it needs no new column. After the migration is applied, a reload is enough.

Where the build differs from the design above, each easy to change:

- **A moved follow-up is an open one with a new date.** The old +7d marked it snoozed, and the morning reminder skipped snoozed ones. Nothing sets snoozed now.
- **The badge is about mine and nobody's.** It was never a count: it shows how many days off the next open follow-up is, "3d", or "!" when one is overdue. It now looks at the rep's own and at ones that belong to nobody. Almost every existing follow-up was going to belong to nobody (see the last point), and a badge that looked only at mine would have gone quiet on them.
- **Mine or Everyone is remembered on the device.** The Calendar opens on Mine the first time. After that it opens on whichever was chosen last on that phone.
- **The question is asked from Log a note only.** Pressing Call, on a sponsor's page or on a Calendar row, saves an "Initiated call" note by itself and asks nothing. So does an email sent from the app, whose note the server writes. A sponsor reached only that way still shows under "Contacted, no next date".
- **The question starts on 1 month, a new follow-up on 1 week,** and Later leaves out 3 months.
- **Mine says when follow-ups belong to nobody**, with a link to Everyone, for the same reason.
- **Handing a follow-up over is inside Later**, under the dates, on the Calendar and on the Contact page. There is no separate button.
- **Any member can take or hand over any follow-up.** The database checks only that the owner is a member of the same charity and that the person is on the same sponsor.
- **A teammate is named by first name**, or by the start of their email when the profile has no name. A follow-up whose owner has left reads "A former teammate".
- **The tutorial's last card says "Your follow-ups that are due"** since pull request 26, merged once the migration was applied.
- **Existing open follow-ups go to the charity's admin.** The app never sent `created_by`, so the fill-in from it finds almost nothing. The owner chose on 2026-12-06 to have the migration give every open follow-up that still belongs to nobody to the admin, the one who joined first where there are several. A rep takes theirs from the admin under Everyone, Later, Whose. From the migration on, the database stamps `created_by` itself.

Checked on 2026-12-06: `npm run build`, and every screen at phone width in the dark theme against the stand-in, once with the new columns and once without. With them: Mine, Everyone, the notice, the month dots, Later, a hand-over, a new follow-up from a person's row, a note with a person, the question after it setting the next date and finishing the old one, the title field, Call and Email from a Calendar row. Without them: none of the new parts show, and moving a follow-up, adding one, saving a note and answering the question all still save.

After the merge, on 2026-12-06: the three deploys succeeded and the live site serves a build that holds the new screens. Nobody was signed in for that look.

The migration was applied on 2026-12-06 through the SQL editor, with the owner signed in. Before it ran, the text in the editor was compared with the file on `main` by checksum. Read back afterwards: the four columns, the two triggers and the three indexes exist, no open follow-up belongs to nobody, and each open one belongs to an active admin of its charity. Asked signed out, the live API knows the new columns and can join a follow-up to its person, which is the read the reminder makes. `cron-digest` was deployed the same day with the Supabase CLI.

Looked at on the live site on 2026-12-06, signed in, pressing nothing that changes a record:

- The Calendar shows Mine and Everyone. Under Everyone the one open follow-up is listed under Overdue as "174 days late", with "no person yet", its owner's name, Call, Email, Later and Done, and the month above it.
- Later opens with Tomorrow, 1 week, 1 month, Pick a date, and Whose listing the charity's members.
- That sponsor's Contact page shows the follow-up with its owner, Later and Done, and the note form.
- The Ledger's filters have "Contacted, no next date", and choosing it narrows the list.

**Found by that look.** The account signed in could open the charity without being a member of it. For that account Mine was empty, and Whose offered "Me", which the database refuses because an owner must be a member. The fix is on branch `claude/not-a-member-follow-ups`: such a person sees everyone's with no Mine to choose, the badge counts the charity's, Whose offers members only, and the forms say the follow-up belongs to nobody unless a member is picked. Checked against the stand-in as a member and as a non-member. Merged as pull request 27 on the owner's word, and seen on the live site the same day with that account: no Mine, the follow-up listed, the badge counting the charity's, and no "Me" under Whose.

Not checked: the light theme, a real phone, anything on the live site that changes a record (making, moving, handing over and finishing a follow-up, a note with a person, the question after it, a person's title), and a push arriving at 8am.

## Read again on 2026-12-07

`main` at `d96da77`, after cards 6 and 7 landed. `npm ci` and `npm run build` pass. Pull requests 18, 19, 20 and 23 to 29 are merged as this card says. The migration file, the reminder function and every screen named under "Where it plugs in" were read against "The design" and "Built on 2026-12-06". Nothing was looked at on the live site: this read was of the code.

**What cards 6 and 7 changed here.** Nothing this card built was removed, and what a note asks after it is saved is the same.

- **Card #6, locked in (pull request 31).** A rep who is locked in at a sponsor for another charity makes no approach there. For that rep, on that sponsor: Call and Email are greyed on the Calendar row and the Contact page, with the reason on the button; a call, email or meeting note does not save, so the question is not asked; "+ Follow-up" and "+ Add" are hidden, and the database refuses a new follow-up. Follow-ups already there can still be moved, handed over and finished, and a research note still saves.
- **Card #6 again.** A call, email or meeting note now opens an approach for its author when the sponsor has none. That includes the "Initiated call" note, so pressing Call on a Calendar row can start one.
- **Card #7, the materials library (pull request 34).** The note an email leaves can list the materials sent. Nothing else here changed.

**A defect, fixed in pull request 43, merged and deployed on 2026-12-07.** An email sent from the app left a History note with no person, so the person's "Last spoke" never counted it: after Email on a Calendar row they could still read "Never spoken to". The three functions that send an email now put the person on the note. The same pull request makes the Ledger's "Contacted, no next date" pick up a sponsor first spoken to a moment ago without waiting for the list to be fetched again.

The functions were deployed from `main` at `e86d51a` with the Supabase CLI, on the owner's word: `send-email` as version 10, `send-card-instructions` and `send-payment-instructions` as version 6 of each. Each answers a browser's preflight from its own code, so it starts. Nothing past that was checked: a real request needs a signed-in member, and no email was sent. The new lines were type-checked against the Supabase client but never run, because the machine has no Deno. If the database ever refuses a note with a person, the function's log has a line starting "email note:" and the note is saved without one. The deploy of `send-email` also carried card #8's server check from pull request 54, which refuses an email with a field left unfilled. Emails sent before the deploy keep their notes with no person.

**Two steps of the live check were wrong** and are corrected under "How to verify". "The badge drops by one" could not happen: the badge is not a count. And "No follow-up needed" does not put a sponsor under "Contacted, no next date" while that sponsor has another open follow-up, which it did by that point of the old recipe.

## Run in a phone simulator on 2026-12-07

On the owner's word, the ten steps under "How to verify" were run on the live site, in Safari in an iPhone simulator, on two made-up sponsors with made-up people at `example.org` addresses. The owner signed in; the session typed no password. No real record was pressed. The account is the one that opens the charity without being a member of it, so nothing a member sees was checked.

1. **Passed, as a non-member.** "+ Follow-up" beside the second person opened with With on them. Whose listed the members with no "Me", and the form said the follow-up belongs to nobody unless a member is picked. Saved at 1 month, the person's row read "Next", the date, "Nobody". The Calendar listed it under that day with the person's name and title, then the sponsor, with no Mine or Everyone to choose. Not seen: "Me", Mine, and a follow-up going to whoever made it.
2. **Not run.** Handing a test follow-up to a real teammate needs the owner to name one.
3. **Passed.** Later, 1 week moved the row to the day a week from today.
4. **Passed.** The question named the first person. Set at 3 months, their row read "Last spoke" today, call, you, and "Next" in three months.
5. **Passed.** The question offered, already ticked, to mark the three-month follow-up done. After a new date the person had one "Next", and the old follow-up was under Recently completed.
6. **Passed.** "No follow-up needed" made no follow-up. With "Contacted, no next date" chosen, the second sponsor was listed and the first was not.
7. **In part.** Call on a Calendar row wrote "Initiated call" with the person. A simulator has no dialer, so Safari said the address was invalid. Email opened the composer addressed to the person. Nothing was sent, for want of an address the owner controls, so pull request 43 still has had no real test.
8. **Passed.** The title showed on the person's row, in the sponsor's follow-up list and on the Calendar row. The sponsor read 40% complete before the second person and their title were added, and 40% after.
9. **Passed.** The second person was deleted from the Update page. Their follow-up stayed on the Calendar and read "no person yet", owner "Nobody". The "Initiated call" note stayed in History without its "With" line.
10. **Passed.** Both open follow-ups were marked Done and the sponsor read "No open follow-ups". Each test note showed Edit and Delete to its author. On the owner's word the same day, both made-up sponsors were archived and then deleted for good with "Delete permanently", which takes their people, notes and follow-ups with them. Each question was read first and named the made-up sponsor. Afterwards the Ledger read 1,078 active and 495 archived, the counts from before the test.

**What that run did not show.** The phone's dialer, which a simulator does not have. The app installed on a Home Screen and a push at 8am were not tried: a simulator can install the app (card #1 was checked that way on 2026-12-05), and whether a push reaches it is not known.

**Left on the live site by that run:** two made-up sponsors, with made-up people at `example.org` addresses and test notes. They stay until the owner says to delete them.

**Seen along the way, none of it fixed.**

- Delete on a person did nothing, on the Contact page and on the Update page, until the page was reloaded. Safari had stopped showing the page's "Delete?" question, and the app treats no answer as no. The cause was not found. Every delete in the app that asks through the browser would behave the same way.
- The Ledger's "+ Add" form closed by itself several times. In the simulator one tap can land twice, and the second landed outside the form. Not seen on a real phone.
- For a moment after a reload the page said "No charity selected", then the charity loaded.
- The chip that names a note's author is the first word of a name, or the part of an email before the @, so two accounts can read the same.

## How to verify

There is no test database and no test framework; everything is production. Use the way card #3 was checked: `npm run build`, then each screen clicked through at phone width against an in-memory stand-in for the database with made-up records, then one look on the live site with a member signed in.

Step 1 was checked on the live site on 2026-12-06, signed in as a charity admin, after reloading twice to get the new build: the Calendar lists the follow-up the top bar's badge is counting, under Overdue, with its due date and "174 days late". All shows the same row with no error, Done shows the empty message, and unticking "Show overdue" hides it. Not pressed, because the follow-up is real: +7d and Done on that row. The follow-up list on a sponsor's Contact page still counts +7d from the old date; step 2 replaces that button.

For steps 2 to 4: the live check a member runs. Run once in a simulator by a non-member on 2026-12-07, as written up above; a member has not run it. It changes records, so it is done by a member of the charity, on a real phone. It needs:

- a teammate in the charity, because Whose and the hand-over only show when there is one;
- a first sponsor with two named people, the second with a title;
- a second sponsor with no open follow-up;
- for a rep who works for two charities, sponsors where they are not locked in for the other charity (card #6).

1. On the first sponsor's page, press "+ Follow-up" beside the second person. With is already on them. Choose 1 month, leave Whose on Me, save. Their row reads "Next", the date, "Me". The Calendar, under Mine, lists it under that day with the person's name and title, then the sponsor.
2. On that Calendar row press Later, then a teammate under Whose. The row leaves Mine and shows under Everyone with the teammate's name. The top bar's badge is not a count: it changes only if this was the next open follow-up that is yours or nobody's.
3. Under Everyone, on the same row, press Later, 1 week. The row moves to the day a week from today.
4. On the first sponsor's page, under Log a note: Call, With the first person, a line of text, Save. It asks "When do you speak to" that person "next?". Choose 3 months and set it. Their row reads "Last spoke" with today's date, call, you, and "Next" in three months.
5. Log a second call with the same person. The question offers, already ticked, to mark the three-month follow-up done. Set a new date. The person has one "Next", not two.
6. On the second sponsor's page, log a call and answer "No follow-up needed". In the Ledger, under Filters, Contact, choose "Contacted, no next date". The second sponsor is listed. The first is not: it still has open follow-ups.
7. On a Calendar row that has a person, press Call. The phone's dialer opens on that person's number, and the sponsor's History gains "Initiated call" with them. Press Email on a row: the composer opens addressed to that person. Sending it gives the person "Last spoke" today, email, and History shows the note "With" them. This is the first real test of pull request 43.
8. On the Update page, give a person a Title. It shows on their row and on their Calendar rows. The completeness percentage does not move, here or in any step above.
9. Delete the second person, who still has the follow-up from step 1. The follow-up stays under Everyone and reads "no person yet".
10. Tidy up: mark the test follow-ups Done. The test notes can be deleted from History by their author for a day, and by an admin after that.

For step 5, the 8am push, also not seen yet. On the phone, under Settings, Notifications, the status must read Enabled and "Daily follow-ups due" must be on. On an iPhone the app has to be added to the Home Screen first, and Enable pressed in the installed app. Then: a rep with two follow-ups due today and a teammate with none. At 8am in the charity's time zone the rep gets one push with their count, and "First:" a person at a sponsor, and the teammate gets none. While any follow-up belongs to nobody, the teammate gets a push about those instead. Checked on 2026-12-06 by running the function's own code against a made-up database, with and without the new columns. Deployed on 2026-12-06. Not checked: the 8am run itself, and a push arriving on a phone. If a rep still gets the old charity-wide count, the function's log says why.

Gotchas already known:

- A browser that had the site open before can serve the old build on its first load. Reload once before judging.
- The app's own windows use the browser's yes-or-no question for deletes. A browser that cannot answer yes cannot test those.
- `created_by` on an old follow-up is empty, because the app never sent it. Expect existing open follow-ups to belong to the admin after the migration, the one that is 174 days late included.
- The Calendar remembers Mine or Everyone on each device. If it opens on Everyone, someone chose Everyone there last.
- A rep locked in at a sponsor for another charity (card #6) cannot call, email, log a call or add a follow-up there. Greyed buttons on such a sponsor are that, not a fault.
