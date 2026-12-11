# Email delivery status

An email the app sends is logged as **Sent** the moment the mail service (Resend) takes it. What happens next, whether it was delivered, bounced, was delayed or was marked as spam, is told to the app by the mail service, through the function `email-webhook`. The sponsor's History shows it on the email's line.

Opens and clicks are not tracked.

## What only the account's owner can do (once)

The function is deployed and does nothing until these steps are done. Until then every email stays at "Sent", exactly as before.

1. Sign in to Resend and open **Webhooks**, then **Add webhook**.
2. For the address, give the project's functions address ending in `/functions/v1/email-webhook`. It is the same address the other functions have (Supabase dashboard, Edge Functions, `email-webhook`, "Endpoint URL").
3. Tick these events and no others: `email.delivered`, `email.bounced`, `email.complained`, `email.delivery_delayed`, `email.failed`. Leave `email.opened` and `email.clicked` unticked.
4. Save. Resend shows the webhook's **signing secret**, which starts with `whsec_`. Copy it.
5. In the Supabase dashboard, open **Edge Functions**, then **Secrets**, and add a secret named `RESEND_WEBHOOK_SECRET` with that value. Nothing needs deploying again.
6. Paste the secret nowhere else: not in the repo, a pull request, a note or a chat.

## To check it

1. From a sandbox charity, send an email from a sponsor's page to an address of your own.
2. Within a minute or so, reload the sponsor's page: the email's line in History says **Delivered**.
3. In Resend, the webhook's page lists each message it sent and the answer it got. `ok` means the status was written. `ok-unknown-email` means the email is not one of this app's sponsor emails (sign-in mail, a digest, another app's mail through the same account): that is expected and nothing is changed. `invalid-signature` means the secret in step 5 is not this webhook's.

## What the function can and cannot do

- It acts only on a message signed with the secret, no older than five minutes.
- It changes one thing: the `status` of the `email_log` row whose `resend_id` is the email the message names. It adds and deletes nothing.
- A status only moves forward (sent, delayed, delivered, then bounced or marked as spam), so a message that arrives twice or late changes nothing.
- Emails sent before this was switched on stay at "Sent": the mail service does not send their history.
- A receipt's email is followed too, from the first receipt sent after `send-receipt` was deployed with this change. Receipts sent before it carry no id to follow.

`node scripts/email-webhook-replay.mjs` tries all of this with made-up signed messages.

## To switch it off

Delete the webhook in Resend, or delete the secret in Supabase. Either one stops every change; statuses already written stay.
