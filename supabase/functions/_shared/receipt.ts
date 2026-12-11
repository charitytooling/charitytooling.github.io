// Shared receipt issuance pipeline used by `send-receipt` and `stripe-webhook`.
//
// Given an authenticated Supabase client and the donation parameters, this:
//   1. Allocates a receipt number via the `allocate_receipt_number` RPC
//      (service-role callers bypass the membership check).
//   2. Inserts or updates the donations row.
//   3. Renders the PDF, uploads it to Supabase Storage, sends via Resend, and
//      stamps `receipt_storage_path` / `receipt_sent_at`.
//
// An edit gives the gift a new receipt number and sends a new receipt. When
// the donor was sent one before, the new PDF and its email say which one
// they replace (`replacesNote`).
//
// A gift also leaves a line in the sponsor's History (`logGift`): when it is
// first recorded, and each time a receipt for it goes. The line is a note of
// kind `other`, which nothing counts as contact with the sponsor.
//
// The function returns `{ donation_id, receipt_number }` on success. It
// refuses with `ReceiptRefused` before anything is written, and with
// `ReceiptNotSent` when the gift's row is written and its receipt did not go:
// the send failed, or the sponsor's primary person has no email address and
// the receipt waits for one.
//
// `previewReceipt` makes the same PDF and the same email from the same
// records, and writes nothing: no gift, no number, no file, no email. It is
// what the app shows before a receipt is sent.
//
// One receipt can be edited before it goes (`ReceiptEdits`): the donor's name
// and address as printed, who the email goes to, its subject, and a note
// above its message. The edits are kept on the gift, in
// `donations.receipt_overrides`, so a later edit or resend prints the same
// words. They never change the sponsor's own record.
//
// `node scripts/receipt-replay.mjs` runs all of this against stand-ins.

import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.45.4';
import { dayOnClock, donorAsPrinted, LOGO_MAX_BYTES, plainDate, plainMethod, renderReceiptPdf } from './pdf.ts';
import {
  assembleEmail,
  escapeHtml,
  renderDataBlock,
  type DataBlockConfig,
} from './payment_email.ts';

const BUCKET = 'receipts';
// Where a charity's logo for its receipts is kept, as
// "<charity_id>/<file name>" (`charities.receipt_logo_path`).
const LOGO_BUCKET = 'receipt-logos';
// How long a receipt waits for its logo before it goes without one.
const LOGO_WAIT_MS = 4000;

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
  // Edits for this one receipt, as the app sends them. Absent leaves the
  // gift's own kept edits as they are; anything else replaces them, and
  // nothing filled in clears them.
  overrides?: unknown;
}

// What can be changed on one receipt before it goes.
export interface ReceiptEdits {
  donor_name?: string;
  donor_address?: string;
  to_email?: string;
  email_subject?: string;
  email_note?: string;
}
const EDIT_LIMITS: Record<keyof ReceiptEdits, number> = {
  donor_name: 200,
  donor_address: 300,
  to_email: 254,
  email_subject: 200,
  email_note: 2000,
};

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

// The gift's row is written, and its receipt did not go. It carries which
// gift, so the caller can say so and try the send again on that gift (as an
// edit) and not record a second one.
//
// `why` says which of the two it was (the answer calls it `cause`; an Error
// already has a `cause` of its own, which is another thing): `send-failed`, the receipt was not
// stored or the mail service refused it; or `no-email`, the sponsor's primary
// person has no address, so no receipt was made and it waits for one.
export type ReceiptNotSentCause = 'send-failed' | 'no-email';
export class ReceiptNotSent extends Error {
  donation_id: string;
  receipt_number: string;
  why: ReceiptNotSentCause;
  constructor(reason: string, donationId: string, receiptNumber: string, why: ReceiptNotSentCause = 'send-failed') {
    super(reason);
    this.name = 'ReceiptNotSent';
    this.donation_id = donationId;
    this.receipt_number = receiptNumber;
    this.why = why;
  }
}

// What a gift with nowhere to send its receipt is answered with. In plain
// words, because a copy of the app from before this answer existed shows the
// reason as it comes.
export const NO_EMAIL_REASON =
  'The primary person on this sponsor has no email address, so the receipt waits. Add one, then send the receipt from the gift under Donations.';

