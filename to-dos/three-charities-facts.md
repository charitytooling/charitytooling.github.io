---
name: "Facts for the three charities: what the public record gives, what to check, and what only the owner can say"
number: 9
group: gated
status: asked 2026-12-07 by the owner · public sources read twice that day · the six checks answered by the owner the same day · the footer and the standard wording changed on the owner's word (pull requests 76 and 77) · the owner's own facts not yet given · nothing typed into the app
summary: >
  Card #5 waits on facts about the charity before the FAQ and the "After a call" email can be
  finished, and card #8 gives each charity a form to keep them in. On 2026-12-07 a session read
  the three charities' websites, the IRS documents they publish and the IRS records, and wrote down
  what each fact is and where it came from. The owner answered the six checks. What is left is the
  facts only the owner has, and typing everything into the form once it is switched on.
next: The owner supplies what is under "Still the owner's to supply" and signs in at charitytooling.com in a session's browser pane. Card #10 runs card #8's two migrations. Then a session types the facts into the Charity facts form for each charity and walks "How to verify".
size: S
blocker: The facts only the owner has; the owner's sign-in; card #8's migrations (card #10, Part 1), without which the form is hidden.
---

# Facts for the three charities (#9)

## The ask

Typed by the owner on 2026-12-07, after reading what card #5 needs:

> can you help me supply the facts for the three charities

The three are given by their websites in the conversation, not here. This card names them by what they do: **the family-assistance charity**, **the coaching charity** and **the research charity**.

## Where the values are

Not in this card. The repo is public, and the values include a legal name, an EIN, a mailing address and the name of a person a sponsor should ask for. They are in a fact sheet outside the repo, each with its source and with the owner's answers under them: `charity-facts-found-2026-12-07.md` in the owner's side-session notes folder for this group of sessions. The first sheet was not on the Mac when the work was picked up, so the sources were read again and the sheet written again the same day. Their lasting home is the Charity facts form in the app, once card #8's migrations are run. When they are typed in there, the fact sheet can be deleted.

Sources used: each charity's website, the IRS documents those sites link to, the one Form 990-PF that is published, and ProPublica's copy of the IRS records. Nobody signed in to anything, and nothing was typed into the app.

## What was found

| Fact (card #8's field) | Family-assistance | Coaching | Research |
|---|---|---|---|
| Legal name | found | found in IRS records only | found |
| EIN | found | found in IRS records only; its site says "TBD"; confirmed by the owner | found |
| IRS class | private foundation, files a 990-PF; the box is ticked on the return | public charity | public charity, on its IRS letter |
| Exemption | ruled May 2026, from IRS records | ruled May 2026, from IRS records | IRS letter on its site, effective May 2026 |
| Mailing address for grants | found | IRS records only | IRS records and IRS letter |
| Checks payable to | found | missing | missing |
| ACH | "call for instructions" | missing | missing |
| Latest filing, revenue, share to the work | 2025, found | no filing yet | no filing yet |
| A link a sponsor can open | the 2025 990-PF | none | the IRS determination letter |
| Who a sponsor speaks to next | found on the site and in the filing | missing | missing |
| What we do, who we serve, where | found | found | found |
| Stories | six unnamed on the site, three of them about what the charity would do; unconfirmed | several on the site; the owner says they are real | none |
| People helped | missing | a site claim; the owner says it is real | missing |

All three share one mailing address.

## Check before a rep says them

All six were put to the owner on 2026-12-07, one question each, and answered.

1. **The coaching charity's EIN.** It was matched by name and the shared address in the IRS records, and the charity's own site shows "TBD". **Answered: the EIN in the IRS records is right.**
2. **The family-assistance charity files a Form 990-PF, not a Form 990.** It is a private foundation; the box is ticked on the return. **Answered: a rep says "We are a 501(c)(3) private foundation", and every "Form 990" for this charity becomes "Form 990-PF".** The owner also says its IRS letter calls it a private operating foundation. The IRS records agree, but the 2025 return answers No to "claiming status as a private operating foundation". That difference is the owner's and the preparer's to settle; donor-advised fund sponsors often treat the two kinds differently.
3. **The family-assistance charity's site links an EIN notice, not a determination letter.** The notice says on its face that an EIN does not grant tax-exempt status. **Answered: the app gives the 2025 Form 990-PF as the link now, and the owner posts the determination letter on the site later.**
4. **The coaching and research charities have filed nothing yet,** and the footer on every email said "verified against their IRS Form 990". **Answered: change the footer.** Done in pull request 76; see "Found along the way". Their filing year, revenue, share to the work and filing link stay empty in the form, so the two standard answers that use them will read "not filled in yet" for these two charities until each one's own copy is reworded.
5. **The coaching charity's site reads as unfinished.** Its donate page says "Test mode" and its impact page says the figures can be updated later. **Answered: the figures and the stories are real and may be used.** Which two stories go in the form is still to be said.
6. **What the family-assistance charity does.** **Answered: the return's sentence, in plain words:** it gives low-income families caring for someone with special needs the adaptive household goods, safety equipment and wellness products they need at home.

## Still the owner's to supply

Asked in the card's thread on 2026-12-07, not yet answered.

For all three:

- The tax-receipt answer: is the draft the form offers right for each?
- What each charity can promise on reporting back.

Family-assistance:

- Roughly how many people were helped in 2025.
- Whether the three stories on its Connect page are real and may be used. The three on its Donate page say what the charity would do, so they are not stories of help given.
- The name and title of the person a sponsor speaks to next. The site and the return give a name; the return gives two titles.

Coaching:

- Which two of the site's stories.
- Who checks are payable to and whether ACH is taken. Each must match Admin, the charity, Donation instructions.
- Who a sponsor speaks to next, and their title.

Research:

- Who checks are payable to, whether ACH is taken, and who a sponsor speaks to next, with a title.
- Where it serves, a story if there is one, and people helped. Its site has none of these.

How a rep signs is each rep's signature in Settings (card #8), once that migration is run.

## Found along the way

- **The email footer's claim. Changed.** Every email said the charity was "verified against their IRS Form 990". Two of the three have no filing, and the third files a 990-PF. Pull request 76, merged 2026-12-07 on the owner's word, makes it "verified against their latest IRS filing, or their books if they have not filed yet", in `supabase/functions/_shared/footer.ts` and its copy in `src/lib/emailTemplate.ts`. **Not deployed:** `send-email`, `send-receipt`, `send-payment-instructions` and `activity-digest` send the old line until each is deployed again from `main`, on the owner's word.
- **The standard wording. Changed.** The standard FAQ and email said "our most recent Form 990". Pull request 77, merged the same day, makes it "our most recent IRS filing", and the form's group "From the latest IRS filing". Pull request 68 (card #8) had already taken "public charity" out. A charity that already has the standard set keeps its wording, so the family-assistance charity's own copies are edited in the app to say "private foundation" and "Form 990-PF".
- **The two live FAQ answers that say "99%, per our most recent Form 990"** belong to the family-assistance charity. On the owner's answer to check 2 they should say "Form 990-PF", and the figure should be the share-to-the-work fact. Not edited yet: it needs the owner's sign-in.
- **The family-assistance filing names a second officer at a home address.** That person is not a contact for sponsors and should not be copied anywhere.
- **The phone in the header of the filing differs from the phone on the site.**
- **The research charity's legal name is one word on its IRS letter** and three on its site. The IRS spelling is the legal name.

## How to verify

When the facts are in the Charity facts form: open each charity in the top-bar switcher, open the FAQ on a sponsor's Contact page, and read the answers that name a fact. None should show "not filled in yet". Then open Email, pick "After a call", and read the legal name, EIN, address and link against the fact sheet. Do not press Send.

When this card's facts are in and checked, delete this card. Card #5 then goes on with the held FAQ entries and the email template.
