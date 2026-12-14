import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Modal } from '@/components/Modal';
import { supabase } from '@/lib/supabase';
import { edgeFunctions, functionRefusal, type ReceiptEdits, type ReceiptPreview } from '@/lib/edgeFunctions';
import { isGateOpen } from '@/lib/donationGate';
import {
  formishFromCharity,
  renderAchPreview,
  renderCheckPreview,
} from '@/lib/donationEmailPreview';
import {
  displayName,
  primaryContact,
  sortedContacts,
  type CustomerRow,
} from '@/state/customers';
import type { DonationRow } from '@/state/donations';
import type { Database } from '@/lib/database.types';

type CharityRow = Database['public']['Tables']['charities']['Row'];
type Method = 'check' | 'cash' | 'card' | 'ach' | 'stock' | 'other';
type Intent = 'record' | 'help';

const METHODS: { value: Method; label: string }[] = [
  { value: 'check', label: 'Check' },
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'ach', label: 'ACH / wire' },
  { value: 'stock', label: 'Stock' },
  { value: 'other', label: 'Other' },
];

export function DonationModal({
  customer,
  existing,
  lockedFor = null,
  onClose,
}: {
  customer: CustomerRow;
  existing?: DonationRow;
  // Card #6. The other charity this rep is locked in for at this sponsor.
  // "Help donor send" emails the sponsor, so it carries a warning. Null when
  // they are free.
  lockedFor?: string | null;
  onClose: () => void;
}) {
  // Editing an existing donation always means "record"; the help flows are
  // strictly outbound from the charity to the donor and have no edit path.
  const [intent, setIntent] = useState<Intent>('record');
  const [method, setMethod] = useState<Method | null>(existing?.method ?? null);

  const charity = useQuery({
    queryKey: ['charity-payment-config', customer.charity_id],
    queryFn: async (): Promise<CharityRow | null> => {
      const { data, error } = await supabase
        .from('charities')
        .select('*')
        .eq('id', customer.charity_id)
        .maybeSingle();
      if (error) throw error;
      return data as CharityRow | null;
    },
  });

  const helpAvailable = useMemo(() => buildHelpAvailability(charity.data), [charity.data]);

  const title = existing
    ? `Edit donation #${existing.receipt_number ?? ''}`
    : `Donation from ${displayName(customer)}`;

  if (method === null) {
    return (
      <Modal title={title} onClose={onClose}>
        <div className="space-y-4">
          {!existing && (
            <IntentToggle intent={intent} onChange={setIntent} />
          )}
          {!existing && lockedFor && intent === 'help' && (
            <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-ink-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-ink-200">
              You are locked in with this sponsor for {lockedFor}. What you send from here still goes, and the
              lock stays with {lockedFor}.
            </p>
          )}
          <p className="text-sm text-ink-600 dark:text-ink-300">
            {intent === 'record'
              ? 'How was the donation made?'
              : 'How would you like to help the donor send a gift?'}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {METHODS.map((m) => {
              const disabled = intent === 'help' && !helpAvailable[m.value].enabled;
              return (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => !disabled && setMethod(m.value)}
                  disabled={disabled}
                  className="btn-ghost py-4 text-base flex flex-col items-center gap-1"
                >
                  <span>{m.label}</span>
                  {intent === 'help' && (
                    <span className="text-[11px] font-normal text-ink-500 dark:text-ink-400">
                      {helpAvailable[m.value].hint}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="pt-2">
            <button type="button" className="btn-ghost w-full" onClick={onClose}>
              Cancel
            </button>
          </div>
        </div>
      </Modal>
    );
  }

  // Stage 2: route to the right form by (intent, method).
  const back = () => setMethod(null);

  if (intent === 'help' && (method === 'check' || method === 'ach')) {
    return (
      <SendInstructionsForm
        customer={customer}
        charity={charity.data}
        method={method}
        title={title}
        onBack={back}
        onClose={onClose}
      />
    );
  }

  if (intent === 'help' && method === 'card') {
    return (
      <CardHelpForm
        customer={customer}
        charity={charity.data}
        title={title}
        onBack={back}
        onClose={onClose}
      />
    );
  }

  // record-* (and help-cash, which intentionally re-uses the record path with
  // received_date=today so the rep produces an IRS-ready receipt on the spot).
  return (
    <RecordForm
      customer={customer}
      method={method}
      existing={existing}
      title={title}
      onBack={existing ? undefined : back}
      onClose={onClose}
    />
  );
}

// -----------------------------------------------------------------------------
// Stage 1 helpers
// -----------------------------------------------------------------------------

function IntentToggle({
  intent,
  onChange,
}: {
  intent: Intent;
  onChange: (i: Intent) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-ink-100 dark:bg-ink-800 text-sm">
      <button
        type="button"
        onClick={() => onChange('record')}
        className={[
          'rounded-lg py-2 font-medium transition-colors',
          intent === 'record'
            ? 'bg-white dark:bg-ink-900 text-ink-900 dark:text-ink-50 shadow-sm'
            : 'text-ink-500 dark:text-ink-400',
        ].join(' ')}
      >
        Record received
      </button>
      <button
        type="button"
        onClick={() => onChange('help')}
        className={[
          'rounded-lg py-2 font-medium transition-colors',
          intent === 'help'
            ? 'bg-white dark:bg-ink-900 text-ink-900 dark:text-ink-50 shadow-sm'
            : 'text-ink-500 dark:text-ink-400',
        ].join(' ')}
      >
        Help donor send
      </button>
    </div>
  );
}

interface MethodAvailability {
  enabled: boolean;
  hint: string;
}

function buildHelpAvailability(charity: CharityRow | null | undefined): Record<Method, MethodAvailability> {
  // Gate predicates live in src/lib/donationGate.ts so the admin
  // DonationInstructionsCard banner can never disagree with what the
  // contact page actually enables.
  const checkConfigured = isGateOpen('check', charity);
  const achConfigured = isGateOpen('ach', charity);
  const cardConfigured = isGateOpen('card', charity);
  return {
    check: {
      enabled: checkConfigured,
      hint: checkConfigured ? 'Email instructions' : 'Set up in Receipts & donations',
    },
    cash: {
      enabled: true,
      hint: 'Record + email receipt',
    },
    card: {
      enabled: cardConfigured,
      hint: cardConfigured ? 'Stripe invoice or recurring' : 'Connect Stripe',
    },
    ach: {
      enabled: achConfigured,
      hint: achConfigured ? 'Email bank details' : 'Set up in Receipts & donations',
    },
    stock: { enabled: false, hint: 'Coming soon' },
    // "Other" mirrors Cash: anything in-kind whose fair market value the rep
    // wants to record on the spot (gift cards, goods, services, etc.). Routes
    // to the same RecordForm so the donor walks away with an IRS-ready PDF.
    other: { enabled: true, hint: 'Record fair market value' },
  };
}

// -----------------------------------------------------------------------------
// Record form (existing flow, lifted into its own component so the modal can
// route between sub-flows). Behaviour and copy match the prior implementation
// 1:1; the only addition is the optional `onBack` prop and date pre-fill for
// the help-cash entry point.
// -----------------------------------------------------------------------------

function RecordForm({
  customer,
  method,
  existing,
  title,
  onBack,
  onClose,
}: {
  customer: CustomerRow;
  method: Method;
  existing?: DonationRow;
  title: string;
  onBack?: () => void;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [amount, setAmount] = useState(existing ? (existing.amount_cents / 100).toFixed(2) : '');
  // Today on this device's own calendar. The UTC date is already tomorrow on
  // a Texas evening.
  const [receivedDate, setReceivedDate] = useState(existing?.received_date ?? toLocalYmd(new Date()));
  const [reference, setReference] = useState(existing?.reference ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  // A gift this form has saved whose receipt did not go: the send failed, or
  // the primary person has no email address and the receipt waits. The next
  // press sends for that gift again; without this it would record a second one.
  const [saved, setSaved] = useState<{ id: string; number: string } | null>(null);
  // A gift under Donations whose receipt never went. Opening it is how the
  // waiting receipt is sent, so the form says "send" and not "resend".
  const unsent = !!existing && !existing.receipt_sent_at;

  // The receipt as the function shows it before anything is saved. While it
  // is set, this form is the review: the PDF, the email, "Back" and the send.
  const [review, setReview] = useState<ReceiptPreview | null>(null);
  // Counts the reviews shown, so each one starts its edit boxes afresh from
  // what the function answered.
  const [reviewNo, setReviewNo] = useState(0);
  // The edits last shown on a review, so they are still there after Back and
  // another look. None yet: a gift that keeps edits is shown with its own.
  const [edits, setEdits] = useState<ReceiptEdits | undefined>(undefined);
  // The function that answered is from before previews. The form then sends
  // as it always has, with no review first.
  const [noPreview, setNoPreview] = useState(false);

  // The gift as typed, for a preview and for a save alike.
  const fields = () => {
    const amountCents = Math.round(parseFloat(amount) * 100);
    if (!amountCents || Number.isNaN(amountCents)) throw new Error('Enter a valid amount');
    return {
      donation_id: existing?.id ?? saved?.id,
      charity_id: customer.charity_id,
      customer_id: customer.id,
      amount_cents: amountCents,
      method,
      received_date: receivedDate,
      reference: reference || undefined,
    };
  };

  const look = useMutation({
    // With edits: the receipt as those edits make it. With none named, a gift
    // that already keeps edits is shown with them.
    mutationFn: async (overrides?: ReceiptEdits) => {
      const asked = { ...fields(), ...(overrides ? { overrides } : {}) };
      try {
        const answer = await edgeFunctions.previewReceipt(asked);
        // Anything that is not a preview is treated as none.
        return answer?.preview === true ? answer : null;
      } catch (e) {
        const refusal = await functionRefusal(e);
        // A function from before previews finds no fields where it looks.
        if (refusal?.error === 'missing-fields') return null;
        const words = previewRefusalWords(refusal);
        if (words) throw new Error(words);
        throw e;
      }
    },
    onSuccess: (answer, asked) => {
      if (answer) {
        setReview(answer);
        setReviewNo((n) => n + 1);
        if (asked) setEdits(asked);
      } else setNoPreview(true);
    },
  });

  const send = useMutation({
    mutationFn: async () => {
      const gift = fields();
      try {
        return await edgeFunctions.sendReceipt({
          ...gift,
          notes: notes || undefined,
          // The edits of the review on screen, which is the receipt that was
          // seen. Named only when the function can keep them; sent empty,
          // they clear what the gift kept before.
          ...(review?.edits ? { overrides: review.overrides ?? {} } : {}),
        });
      } catch (e) {
        const refusal = await functionRefusal(e);
        if (refusal?.error === 'receipt-not-sent' && typeof refusal.donation_id === 'string') {
          setSaved({ id: refusal.donation_id, number: typeof refusal.receipt_number === 'string' ? refusal.receipt_number : '' });
          // The gift is saved, so the list and the sponsor's giving to date
          // both changed behind this form.
          qc.invalidateQueries({ queryKey: ['donations', customer.id] });
          qc.invalidateQueries({ queryKey: ['customer', customer.id] });
          // A gift that is first saved leaves a line in History, sent or not.
          qc.invalidateQueries({ queryKey: ['notes', customer.id] });
        }
        const words = receiptRefusalWords(refusal);
        if (words) throw new ReceiptProblem(words.message, words.details);
        throw e;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donations', customer.id] });
      qc.invalidateQueries({ queryKey: ['notes', customer.id] });
      qc.invalidateQueries({ queryKey: ['customer', customer.id] });
      onClose();
    },
    // What went wrong is said on the form, where the gift can be changed or
    // sent again.
    onError: () => setReview(null),
  });

  const methodLabel = METHODS.find((m) => m.value === method)?.label ?? method;
  // Each label is tied to its box by an id, so a screen reader names the box.
  const formId = useId();
  // A save that did not send still gives the gift a new number. The title
  // follows it, so it does not name a number the gift no longer has.
  const shownTitle = existing && saved?.number ? `Edit donation #${saved.number}` : title;
  const problem = look.error ?? send.error;
  const sendLabel = unsent ? 'Save & send receipt' : existing ? 'Save & resend' : saved ? 'Send receipt again' : 'Save & send receipt';

  if (review) {
    return (
      <Modal title="Review the receipt" onClose={onClose}>
        <ReceiptReview
          key={reviewNo}
          review={review}
          sending={send.isPending}
          sendLabel={sendLabel}
          updating={look.isPending}
          updateError={look.error ? (look.error as Error).message : null}
          onUpdate={(overrides) => look.mutate(overrides)}
          onBack={() => {
            look.reset();
            setReview(null);
          }}
          onSend={() => send.mutate()}
        />
      </Modal>
    );
  }

  return (
    <Modal title={shownTitle} onClose={onClose}>
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-ink-100 dark:border-ink-800 pb-3">
          <div>
            <div className="text-xs text-ink-500 dark:text-ink-400">Method</div>
            <div className="text-sm font-medium">{methodLabel}</div>
          </div>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="text-accent text-sm"
              disabled={send.isPending || look.isPending}
            >
              Change
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="min-w-0">
            <label className="label" htmlFor={`${formId}-amount`}>Amount (USD)</label>
            <input
              id={`${formId}-amount`}
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              className="field"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoFocus
            />
          </div>
          <div className="min-w-0">
            <label className="label" htmlFor={`${formId}-date`}>Date received</label>
            <input
              id={`${formId}-date`}
              type="date"
              className="field"
              value={receivedDate}
              onChange={(e) => setReceivedDate(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label className="label" htmlFor={`${formId}-reference`}>Reference (check # / wire id)</label>
          <input id={`${formId}-reference`} className="field" value={reference} onChange={(e) => setReference(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor={`${formId}-notes`}>Notes</label>
          <textarea id={`${formId}-notes`} className="field" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        {problem && (
          <div className="text-red-600 text-sm" role="alert">
            <p>{(problem as Error).message}</p>
            {problem instanceof ReceiptProblem && problem.details && (
              <details className="mt-1 text-xs text-ink-500 dark:text-ink-400">
                <summary className="cursor-pointer">Details</summary>
                <p className="mt-1 break-words">What the mail service answered: {problem.details}</p>
              </details>
            )}
          </div>
        )}
        {noPreview && (
          <p className="text-xs text-ink-500 dark:text-ink-400">
            The receipt cannot be shown before it is sent just now. It is sent as it always has been.
          </p>
        )}
        <p className="text-xs text-ink-500 dark:text-ink-400">
          {unsent
            ? 'The receipt for this gift has not been sent. Saving gives it a new receipt # and emails the donor the PDF.'
            : existing
            ? 'Saving updates the donation, allocates a new receipt #, and re-sends the PDF.'
            : saved
            ? 'The gift is saved and shows under Donations. Sending again gives it a new receipt # and emails the PDF; it is not recorded twice.'
            : 'Saving issues receipt #YYMMDDHHMM and emails the donor a PDF acknowledgment via Resend.'}
        </p>
        <div className="flex gap-2 pt-2">
          <button type="button" className="btn-ghost flex-1" onClick={onClose} disabled={send.isPending || look.isPending}>
            {saved ? 'Close' : 'Cancel'}
          </button>
          {noPreview ? (
            <button
              type="button"
              className="btn-primary flex-1"
              disabled={!amount || send.isPending}
              onClick={() => send.mutate()}
            >
              {send.isPending ? 'Sending...' : sendLabel}
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary flex-1"
              disabled={!amount || look.isPending}
              onClick={() => {
                send.reset();
                look.mutate(edits);
              }}
            >
              {look.isPending ? 'Making the receipt...' : 'Review receipt'}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}

// The receipt before it goes: the PDF the function made and the email it
// would send with it. Nothing is saved until the send button here is pressed.
// What stands where a receipt's number will be, on a preview: the function's
// `NUMBER_WHEN_SENT`.
const NUMBER_STAND_IN = '(given when sent)';

function ReceiptReview({
  review,
  sending,
  sendLabel,
  updating,
  updateError,
  onUpdate,
  onBack,
  onSend,
}: {
  review: ReceiptPreview;
  sending: boolean;
  sendLabel: string;
  // A new preview is being made from the edit boxes.
  updating: boolean;
  updateError: string | null;
  onUpdate: (overrides: ReceiptEdits) => void;
  onBack: () => void;
  onSend: () => void;
}) {
  // The edit boxes, when the function says this receipt can be edited. Each
  // starts from what this review was made with, or from what the records
  // print. A box emptied, or left as the records have it, is no edit.
  const canEdit = review.edits === true && !!review.defaults;
  const defaults = review.defaults ?? { donor_name: '', donor_address: '', to_email: '', email_subject: '' };
  const made = review.overrides ?? {};
  const [boxes, setBoxes] = useState({
    donor_name: made.donor_name ?? defaults.donor_name,
    donor_address: made.donor_address ?? defaults.donor_address,
    to_email: made.to_email ?? defaults.to_email,
    email_subject: made.email_subject ?? defaults.email_subject,
    email_note: made.email_note ?? '',
  });
  const [editing, setEditing] = useState(!review.would_send || Object.keys(made).length > 0);
  const typed = (): ReceiptEdits => {
    const out: ReceiptEdits = {};
    for (const key of ['donor_name', 'donor_address', 'to_email', 'email_subject'] as const) {
      const value = boxes[key].trim();
      if (value && value !== defaults[key]) out[key] = value;
    }
    if (boxes.email_note.trim()) out.email_note = boxes.email_note.trim();
    return out;
  };
  const inOrder = (e: ReceiptEdits) =>
    JSON.stringify([e.donor_name, e.donor_address, e.to_email, e.email_subject, e.email_note].map((v) => v ?? null));
  // What is typed is not what the receipt above shows. It is shown first,
  // and only then sent: nothing goes that was not seen.
  const unseen = canEdit && inOrder(typed()) !== inOrder(made);
  // Each label is tied to its box by an id, so a screen reader names the box.
  const boxId = useId();
  const box = (key: keyof typeof boxes) => ({
    id: `${boxId}-${key}`,
    className: 'field',
    value: boxes[key],
    disabled: sending || updating,
    onChange: (e: { target: { value: string } }) => setBoxes((b) => ({ ...b, [key]: e.target.value })),
  });
  const editBoxes = canEdit && (
    <div className="space-y-2 border-t border-ink-100 dark:border-ink-800 pt-3">
      <button type="button" className="text-accent text-sm" onClick={() => setEditing((v) => !v)}>
        {editing ? 'Hide the edit boxes' : 'Edit this receipt'}
      </button>
      {editing && (
        <div className="space-y-2">
          <p className="text-xs text-ink-500 dark:text-ink-400">
            These change this gift&rsquo;s receipt only, not the sponsor&rsquo;s record. Amount, date and method are
            changed with Back.
          </p>
          <div>
            <label className="label" htmlFor={`${boxId}-donor_name`}>Donor&rsquo;s name, as printed</label>
            <input {...box('donor_name')} />
          </div>
          <div>
            <label className="label" htmlFor={`${boxId}-donor_address`}>Donor&rsquo;s address, as printed</label>
            <input {...box('donor_address')} />
          </div>
          <div>
            <label className="label" htmlFor={`${boxId}-to_email`}>Send to</label>
            <input type="email" {...box('to_email')} />
          </div>
          <div>
            <label className="label" htmlFor={`${boxId}-email_subject`}>Subject</label>
            <input {...box('email_subject')} />
            {boxes.email_subject.includes(NUMBER_STAND_IN) && (
              <p className="text-xs text-ink-500 dark:text-ink-400 mt-1">
                &ldquo;{NUMBER_STAND_IN}&rdquo; becomes the receipt&rsquo;s number when it is sent.
              </p>
            )}
          </div>
          <div>
            <label className="label" htmlFor={`${boxId}-email_note`}>A note above the message (optional)</label>
            <textarea rows={3} {...box('email_note')} />
          </div>
          {updateError && <p className="text-red-600 text-sm">{updateError}</p>}
          {unseen && (
            <button type="button" className="btn-ghost w-full" disabled={sending || updating} onClick={() => onUpdate(typed())}>
              {updating ? 'Making the receipt...' : 'Show my changes'}
            </button>
          )}
        </div>
      )}
    </div>
  );

  // The PDF as an address the browser can show. It is let go when the review
  // closes.
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!review.pdf_base64) return;
    const bytes = Uint8Array.from(atob(review.pdf_base64), (ch) => ch.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    setPdfUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [review.pdf_base64]);
  // Some browsers, Chrome on Android among them, show no PDF inside a page.
  // There the receipt opens in its own tab instead.
  const showsPdfInPage = (navigator as { pdfViewerEnabled?: boolean }).pdfViewerEnabled === true;

  if (!review.would_send) {
    return (
      <div className="space-y-3">
        <p className="text-sm">{review.reason ?? 'No receipt would be sent for this gift.'}</p>
        {canEdit && (
          <p className="text-xs text-ink-500 dark:text-ink-400">
            To send this one receipt somewhere, type an address under &ldquo;Send to&rdquo; and show the changes.
          </p>
        )}
        {editBoxes}
        <div className="flex gap-2 pt-2">
          <button type="button" className="btn-ghost flex-1" onClick={onBack} disabled={sending || updating}>
            Back
          </button>
          <button type="button" className="btn-primary flex-1" onClick={onSend} disabled={sending || updating || unseen}>
            {sending ? 'Saving...' : 'Save gift'}
          </button>
        </div>
      </div>
    );
  }

  const email = review.email;
  return (
    <div className="space-y-3">
      <p className="text-xs text-ink-500 dark:text-ink-400">
        This is the receipt as it will be sent. Nothing is saved yet. Its number is given when it is sent.
      </p>
      {pdfUrl && showsPdfInPage && <ReceiptFrame url={pdfUrl} />}
      {pdfUrl && (
        <a href={pdfUrl} target="_blank" rel="noreferrer" className="text-accent text-sm inline-block">
          Open the receipt in its own tab
        </a>
      )}
      {email && (
        <div className="space-y-2 border-t border-ink-100 dark:border-ink-800 pt-3">
          <div className="text-sm font-medium">The email it goes with</div>
          <dl className="text-sm grid grid-cols-[auto,1fr] gap-x-3 gap-y-1">
            <dt className="text-ink-500 dark:text-ink-400">To</dt>
            <dd className="break-words min-w-0">{email.to}</dd>
            <dt className="text-ink-500 dark:text-ink-400">From</dt>
            <dd className="break-words min-w-0">{email.from}</dd>
            {email.reply_to && (
              <>
                <dt className="text-ink-500 dark:text-ink-400">Replies to</dt>
                <dd className="break-words min-w-0">{email.reply_to}</dd>
              </>
            )}
            <dt className="text-ink-500 dark:text-ink-400">Subject</dt>
            <dd className="break-words min-w-0">{email.subject}</dd>
          </dl>
          {/* The body is shown as the mail will carry it, shut in a frame that
              runs no script and can reach nothing of this page. */}
          <iframe
            title="The email's message"
            sandbox=""
            srcDoc={email.html}
            className="w-full h-48 rounded-lg border border-ink-200 dark:border-ink-700 bg-white"
          />
        </div>
      )}
      {editBoxes}
      {unseen && (
        <p className="text-xs text-ink-500 dark:text-ink-400">
          The receipt above does not show your changes yet. Show them before sending.
        </p>
      )}
      <div className="flex gap-2 pt-2">
        <button type="button" className="btn-ghost flex-1" onClick={onBack} disabled={sending || updating}>
          Back
        </button>
        <button type="button" className="btn-primary flex-1" onClick={onSend} disabled={sending || updating || unseen}>
          {sending ? 'Sending...' : sendLabel}
        </button>
      </div>
    </div>
  );
}

// The receipt's page is US Letter: 612 by 792 points, as `_shared/pdf.ts`
// makes it.
const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;

// The PDF inside the review. An iPhone draws a PDF in a frame at the page's
// own size, a point to a pixel, whatever the frame's width, so a frame as
// narrow as the form showed only the page's top left quarter. So the frame is
// laid out at the page's size and then scaled, whole, to the width there is.
// A browser that fits the page to its frame draws the same page either way.
//
// In the installed app on an iPhone the page it draws is also pushed in by
// the screen's safe areas (the notch above, the home bar below), though the
// frame is nowhere near them: 62 and 34 px on an iPhone 17 Pro, so the receipt
// sat low and its foot was cut off. The frame is made that much bigger and
// moved back by as much (`.receipt-frame` in index.css), which is nothing at
// all wherever the safe areas are nothing: Safari, and every computer.
function ReceiptFrame({ url }: { url: string }) {
  const holder = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = holder.current;
    if (!el) return;
    const fit = () => setScale(el.clientWidth / PAGE_WIDTH);
    fit();
    if (typeof ResizeObserver === 'undefined') return;
    const watcher = new ResizeObserver(fit);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);
  return (
    <div
      ref={holder}
      className="relative w-full overflow-hidden rounded-lg border border-ink-200 dark:border-ink-700 bg-white"
      style={{ aspectRatio: `${PAGE_WIDTH} / ${PAGE_HEIGHT}` }}
    >
      {scale !== null && (
        <iframe
          title="The receipt"
          src={`${url}#toolbar=0&navpanes=0&view=FitH`}
          className="receipt-frame absolute left-0 top-0 max-w-none origin-top-left border-0 bg-white"
          style={
            {
              '--receipt-width': `${PAGE_WIDTH}px`,
              '--receipt-height': `${PAGE_HEIGHT}px`,
              '--receipt-scale': scale,
            } as CSSProperties
          }
        />
      )}
    </div>
  );
}

// What send-receipt said when it would not show a receipt. Nothing is saved
// by asking, so these say so where it helps.
function previewRefusalWords(refusal: { error: string; [k: string]: unknown } | null): string | null {
  if (!refusal) return null;
  switch (refusal.error) {
    case 'customer-not-found':
      return 'This sponsor is not in this charity. Reload the page and try again.';
    case 'donation-not-found':
      return 'This donation is no longer there. Close this and reload the page.';
    case 'unauthorized':
      return 'Your sign-in has ended. Sign in again, then record the gift.';
    case 'forbidden':
      return 'You are not a member of this charity.';
    case 'receipt-edit-not-an-address':
      return '"Send to" needs one email address.';
    default:
      return `The receipt could not be shown: ${refusal.error}. Nothing was saved.`;
  }
}

// What went wrong with a save or a send, in words for the person at the form.
// `details` is what the mail service itself answered, kept for whoever is
// asked to help; the form shows it only when "Details" is opened.
class ReceiptProblem extends Error {
  details?: string;
  constructor(message: string, details?: string) {
    super(message);
    this.name = 'ReceiptProblem';
    this.details = details;
  }
}

// Why a saved gift's receipt was not emailed, from the reason send-receipt
// passes on. The mail service's refusal arrives as `resend-failed: ` and then
// its own JSON; a rep can do nothing with that, so it is read here and said
// plainly, with what to do next.
function notEmailedWords(reason: string): { why: string; details?: string } {
  const later = 'Try again in a little while. If it keeps happening, tell an admin.';
  if (reason.startsWith('resend-not-configured')) {
    return { why: 'the mail service is not set up. Tell an admin.' };
  }
  if (!reason.startsWith('resend-failed')) {
    // The PDF could not be made or stored, or something else failed first.
    return { why: `something went wrong before it could be sent. ${later}`, details: reason || undefined };
  }
  const raw = reason.replace(/^resend-failed:?\s*/, '');
  let status = 0;
  let name = '';
  let said = raw;
  try {
    const parsed = JSON.parse(raw) as { statusCode?: unknown; name?: unknown; message?: unknown };
    if (typeof parsed.statusCode === 'number') status = parsed.statusCode;
    if (typeof parsed.name === 'string') name = parsed.name;
    if (typeof parsed.message === 'string' && parsed.message) said = parsed.message;
  } catch {
    // Not JSON: it is kept as it came, under Details.
  }
  const details = said || undefined;
  // The address itself was turned away.
  if (name === 'validation_error' && status === 422 && /\bto\b/i.test(said)) {
    return {
      why: 'the mail service would not send to that address. Check the address, or type another under "Send to" on the review, then send the receipt again.',
      details,
    };
  }
  if (status === 429 || /rate_limit|quota/i.test(name)) {
    return { why: 'the mail service is taking no more mail just now. Wait a few minutes, then send the receipt again.', details };
  }
  if (status >= 500) {
    return { why: 'the mail service had a fault of its own. Wait a few minutes, then send the receipt again.', details };
  }
  if (status === 401 || status === 403) {
    return {
      why: 'the mail service would not take mail from this charity’s sending address. Ask a charity admin to check Sending name & address.',
      details,
    };
  }
  return { why: `the mail service would not send it. ${later}`, details };
}

// What send-receipt said when it refused, in words for the person at the
// form. Null when the failure carried nothing to read.
function receiptRefusalWords(
  refusal: { error: string; [k: string]: unknown } | null,
): { message: string; details?: string } | null {
  if (!refusal) return null;
  switch (refusal.error) {
    case 'receipt-not-sent': {
      const number = typeof refusal.receipt_number === 'string' && refusal.receipt_number ? ` as #${refusal.receipt_number}` : '';
      // Nowhere to send it: the gift is saved and its receipt waits.
      if (refusal.cause === 'no-email') {
        return {
          message: `The gift is saved${number}. Its receipt has not been sent, because the primary person on this sponsor has no email address. Add one, then open the gift under Donations and send the receipt.`,
        };
      }
      const { why, details } = notEmailedWords(typeof refusal.reason === 'string' ? refusal.reason : '');
      return { message: `The gift is saved${number}. Its receipt was not emailed: ${why}`, details };
    }
    // From a copy of the function older than the one that saves such a gift.
    case 'customer-missing-primary-email':
      return {
        message: 'The primary person on this sponsor has no email address, so there is nowhere to send the receipt. Add one, then record the gift.',
      };
    case 'customer-not-found':
      return { message: 'This sponsor is not in this charity. Reload the page and try again.' };
    case 'donation-not-found':
      return { message: 'This donation is no longer there. Close this and reload the page.' };
    case 'unauthorized':
      return { message: 'Your sign-in has ended. Sign in again, then record the gift.' };
    case 'forbidden':
      return { message: 'You are not a member of this charity.' };
    default:
      // The function's own words beat "Edge Function returned a non-2xx status
      // code". Whether the gift was saved is not known here, so it says where
      // to look.
      return { message: `This did not go through: ${refusal.error}. Look under Donations before you try again.` };
  }
}

function toLocalYmd(d: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

// -----------------------------------------------------------------------------
// Help: Check / ACH instructions email
// -----------------------------------------------------------------------------

function SendInstructionsForm({
  customer,
  charity,
  method,
  title,
  onBack,
  onClose,
}: {
  customer: CustomerRow;
  charity: CharityRow | null | undefined;
  method: 'check' | 'ach';
  title: string;
  onBack: () => void;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const emailContacts = useMemo(
    () => sortedContacts(customer).filter((c) => !!c.email?.trim()),
    [customer],
  );
  const primary = primaryContact(customer);
  const [contactId, setContactId] = useState<string>(() => {
    if (primary?.email) return primary.id;
    return emailContacts[0]?.id ?? '';
  });
  const chosen = emailContacts.find((c) => c.id === contactId) ?? primary ?? emailContacts[0] ?? null;
  const [repMessage, setRepMessage] = useState('');

  // Live email preview. Mirrors what supabase/functions/send-payment-instructions
  // will render at send time. The shared helpers in @/lib/donationEmailPreview
  // are byte-faithful with the server, so what the rep sees here is what the
  // donor receives -- including the live personal note as they type.
  const preview = useMemo(() => {
    if (!charity) return null;
    const ctx = {
      contactFirstName: chosen?.first_name ?? null,
      contactLastName: chosen?.last_name ?? null,
      customerDisplayName: customer.display_name ?? null,
      repMessageMd: repMessage,
    };
    const formish = formishFromCharity(charity);
    return method === 'check'
      ? renderCheckPreview(charity, formish, ctx)
      : renderAchPreview(charity, formish, ctx);
  }, [charity, chosen?.first_name, chosen?.last_name, customer.display_name, repMessage, method]);

  const send = useMutation({
    mutationFn: async () => {
      return edgeFunctions.sendPaymentInstructions({
        charity_id: customer.charity_id,
        customer_id: customer.id,
        contact_id: chosen?.id,
        method,
        rep_message_md: repMessage.trim() || undefined,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notes', customer.id] });
      qc.invalidateQueries({ queryKey: ['customer', customer.id] });
      qc.invalidateQueries({ queryKey: ['customers'] });
      // The email note this writes can open an approach (card #6).
      qc.invalidateQueries({ queryKey: ['approaches'] });
      qc.invalidateQueries({ queryKey: ['approach_signals'] });
      onClose();
    },
  });

  const methodLabel = method === 'check' ? 'Check instructions' : 'ACH / wire details';

  return (
    <Modal title={title} onClose={onClose}>
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-ink-100 dark:border-ink-800 pb-3">
          <div>
            <div className="text-xs text-ink-500 dark:text-ink-400">Send</div>
            <div className="text-sm font-medium">{methodLabel}</div>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="text-accent text-sm"
            disabled={send.isPending}
          >
            Change
          </button>
        </div>

        <div>
          <label className="label">To</label>
          {emailContacts.length > 1 ? (
            <select
              className="field"
              value={contactId}
              onChange={(e) => setContactId(e.target.value)}
            >
              {emailContacts.map((c) => {
                const name = `${c.first_name ?? ''} ${c.last_name ?? ''}`.trim();
                return (
                  <option key={c.id} value={c.id}>
                    {name ? `${name} <${c.email}>` : c.email}
                    {c.is_primary ? ' (primary)' : ''}
                  </option>
                );
              })}
            </select>
          ) : (
            <input className="field" value={chosen?.email ?? ''} disabled />
          )}
        </div>

        <div>
          <label className="label">Personal note (optional, prepended above the canonical block)</label>
          <textarea
            className="field"
            rows={4}
            value={repMessage}
            onChange={(e) => setRepMessage(e.target.value)}
            placeholder={
              method === 'check'
                ? 'e.g. Thanks again for our chat -- here is everything you need to send a check.'
                : 'e.g. As discussed, here are the bank details for an ACH or wire.'
            }
          />
        </div>

        {preview && (
          <div>
            <div className="label">Preview</div>
            <EmailPreview subject={preview.subject} html={preview.html} />
            <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
              This is exactly what {chosen?.first_name?.trim() || 'the donor'} will receive. The
              {method === 'check' ? ' payable-to and mail-to address' : ' bank routing and account details'} come from
              this charity’s settings under Receipts &amp; donations. Sent via Resend; logged to the donor's History.
            </p>
          </div>
        )}

        {!preview && (
          <p className="text-xs text-ink-500 dark:text-ink-400">
            The {method === 'check' ? 'payable-to and mail-to address' : 'bank routing and account details'} are pulled
            from this charity’s settings under Receipts &amp; donations and are appended automatically. Sent via Resend; logged to
            the donor's History.
          </p>
        )}

        {!chosen?.email && (
          <p className="text-amber-600 text-sm">
            This contact has no email on file. Pick another contact or add an email address.
          </p>
        )}
        {send.error && <p className="text-red-600 text-sm">{(send.error as Error).message}</p>}

        <div className="flex gap-2 pt-2">
          <button type="button" className="btn-ghost flex-1" onClick={onClose} disabled={send.isPending}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary flex-1"
            disabled={!chosen?.email || send.isPending}
            onClick={() => send.mutate()}
          >
            {send.isPending ? 'Sending...' : 'Send instructions'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// -----------------------------------------------------------------------------
// Help: Card. Hosted Stripe Invoice (one-time) or Subscription Checkout
// (recurring monthly). Virtual Terminal (rep types card) is a Phase 2 feature.
// -----------------------------------------------------------------------------

function CardHelpForm({
  customer,
  charity,
  title,
  onBack,
  onClose,
}: {
  customer: CustomerRow;
  charity: CharityRow | null | undefined;
  title: string;
  onBack: () => void;
  onClose: () => void;
}) {
  const recurringEnabled = charity?.card_recurring_enabled === true;
  const [mode, setMode] = useState<'invoice' | 'subscription'>('invoice');
  const defaultDollars = charity?.card_default_amount_cents
    ? (charity.card_default_amount_cents / 100).toFixed(0)
    : '';
  const [amount, setAmount] = useState(defaultDollars);
  const [sentInvoice, setSentInvoice] = useState<{ url: string | null } | null>(null);

  // Pre-fill the amount whenever the charity config arrives after the form
  // mounts. The user-typed value wins once they edit it.
  useEffect(() => {
    if (defaultDollars && !amount) setAmount(defaultDollars);
  }, [defaultDollars, amount]);

  // When the charity has configured a card email template, we route invoice
  // sends through send-card-instructions so donors get our branded email
  // (with admin-controlled subject + body + data block). Otherwise we keep
  // the legacy path where Stripe sends its own hosted-invoice email -- this
  // keeps the rollout opt-in and avoids surprising existing charities.
  const cardTemplateConfigured =
    !!charity?.card_subject_template?.trim() ||
    !!charity?.card_body_template_md?.trim() ||
    !!charity?.card_data_block;

  const submit = useMutation({
    mutationFn: async () => {
      const amountCents = Math.round(parseFloat(amount) * 100);
      if (!amountCents || Number.isNaN(amountCents) || amountCents < 100) {
        throw new Error('Enter an amount of at least $1.00');
      }
      if (mode === 'invoice') {
        if (cardTemplateConfigured) {
          return edgeFunctions.sendCardInstructions({
            charity_id: customer.charity_id,
            customer_id: customer.id,
            amount_cents: amountCents,
            mode: 'invoice',
          });
        }
        return edgeFunctions.stripeInvoice({
          charity_id: customer.charity_id,
          customer_id: customer.id,
          amount_cents: amountCents,
          send: true,
        });
      }
      return edgeFunctions.stripeSubscriptionCheckout({
        charity_id: customer.charity_id,
        customer_id: customer.id,
        amount_cents: amountCents,
        interval: 'month',
      });
    },
    onSuccess: (res) => {
      if (mode === 'invoice') {
        // Both paths return a payable URL on different field names. The
        // legacy Stripe-only path returns `{ url }`; the new templated
        // path returns `{ donate_url }`.
        const url =
          (res as { url?: string | null; donate_url?: string }).donate_url ??
          (res as { url?: string | null }).url ??
          null;
        setSentInvoice({ url });
      } else {
        const { url } = res as { url: string };
        if (url) window.open(url, '_blank', 'noopener');
        onClose();
      }
    },
  });

  return (
    <Modal title={title} onClose={onClose}>
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-ink-100 dark:border-ink-800 pb-3">
          <div>
            <div className="text-xs text-ink-500 dark:text-ink-400">Card</div>
            <div className="text-sm font-medium">
              {mode === 'invoice' ? 'Stripe invoice (one-time)' : 'Recurring (monthly)'}
            </div>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="text-accent text-sm"
            disabled={submit.isPending}
          >
            Change
          </button>
        </div>

        {sentInvoice ? (
          <div className="space-y-3">
            <p className="text-sm">
              {cardTemplateConfigured
                ? 'A CharityTooling-branded email with the secure payment link has been sent to the donor.'
                : 'Stripe has emailed the donor a hosted payment link. They can pay by card directly there.'}
            </p>
            {sentInvoice.url && (
              <a
                href={sentInvoice.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-ghost w-full"
              >
                Open hosted invoice
              </a>
            )}
            <button type="button" className="btn-primary w-full" onClick={onClose}>
              Done
            </button>
          </div>
        ) : (
          <>
            {recurringEnabled && (
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-ink-100 dark:bg-ink-800 text-sm">
                <button
                  type="button"
                  onClick={() => setMode('invoice')}
                  className={[
                    'rounded-lg py-2 font-medium transition-colors',
                    mode === 'invoice'
                      ? 'bg-white dark:bg-ink-900 text-ink-900 dark:text-ink-50 shadow-sm'
                      : 'text-ink-500 dark:text-ink-400',
                  ].join(' ')}
                >
                  One-time
                </button>
                <button
                  type="button"
                  onClick={() => setMode('subscription')}
                  className={[
                    'rounded-lg py-2 font-medium transition-colors',
                    mode === 'subscription'
                      ? 'bg-white dark:bg-ink-900 text-ink-900 dark:text-ink-50 shadow-sm'
                      : 'text-ink-500 dark:text-ink-400',
                  ].join(' ')}
                >
                  Recurring monthly
                </button>
              </div>
            )}

            <div>
              <label className="label">Amount (USD)</label>
              <input
                type="number"
                inputMode="decimal"
                step="1"
                min="1"
                className="field"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                autoFocus
              />
            </div>

            <p className="text-xs text-ink-500 dark:text-ink-400">
              {mode === 'invoice'
                ? cardTemplateConfigured
                  ? "We'll email the donor a CharityTooling-branded message with the secure Stripe payment link. Paid amounts and receipts will appear under Donations automatically once the donor pays."
                  : 'Stripe will email the donor a hosted invoice link. Paid amounts and receipts will appear under Donations automatically once the donor pays.'
                : 'Opens Stripe Checkout in a new tab so the donor can confirm their card. The subscription bills monthly until cancelled.'}
            </p>

            {submit.error && <p className="text-red-600 text-sm">{(submit.error as Error).message}</p>}

            <div className="flex gap-2 pt-2">
              <button type="button" className="btn-ghost flex-1" onClick={onClose} disabled={submit.isPending}>
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary flex-1"
                disabled={!amount || submit.isPending}
                onClick={() => submit.mutate()}
              >
                {submit.isPending
                  ? 'Working...'
                  : mode === 'invoice'
                  ? 'Send invoice'
                  : 'Open checkout'}
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

// -----------------------------------------------------------------------------
// EmailPreview: live-updating subject + HTML body panel used inside the
// "Help donor send" sub-flow. The body container scrolls independently and
// uses overscroll-contain so swiping inside the preview doesn't bleed
// through to the modal scroll lock that the parent Modal applies.
// -----------------------------------------------------------------------------

function EmailPreview({ subject, html }: { subject: string; html: string }) {
  return (
    <div className="rounded-xl border border-ink-100 dark:border-ink-800 overflow-hidden">
      <div className="px-3 py-2 border-b border-ink-100 dark:border-ink-800 bg-ink-50 dark:bg-ink-900">
        <div className="text-xs text-ink-500 dark:text-ink-400">Subject</div>
        <div className="text-sm font-medium truncate">{subject}</div>
      </div>
      <div
        className="p-3 max-h-72 overflow-y-auto overscroll-contain prose prose-sm dark:prose-invert"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