// A column that was saved empty counts as not set.
const filled = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

// The charity's reply-to box under Settings, when it holds one address. What
// is typed there that is not an address is left out: the mail service refuses
// a send whose reply-to is not one, and a receipt is not held up by that box.
export function replyToAddress(v: unknown): string | null {
  const address = filled(v);
  return address && /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(address) ? address : null;
}

// The edits out of whatever was sent or kept: the boxes this code knows,
// each a filled string, cut to a sane length. Null when none is filled.
// An address that is not one is refused when it comes from the form, and
// dropped when it is read back off a gift, which is never held up by it.
export function cleanEdits(v: unknown, from: 'form' | 'gift' = 'form'): ReceiptEdits | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const out: ReceiptEdits = {};
  for (const key of Object.keys(EDIT_LIMITS) as (keyof ReceiptEdits)[]) {
    const value = filled((v as Record<string, unknown>)[key]);
    if (value) out[key] = value.slice(0, EDIT_LIMITS[key]);
  }
  if (out.to_email && !replyToAddress(out.to_email)) {
    if (from === 'form') throw new ReceiptRefused('receipt-edit-not-an-address', 400);
    delete out.to_email;
  }
  return Object.keys(out).length ? out : null;
}

// Two saves at the same moment can be handed the same receipt number: it is
// handed out in one request and the row is written in the next. The database
// lets only one of them keep it, and refuses the other with this.
const isNumberClash = (e: { code?: string; message?: string } | null): boolean =>
  e?.code === '23505' && (e.message ?? '').includes('donations_receipt_unique');

// What an edited receipt says of the one before it, from the gift's row as it
// was before the edit. Null when the donor was never sent a receipt for this
// gift: a first send that failed and is tried again replaces nothing.
//
// The number on the row is the one the donor holds unless the gift was edited
// after its last send, which is an edit whose own email failed. That number
// reached nobody, and the one that did is no longer on the row, so the
// sentence then names no number.
export function replacesNote(
  prior: { receipt_number?: string | null; receipt_sent_at?: string | null; edited_at?: string | null } | null,
): string | null {
  if (!prior?.receipt_sent_at) return null;
  const number = filled(prior.receipt_number);
  const editedSinceSent = !!prior.edited_at && Date.parse(prior.edited_at) > Date.parse(prior.receipt_sent_at);
  return number && !editedSinceSent
    ? `This replaces receipt #${number}.`
    : 'This replaces the receipt sent earlier for this gift.';
}

// "$30 by check", "$1,234.56 in cash", "$30" when the way is "other": a gift
// as a line of History says it.
const HOW: Record<string, string> = {
  check: 'by check',
  cash: 'in cash',
  card: 'by card',
  ach: 'by ACH / wire',
  stock: 'in stock',
};
export function giftWords(amountCents: number, method: string): string {
  const amount = (amountCents / 100)
    .toLocaleString('en-US', { style: 'currency', currency: 'USD' })
    .replace(/\.00$/, '');
  const how = HOW[method];
  return how ? `${amount} ${how}` : amount;
}

// One line in the sponsor's History, where an email sent from the app leaves
// its own (`email_note.ts`). It is a note of kind `other` with no person on
// it. That is on purpose: the database opens an approach, and the app stamps
// "last contacted" and "last spoke", only for a call, an email or a meeting,
// and a gift is none of those. "Never contacted" stays as it was.
//
// A gift is never held up by its History line: if the note is refused, the
// gift and its receipt stand.
async function logGift(
  client: SupabaseClient,
  gift: { charity_id: string; customer_id: string; created_by?: string | null },
  body: string,
): Promise<void> {
  try {
    const { error } = await client.from('notes').insert({
      charity_id: gift.charity_id,
      customer_id: gift.customer_id,
      kind: 'other',
      body,
      created_by: gift.created_by ?? null,
    });
    if (error) console.error('gift note: not written', error.message);
  } catch (err) {
    console.error('gift note: not written', err instanceof Error ? err.message : err);
  }
}

