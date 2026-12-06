---
name: "Relationships: a follow-up with a named person, owned by a rep, on that rep's own calendar"
number: 4
group: gated
status: asked 2026-12-06 by the owner · what exists was read in the code and on the live site the same day · designed with a mock-up · step 1 of five merged as pull request 18 and checked live the same day · seven questions wait on the owner · steps 2 to 5 not started
summary: >
  The owner's long-term process is keeping a relationship with each sponsor: recording the specific
  people there, each rep knowing when to follow up with which person, and each rep keeping their
  own calendar. The app has people, follow-ups and a Calendar today, but a follow-up names a
  sponsor and not a person, belongs to nobody, and the Calendar shows the whole charity's list and
  hides anything more than 30 days overdue. This card ties a follow-up to a person and to a rep,
  makes the Calendar open on the rep's own, and asks "when next?" after every note.
next: The owner looks at the mock-up and answers the seven questions under "Questions for the owner". Step 2 starts after that.
size: L as a train of five (S · M · M · M · S)
blocker: The owner's answers.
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

## What is true today

Read in the code on 2026-12-06, at commit `43461dd`, and on the live site the same day signed in as a charity admin.

What is already there:

- **People on a sponsor.** `customer_contacts`: any number per sponsor, one marked primary, each with a first and last name, email, phone and a free-text note. Added and edited on the Update page, listed on the Contact page. The primary person drives the Call and Email buttons.
- **Follow-ups on a sponsor.** `follow_ups`: a due date, an optional reason and a status (open, snoozed, done). Made with "+ Follow-up" on the Contact page. Each one has +7d and Done.
- **A Calendar page** (`src/routes/Calendar.tsx`), reached from the icon in the top bar: follow-ups grouped by day, with Open, Done and All, and a "Show overdue" tick.
- **A morning reminder.** `cron-digest` runs hourly and at 8am in the charity's time zone sends a push, "N follow-ups due today", to members who turned that on.
- **History.** Notes by kind (call, email, meeting, research, other), each with its author and time.

Where it falls short of the ask:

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

Each has a recommendation. The design above assumes the recommendation.

1. **Does a follow-up belong to a rep?** Recommended: yes. It goes to whoever made it, and the form can hand it to a teammate.
2. **Does the Calendar open on Mine or on Everyone?** Recommended: Mine, for everyone, with Everyone one tap away. An admin who supervises taps Everyone.
3. **Should a sponsor have an owner too, one rep per relationship?** Recommended: not in this train. Follow-up ownership answers "who calls next", and History already shows who wrote each note. Add a sponsor owner when two reps first collide, as its own card.
4. **Is a note tied to a person?** Recommended: yes, optional, starting on the primary person. Without it "last spoke" cannot be shown per person.
5. **Ask "when next?" after every call, email and meeting note?** Recommended: yes, with "No follow-up needed" one tap away. It costs a tap and is the only thing here that keeps a relationship from going quiet.
6. **A time of day on a follow-up?** Recommended: no, a date only. Reps call when they can, and a time adds a field to every form.
7. **A feed for a phone's own calendar?** Recommended: park it. It needs a public address per rep that anyone holding it can read, and a new Edge Function. The morning push and the app's own calendar cover the ask until a rep asks for it.

Decided in the design without asking, and easy to change: a person's title does not count toward completeness; any member can reassign any follow-up; an unassigned follow-up shows under Everyone only.

## Where it plugs in

