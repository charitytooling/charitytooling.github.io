// Shared receipt issuance pipeline used by `send-receipt` and `stripe-webhook`.
//
// Given an authenticated Supabase client and the donation parameters, this:
//   1. Allocates a receipt number via the `allocate_receipt_number` RPC
//      (service-role callers bypass the membership check).
//   2. Inserts or updates the donations row.
//   3. Renders the PDF, uploads it to Supabase Storage, sends via Resend, and
//      stamps `receipt_storage_path` / `receipt_sent_at`.
//
// The function returns `{ donation_id, receipt_number }` on success. It
// refuses with `ReceiptRefused` before anything is written, and with
// `ReceiptNotSent` when the gift's row is written and the receipt then fails.
//
// `node scripts/receipt-replay.mjs` runs all of this against stand-ins.

import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.45.4';
import { dayOnClock, plainDate, plainMethod, renderReceiptPdf } from './pdf.ts';
import {
  assembleEmail,
  escapeHtml,
  renderDataBlock,
  type DataBlockConfig,
} from './payment_email.ts';

const BUCKET = 'receipts';

export interface IssueReceiptArgs {
  client: SupabaseClient;
  charity_id: string;
  customer_id: string;
  amount_cents: number;
  currency?: string;
  method: 'check' | 'cash' | 'card' | 'ach' | 'stock' | 'other';
  received_date: string;
  reference?: string;
  notes?: string;
  donation_id?: string;
  created_by?: string | null;
  stripe_payment_intent_id?: string;
}

export interface IssueReceiptResult {
  donation_id: string;
  receipt_number: string;
}

// A save that is turned away before anything is written: the word for why,
// and the status to answer with.
export class ReceiptRefused extends Error {
  status: number;
  constructor(word: string, status: number) {
    super(word);
    this.name = 'ReceiptRefused';
    this.status = status;
  }
}

// The gift's row is written, and its receipt was then not stored or not sent.
// It carries which gift, so the caller can say so and try the send again on
// that gift (as an edit) and not record a second one.
export class ReceiptNotSent extends Error {
  donation_id: string;
  receipt_number: string;
  constructor(reason: string, donationId: string, receiptNumber: string) {
    super(reason);
    this.name = 'ReceiptNotSent';
    this.donation_id = donationId;
    this.receipt_number = receiptNumber;
  }
}

// A column that was saved empty counts as not set.
const filled = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

// Two saves at the same moment can be handed the same receipt number: it is
// handed out in one request and the row is written in the next. The database
// lets only one of them keep it, and refuses the other with this.
const isNumberClash = (e: { code?: string; message?: string } | null): boolean =>
  e?.code === '23505' && (e.message ?? '').includes('donations_receipt_unique');

