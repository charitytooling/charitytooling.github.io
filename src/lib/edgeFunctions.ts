import { supabase } from './supabase';
import type { MailDomains, MailList, MailOpened, VerifiedInbox } from './sponsorMail';
import type { AsideList, UnfiledList } from './unfiledMail';

export type MeetingMessage = {
  meeting_id: string;
  meeting_minutes: number;
  meeting_start: string;
  meeting_recipient: string;
};

async function invoke<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(name, { body });
  if (error) throw error;
  return data as T;
}

// What a function said when it refused: the `error` word in its answer, and
// the rest of the answer. Null when the failure carried no answer to read.
export async function functionRefusal(err: unknown): Promise<{ error: string; [k: string]: unknown } | null> {
  const context = (err as { context?: unknown } | null)?.context;
  if (!context || typeof (context as Response).json !== 'function') return null;
  try {
    const body = await (context as Response).clone().json();
    return body && typeof body.error === 'string' ? body : null;
  } catch {
    return null;
  }
}

// What the mail service itself said when it would not send, from a
// function's `resend-failed` answer, whose `detail` is the mail service's own
// answer. Null when it said nothing that can be read.
export function mailServiceSaid(refusal: { [k: string]: unknown } | null): string | null {
  const detail = refusal?.detail;
  if (typeof detail === 'string') return detail.trim() || null;
  if (detail && typeof detail === 'object') {
    const message = (detail as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) return message.trim();
  }
  return null;
}

// What can be changed on one receipt before it goes. The function keeps them
// on the gift; they never change the sponsor's own record.
export type ReceiptEdits = {
  donor_name?: string;
  donor_address?: string;
  to_email?: string;
  email_subject?: string;
  email_note?: string;
};

// The receipt a save would send, as `send-receipt` shows it without saving.
export type ReceiptPreview = {
  ok: true;
  preview: true;
  // False when saving would record the gift and make no receipt: there is
  // nowhere to send one. `reason` says so, and the PDF and the email are null.
  would_send: boolean;
  reason: string | null;
  pdf_base64: string | null;
  email: { from: string; to: string; reply_to: string | null; subject: string; html: string } | null;
  replaces_note: string | null;
  // The three below are absent from a function older than receipt edits.
  // Whether this receipt can be edited: the database can keep the edits.
  edits?: boolean;
  // The edits this preview was made with.
  overrides?: ReceiptEdits | null;
  // What each box holds before any edit.
  defaults?: { donor_name: string; donor_address: string; to_email: string; email_subject: string };
};

export type JoinCheck =
  | { ok: true; charity_name: string; role: 'admin' | 'rep'; kind: 'invite' | 'join'; email_bound: boolean }
  | { ok: false; reason: string };
export type JoinResult =
  | { ok: true; existing: boolean; charity_name: string; role: 'admin' | 'rep' }
  | { ok: false; reason: string };

// A device waiting to be signed in as a test account, and the accounts it can
// be signed in as. `ready` is false for an account the server would refuse.
export type TestSignInWaiting = { id: string; label: string; device: string | null; created_at: string; expires_at: string };
export type TestSignInAccount = { id: string; email: string | null; name: string | null; charities: string[]; ready: boolean };