- **Database.** One migration: the four columns, the same-sponsor check, the default for `assigned_to`, and the fill-in for existing follow-ups. This repo's migrations are applied through the SQL editor in the Supabase dashboard with the owner's OK, never `supabase db push` (see how card #3's was applied, in pull request 12). The project is shared with CostTooling; these tables belong to CharityTooling only.
- **Types.** `follow_ups`, `customer_contacts` and `notes` in `src/lib/database.types.ts`, edited by hand like the rest of that file.
- **Follow-ups.** `src/state/notes.ts` (`useFollowUps`, `useFollowUpsInRange`, `useCreateFollowUp`, `useUpdateFollowUp`, `useNextFollowUpDays`), `src/routes/contact/FollowUpList.tsx`, `src/routes/Calendar.tsx`, and the badge in `src/components/TopBar.tsx`.
- **People.** `src/state/contacts.ts`, the People block in `src/routes/Update.tsx`, and the person rows in `src/routes/Contact.tsx`.
- **Notes.** `src/routes/contact/NoteForm.tsx` and `NoteList.tsx`; the question after a note is new, on `src/routes/Contact.tsx`.
- **Ledger.** The Contact filter in `src/routes/Ledger.tsx`.
- **Reminder.** `supabase/functions/cron-digest/index.ts`.
- **Tutorial.** The last card of the walk (`src/components/Tutorial.tsx`) says "Calendar, at the top: follow-ups that are due". Still true; reword to "your follow-ups" once Mine ships.

Each screen hides its new parts while the columns do not exist, the way the Fit block did, so a pull request can merge before the migration is applied.

## The plan

Smallest shippable first. Step 1 is done; the rest waits on the owner's answers.

1. **Overdue follow-ups stop disappearing (S). Done: pull request 18, merged 2026-12-06.** The Calendar shows every open overdue follow-up, oldest first, in its own section, and drops the 90-day limit ahead. On an overdue row +7d now counts from today. Front end only, no database change. The grouping is in `src/lib/followUpAgenda.ts`, and the query is `useCalendarFollowUps` in `src/state/notes.ts`.
2. **The migration, and a follow-up with a person and an owner (M).** The columns and types; With and Whose on the follow-up form; the person on Calendar rows and in the Contact page's follow-up list; Later with four choices. Then apply the migration.
3. **My calendar (M).** Mine and Everyone, the owner on each row under Everyone, Call and Email on the row, the month with dots, and the top bar's badge counting mine.
4. **People and "when next?" (M).** The title field; With on a note; last spoke and next follow-up on each person; the question after a note; the Ledger's "Contacted, no next date".
5. **The morning reminder per rep (S).** `cron-digest` sends each rep their own count with overdue included. Deployed by hand after the merge.

Parked, each its own card if asked for: an owner on the sponsor (question 3), a phone calendar feed (question 7), a time of day (question 6).

## How to verify

There is no test database and no test framework; everything is production. Use the way card #3 was checked: `npm run build`, then each screen clicked through at phone width against an in-memory stand-in for the database with made-up records, then one look on the live site with a member signed in.

Step 1 was checked on the live site on 2026-12-06, signed in as a charity admin, after reloading twice to get the new build: the Calendar lists the follow-up the top bar's badge is counting, under Overdue, with its due date and "174 days late". All shows the same row with no error, Done shows the empty message, and unticking "Show overdue" hides it. Not pressed, because the follow-up is real: +7d and Done on that row. The follow-up list on a sponsor's Contact page still counts +7d from the old date; step 2 replaces that button.

For steps 2 to 4, on the live site with one sponsor that has two people:

- Make a follow-up with the second person, for yourself, in a month. It shows on the Calendar under Mine with that person's name and title, and on the person's row as "Next".
- Hand it to a teammate. It leaves Mine, shows under Everyone with their name, and the badge drops by one.
- Tap Later, 1 week. The date moves and the row moves with it.
- Log a call note with the first person. The question asks about that person. Set 3 months. The person shows "Last spoke" today and "Next" in three months.
- Log a note and answer "No follow-up needed". The sponsor appears under the Ledger's "Contacted, no next date".
- Delete a person who has a follow-up. The follow-up stays, with no person.
- The completeness percentage does not move through any of it.

For step 5: a rep with two follow-ups due today and a teammate with none. At 8am the rep gets one push with their count and the teammate gets none.

Gotchas already known:

- A browser that had the site open before can serve the old build on its first load. Reload once before judging.
- The app's own windows use the browser's yes-or-no question for deletes. A browser that cannot answer yes cannot test those.
- `created_by` on an old follow-up can be empty, so some existing follow-ups will be unassigned after the fill-in.