// Who a receipt is from and for: the charity, the sponsor, and the sponsor's
// primary person, whose address the receipt goes to.
interface Parties {
  charity: Record<string, unknown>;
  customer: Record<string, unknown>;
  primaryContact: { first_name: string | null; last_name: string | null; email: string | null; phone: string | null } | null;
  donorEmail: string | null;
}

async function readParties(
  supabase: SupabaseClient,
  args: { charity_id: string; customer_id: string },
): Promise<Parties> {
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
  const primaryContact = primaryRes.data;
  return {
    charity: charityRes.data as Record<string, unknown>,
    customer: customerRes.data as Record<string, unknown>,
    primaryContact,
    // No address is not a reason to turn the gift away: it is saved, and its
    // receipt waits.
    donorEmail: filled(primaryContact?.email),
  };
}

// An edit: the gift's row as it stands, read before it is given its new
// number. From it come what the new receipt says of the one the donor holds
// now, and the edits kept for this gift's receipts. A gift that is gone, or
// is not this sponsor's in this charity, is refused here, before a number is
// asked for. (The whole row is asked for, so a database that has no
// `receipt_overrides` column yet answers as before.)
async function readPrior(
  supabase: SupabaseClient,
  args: { donation_id?: string; charity_id: string; customer_id: string },
): Promise<{ replaces: string | null; kept: ReceiptEdits | null }> {
  if (!args.donation_id) return { replaces: null, kept: null };
  const { data: prior, error: priorErr } = await supabase
    .from('donations')
    .select('*')
    .eq('id', args.donation_id)
    .eq('charity_id', args.charity_id)
    .eq('customer_id', args.customer_id)
    .maybeSingle();
  if (priorErr) throw priorErr;
  if (!prior) throw new ReceiptRefused('donation-not-found', 404);
  return { replaces: replacesNote(prior), kept: cleanEdits(prior.receipt_overrides, 'gift') };
}

// The gift as the receipt's page and its email are made from it.
interface GiftOnPaper {
  receiptNumber: string;
  amount_cents: number;
  method: string;
  received_date: string;
  reference?: string;
  replaces: string | null;
  // The edits for this one receipt, when there are any.
  edits: ReceiptEdits | null;
}