export const edgeFunctions = {
  inviteUser(args: { email: string; charity_id: string; role: 'admin' | 'rep' }) {
    // `added` is true when the address already signs in: the account is in
    // the charity at once and nothing is emailed. Otherwise `emailed` says
    // whether an invite went out, and `user` is the account it went to. An
    // older copy of the function sends neither flag; there, `user` is null
    // when it added the account at once.
    return invoke<
      { ok: true; code: string | null; user?: { id: string } | null; added?: boolean; emailed?: boolean } | { error: string }
    >('invite-user', args);
  },
  checkCode(args: { code: string }) {
    return invoke<JoinCheck>('join-with-code', { action: 'check', code: args.code });
  },
  joinWithCode(args: { code: string; email: string }) {
    return invoke<JoinResult>('join-with-code', { action: 'join', code: args.code, email: args.email });
  },
  // Sign-in requests. Both are best effort and safe to repeat: the function
  // records each email on the request row and never sends one twice.
  accessNotifyNew() {
    return invoke<{ ok: boolean; sent: boolean; reason?: string }>('access-requests', { action: 'notify-new' });
  },
  accessNotifyApproved(args: { request_id: string }) {
    return invoke<{ ok: boolean; sent: boolean; reason?: string }>('access-requests', {
      action: 'notify-approved',
      request_id: args.request_id,
    });
  },
  // Test sign-in (to-do card #12). A device asks and collects; a super admin
  // lists, approves and dismisses. No password, code or link is typed.
  testSignInAsk(args: { secret_hash: string; installed: boolean }) {
    return invoke<{ ok: true; id: string; label: string; expires_at: string } | { ok: false; reason: string }>('test-sign-in', {
      action: 'ask',
      ...args,
    });
  },
  testSignInCollect(args: { id: string; secret: string }) {
    return invoke<{ ok: true; status: 'waiting' | 'gone' } | { ok: true; status: 'approved'; token_hash: string }>(
      'test-sign-in',
      { action: 'collect', ...args },
    );
  },
  testSignInList() {
    return invoke<{ ok: true; waiting: TestSignInWaiting[]; accounts: TestSignInAccount[] }>('test-sign-in', { action: 'list' });
  },
  testSignInApprove(args: { id: string; user_id: string }) {
    return invoke<{ ok: true } | { ok: false; reason: string }>('test-sign-in', { action: 'approve', ...args });
  },
  testSignInDismiss(args: { id: string }) {
    return invoke<{ ok: true }>('test-sign-in', { action: 'dismiss', ...args });
  },
  adminReset(args: { user_id: string; charity_id?: string; method: 'magic_link' | 'temp_password' | 'suspend' | 'unsuspend' }) {
    return invoke<{ ok: true; link?: string | null; expires_minutes?: number; password?: string } | { error: string }>('admin-reset', args);
  },
  // A legacy service requires subject, so it cannot send a reply as a new email.
  sendEmail(args: Partial<MeetingMessage> & (
    | { subject: string; reply_to_message_id?: never; reply_subject?: never }
    | { subject?: never; reply_to_message_id: string; reply_subject: string; contact_id: string }
  ) & {
    customer_id: string;
    charity_id: string;
    body_html: string;
    template_id?: string;
    contact_id?: string;
    // Library materials added to this message. Files are attached; links are
    // already in the body and are only named in the History note.
    material_ids?: string[];
  }) {
    // `attached` is how many files went with it. A function from before the
    // materials library does not answer it.
    return invoke<{ ok: true; resend_id: string | null; attached?: number }>('send-email', args);
  },
  // Whether a link opens for a reader who is not signed in.
  checkLink(args: { charity_id: string; url: string }) {
    return invoke<{ ok: true; access: 'open' | 'sign_in' | null }>('check-link', args);
  },
  // A text from the charity's number to a sponsor (card #7, step 5).
  // `agreed` is the rep's tick that this person agreed to be texted, needed
  // the first time a number is texted.
  textSend(args: Partial<MeetingMessage> & { charity_id: string; customer_id: string; contact_id?: string; body: string; agreed?: boolean }) {
    return invoke<{ ok: true; text_id: string; status: string }>('phone-text', { action: 'send', ...args });
  },
  // Calls from the app (card #7). `phoneStart` rings the rep's own proved
  // phone; when they press 1 the line dials the sponsor.
  phoneStart(args: { charity_id: string; customer_id: string; contact_id?: string }) {
    return invoke<{ ok: true; call_id: string }>('phone-call', { action: 'start', ...args });
  },
  // The rep's own phone is not ringing: stop the call now. `stopped` is false
  // when there was nothing left to stop.
  phoneNotRinging(args: { call_id: string }) {
    return invoke<{ ok: true; stopped: boolean }>('phone-call', { action: 'not-ringing', ...args });
  },
  // Saves the phone a rep answers on and calls it to read out a code.
  phoneVerifyStart(args: { charity_id: string; phone: string }) {
    return invoke<{ ok: true; phone_number: string; minutes: number }>('phone-call', {
      action: 'verify-start',
      ...args,
    });
  },
  phoneVerifyCheck(args: { code: string }) {
    return invoke<{ ok: true }>('phone-call', { action: 'verify-check', ...args });
  },
  phoneForget() {
    return invoke<{ ok: true }>('phone-call', { action: 'forget-phone' });
  },
  // Talk here (card #7): the rep talks through the browser and no phone rings
  // on their side. `token` is what Twilio's Voice SDK connects with; it lasts
  // an hour and is never stored.
  phoneTalkStart(args: { charity_id: string; customer_id: string; contact_id?: string }) {
    return invoke<{ ok: true; call_id: string; token: string }>('phone-call', { action: 'talk-start', ...args });
  },
  phoneTalkToken(args: { call_id: string }) {
    return invoke<{ ok: true; token: string }>('phone-call', { action: 'talk-token', ...args });
  },
  // The browser never got through: close the call's row so the next can start.
  phoneTalkEnd(args: { call_id: string; reason: string }) {
    return invoke<{ ok: true; closed: boolean }>('phone-call', { action: 'talk-end', ...args });
  },
  sendReceipt(args: {
    donation_id?: string;
    charity_id: string;
    customer_id: string;
    amount_cents: number;
    method: 'check' | 'cash' | 'card' | 'ach' | 'stock' | 'other';
    received_date: string;
    reference?: string;
    notes?: string;
    // Sent only after a preview said the receipt can be edited. Left out, the
    // gift keeps whatever edits it has.
    overrides?: ReceiptEdits;
  }) {
    return invoke<{ ok: true; donation_id: string; receipt_number: string }>('send-receipt', args);
  },
  // The fields go inside `preview`, never beside it: a copy of the function
  // from before previews then finds none of the fields it needs and refuses
  // with `missing-fields`, and cannot take this for a save.
  previewReceipt(args: {
    donation_id?: string;
    charity_id: string;
    customer_id: string;
    amount_cents: number;
    method: 'check' | 'cash' | 'card' | 'ach' | 'stock' | 'other';
    received_date: string;
    reference?: string;
    overrides?: ReceiptEdits;
  }) {
    return invoke<ReceiptPreview>('send-receipt', { preview: args });
  },
  activityDigestTest(args: { recipient_id: string }) {
    return invoke<{ ok: true; skipped: boolean; resend_id?: string | null }>('activity-digest', {
      test: true,
      recipient_id: args.recipient_id,
    });
  },
  sendPush(args: {
    user_ids?: string[];
    charity_id?: string;
    pref_key?: 'followups_due' | 'update_queue_weekly' | 'new_donation' | 'invited_to_charity';
    title: string;
    body: string;
    url?: string;
  }) {
    return invoke<{ ok: true; delivered: number; removed: number }>('send-push', args);
  },
  stripeConnect(args: { action: 'start' | 'callback'; charity_id: string; code?: string }) {
    return invoke<{ url?: string; ok?: true; account_id?: string; charges_enabled?: boolean }>(
      `stripe-connect?action=${args.action}`,
      { charity_id: args.charity_id, code: args.code },
    );
  },
  stripeCheckout(args: { charity_id: string; customer_id: string; amount_cents?: number }) {
    return invoke<{ url: string }>(`stripe-connect?action=checkout`, args);
  },
  stripeInvoice(args: {
    charity_id: string;
    customer_id: string;
    amount_cents: number;
    description?: string;
    send?: boolean;
  }) {
    return invoke<{ ok: true; url: string | null; invoice_id: string; stripe_customer_id: string }>(
      `stripe-connect?action=invoice`,
      args,
    );
  },
  stripeSubscriptionCheckout(args: {
    charity_id: string;
    customer_id: string;
    amount_cents: number;
    interval?: 'month' | 'year' | 'week';
  }) {
    return invoke<{ url: string }>(`stripe-connect?action=subscription_checkout`, args);
  },
  sendPaymentInstructions(args: {
    charity_id: string;
    customer_id: string;
    contact_id?: string;
    method: 'check' | 'ach';
    rep_message_md?: string;
  }) {
    return invoke<{ ok: true; resend_id: string | null }>('send-payment-instructions', args);
  },
  // The rep's own Google Mail with a sponsor. `sponsorMailStatus` says whether
  // their mailbox can be read at all; nothing is shown while it cannot. The
  // function reads only the caller's own mailbox: none of these names one.
  selectInbox(charityId: string, inboxId: string) {
    return invoke<{ ok: true }>('sponsor-mail', { action: 'mailbox_select', charity_id: charityId, inbox_id: inboxId });
  },
  removeInbox(charityId: string, inboxId: string) {
    return invoke<{ ok: true }>('sponsor-mail', { action: 'mailbox_remove', charity_id: charityId, inbox_id: inboxId });
  },
  mailboxSetting(charityId: string) {
    return invoke<{
      ok: true; enabled: boolean; domains: string[]; signed_in: boolean; selected: string | null; until: string | null;
      inboxes?: VerifiedInbox[];
      sponsor_inboxes?: VerifiedInbox[];
      reading_off?: boolean;
    }>('sponsor-mail', { action: 'mailbox_setting', charity_id: charityId });
  },
  beginMailbox(charityId: string) {
    return invoke<{ ok: true; client_id: string; nonce: string }>('sponsor-mail', { action: 'mailbox_begin', charity_id: charityId });
  },
  cancelMailbox(charityId: string, nonce: string) {
    return invoke<{ ok: true }>('sponsor-mail', { action: 'mailbox_cancel', charity_id: charityId, nonce });
  },
  reviewMailbox(charityId: string, credential: string) {
    return invoke<{ ok: true; address: string }>('sponsor-mail', { action: 'mailbox_review', charity_id: charityId, credential });
  },
  verifyMailbox(charityId: string, credential: string) {
    return invoke<{ ok: true; address: string }>('sponsor-mail', { action: 'mailbox_verify', charity_id: charityId, credential });
  },
  resetMailbox(charityId: string) {
    return invoke<{ ok: true }>('sponsor-mail', { action: 'mailbox_reset', charity_id: charityId });
  },
  sponsorMailStatus(charityId: string) {
    // `sign_in_with_google`: the mailbox could be read, but this session was
    // not made by signing in with Google, so it is not. The charity is named
    // because each charity has its own list of mail domains.
    // `connect`: the charity has mail domains of its own (`domains`) and none
    // of the person's Google mailboxes is on one. `address`: the mailbox of
    // theirs that this charity reads, when one can be. `reading_off`: the
    // person turned mail reading off for themself, in Settings.
    return invoke<{
      ok: true;
      available: boolean;
      sign_in_with_google?: boolean;
      reading_off?: boolean;
      until?: string;
      connect?: boolean;
      domains?: string[];
      address?: string;
    }>('sponsor-mail', { action: 'status', charity_id: charityId });
  },
  // The person's own switch for mail reading. With `off` it is set; without,
  // only read. `ready` is false until the database can keep the choice.
  sponsorMailReading(off?: boolean) {
    return invoke<{ ok: true; ready: boolean; off: boolean }>('sponsor-mail', { action: 'reading', ...(off === undefined ? {} : { off }) });
  },
  // A charity's own list of mail domains, for a super admin. Each answers with
  // the list as it now stands. `ready` is false until the table exists;
  // `key_set` says whether the owner has given the function its Google key.
  sponsorMailDomains(charityId: string) {
    return invoke<MailDomains>('sponsor-mail', { action: 'domains', charity_id: charityId });
  },
  sponsorMailDomainAdd(args: { charity_id: string; domain: string }) {
    return invoke<MailDomains>('sponsor-mail', { action: 'domain_add', ...args });
  },
  sponsorMailDomainRemove(args: { charity_id: string; domain_id: string }) {
    return invoke<MailDomains>('sponsor-mail', { action: 'domain_remove', ...args });
  },
  sponsorMailList(args: { inbox_id?: string; charity_id: string; customer_id: string; page_token?: string }) {
    return invoke<MailList>('sponsor-mail', { action: args.inbox_id ? 'inbox_list' : 'list', ...args });
  },
  sponsorMailOpen(args: { inbox_id?: string; charity_id: string; customer_id: string; thread_id: string }) {
    return invoke<MailOpened>('sponsor-mail', { action: args.inbox_id ? 'inbox_open' : 'open', ...args });
  },
  // Keeps the conversation on the sponsor, for the whole charity to read.
  sponsorMailSave(args: { inbox_id?: string; charity_id: string; customer_id: string; thread_id: string }) {
    return invoke<{ ok: true; saved_id: string; mail: number; added: number; left_out: number }>('sponsor-mail', {
      action: args.inbox_id ? 'inbox_save' : 'save',
      ...args,
    });
  },
  // Takes a saved conversation off: the saved copy is deleted.
  sponsorMailUntag(args: { saved_id: string }) {
    return invoke<{ ok: true; removed: number }>('sponsor-mail', { action: 'untag', ...args });
  },
  // Unfiled mail: the rep's own mail that no sponsor has yet. Without `q`,
  // what the app suggests; with it, the newest mail with that address or name.
  unfiledMail(args: { charity_id: string; q?: string }) {
    return invoke<UnfiledList>('sponsor-mail', { action: 'unfiled', ...args });
  },
  // One of them with its words. `other` is the outside address it is with.
  unfiledMailOpen(args: { charity_id: string; thread_id: string; other: string }) {
    return invoke<MailOpened>('sponsor-mail', { action: 'unfiled_open', ...args });
  },
  // Keeps the conversation on a sponsor, for the whole charity to read.
  unfiledMailFile(args: { charity_id: string; customer_id: string; thread_id: string; other: string; contact_id?: string }) {
    return invoke<{ ok: true; saved_id: string; mail: number; added: number; left_out: number }>('sponsor-mail', {
      action: 'file',
      ...args,
    });
  },
  // "Not a sponsor", and with `back` the way back.
  unfiledMailAside(args: { charity_id: string; thread_id: string; back?: boolean }) {
    return invoke<{ ok: true; aside: boolean }>('sponsor-mail', { action: 'aside', ...args });
  },
  unfiledMailAsideList(args: { charity_id: string }) {
    return invoke<AsideList>('sponsor-mail', { action: 'aside_list', ...args });
  },
  sendCardInstructions(args: {
    charity_id: string;
    customer_id: string;
    contact_id?: string;
    amount_cents: number;
    mode: 'invoice' | 'subscription';
    rep_message_md?: string;
    description?: string;
    currency?: string;
    interval?: 'month' | 'year' | 'week';
  }) {
    return invoke<{
      ok: true;
      resend_id: string | null;
      donate_url: string;
      stripe_ref: { kind: 'invoice' | 'session'; id: string } | null;
    }>('send-card-instructions', args);
  },
};
