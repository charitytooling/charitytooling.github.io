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
2. Press **Choose my mailbox** and pick your work account in Google. Before pressing
   **Use this mailbox**, check the Google address, charity and Charity Tooling account together.
   The address under **Reading for** shows what the app can read. Repeat for each charity.
   If you close the popup, press **Cancel** in Settings to start over. You have five minutes
   to finish. Cancelling before confirmation keeps the previous choice.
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
- Review checks a fresh signed Google response without requesting a Gmail token for the candidate.
  Confirmation repeats the proof, checks the Gmail profile and rechecks membership, reading
  preference and domain before updating the choice. A five-minute challenge belongs to one
  signed-in user and charity. The app stores
  the address, expiry and any pending challenge in a private table. No Google ID token is saved.
  A new attempt replaces only the pending challenge. Removing the choice also cancels the challenge.
- The owner chose **90 days** from successful verification. Opening Settings does not extend it.
  At the deadline the choice blocks live reads, including automatic fallback. Verify again or
  explicitly reset the choice. Existing stored deadlines remain unchanged until renewal.
  Removing a domain or deactivating a member stops access. Restoring eligibility before the
  deadline can restore access. Deleting the account or charity removes the row.
- Live sponsor and Calls views recheck status on focus and once a minute while open in the
  foreground. An already displayed view may persist until the next check after remote revocation.
  Leaving Settings discards an unconfirmed response. Cancellation on the server is best effort
  during navigation, with a five-minute server deadline. An already confirmed request may finish
  after navigation. Check Settings again if connectivity was lost.
- If the client ID is removed, new verification is unavailable and existing selections stop reading.
  Keep the table and the updated server in place. Rolling back to an older function would ignore
  choices and could automatically select a different mailbox.

## One-minute offline walkthrough

Run `PORT=49581 npm run preview:meetings` if the preview is stopped.
Start with [Renew Jordan’s mailbox](http://127.0.0.1:49581/preview?case=mailbox-expired).

1. In Birch Landing’s Details, find **My email with this sponsor** and open
   Google mailboxes in Settings. The expired Preview address stays visible.
2. Choose **Verify mailbox again**. The Elsewhere address should be refused.
   Retry with the Preview address. Check the charity and app account before
   confirming. The reading period starts again for 90 days.
3. Select **Return to sponsor**. The card should have focus and stay closed
   until you select **Look**. A reload or browser history navigation ends this
   shortcut. Changing account or charity prevents a mismatched return.
4. Open Alex’s introduction. Confirm the two messages are private. Choose
   **Save to this sponsor** and read the sharing warning. After confirmation,
   find two Gmail entries in History. **Take off** removes the shared copy.
   The private conversation stays readable. Use **Reset sample activity** in
   the [walkthrough](http://127.0.0.1:49581/walkthrough) to start fresh.

Then [switch between two charity mailboxes](http://127.0.0.1:49581/preview?case=mailbox-pair).
Use one preview tab. Both choices are seeded. In Settings → Your account, check
**Preview Charity** and `jordan@preview.example`. Switch in the top bar to **Westside Pantry**.
Check `jordan@elsewhere.example` and its expiry. Choose the Preview address to see the domain
refusal, then choose Elsewhere and review the three names. Cancel or confirm. Switch back and
check the original address. Opening another walkthrough case removes the extra membership
and restores the ordinary demo's choices and reading preference. This uses a local chooser.

Run `npm test` for the offline checks. The focused scripts are `google-proof-check.mjs`,
`sponsor-mail-replay.mjs`, `sponsor-mail-cache-check.mjs`, `mailbox-return-check.mjs` and `meeting-preview-check.mjs`
under `scripts/`. The replay uses signed synthetic proofs with the real handler and app callback.
It also covers two charities on one domain. No Workspace, sends or database are needed.

## Test Workspace acceptance checklist

For a future owner-authorized test only. Use an isolated project, the test origin and an
already approved read-only Workspace. Rehearse the migration separately before staging.
Use two fictional rep logins A and B, each with a separate Google identity. Give A two charity
memberships, B a different membership set, and a teammate access to just the first charity.
Prepare distinct synthetic sponsor conversations, one colleague-only reply, one attachment
and an unfiled example. Record pass or fail by role and case only.

- [ ] In separate profiles, record each login's charity menu and existing saved History.
  With A signed in through Google, verify B's Workspace address for the first charity.
  Confirm the review names A, the first charity and B's mailbox. Check that both logins,
  their memberships, existing authors, configured sender and Calendar still match the baseline.
- [ ] Try desktop and phone popups. Close, cancel, retry with the wrong domain, leave the
  chooser open past five minutes, and switch charity or sign out before Google returns.
  No late response should change either choice. Check a non-Google app session cannot verify or read.
- [ ] Choose another mailbox in charity two. Check Settings, the active desktop menu, sponsor
  and Calls views in both directions. Repeat with both charities allowing the same domain.
  Check for old subjects, open messages and search text across switches and logout into B.
- [ ] The owner checks the seeded Gmail thread order, attribution, excluded internal reply
  and attachment names. Verify the teammate sees only explicitly saved History in charity one.
  Check saving, filing, setting aside and removing only disposable test copies per
  [#21](../to-dos/gmail-punchlist.md). Keep real-mail checks with the owner.
- [ ] Turn reading off and on. Confirm both charities stop showing live mail while off,
  other accounts are unaffected, and saved History stays. Cancel a reset, then confirm it.
  Only that charity may return to a matching Google sign-in address.
- [ ] Using test fixtures, check a disabled membership, removed domain, unavailable Workspace
  and expired verification. New live reads must stop without fallback. Check the open view
  after focus or the next refresh. Renew and check the new 90-day deadline.

**Owner decision still open** — how long to retain expired addresses and whether ending
membership should require fresh verification after reinstatement. Currently the address
remains until replacement, reset or account/charity deletion. Any future purge needs to
preserve the block on automatic fallback. Sending Gmail, following threads and downloading
attachments remain deferred on #21.