// The charity's logo, as the bytes of its file, or null. A logo is never a
// reason for a receipt not to go: a charity with none, a database from
// before logos, a path that is not in the charity's own folder, a file that
// is gone, too large, refused or slow to come all end the same way, with the
// receipt the charity sent before it had a logo. Whether the file is a
// picture the page can carry is `readLogo`'s to say, in pdf.ts.
async function logoFor(supabase: SupabaseClient, charity: Record<string, unknown>): Promise<Uint8Array | null> {
  const path = filled(charity.receipt_logo_path);
  if (!path || !path.startsWith(`${String(charity.id)}/`)) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const waited = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), LOGO_WAIT_MS);
    });
    const got = await Promise.race([supabase.storage.from(LOGO_BUCKET).download(path), waited]);
    if (!got) {
      console.error('receipt logo: left out, the file took too long to come');
      return null;
    }
    if (got.error || !got.data) {
      console.error('receipt logo: left out,', got.error?.message ?? 'no file');
      return null;
    }
    if (got.data.size > LOGO_MAX_BYTES) {
      console.error('receipt logo: left out, the file is too large');
      return null;
    }
    return new Uint8Array(await got.data.arrayBuffer());
  } catch (err) {
    console.error('receipt logo: left out,', err instanceof Error ? err.message : err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// The receipt's PDF, from the records as they stand and this receipt's edits.
async function renderFor(supabase: SupabaseClient, parties: Parties, gift: GiftOnPaper): Promise<Uint8Array> {
  const { charity, customer, primaryContact, donorEmail } = parties;
  return renderReceiptPdf({
    charity,
    logo: await logoFor(supabase, charity),
    // The primary person goes alongside the sponsor, so the page can print
    // the donor's name and email without reading dropped columns off
    // customers.
    customer: {
      ...customer,
      first_name: primaryContact?.first_name ?? null,
      last_name: primaryContact?.last_name ?? null,
      email: donorEmail,
      phone: primaryContact?.phone ?? null,
    },
    donation: {
      receipt_number: gift.receiptNumber,
      amount_cents: gift.amount_cents,
      method: gift.method,
      received_date: gift.received_date,
      // Today, where the charity is: the receipt number's own clock.
      issued_date: dayOnClock(charity.default_tz as string | null),
      reference: gift.reference,
      replaces_note: gift.replaces,
    },
    donor: { name: gift.edits?.donor_name, address: gift.edits?.donor_address },
  });
}

// Who the receipt's email is from, and where a donor's reply goes.
function senderOf(charity: Record<string, unknown>): { fromName: string; fromEmail: string; replyTo: string | null } {
  return {
    fromName: filled(charity.resend_from_name) ?? (charity.name as string),
    fromEmail: filled(charity.resend_from_email) ?? Deno.env.get('RESEND_DEFAULT_FROM') ?? 'receipts@charitytooling.com',
    replyTo: replyToAddress(charity.receipt_reply_to_email),
  };
}

// The email's subject and body, from the same records and the same edits.
// An edited subject was written before the receipt had its number, around
// the words that stood for it; the number goes where they are. A note goes
// above the message, as a paragraph of its own.
function emailFor(parties: Parties, gift: GiftOnPaper): { subject: string; html: string } {
  const written = writtenEmailFor(parties, gift);
  const subject = gift.edits?.email_subject
    ? gift.edits.email_subject.replaceAll(NUMBER_WHEN_SENT, gift.receiptNumber)
    : written.subject;
  const note = gift.edits?.email_note;
  const html = note
    ? `<p style="margin:0 0 12px">${escapeHtml(note).replace(/\r?\n/g, '<br/>')}</p>\n${written.html}`
    : written.html;
  return { subject, html };
}

function writtenEmailFor(parties: Parties, gift: GiftOnPaper): { subject: string; html: string } {
  return composeReceiptEmail({
    charity: parties.charity,
    receiptNumber: gift.receiptNumber,
    amountCents: gift.amount_cents,
    receivedDate: gift.received_date,
    method: gift.method,
    reference: gift.reference ?? null,
    replacesNote: gift.replaces,
    contactFirstName: parties.primaryContact?.first_name ?? null,
    contactLastName: parties.primaryContact?.last_name ?? null,
    customerDisplayName: (parties.customer as { display_name?: string | null }).display_name ?? null,
  });
}

// A file's bytes as base64, a stretch at a time: spreading a long file into
// one call runs out of room for its arguments.
function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x2000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x2000));
  }
  return btoa(binary);
}

// What stands where the receipt's number will be, on a preview. The number is
// made from the minute the gift is saved, so there is none to show before.
export const NUMBER_WHEN_SENT = '(given when sent)';

// What a preview says when no receipt would be made.
export const NO_EMAIL_PREVIEW_REASON =
  'The primary person on this sponsor has no email address. The gift will be saved, and its receipt will wait until there is one.';

export interface PreviewReceiptArgs {
  client: SupabaseClient;
  charity_id: string;
  customer_id: string;
  amount_cents: number;
  method: IssueReceiptArgs['method'];
  received_date: string;
  reference?: string;
  donation_id?: string;
  // As on `IssueReceiptArgs`.
  overrides?: unknown;
}

export interface PreviewReceiptResult {
  // False when saving would record the gift and make no receipt: there is
  // nowhere to send one. `reason` then says so, and the rest is null.
  would_send: boolean;
  reason: string | null;
  // The PDF as it would be attached, but for its number.
  pdf_base64: string | null;
  email: { from: string; to: string; reply_to: string | null; subject: string; html: string } | null;
  // On an edit whose donor holds a receipt: the sentence naming it.
  replaces_note: string | null;
  // Whether a receipt can be edited here: the database has the column that
  // keeps the edits. The app shows its boxes only then.
  edits: boolean;
  // The edits this preview was made with.
  overrides: ReceiptEdits | null;
  // What each box holds before any edit: what the records alone would print.
  defaults: { donor_name: string; donor_address: string; to_email: string; email_subject: string };
}