export async function issueReceipt(args: IssueReceiptArgs): Promise<IssueReceiptResult> {
  const supabase = args.client;

  const [charityRes, customerRes, primaryRes] = await Promise.all([
    supabase.from('charities').select('*').eq('id', args.charity_id).maybeSingle(),
    supabase.from('customers').select('*').eq('id', args.customer_id).maybeSingle(),
    supabase
      .from('customer_contacts')
      .select('first_name, last_name, email, phone')
      .eq('customer_id', args.customer_id)
      .eq('is_primary', true)
      .maybeSingle(),
  ]);
  if (charityRes.error) throw charityRes.error;
  if (customerRes.error) throw customerRes.error;
  if (primaryRes.error) throw primaryRes.error;
  if (!charityRes.data) throw new ReceiptRefused('charity-not-found', 404);
  // A sponsor of another charity is not this charity's to record a gift for,
  // even for a person who is a member of both.
  if (!customerRes.data || customerRes.data.charity_id !== args.charity_id) {
    throw new ReceiptRefused('customer-not-found', 404);
  }
  const charity = charityRes.data;
  const customer = customerRes.data;
  const primaryContact = primaryRes.data;
  const donorEmail = filled(primaryContact?.email);
  if (!donorEmail) throw new ReceiptRefused('customer-missing-primary-email', 400);

  let donationId = args.donation_id;
  let receiptNumber = '';
  for (let attempt = 1; ; attempt += 1) {
    const { data: allocated, error: rnErr } = await supabase.rpc('allocate_receipt_number', {
      c_id: args.charity_id,
    });
    if (rnErr) throw rnErr;
    receiptNumber = allocated as string;

    let writeErr: { code?: string; message?: string } | null = null;
    if (args.donation_id) {
      const patch: Record<string, unknown> = {
        amount_cents: args.amount_cents,
        currency: args.currency ?? 'usd',
        method: args.method,
        received_date: args.received_date,
        reference: args.reference ?? null,
        notes: args.notes ?? null,
        receipt_number: receiptNumber,
      };
      // An edit made in the app carries no payment id: the gift keeps the one
      // it has.
      if (args.stripe_payment_intent_id) patch.stripe_payment_intent_id = args.stripe_payment_intent_id;
      const { data, error } = await supabase
        .from('donations')
        .update(patch)
        .eq('id', args.donation_id)
        .eq('charity_id', args.charity_id)
        .eq('customer_id', args.customer_id)
        .select('id');
      writeErr = error;
      // No row changed: the gift is gone, or it is not this sponsor's in this
      // charity. Without this the receipt would still be made and sent.
      if (!error && (!data || data.length === 0)) throw new ReceiptRefused('donation-not-found', 404);
    } else {
      const { data, error } = await supabase
        .from('donations')
        .insert({
          charity_id: args.charity_id,
          customer_id: args.customer_id,
          amount_cents: args.amount_cents,
          currency: args.currency ?? 'usd',
          method: args.method,
          received_date: args.received_date,
          reference: args.reference ?? null,
          notes: args.notes ?? null,
          receipt_number: receiptNumber,
          stripe_payment_intent_id: args.stripe_payment_intent_id ?? null,
          created_by: args.created_by ?? null,
        })
        .select('id')
        .single();
      writeErr = error;
      if (!error) donationId = data.id;
    }
    if (!writeErr) break;
    if (attempt < 4 && isNumberClash(writeErr)) continue;
    throw writeErr;
  }

  // Pass the primary contact alongside the customer so the PDF can render
  // the donor's name + email without reading dropped columns off customers.
  const customerForPdf = {
    ...(customer as Record<string, unknown>),
    first_name: primaryContact?.first_name ?? null,
    last_name: primaryContact?.last_name ?? null,
    email: donorEmail,
    phone: primaryContact?.phone ?? null,
  };

  const path = `${args.charity_id}/${donationId}.pdf`;
  let sentSubject: string;
  try {
    const pdf = await renderReceiptPdf({
      charity: charity as Record<string, unknown>,
      customer: customerForPdf,
      donation: {
        receipt_number: receiptNumber,
        amount_cents: args.amount_cents,
        method: args.method,
        received_date: args.received_date,
        // Today, where the charity is: the receipt number's own clock.
        issued_date: dayOnClock(charity.default_tz),
        reference: args.reference,
      },
    });

    const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, pdf, {
      contentType: 'application/pdf',
      upsert: true,
    });
    if (upErr) throw upErr;

    sentSubject = await sendResendReceipt({
      fromName: filled(charity.resend_from_name) ?? (charity.name as string),
      fromEmail: filled(charity.resend_from_email) ?? Deno.env.get('RESEND_DEFAULT_FROM') ?? 'receipts@charitytooling.com',
      toEmail: donorEmail,
      charity,
      pdf,
      receiptNumber,
      amountCents: args.amount_cents,
      receivedDate: args.received_date,
      method: args.method,
      reference: args.reference ?? null,
      contactFirstName: primaryContact?.first_name ?? null,
      contactLastName: primaryContact?.last_name ?? null,
      customerDisplayName: (customer as { display_name?: string | null }).display_name ?? null,
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : ((err as { message?: string })?.message ?? String(err));
    throw new ReceiptNotSent(reason, donationId!, receiptNumber);
  }

  await supabase.from('email_log').insert({
    charity_id: args.charity_id,
    customer_id: args.customer_id,
    subject: sentSubject,
    to_email: donorEmail,
    status: 'sent',
    sent_by: args.created_by ?? null,
  });

  await supabase
    .from('donations')
    .update({
      receipt_storage_path: path,
      receipt_sent_at: new Date().toISOString(),
    })
    .eq('id', donationId);

  return { donation_id: donationId!, receipt_number: receiptNumber };
}

async function sendResendReceipt(args: {
  fromName: string;
  fromEmail: string;
  toEmail: string | null;
  charity: Record<string, unknown>;
  pdf: Uint8Array;
  receiptNumber: string;
  amountCents: number;
  receivedDate: string;
  method: string;
  reference: string | null;
  contactFirstName: string | null;
  contactLastName: string | null;
  customerDisplayName: string | null;
}): Promise<string> {
  if (!args.toEmail) throw new Error('customer-missing-email');
  const resendKey = Deno.env.get('RESEND_API_KEY');
  if (!resendKey) throw new Error('resend-not-configured');

  const charityName = args.charity.name as string;
  const formattedAmount = (args.amountCents / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
  });

  // Receipts are routed through the "cash" template slot in admin -- the
  // only template that contains receipt-aware variables. When cash columns
  // are null we fall back to the canonical inline string used for years.
  const subjectTemplate = (args.charity.cash_subject_template as string | null) ?? null;
  const bodyTemplate = (args.charity.cash_body_template_md as string | null) ?? null;
  const dataBlockConfig = (args.charity.cash_data_block as DataBlockConfig | null) ?? null;

  const dataBlockHtml = renderDataBlock({
    method: 'cash',
    charity: args.charity,
    config: dataBlockConfig,
    cashExtra: { receipt_number: args.receiptNumber, amount: formattedAmount },
  });

  const fallbackSubject = `Donation receipt #${args.receiptNumber} from ${charityName}`;
  // The charity's own words go into HTML here, so they are escaped: a name
  // with "&" or "<" in it reads as typed.
  const disclaimer = filled(args.charity.receipt_disclaimer);
  const fallbackBodyHtml = `
    <p>Thank you for your contribution to <strong>${escapeHtml(charityName)}</strong>.</p>
    <p>Your receipt #${args.receiptNumber} for ${formattedAmount} is attached.</p>
    <p>Date received: ${escapeHtml(plainDate(args.receivedDate))}<br/>Method: ${escapeHtml(plainMethod(args.method, args.reference))}</p>
    ${disclaimer ? `<p>${escapeHtml(disclaimer).replace(/\r?\n/g, '<br/>')}</p>` : ''}
  `;

  const { subject, html } = assembleEmail({
    subjectTemplate,
    bodyTemplateMd: bodyTemplate,
    fallbackSubject,
    fallbackBodyHtml,
    vars: {
      charity_name: charityName,
      ein: (args.charity.ein as string | null) ?? '',
      customer_display_name: args.customerDisplayName ?? '',
      contact_first_name: args.contactFirstName ?? '',
      contact_last_name: args.contactLastName ?? '',
      rep_message: '',
      data_block: dataBlockHtml,
      receipt_number: args.receiptNumber,
      amount: formattedAmount,
    },
  });

  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      from: `${args.fromName} <${args.fromEmail}>`,
      to: args.toEmail,
      subject,
      html,
      attachments: [
        {
          filename: `receipt-${args.receiptNumber}.pdf`,
          content: btoa(String.fromCharCode(...args.pdf)),
        },
      ],
    }),
  });
  if (!r.ok) {
    const payload = await r.text();
    throw new Error(`resend-failed: ${payload}`);
  }
  return subject;
}
