---
name: "Today for each rep"
title: Today for each rep
number: 32
phase: 3
group: building
stage: Tested locally
status: Busy lists have section shortcuts and keyboard focus on newly revealed sponsors.
summary: >
  A rep should be able to start the morning knowing what needs attention and who is waiting.
next: Review the charity clock, shared calls and first-contact suggestions with a rep.
size: M
blocker: none
---

# Today for each rep (#32)

A rep should be able to start the morning knowing what needs attention and who is waiting.

## Approach

Combine mine-only overdue follow-ups, today’s meetings, replies, missed calls, undelivered messages, outstanding receipts and qualified sponsors still to approach. Link each row to its existing action and keep the current landing page selectable.

## How to check

Test a new rep, an overdue morning, a charity switch, a delegate working across time zones and a quiet day. The same call or follow-up appears once. Archived sponsors and unavailable actions stay out.

## Where to start

[Calendar](../src/routes/Calendar.tsx), [queue](../src/state/queue.ts) and [timeline](../src/lib/timeline.ts)

## Local review on 2026-12-13

Open **Calendar → Today** or bookmark `#/today`. Sign-in and the existing landing page
stay as they are by default. Active members get their own list, even if Calendar is set to Everyone.
A rep covering a teammate sees tasks assigned to them. A nonmember gets no list.

- The charity’s time zone sets the day. Open and snoozed tasks stay overdue until moved
  or finished. Timed items come first. A confirmed Meet uses its actual start time and
  appears once, with its follow-up. **Open follow-ups** opens the sponsor’s Details.
- Calls and messages cover 30 days. An incoming call or text on the shared line needs
  an open account held by the rep or a matching due task. A matching task carries the
  event once. A later logged contact clears a missed call, as in Calls. Review includes
  the rep’s failed sends and replies in mail they saved. Check History before responding.
  These are recent events, with no unread or unanswered status. Today never reads private inboxes.
- **Review donations** opens Details for unsent receipts on gifts the rep recorded.
  **Possible first contacts** are suggestions the rep marked Fit, with a phone or email
  on file and no recorded approach, scheduled work, gift or outreach at this charity.
  The sponsor page still shows any warnings about another charity.
- Open tasks load in pages. Other lists warn at 1,000 records. A failed source gets a
  warning and a retry instead of an empty-day message. The first five rows of each
  section show immediately, with more on request. Today only reads existing records.

### Evidence and one-minute demo

- `node scripts/today-check.mjs` passed 55 checks with fictional rows and rendered
  markup. Cases included a new rep, 1,001 tasks, reassignment, calendar boundaries,
  switching charities, denied access, archived sponsors, STOP, a teammate’s later
  response, partial results and duplicate events. `npm test` passed all 25 suites.
- `npm run lint` and `npm run build` passed. Today loads separately at 4.95 kB gzip.
  Vite warned about the large main bundle and outdated browser data.
- Run `PORT=49532 npm run preview:meetings` and open the [fictional Calendar](http://127.0.0.1:49532/preview?case=calendar).
  Tap Today. Maya’s 3 pm task and missed call appear together. Open follow-ups,
  go back and choose Read conversation. Both links selected the expected side in
  headless Chrome with the device set to Tokyo. The Chicago day stayed visible and
  the page fit at 320, 375 and 768 pixels without horizontal scrolling.

### Still to review

Check the charity clock across Calendar and Today, 30-day window,
shared-event matching and Fit suggestions with a rep. Try a physical phone and
verify the query joins and access policies against an approved test environment
before release. The walkthrough and offline checks use stand-ins. No live accounts,
provider actions, schema changes or deployment were part of this check.

## Daily navigation and start page

Today, Inbox and Calendar share one navigation row for active members. Today links
to Getting started. A rep can check **Start on Today instead of Ledger on this device**
below the list. The preference applies to that account across charities in this browser.
Clearing the checkbox returns the default to Ledger. An explicit sponsor link takes
priority. A browser that blocks storage reports that the preference could not be saved.
Test both accounts on the same device and switch back before accepting this behavior.

The Calendar grid, overdue list, next task badge and follow-up date pickers in
Calendar and sponsor Details use the charity day. If its zone is missing, Calendar
labels its device-time fallback. Today asks for a valid zone before listing work.
Check a delegate across midnight and confirm that a month chosen by hand stays put.

## December 13 follow-up

With more than five rows in at least two sections, choose a section at the top to jump to its heading. Show more puts focus on the first new sponsor. Neither action changes a task or adds a browser history entry.
