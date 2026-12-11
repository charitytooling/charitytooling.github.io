// send-receipt
//
// Body: {
//   donation_id?: string,                  // edit-resend path
//   charity_id: string,
//   customer_id: string,
//   amount_cents: number,
//   method: 'check'|'cash'|'card'|'ach'|'stock'|'other',
//   received_date: string,                 // YYYY-MM-DD
//   reference?: string,
//   notes?: string,
//   overrides?: { donor_name?, donor_address?, to_email?, email_subject?, email_note? } | null,
//                                          // edits for this one receipt; see `ReceiptEdits`
// }
//
// Or, to see the receipt a save would send without saving or sending:
//   { preview: { ...the same fields, but for `notes` } }
// It answers `{ ok, preview: true, would_send, reason, pdf_base64, email,
// replaces_note, edits, overrides, defaults }` and writes nothing. The fields sit inside `preview` so
// that a copy of this function from before previews existed finds none of the
// fields it needs and refuses with `missing-fields`, and does not take the
// request for a save.
//
// Auth: caller must be a member of `charity_id`.
//
// Answers, besides `{ ok, donation_id, receipt_number }`:
//   400 / 404  { error }   refused before anything was written: `missing-fields`,
//                          `customer-not-found`, `donation-not-found`,
//                          `charity-not-found`, `receipt-edit-not-an-address`
//   502        { error: 'receipt-not-sent', cause: 'send-failed', reason, donation_id, receipt_number }
//                          the gift is saved and its receipt was not stored or
//                          not sent. Send again with that `donation_id`, or the
//                          gift is recorded twice.
//   409        { error: 'receipt-not-sent', cause: 'no-email', reason, donation_id, receipt_number }
//                          the gift is saved and no receipt was made: the
//                          sponsor's primary person has no email address. Send
//                          with that `donation_id` once there is one.
//   500        { error }   anything else, in the database's or the runtime's words

import webpush from 'npm:web-push@3.6.7';
import { handleOptions, json, refusal } from '../_shared/cors.ts';
import { requireCharityMember, serviceClient, userClient } from '../_shared/supabase.ts';
import { issueReceipt, previewReceipt, ReceiptNotSent, ReceiptRefused } from '../_shared/receipt.ts';

const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY');
const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY');
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:noreply@charitytooling.com';
if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);
}

interface Body {
  donation_id?: string;
  charity_id: string;
  customer_id: string;
  amount_cents: number;
  method: 'check' | 'cash' | 'card' | 'ach' | 'stock' | 'other';
  received_date: string;
  reference?: string;
  notes?: string;
  overrides?: unknown;
}

Deno.serve(async (req) => {
  const pre = handleOptions(req);
  if (pre) return pre;
  const origin = req.headers.get('origin');
  if (req.method !== 'POST') {
    return json({ error: 'method-not-allowed' }, { status: 405 }, origin);
  }

  try {
    const asked = (await req.json()) as Partial<Body> & { preview?: Partial<Body> | null };

    // A preview: the same checks and the same receipt, and nothing written.
    if (asked.preview && typeof asked.preview === 'object') {
      const p = asked.preview;
      if (!p.charity_id || !p.customer_id || !p.amount_cents || !p.method || !p.received_date) {
        return json({ error: 'missing-fields' }, { status: 400 }, origin);
      }
      const reader = userClient(req);
      await requireCharityMember(reader, p.charity_id);
      const preview = await previewReceipt({
        client: reader,
        charity_id: p.charity_id,
        customer_id: p.customer_id,
        amount_cents: p.amount_cents,
        method: p.method,
        received_date: p.received_date,
        reference: p.reference,
        donation_id: p.donation_id,
        ...('overrides' in p ? { overrides: p.overrides ?? null } : {}),
      });
      return json({ ok: true, preview: true, ...preview }, {}, origin);
    }

    const body = asked as Partial<Body>;
    if (!body.charity_id || !body.customer_id || !body.amount_cents || !body.method || !body.received_date) {
      return json({ error: 'missing-fields' }, { status: 400 }, origin);
    }

    const supabase = userClient(req);
    const caller = await requireCharityMember(supabase, body.charity_id);

    const result = await issueReceipt({
      client: supabase,
      charity_id: body.charity_id,
      customer_id: body.customer_id,
      amount_cents: body.amount_cents,
      method: body.method,
      received_date: body.received_date,
      reference: body.reference,
      notes: body.notes,
      donation_id: body.donation_id,
      created_by: caller.id,
      ...('overrides' in body ? { overrides: body.overrides ?? null } : {}),
    });

    // Fan out instant push to teammates with `new_donation` enabled.
    if (!body.donation_id) {
      await dispatchTeammateDonationPush({
        charityId: body.charity_id,
        excludeUserId: caller.id,
        title: `New donation: ${(body.amount_cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })}`,
        msg: `Recorded by a teammate.`,
      });
    }

    return json({ ok: true, ...result }, {}, origin);
  } catch (err) {
    if (err instanceof Response) return refusal(err, origin);
    if (err instanceof ReceiptRefused) return json({ error: err.message }, { status: err.status }, origin);
    if (err instanceof ReceiptNotSent) {
      return json(
        { error: 'receipt-not-sent', cause: err.why, reason: err.message, donation_id: err.donation_id, receipt_number: err.receipt_number },
        { status: err.why === 'no-email' ? 409 : 502 },
        origin,
      );
    }
    // A refusal from the database is a plain object, not an Error: read its
    // words, or the answer is "[object Object]".
    const message = err instanceof Error ? err.message : ((err as { message?: string } | null)?.message ?? String(err));
    return json({ error: message }, { status: 500 }, origin);
  }
});

async function dispatchTeammateDonationPush(args: {
  charityId: string;
  excludeUserId: string;
  title: string;
  msg: string;
}) {
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return;
  const svc = serviceClient();
  const { data: members } = await svc
    .from('charity_members')
    .select('user_id')
    .eq('charity_id', args.charityId);
  const userIds = (members ?? []).map((m) => m.user_id).filter((id) => id !== args.excludeUserId);
  if (userIds.length === 0) return;
  const { data: prefs } = await svc
    .from('notification_preferences')
    .select('user_id, new_donation')
    .in('user_id', userIds);
  const eligible = (prefs ?? []).filter((p) => p.new_donation).map((p) => p.user_id);
  if (eligible.length === 0) return;
  const { data: subs } = await svc.from('push_subscriptions').select('*').in('user_id', eligible);
  const payload = JSON.stringify({ title: args.title, body: args.msg, url: '/#/ledger' });
  const expired: string[] = [];
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
        );
      } catch (err) {
        const e = err as { statusCode?: number };
        if (e.statusCode === 404 || e.statusCode === 410) expired.push(s.endpoint);
      }
    }),
  );
  if (expired.length) await svc.from('push_subscriptions').delete().in('endpoint', expired);
}
