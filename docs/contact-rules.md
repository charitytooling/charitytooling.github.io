# How sponsor contact dates work

Cards #20, #22 and #23 share the same History rules. A rep can see an answer even when the Ledger has no contact date. For example, an incoming text can be the first exchange with a sponsor.

**Last tried** and **Last answered** use the newest matching History entry across the team, before filters. **Last contacted** reads the saved Ledger date on the customer. It records work logged by the team and does not establish that anyone answered.

| Event | Tried | Answered | Updates Ledger date |
| --- | --- | --- | --- |
| Outbound call answered | Yes | Yes | Yes |
| Outbound call busy, unanswered or canceled | Yes | No | Yes |
| Outbound call failed to connect | Yes | No | No |
| Rep missed their own ring | No | No | No |
| Inbound call answered | No | Yes | Yes |
| Inbound missed call or voicemail | No | No | No |
| Rep logs a call or email | Yes | No | Yes |
| Rep logs a meeting | Yes | Yes | Yes |
| Research, other notes or scheduled follow-ups | No | No | No |
| Email sent by the team, including payment instructions | Yes | No | Yes |
| Receipt email in the send log | Yes | No | No |
| Sent mail saved from Gmail | Yes | No | No |
| Mail from a sponsor saved from Gmail | No | Yes | No |
| Outgoing text, including an undelivered attempt | Yes | No | No |
| Text refused or failed before sending | No | No | No |
| Incoming text, including STOP | No | Yes | No |

Calls require a linked sponsor and rep to write a contact note and update the Ledger. A later email bounce does not undo the send. Saving a Gmail conversation does not change the Ledger date. The owner’s decision on texts is in [the texts punch list](../to-dos/texts-punch-list.md).

## Follow-up actions

History and Activity decide which actions to offer from the newest entries per sponsor before filtering by rep or outcome. An answer since an unanswered call suppresses the older call prompt. A STOP is a reply, so it appears under Answered. It offers no Reply and does not appear under failed deliveries. An archived sponsor offers no outreach actions.

A callback or text reply needs the original incoming number and a matching number on file. A link naming a person must still point to a person with an email address on that sponsor. A link explicitly asking for the primary contact uses the current primary address.

## Matching email in History and Activity

A delivery belongs to its send log row. Repeated copies with the same provider message ID, sponsor, sender, address and subject show once, with the original time and the strongest reported outcome. Without a provider ID, only the same log row repeats. A retry with a new ID is another attempt. A failed or bounced send stays under delivery problems and never counts as an answer.

A note has no message ID. To fold it into a send, the sponsor and rep must match, the first line must be exactly `Email sent: <subject>`, and the note must be recorded from zero to 120 seconds after the send. Each must be the other's only candidate among the rows read. The note's person must also agree with the unique address match. Meeting and materials details stay visible. An edited first line, competing matches and payment instructions stay separate as **Email note** entries. Payment notes omit the subject, and a receipt can use a custom subject. Counts include separate notes, so use the delivery status on the send itself to check what arrived.

**Write again** requires exactly one current contact on that sponsor matching the logged address after trimming spaces and ignoring case. This applies to receipts too. A missing or conflicting person on a candidate note, a shared address or an unmatched receipt address gives no shortcut. Activity links to that contact by ID. An explicit primary link elsewhere still means the current primary contact. A newer email note, a failed delivery, a bounce or a complaint blocks older email actions across the team. When two entries tie for newest in a channel, neither offers a shortcut.

## Where to check changes

- [History and Activity rules](../src/lib/timeline.ts), [texts](../src/routes/contact/timeline/textSource.tsx) and [Gmail](../src/routes/contact/timeline/gmailSource.tsx)
- [Contact note kinds](../src/lib/relationships.ts) and [saving a note](../src/state/notes.ts)
- [Call completion](../supabase/functions/phone-webhook/index.ts), [email](../supabase/functions/send-email/index.ts), [payment instructions](../supabase/functions/send-payment-instructions/index.ts) and [card instructions](../supabase/functions/send-card-instructions/index.ts)

Run `node scripts/email-webhook-replay.mjs` for duplicate and out-of-order provider events. Run `node scripts/timeline-check.mjs` for offline History, Activity, contact-note and sponsor page checks. These use invented rows and rendered markup. They do not send messages or test live webhook writes.
