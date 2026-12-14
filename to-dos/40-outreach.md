---
name: "Duplicate sponsor outreach"
title: Duplicate sponsor outreach
number: 40
phase: 3
group: review
stage: Merged
status: Merged in PR #399. Native database concurrency check passed.
summary: >
  Two reps or devices sending the same message together should reach the sponsor once.
next: Review the one-minute rule, shared addresses and retry guidance with the owner.
size: M
blocker: none
---

# Duplicate sponsor outreach (#40)

Maya and Lee at Lake Fund both have Alex’s message open. If they send the same
email together, only one request should reach the mail service. The other rep
should check History. A changed follow-up can go through. The same protection
covers two devices texting Alex, even before the first text appears in History.

## One-minute offline demo

Run `node scripts/outreach-guard-check.mjs`. Both requests reach the claim
after their checks. Look for one simulated mail request, one log and one note,
then one text request and one outbound row. The losing request gets HTTP 409
with `duplicate-outreach`. After a simulated 15 seconds the same text is still
blocked, while a changed text goes through. After expiry two fresh attempts
at the original email again get one winner.

## What counts as the same message

- For **60 seconds from the successful database claim**, match the same charity,
  channel and resolved destination, across reps, devices, contacts and sponsor
  records. A blocked attempt never restarts the clock. Two records sharing an
  inbox or phone can therefore suppress an intentional exact repeat.
- For email, trim and lowercase the address. Match the exact subject and HTML
  before the fixed footer, plus the attached filenames and bytes in any order.
  Template IDs and link metadata do not count. Different signatures, formatting
  or newly generated donation links can make otherwise similar mail distinct.
- For SMS, match the normalized US number and trimmed words with line endings
  normalized to LF, before adding the first-text STOP instructions. Existing
  consent, STOP, ten-second spacing and daily limits still apply. This change
  does not serialize different messages or make the daily limit atomic.
- Validated Meet messages, receipts and other sending functions retain their
  existing paths. A stale meeting still fails validation.

## Refusals and interruptions

The [server helper](../supabase/functions/_shared/outreach_guard.ts) runs after
the caller and recipient checks. If the claim cannot be confirmed, the function
returns 503 with `outreach-check-unavailable` and stops before provider contact.
A failed SMS row insert or explicit provider rejection (400, 401, 403, 404,
413, 422 or 429) releases only that attempt for retry. A lost reply, failure
to release, other provider error or success keeps the claim until expiry.
A crash can delay a valid retry. After expiry even a slow or unconfirmed
request can be repeated. Check History and coordinate with the other rep.

Both composers explain a paused duplicate or an unavailable duplicate check
and keep the draft for History review. Try **Catch a duplicate** in the local
walkthrough. Its fictional sends use material IDs in place of attachment bytes.
The handler tests cover the actual fingerprint rules with simulated providers.

## Evidence and remaining checks

- 72 checks passed in the [handler test](../scripts/outreach-guard-check.mjs),
  including a late refusal after a replacement claim, switched charities,
  consent, STOP, attachments, interruptions and Meet validation. The handlers
  overlap, with simulated providers and client reads. PGlite runs the real
  claim SQL one call at a time.
- The [rollback fixture](../scripts/outreach-guard-check.sql) passed in an
  isolated in-memory rehearsal after applying the migration twice. It checks
  access, the 59/60-second boundary, cleanup and charity isolation.
  SMS, Google Meet, receipt, email webhook, draft and follow-up regressions
  and `npm run lint` also passed.
- After approval, apply the [migration](../supabase/migrations/20261214010000_outreach_guard.sql)
  before deploying [send-email](../supabase/functions/send-email/index.ts)
  and [phone-text](../supabase/functions/phone-text/index.ts). Only the service
  role uses the claims table. It holds a charity ID, SHA-256 fingerprint,
  attempt ID and timestamp. Each winning claim removes up to 32 expired rows.
  Idle systems can retain expired hashes until the next claim.
- Native concurrent database sessions, physical devices,
  provider behavior and owner acceptance remain open. No deployment or live
  sends were part of this review.

## December 13 follow-up

The PostgreSQL 16 job in [CI on PR #401](https://github.com/charitytooling/charitytooling.github.io/actions/runs/49220779156) passed the simultaneous claim test for an identical message. No provider delivery was attempted.
