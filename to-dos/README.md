# To-dos

The punch list for CharityTooling: work that was asked for, discussed or partly built but cannot be finished right away. Any editor, a person or an agent session, can pick a card up cold.

Each to-do is one file here, `to-dos/<slug>.md`, or a folder `to-dos/<slug>/README.md` when it needs a mock-up or other files beside it. This folder is not part of the site build, so nothing here is published to charitytooling.com. The repo is public, so a card never carries a real person's details or live data.

## What a card leaves behind

Enough that the next session does not have to work the decision out again:

- **The ask, in the owner's words**: what was wanted and why.
- **The decision**: which option was picked, what was rejected, and the open questions.
- **The mock-up or spec**: a file beside the card, not only a chat link.
- **Where it plugs in**: the files, tables and functions already involved, and what is new.
- **The plan**: an ordered run of pull requests, smallest shippable first.
- **How to verify**: the live-test recipe and any gotchas met along the way.

## Phone checks

Where a card asks for a look "on a phone", that look is done in the iPhone simulator on the owner's Mac, against the live site, in Safari and in the app added to the Home Screen. The owner said so on 2026-12-07. A real phone is no longer what a card waits on.

The simulator does not stand in for everything, and a card says so where it matters:

- **A sign-in is still the owner's.** A session never types a password or a code. The owner signs in inside the simulator, once in Safari and once in the installed app, which keeps its own storage.
- **A person the app has never let in is still a person.** The simulator is a device, not a new member.
- **It has no phone number.** It cannot answer a call or receive a text, so proving a rep's phone and placing a real call (card #7) need a real phone.
- **Call opens no dialer there.** The check is that the app hands the number over, not that a call connects.

## Front matter

Every card opens with this block. Each key is written once.

```yaml
---
name: "One line saying what the work is"
number: 1
group: open
status: asked 2026-12-04 by the owner · not designed
summary: >
  Two or three sentences a reader can take in without opening the rest.
next: The one thing that has to happen next, and who does it.
size: M
blocker: What it waits on, or "none".
---
```

- `number` is one past the highest number ever given out, and is never reused once a card is retired, so "#1" always means the same work.
- `group` is one of `open` (ready to pick up), `gated` (waits on an answer or a look from a person), `building` (a branch is on it; put the branch name in `status`) or `parked` (set aside on purpose).
- `size` is S, M or L for the whole card. A card built as several pull requests says so: `L as a train of three (S · M · M)`.

## To add, change or retire a to-do

- **Add**: write the file with the next free number, in a pull request like any other.
- **Change**: edit the front matter (`status`, `next`, `group`) and the prose under it as the work moves.
- **Retire**: delete the file when the work has shipped. The pull requests carry the record from then on.

## Cards

| # | Card | Group | Size |
|---|------|-------|------|
| 1 | [A tutorial for new users](new-user-tutorial/README.md) | gated | M |
| 2 | [Research backfill](research-backfill.md) | gated | L |
| 4 | [Relationships and my calendar](relationships-and-my-calendar/README.md) | gated | L |
| 5 | [Onboard the first rep](first-rep-onboarding.md) | gated | M |
| 6 | [Locked in: one rep, one charity, one sponsor](locked-in-approach/README.md) | gated | L |
| 7 | [Calls, texts and meetings from the app](calls-texts-and-history/README.md) | gated | L |
| 8 | [Charity facts](charity-facts/README.md) | gated | L |
| 9 | [Facts for the three charities](three-charities-facts.md) | gated | S |
| 10 | [Switch on what is merged](switch-on-what-is-merged.md) | gated | S |

Retired, so the numbers are not given out again: #3, fit on the sponsor record (pull requests 10 and 13). The next new card is #11.

**Picking up cold?** Start at card #5's "Pick up here". It says where the last session stopped and the order to take the open cards in. For the phone work, card #7 has a "Pick up here" of its own.