// Whether the database can keep a receipt's edits: `donations` has the
// column. Asked once per preview, of a single row's one column.
async function canKeepEdits(supabase: SupabaseClient): Promise<boolean> {
  const { error } = await supabase.from('donations').select('receipt_overrides').limit(1);
  return !error;
}

// The receipt a save would send, made and handed back, with nothing written:
// no gift, no receipt number, no file in storage, no email, no line in
// History. It reads the same records `issueReceipt` does and refuses for the
// same reasons, so what it shows is what would go.
export async function previewReceipt(args: PreviewReceiptArgs): Promise<PreviewReceiptResult> {
  const parties = await readParties(args.client, args);
  const { replaces, kept } = await readPrior(args.client, args);
  const edits = args.overrides === undefined ? kept : cleanEdits(args.overrides);
  const gift: GiftOnPaper = {
    receiptNumber: NUMBER_WHEN_SENT,
    amount_cents: args.amount_cents,
    method: args.method,
    received_date: args.received_date,
    reference: args.reference,
    replaces,
    edits,
  };
  const onRecord = donorAsPrinted({
    ...parties.customer,
    first_name: parties.primaryContact?.first_name ?? null,
    last_name: parties.primaryContact?.last_name ?? null,
  });
  const about = {
    replaces_note: replaces,
    edits: await canKeepEdits(args.client),
    overrides: edits,
    defaults: {
      donor_name: onRecord.name,
      donor_address: onRecord.address,
      to_email: parties.donorEmail ?? '',
      email_subject: writtenEmailFor(parties, gift).subject,
    },
  };
  const toEmail = edits?.to_email ?? parties.donorEmail;
  if (!toEmail) {
    return { would_send: false, reason: NO_EMAIL_PREVIEW_REASON, pdf_base64: null, email: null, ...about };
  }
  const pdf = await renderFor(args.client, parties, gift);
  const sender = senderOf(parties.charity);
  return {
    would_send: true,
    reason: null,
    pdf_base64: toBase64(pdf),
    email: {
      from: `${sender.fromName} <${sender.fromEmail}>`,
      to: toEmail,
      reply_to: sender.replyTo,
      ...emailFor(parties, gift),
    },
    ...about,
  };
}

