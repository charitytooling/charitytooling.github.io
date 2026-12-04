---
name: "A tutorial for new users: what a person sees the first time they are let in"
number: 1
group: gated
status: asked 2026-12-04 by the owner, right after Google sign-in with approval went live · set aside the same day for lack of token budget · not designed, no mock-up
summary: >
  Since pull request 4 anyone can sign in with Google, wait for approval and be let in. The first
  thing they then see is the Ledger with no explanation of what the app is for or what the tabs do.
  The owner wants a tutorial for new users. Nothing about it is decided yet: what it covers, what
  form it takes, and who it is for are the owner's calls, listed below.
next: The owner answers the five questions under "Open questions". A mock-up follows the answers, then the build.
size: unsized until the form is picked (a single welcome screen is S, a step-by-step walk through the tabs is M to L)
blocker: The owner's answers, and the token budget to design and build it.
---

# A tutorial for new users (#1)

## The ask

Typed by the owner on 2026-12-04, minutes after the first live test of Google sign-in with approval passed:

> next I'll want to make a toutorial for new users but we don't have enough tokens to make that work, can you help me add a punchlist card for this?

Nothing more was said about what the tutorial should hold. This card records the ask and what is true in the app today, so the work can start from the questions instead of from a reading of the code.

## What is true today

Read in the code on 2026-12-04, at commit `28f88cd`.

- **How a new person arrives.** They choose Continue with Google on `/sign-in`, land on the waiting screen at `/access`, and stay there until a super admin approves them under Admin → Sign-in requests. The waiting screen re-checks every 60 seconds and whenever the tab comes back into view. The moment the check answers "member" it sends them to `/ledger` (`src/routes/Access.tsx`).
- **What they see first.** The Ledger: a search box, filters and the charity's full list of records, with four tabs along the bottom (Update, Contact, Ledger, Search) and a fifth, Admin, for a charity admin. Nothing on the screen says what the app is for or where to start.
- **The other way in is the same.** A person invited by email or by code goes through `/welcome` (`src/routes/Welcome.tsx`), which only offers to set a password and then also sends them to `/ledger`.
- **There is no first-run state.** Nothing records that a person is new or has seen an introduction. The nearest thing is the `ct.access.<user id>` hint in the browser's storage (`src/state/accessRequests.ts`), which remembers the last access answer and nothing else.
- **They get one email.** On approval the `access-requests` function sends "You're in", with a button back to the sign-in screen and the line "Sign in the same way you did before." It says nothing about what to do once inside.

## Open questions

These are the owner's to answer. Each one changes the size of the work.

1. **Who is it for?** A rep who works the list, a charity admin who also runs the Admin tab, or both with a different ending.
2. **What form?** Options, smallest first:
   - one welcome screen shown once, between approval and the Ledger;
   - a short step-by-step walk that points at each tab in turn;
   - a Help page reachable from Settings at any time;
   - a written or recorded guide outside the app, linked from the "You're in" email.
3. **What does it cover?** The four tabs, or one first task done end to end (for example: find a record, log a contact, set a follow-up).
4. **Can it be seen again?** Shown once and gone, or reopenable from Settings.
5. **Does the approval email change?** It could carry the first steps, or a link to the guide.

## Where it would plug in

Nothing here is built. These are the places the work would touch, depending on the answers.

- **The hand-off into the app.** `src/routes/Access.tsx` and `src/routes/Welcome.tsx` both end with a move to `/ledger`. A welcome screen or a walk would start from those two moves.
- **Remembering that it was seen.** The browser's storage is enough if "once per device" is acceptable. "Once per person" needs a column, and `profiles` is shared with the other apps on the same Supabase project (see `docs/multi-app-tenancy.md`), so a CharityTooling-only table is the safer home, the way `charity_access_requests` was done.
- **Seeing it again.** `src/routes/Settings.tsx` is where a "Show the tutorial" row would go.
- **The email.** `supabase/functions/access-requests/index.ts`, the `notify-approved` message. Edge Functions are deployed by hand, never by CI.

## The plan

Not written yet. It waits on the answers above. Whatever the form, the order is: the owner's answers, a mock-up beside this card (which then becomes `to-dos/new-user-tutorial/README.md` with the mock-up next to it), and then the build as its own pull request.

## How to verify

A person who has never been let in is needed to see a first run. On 2026-12-04 the live test of sign-in with approval used a second Google account in Chrome whose membership had been removed for the test: signing in showed the waiting screen, and the owner's approval let it in. The same recipe shows a first run. A browser that had the site open before can serve the old build on its first load, so reload once before judging what a new person sees.
