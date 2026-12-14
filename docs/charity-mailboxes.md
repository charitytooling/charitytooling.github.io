# One mailbox per charity

For a rep who already has two Charity Tooling accounts, **keep both accounts**.
The legacy Google connection adds another way into the current account. An address
that already signs in to a different account cannot be added that way. Until the
new choice is released, use a separate browser profile, sign in with Google as the
work address and check the charity menu. If the charity is missing, ask its admin to
check membership. Do not remove an account or change a charity's mail domains to resolve a sign-in conflict.

## After release

1. Sign in to the account that has the right charity memberships, using Google.
   Select a charity, then Settings → Your account → Google mailboxes.
2. Choose **Choose my mailbox**. Verify the Workspace account for this charity in Google's chooser.
   Check the address shown under the charity name. Repeat in your other charities.
3. Open a sponsor with a known email address. Check **My email with this sponsor**.
   Live mail is private. Saving a conversation makes it part of that charity's shared History.
4. **Use automatic selection** removes just this choice. A matching Google sign-in address may then be used.
   **Read my Google Mail with sponsors** controls reading across all charities on this account.
   Turning it off preserves choices and saved history. Other accounts have their own settings.

This feature changes sponsor Gmail reads only. It leaves app access, memberships, existing sign-ins,
outbound sender configuration, calendar ownership and historical authorship alone. It does not
combine records. Account consolidation stays on [card 19](../to-dos/join-two-accounts.md).

## Deployment review

- Apply `20261214001500_charity_mailboxes.sql` on a test project first, then deploy
  `sponsor-mail` and the web app together. Configure a dedicated Google **web** client for the
  intended origins, with the test origin separate from production. Set `SPONSOR_MAIL_CLIENT_ID`
  on the function to that public client ID. The app needs no new Google client secret.
  Follow [Google's web setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)
  and [ID verification guidance](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token).
- Keep the existing approved Workspace Gmail setup. The new path requires an explicit domain
  on the selected charity. A global fallback alone is insufficient. Check real popup behavior,
  any origin restrictions and Workspace approval with a volunteer test account before rollout.
- The server verifies a fresh signed Google response and checks the Gmail profile before committing
  the choice. A five-minute challenge belongs to one signed-in user and charity. The app stores
  the address, expiry and any pending challenge in a private table. No Google ID token is saved.
  A new attempt replaces only the pending challenge. Removing the choice also cancels the challenge.
- Verification expires after 30 days, a provisional product choice. Expiry stops new reads.
  The address stays visible in Settings until replaced or reset. Deleting the account or charity
  removes the row. Review the renewal period and address retention before launch.
- If the client ID is removed, new verification is unavailable and existing selections stop reading.
  Keep the table and the updated server in place. Rolling back to an older function would ignore
  choices and could automatically select a different mailbox.

## Verification

Run `node scripts/google-proof-check.mjs`, `node scripts/sponsor-mail-replay.mjs` and
`npm run test:db`. In the [walkthrough](meeting-preview.md), try Jordan's other domain,
then the correct one. Confirm the mailbox shown, select automatic selection and cancel, then confirm.
The preview uses a local chooser. No real mail or Google popup is involved.
Check two charities sharing a domain, revocation, switching while Google is open and both account
memberships in a test project. Never publish real addresses, conversation content or sign-in data.