export async function issueReceipt(args: IssueReceiptArgs): Promise<IssueReceiptResult> {
  const supabase = args.client;
  const parties = await readParties(supabase, args);
  const { replaces, kept } = await readPrior(supabase, args);
  // Edits sent with this save replace the gift's kept ones; a save that
  // sends none (a card gift, a copy of the app from before edits) keeps them.
  const edits = args.overrides === undefined ? kept : cleanEdits(args.overrides);
  const donorEmail = edits?.to_email ?? parties.donorEmail;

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
      // Only a save that sent edits writes them: nothing filled in clears
      // what was kept.
      if (args.overrides !== undefined) patch.receipt_overrides = edits;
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
          // A new gift with no edits does not name the column at all, so a
          // database from before it still takes the gift.
          ...(edits ? { receipt_overrides: edits } : {}),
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

  // Nowhere to send a receipt: the gift is saved, and no receipt is made. The
  // row keeps no PDF and no "sent" stamp, so the app shows "receipt not sent".
  // The send, once there is an address, is an edit of this gift.
  // What the gift is called in History, and whether this save recorded it.
  // A later try at sending is an edit of the gift, and leaves a line only
  // when a receipt goes.
  const gift = giftWords(args.amount_cents, args.method);
  const firstSave = !args.donation_id;
  if (!donorEmail) {
    if (firstSave) await logGift(supabase, args, `Gift of ${gift}, receipt not sent.`);
    throw new ReceiptNotSent(NO_EMAIL_REASON, donationId!, receiptNumber, 'no-email');
  }

  const onPaper: GiftOnPaper = {
    receiptNumber,
    amount_cents: args.amount_cents,
    method: args.method,
    received_date: args.received_date,
    reference: args.reference,
    replaces,
    edits,
  };

  const path = `${args.charity_id}/${donationId}.pdf`;
  let sent: { subject: string; html: string; id: string | null };
  try {
    const pdf = await renderFor(supabase, parties, onPaper);

    const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, pdf, {
      contentType: 'application/pdf',
      upsert: true,
    });
    if (upErr) throw upErr;

    sent = await sendResendReceipt({
      ...senderOf(parties.charity),
      toEmail: donorEmail,
      pdf,
      receiptNumber,
      ...emailFor(parties, onPaper),
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : ((err as { message?: string })?.message ?? String(err));
    if (firstSave) await logGift(supabase, args, `Gift of ${gift}, receipt not sent.`);
    throw new ReceiptNotSent(reason, donationId!, receiptNumber);
  }

  await supabase.from('email_log').insert({
    charity_id: args.charity_id,
    customer_id: args.customer_id,
    subject: sent.subject,
    // The words as they went, and the mail service's name for the email, so
    // History can show the receipt's email and what became of it.
    body_html: sent.html,
    resend_id: sent.id,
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

  await logGift(
    supabase,
    args,
    firstSave
      ? `Gift of ${gift}, receipt #${receiptNumber} sent.`
      : `Receipt #${receiptNumber} sent for the gift of ${gift}.${replaces ? ` ${replaces}` : ''}`,
  );

  return { donation_id: donationId!, receipt_number: receiptNumber };
}

// The receipt email's subject and body. A preview and a send both come here.
function composeReceiptEmail(args: {
  charity: Record<string, unknown>;
  receiptNumber: string;
  amountCents: number;
  receivedDate: string;
  method: string;
  reference: string | null;
  replacesNote: string | null;
  contactFirstName: string | null;
  contactLastName: string | null;
  customerDisplayName: string | null;
}): { subject: string; html: string } {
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
    <p>Your receipt #${args.receiptNumber} for ${formattedAmount} is attached.${args.replacesNote ? ` ${escapeHtml(args.replacesNote)}` : ''}</p>
    <p>Date received: ${escapeHtml(plainDate(args.receivedDate))}<br/>Method: ${escapeHtml(plainMethod(args.method, args.reference))}</p>
    ${disclaimer ? `<p>${escapeHtml(disclaimer).replace(/\r?\n/g, '<br/>')}</p>` : ''}
  `;

  const { subject, html: assembled } = assembleEmail({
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
  // A charity that wrote its own receipt email has no place in it for this
  // sentence, so it goes first, as a paragraph of its own. The fallback body
  // above already carries it.
  const html =
    args.replacesNote && bodyTemplate?.trim()
      ? `<p style="margin:0 0 8px">${escapeHtml(args.replacesNote)}</p>\n${assembled}`
      : assembled;
  return { subject, html };
}

async function sendResendReceipt(args: {
  fromName: string;
  fromEmail: string;
  // Where a donor's reply goes; null leaves it to the sender's address.
  replyTo: string | null;
  toEmail: string | null;
  pdf: Uint8Array;
  receiptNumber: string;
  subject: string;
  html: string;
}): Promise<{ subject: string; html: string; id: string | null }> {
  if (!args.toEmail) throw new Error('customer-missing-email');
  const resendKey = Deno.env.get('RESEND_API_KEY');
  if (!resendKey) throw new Error('resend-not-configured');
  const { subject, html } = args;

  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      from: `${args.fromName} <${args.fromEmail}>`,
      to: args.toEmail,
      ...(args.replyTo ? { reply_to: args.replyTo } : {}),
      subject,
      html,
      attachments: [
        {
          filename: `receipt-${args.receiptNumber}.pdf`,
          content: toBase64(args.pdf),
        },
      ],
    }),
  });
  if (!r.ok) {
    const payload = await r.text();
    throw new Error(`resend-failed: ${payload}`);
  }
  // The receipt has gone. Its id is only for following what became of it, so
  // an answer that cannot be read is no failure.
  let id: string | null = null;
  try {
    const answer = await r.json();
    if (typeof answer?.id === 'string') id = answer.id;
  } catch {
    // No id: the receipt's line in History stays at "Sent".
  }
  return { subject, html, id };
}
