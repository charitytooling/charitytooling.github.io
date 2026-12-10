---
name: "The first donation and receipt, end to end: record a gift, and read the receipt a donor would get"
number: 17
group: gated
status: found 2026-12-09 by a review of the live backend · asked for as a card 2026-12-10 by the owner · nothing run yet
summary: >
  Donations and receipts were built in the first phases and have never carried a real gift. The
  live database holds no donation, no charity has connected Stripe, and two emails have ever
  been logged. The home page is written for a donor holding a receipt from us. This card is the
  first walk: one made-up gift recorded in a sandbox charity, its receipt emailed to an address
  the owner holds, and the PDF read line by line.
next: A session reads the code path and renders a receipt on this Mac with made-up records. Then the owner signs in to charitytooling.com in the session's browser pane, names an address they hold, and says yes to one receipt email.
size: S
blocker: The owner's sign-in, an address the owner holds, and a yes to one real email. A session never types a password or a code.
---

# The first donation and receipt (#17)

## The ask

There is no ask in the owner's own words for this piece. A session reviewing the live backend on 2026-12-09 found that nothing had ever run. On 2026-12-10 the owner asked for cards for what was still open and said: "Write the cards and then open sessions to do them".

## What exists today

- **Recording a gift** is `src/routes/contact/DonationModal.tsx`, opened from a sponsor's Contact page. "Save & send receipt" writes a row in `donations`, gives it a receipt number, and emails the donor a PDF. Editing a gift gives it a new number and sends again.
- **The receipt** is made by `supabase/functions/send-receipt`, with `_shared/receipt.ts` and `_shared/pdf.ts`. The PDF is kept in storage, and `src/routes/contact/DonationsSection.tsx` opens it from the sponsor's page.
- **What the receipt prints comes from the charity's row:** its name, EIN and address, "Receipt signatory", "Receipt disclaimer", and the sender name and address. They are set under Settings on the charity's admin page.
- **Other ways to give** have their own emails: `send-payment-instructions` (check, ACH, wire) and `send-card-instructions`, with the card path going through `stripe-connect` and `stripe-webhook`.
- **Never run for real.** On 2026-12-10: no row in `donations`, none in `stripe_events`, no charity with a Stripe account, no device subscribed to push.

Known before starting, from `to-dos/README.md`:

- **Every charity sends from the default sender.** The first charity's own address was cleared on 2026-12-07 because its domain is not verified at the mail service. Typed back before that, every email from the charity fails, receipts included.
- **The first charity's "Receipt signatory" and "Receipt disclaimer" still hold test wording**, and its sender name is a first name. They are the owner's to set before a real receipt goes out.
- **When a send fails, the app says only "Edge Function returned a non-2xx status code".** The reason is in the function's answer.

## The plan

One walk, and a pull request only for what it finds.

1. **Read the path** from the modal to the PDF, and write down what each line of the receipt reads from.
2. **Render a receipt on this Mac**, with made-up records and nothing live: bundle `_shared/receipt.ts` and `_shared/pdf.ts` the way `scripts/phone-replay.mjs` runs the phone functions, and open the PDF. If that takes a script, it is `scripts/receipt-replay.mjs` and goes in a pull request.
3. **The live walk, in a sandbox charity** (card #12 has the two), with the owner signed in:
   - a made-up sponsor with one person whose email is an address the owner holds;
   - one gift by check, a small round amount, dated today, "Save & send receipt";
   - the email arrives, the PDF opens, and every line is read: charity name, EIN, address, donor, amount, date, receipt number, signatory, disclaimer. Check too whether it says anything about goods or services given in return: a quick search of `_shared/receipt.ts` found no such sentence apart from the charity's own disclaimer, and whether one is needed is a question for the owner;
   - the gift shows under Donations on the sponsor's page with its number, and its PDF opens from there;
   - edit the amount: a new number and a second email, and note which PDF the sponsor's page then opens;
   - a teammate in the same charity sees the gift; a member of another charity does not.
4. **Write down what is wrong** in this card, fix what is the code's, and list for the owner what is theirs: the receipt wording on each real charity.

Not in this walk, unless the owner says so:

- **A card gift through Stripe.** No charity has connected an account, and connecting one is the owner's. It is a second walk.
- **A real gift in a real charity.**

## How to verify

The walk is the verification. It passes when the PDF a donor would get reads right on every line, and the gift, its number and its PDF agree on the sponsor's page.

Gotchas:

- **A receipt email is a real email.** It goes only to an address the owner named in chat for this walk. The address never goes in this repo.
- **The made-up sponsor and its gift stay in the sandbox charity.** If they are deleted afterwards, it is through the app on the owner's word, as `to-dos/README.md` says.
- **Every session's browser pane shares one sign-in and one remembered charity.** Read the top bar right before any write.
- **A receipt number is made from the time**, as `YYMMDDHHMM`. Two gifts saved in the same minute for one charity is worth one look.
