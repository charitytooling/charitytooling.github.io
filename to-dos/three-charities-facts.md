---
name: "Facts for the three charities: what the public record gives, what to check, and what only the owner can say"
number: 9
group: gated
status: asked 2026-12-07 by the owner · public sources read the same day · nothing confirmed by the owner · nothing typed into the app
summary: >
  Card #5 waits on facts about the charity before the FAQ and the "After a call" email can be
  finished, and card #8 gives each charity a form to keep them in. On 2026-12-07 a session read
  the three charities' websites, the IRS documents they publish and the IRS records, and wrote down
  what each fact is and where it came from. Some facts are found, six things need the owner's
  check before a rep says them, and some only the owner can supply.
next: The owner reads "Check before a rep says them", answers each, and supplies what is under "Still the owner's to supply". Then the facts go into the Charity facts form (card #8), or in chat for a session to add by hand.
size: S
blocker: The owner's confirmation and the facts only the owner has.
---

# Facts for the three charities (#9)

## The ask

Typed by the owner on 2026-12-07, after reading what card #5 needs:

> can you help me supply the facts for the three charities

The three are given by their websites in the conversation, not here. This card names them by what they do: **the family-assistance charity**, **the coaching charity** and **the research charity**.

## Where the values are

Not in this card. The repo is public, and the values include a legal name, an EIN, a mailing address and the name of a person a sponsor should ask for. The session wrote them, each with its source, to a fact sheet outside the repo: `charity-facts-found-2026-12-07.md` in the owner's side-session notes folder for this group of sessions. Their lasting home is the Charity facts form in the app, once card #8's migrations are run. When they are typed in there, the fact sheet can be deleted.

Sources used: each charity's website, the IRS documents those sites link to, the one Form 990-PF that is published, and ProPublica's copy of the IRS records. Nobody signed in to anything, and nothing was typed into the app.

## What was found

| Fact (card #8's field) | Family-assistance | Coaching | Research |
|---|---|---|---|
| Legal name | found | found in IRS records only | found |
| EIN | found | found in IRS records only; its site says "TBD" | found |
| IRS class | private foundation, files a 990-PF | public charity | public charity |
| Exemption | ruled May 2026, from IRS records | ruled May 2026, from IRS records | IRS letter on its site, effective May 2026 |
| Mailing address for grants | found | IRS records only | IRS records and IRS letter |
| Checks payable to | found | missing | missing |
| ACH | "call for instructions" | missing | missing |
| Latest filing, revenue, share to the work | 2025, found | no filing yet | no filing yet |
| A link a sponsor can open | the 2025 990-PF | none | the IRS determination letter |
| Who a sponsor speaks to next | found on the site and in the filing | missing | missing |
| What we do, who we serve, where | found | found | found |
| Stories | three unnamed on the site, unconfirmed | several on the site, unconfirmed | none |
| People helped | missing | a site claim, unconfirmed | missing |

All three share one mailing address.

## Check before a rep says them

1. **The coaching charity's EIN.** It was matched by name and the shared address in the IRS records. The charity's own site shows "TBD". Confirm it.
2. **The family-assistance charity files a Form 990-PF, not a Form 990.** It is a private foundation. Card #5's drafted email says "Our most recent Form 990", and two live FAQ answers say "99%, per our most recent Form 990". Some donor-advised fund sponsors ask whether a grantee is a private foundation, so the "Are you a 501(c)(3)?" answer should say so plainly. The class comes from the IRS records; the checkbox on the PDF did not come through as text.
3. **The family-assistance charity's site links an EIN notice, not a determination letter.** The notice says on its face that an EIN does not grant tax-exempt status. A sponsor who opens it learns nothing about exemption. The IRS records show a ruling in May 2026; the letter itself would be the better link.
4. **The coaching and research charities have filed nothing yet.** The app adds a footer to every email: "verified against their IRS Form 990". For these two that is not true yet. See "Found along the way".
5. **The coaching charity's site reads as unfinished.** Its donate page says "Test mode" and still has instruction text where an annual report should be. Its figures (families supported, volunteers, hopeful) and named stories could not be checked. Do not read them to a sponsor until the owner confirms them.
6. **What the family-assistance charity does.** Card #5's drafted email says it buys "equipment or tools a person with special needs requires to return to work". Its filing says household goods, safety equipment and wellness products for low-income families caring for someone with special needs, and its site talks about therapy access and care centers. Pick one sentence that matches the filing.

## Still the owner's to supply

For each charity:

- One or two true stories the charity may use, with permission. Say which of the site's stories are real.
- Roughly how many people were helped last year.
- Who checks are payable to, the grant address and whether ACH is taken, for the coaching and research charities. Each must match Admin, the charity, Donation instructions.
- Who a sponsor speaks to next, and their title, for the coaching and research charities.
- The tax-receipt answer (card #5 has a draft) and what the charity can promise on reporting back.
- How a rep signs. With card #8, that is each rep's signature in Settings.

## Found along the way

Not cards yet.

- **The email footer's claim.** Every email says the charity was "verified against their IRS Form 990". Two of the three have no filing, and the third files a 990-PF. The wording is in `supabase/functions/_shared/footer.ts`, with a copy in `src/lib/emailTemplate.ts`. Changing it is a code change, a merge and a deploy of the functions that use the footer.
- **The family-assistance filing names a second officer at a home address.** That person is not a contact for sponsors and should not be copied anywhere.
- **The phone on the filing differs from the phone on the site.**

## How to verify

When the facts are in the Charity facts form: open each charity in the top-bar switcher, open the FAQ on a sponsor's Contact page, and read the answers that name a fact. None should show "not filled in yet". Then open Email, pick "After a call", and read the legal name, EIN, address and link against the fact sheet. Do not press Send.

When this card's facts are in and checked, delete this card. Card #5 then goes on with the held FAQ entries and the email template.
