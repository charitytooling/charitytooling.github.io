import { MessageMacros } from '@/components/MessageMacros';
import { OutreachReview } from './OutreachReview';
import { CHARITYTOOLING_FOOTER_HTML } from '../../../supabase/functions/_shared/footer';
import type { Meeting } from '@/state/meetings';
import { inviteLine, MeetingDraft, meetingMessage, useMeetingDraft } from './MeetingDraft';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { usePendingAddress } from './ContactEdits';
import { MessageDialog } from './MessageDialog';
import { Link } from 'react-router-dom';
import { edgeFunctions, functionRefusal, mailServiceSaid } from '@/lib/edgeFunctions';
import {
  MAX_EMAIL_ATTACH_BYTES,
  addToMessage,
  bodyHasLink,
  formatBytes,
  linkAccessLine,
  markdownLink,
  materialKindLine,
  totalFileBytes,
  type Material,
} from '@/lib/materials';
import { gapHome, listWords, openGaps } from '@/lib/fields';
import { meetingLinkLabel, meetingMarkdown, meetingService } from '@/lib/meetingLink';
import { MessageAddresses } from './MessageAddresses';
import { useCharityRow, useFieldValues } from '@/state/fields';
import { useMaterials, useMaterialsTable } from '@/state/materials';
import { useMeetingLink } from '@/state/meetingLink';
import { useIsCharityAdmin } from '@/state/profile';
import { renderTemplate, useTemplates } from '@/state/templates';
import { useAuth } from '@/auth/AuthProvider';
import { DraftChoice, Recipient, Refused, useOutgoingDraft } from './DraftRecovery';
import type { Destination } from './outgoingDraft';
import { messageOutreach, type Outreach } from './outreach';
import type { CustomerRow, CustomerContactRow } from '@/state/customers';
import { displayName, primaryContact, sortedContacts } from '@/state/customers';
import { MeetingFollowUp } from './MeetingFollowUp';

type EmailProps = {
  customer: CustomerRow;
  // The person to start on, when the composer was opened for someone other
  // than the primary person (Email on a Calendar row). Never substitute another address.
  initialContactId?: string | null;
  prepared?: { person: string; address: string; subject: string; body: string };
  reply?: { messageId: string; subject: string; email: string } | null;
  existingMeeting?: Meeting;
  // Card #6. The other charity this rep is locked in for at this sponsor: the
  // email still goes, under a warning. Null when they are free.
  lockedFor?: string | null;
  onSent?: (to: Outreach) => void;
  onClose: () => void;
};

export function EmailComposer(props: EmailProps) {
  const { user } = useAuth();
  const { customer, initialContactId, existingMeeting, reply, onClose } = props;
  // Keep an open draft tied to the exact person and address it started
  // with, even when Update saves a correction in the background.
  const emailContacts = sortedContacts(customer).filter((c) => c.email?.trim());
  const [original, setOriginal] = useState(() =>
    emailContacts.find(c => c.id === (initialContactId ?? primaryContact(customer)?.id)));
  const current = emailContacts.find(c => c.id === original?.id);
  const changed = !current || current.email?.trim() !== original?.email?.trim();
  const chosen = changed ? original : current;
  if (props.prepared && (props.prepared.person !== chosen?.id || props.prepared.address !== chosen?.email?.trim())) {
    return <MessageDialog title="Check recipient" onClose={onClose}>This contact changed. Review the opportunity again.</MessageDialog>;
  }
  if (reply && (!reply.messageId || !reply.subject.trim() || !initialContactId || chosen?.id !== initialContactId ||
      chosen.email?.trim().toLowerCase() !== reply.email.trim().toLowerCase())) return (
    <MessageDialog title="Check recipient" onClose={onClose}>The original sender no longer matches this contact. Check People before replying.</MessageDialog>
  );
  if (!chosen || !user) return (
    <MessageDialog title="Check recipient" onClose={onClose}>This address is no longer available. Check People before writing again.</MessageDialog>
  );
  const to: Destination = { user: user.id, charity: customer.charity_id, sponsor: customer.id,
    person: chosen.id, address: chosen.email!.trim(), channel: 'email', replyToMessageId: reply?.messageId };
  return (
    <Recipient key={JSON.stringify([to, existingMeeting?.id])} to={to} onClose={onClose}>
      {(id) => <EmailEditor {...props} to={to} draftId={id} chosen={chosen} emailContacts={emailContacts} changed={changed} select={id => setOriginal(emailContacts.find(c => c.id === id))} />}
    </Recipient>
  );
}

function EmailEditor({ customer, existingMeeting, prepared, reply, lockedFor, onSent, onClose, to, draftId, chosen, emailContacts, select, changed }: EmailProps & {
  to: Destination; draftId: string; chosen: CustomerContactRow; emailContacts: CustomerContactRow[]; select: (id: string) => void; changed: boolean;
}) {
  const pending = usePendingAddress(chosen.id, 'email');
  const templates = useTemplates(customer.charity_id);
  const usable = (templates.data ?? []).filter((t) => t.kind !== 'donation_receipt');
  const [templateId, setTemplateId] = useState<string | null>(null);
  const recipientName = [chosen.first_name, chosen.last_name].join(' ').trim() || displayName(customer);
  const title = `${reply ? 'Reply by email to' : 'Email'} ${recipientName}`;
  const [newSubject, setSubject] = useState(existingMeeting ? 'Our video call' : prepared?.subject ?? '');
  const subject = reply?.subject ?? newSubject;
  const [body, setBody] = useState(() => existingMeeting ? inviteLine(existingMeeting) : prepared?.body ?? '');
  const [showPreview, setPreview] = useState(false);
  const preview = showPreview && !!body.trim();
  const [includeDonate, setIncludeDonate] = useState(false);
  const [donateAmountUsd, setDonateAmountUsd] = useState('');

  // The charity's library (card #7, step 3). A link is added to the message
  // itself; a file is attached when the email is sent.
  const hasMaterials = useMaterialsTable();
  const library = useMaterials(customer.charity_id, hasMaterials).data ?? [];
  const isAdmin = useIsCharityAdmin(customer.charity_id);
  const [attachedIds, setAttachedIds] = useState<string[]>([]);
  const attached = library.filter((m) => m.kind === 'file' && attachedIds.includes(m.id));
  const attachedBytes = totalFileBytes(attached);
  // The rep's own video call link (card #7, step 4), saved in Settings. It is
  // added to the message itself, the way a library link is.
  const meeting = useMeetingLink();
  const meetingUrl = meeting.data?.url ?? '';
  const meetingInBody = bodyHasLink(body, meetingUrl);
  const meetingKind = meetingUrl ? meetingService(meetingUrl) : null;

  // Set once an email has gone, when there is something left to say or ask:
  // its files did not go with it, or it carried the meeting link and the rep
  // is asked when the call is.
  const [sent, setSent] = useState<{ withoutFiles: boolean; askMeeting: boolean } | null>(null);

  function toggleAttached(m: Material) {
    setAttachedIds((ids) => (ids.includes(m.id) ? ids.filter((x) => x !== m.id) : [...ids, m.id]));
  }

  const charity = useCharityRow(customer.charity_id);
  // The service can override its default address. Never guess it or
  // substitute the inbox that supplied the original message.
  const sender = charity.isLoading ? 'Checking sender…'
    : charity.isError || !charity.data ? 'Charity sender unavailable'
    : [
        charity.data.name,
        charity.data.resend_from_name?.trim(),
        charity.data.resend_from_email?.trim() || 'Default sending address',
      ].filter((part, index, all) => part && all.indexOf(part) === index).join(' · ');
  const stripeReady = charity.data?.stripe_charges_enabled === true;

  // The charity's facts and the rep's own name (to-do card #8). A template
  // is not offered until they have loaded: filled before then, every fact
  // would read as empty.
  const fields = useFieldValues(customer.charity_id);

  // Resolve `{{customer.first_name|last_name|email|phone}}` against the
  // chosen contact for back-compat with existing templates. Also expose
  // `{{contact.*}}` so new templates can be explicit.
  const vars: Record<string, string> = useMemo(
    () => ({
      ...fields.values,
      'customer.first_name': chosen.first_name ?? '',
      'customer.last_name': chosen.last_name ?? '',
      'customer.display_name': displayName(customer),
      'customer.email': chosen.email ?? '',
      'customer.phone': chosen.phone ?? '',
      'contact.first_name': chosen.first_name ?? '',
      'contact.last_name': chosen.last_name ?? '',
      'contact.email': chosen.email ?? '',
      'contact.phone': chosen.phone ?? '',
      'contact.note': chosen.note ?? '',
    }),
    [customer, chosen, fields.values],
  );

  function chooseTemplate(id: string) {
    setTemplateId(id || null);
    const t = usable.find((item) => item.id === id);
    if (t) {
      setSubject(renderTemplate(t.subject, vars));
      setBody(renderTemplate(t.body_md, vars));
    }
  }

  // An email written from nothing is signed too: once the rep's signature has
  // loaded, an untouched blank message starts with it under an empty line.
  const signature = fields.values['rep.signature'] ?? '';
  const draft = useMeetingDraft({
    charity: customer.charity_id, sponsor: customer.id, person: chosen.id, channel: 'email', draftId,
    existing: existingMeeting, email: chosen.email, body, setBody, signature, enabled: !meetingInBody && !!chosen.email,
    onMade: () => {
      recovery.discard();
      setSubject((s) => s.trim() ? s : 'Our video call');
    },
    onCanceled: () => { setPreview(false); send.reset(); },
  });
  const dirty = (!reply && !!subject.trim()) || (!!body.trim() && body !== '\n\n' + signature);
  const recovery = useOutgoingDraft(draftId, to, { subject, body }, !draft.meeting, dirty);
  const signed = useRef(false);
  useEffect(() => {
    if (signed.current || !fields.ready) return;
    signed.current = true;
    if (prepared && signature) {
      setBody(b => b === prepared.body ? b + '\n\n' + signature : b);
      return;
    }
    if (existingMeeting && signature) {
      setBody((b) => b === inviteLine(existingMeeting) ? b + '\n\n' + signature : b);
      return;
    }
    if (signature) setBody((b) => (b === '' ? `\n\n${signature}` : b));
  }, [fields.ready, signature]);

  // A fact that was empty when the template was filled is a `[[...]]` marker
  // in the message. While one is left the email does not send: the rep types
  // the value over the marker, or an admin fills the fact in.
  const gaps = openGaps(`${subject}\n${body}`);
  const subjectGap = gaps.length > 0 && openGaps(subject).length > 0;
  const bodyGap = gaps.length > 0 && openGaps(body).length > 0;
  // Where each gap is closed for good, so the notice points at the right page.
  const gapHomes = new Set(gaps.map(gapHome));

  const qc = useQueryClient();
  const send = useMutation({
    networkMode: 'always',
    retry: false,
    mutationFn: async () => {
      let finalBody = body;
      if (includeDonate && stripeReady) {
        const amountCents = donateAmountUsd
          ? Math.round(parseFloat(donateAmountUsd) * 100)
          : undefined;
        const { url } = await edgeFunctions.stripeCheckout({
          charity_id: customer.charity_id,
          customer_id: customer.id,
          amount_cents: amountCents,
        });
        if (!recovery.isCurrent()) throw new Refused('Reopen the message to check the recipient.');
        finalBody = `${body}\n\n[Donate now](${url})`;
      }
      const bodyHtml = simpleMarkdownToHtml(finalBody);
      // The files to attach, and the links that are still in the message, so
      // the History note can name what was sent.
      const linkIds = library.filter((m) => m.kind === 'link' && bodyHasLink(body, m.url)).map((m) => m.id);
      const materialIds = [...attached.map((m) => m.id), ...linkIds];
      // Whether the meeting link is in the message as it goes.
      const hadMeeting = !draft.meeting && bodyHasLink(body, meetingUrl);
      try {
        const res = await edgeFunctions.sendEmail({
          charity_id: customer.charity_id,
          customer_id: customer.id,
          contact_id: chosen.id,
          ...(draft.meeting ? meetingMessage(draft.meeting, draft.guest ?? '') : {}),
          ...(reply ? { reply_to_message_id: reply.messageId, reply_subject: reply.subject } : { subject }),
          body_html: bodyHtml,
          template_id: templateId ?? undefined,
          ...(materialIds.length > 0 ? { material_ids: materialIds } : {}),
        });
        if (!res?.ok) throw new Error('No confirmation received.');
        return { ...res, hadMeeting, outreach: messageOutreach(to, body, !!draft.meeting) };
      } catch (e) {
        const refusal = await functionRefusal(e);
        const review = OutreachReview.fromCode(refusal?.error);
        if (review) throw review;
        if (reply && refusal?.error === 'missing-fields') throw new Refused('Replying is unavailable. Your email was not sent. Save your draft and try again later.');
        const words = sendRefusalWords(refusal);
        if (words) throw new Refused(words);
        throw e;
      }
    },
    onSuccess: (res) => {
      draft.sent();
      // The send-email Edge Function inserts a notes row and bumps
      // last_contacted_at server-side. Refresh those caches so the History
      // panel and Ledger reflect the change immediately.
      qc.invalidateQueries({ queryKey: ['notes', customer.id] });
      qc.invalidateQueries({ queryKey: ['customer', customer.id] });
      qc.invalidateQueries({ queryKey: ['customers'] });
      qc.invalidateQueries({ queryKey: ['customer_ids_with_open_followups'] });
      qc.invalidateQueries({ queryKey: ['approaches'] });
      qc.invalidateQueries({ queryKey: ['approach_signals'] });
      // A server from before the library sends the email and leaves the files
      // behind. Say so instead of closing as if they went.
      const withoutFiles = attached.length > 0 && (res.attached ?? 0) < attached.length;
      // An email that carried the meeting link asks when the call is.
      if (!recovery.isCurrent()) return;
      if (withoutFiles || res.hadMeeting) {
        setSent({ withoutFiles, askMeeting: res.hadMeeting });
        return;
      }
      onClose();
      if (res.outreach) onSent?.(res.outreach);
    },
  });

  const closeDraft = () => {
    void recovery.leave(() => void draft.close(onClose));
  };
  if (sent) {
    return (
      <MessageDialog title={title} onClose={onClose}>
        <div className="min-w-0 space-y-3 [overflow-wrap:anywhere]">
          {sent.withoutFiles && (
            <p role="alert" className="text-sm text-amber-800 dark:text-amber-300">
              The email was sent, but its {attached.length === 1 ? 'file was' : 'files were'} not attached. The part of
              the app that sends email has not been updated for attachments yet. Tell the owner, and send the{' '}
              {attached.length === 1 ? 'file' : 'files'} another way for now.
            </p>
          )}
          {sent.askMeeting ? (
            <MeetingFollowUp
              customerId={customer.id}
              charityId={customer.charity_id}
              person={chosen}
              // The files line above already says the email went.
              lead={sent.withoutFiles ? '' : 'Sent. '}
              onClose={onClose}
            />
          ) : (
            <button type="button" className="btn-primary w-full" onClick={onClose}>
              Close
            </button>
          )}
        </div>
      </MessageDialog>
    );
  }

  const recipient = (
    <>
      {lockedFor && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-ink-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-ink-200">
          You are locked in with this sponsor for {lockedFor}. This email still goes, and the lock stays with{' '}
          {lockedFor}.
        </p>
      )}
      <MessageAddresses id="outgoing-address" to={chosen.email!.trim()} from={sender}
        change={!changed && !reply && !prepared && emailContacts.length > 1 && (
          <label className="relative inline-flex min-h-11 cursor-pointer items-center overflow-hidden font-medium text-blue-700 focus-within:underline dark:text-blue-300">
            Change
            <select
              id="outgoing-to"
              aria-label="Change email recipient"
              className="absolute inset-0 h-full w-full min-w-0 max-w-full cursor-pointer opacity-0"
              value={chosen.id}
              disabled={draft.locked || recovery.busy}
              onChange={(e) => {
                const id = e.target.value;
                void recovery.leave(() => select(id));
              }}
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
          </label>
        )}>
        {reply && 'The subject stays the same to keep this reply in the email thread.'}
      </MessageAddresses>
    </>
  );
  if (recovery.offer) {
    return (
      <MessageDialog title={title} onClose={onClose}>
        <div className="min-w-0 space-y-3 [overflow-wrap:anywhere]">
          {recipient}
          <DraftChoice email draft={recovery} restore={(saved) => {
            signed.current = true;
            setSubject(saved.subject);
            setBody(saved.body);
          }} />
        </div>
      </MessageDialog>
    );
  }

  const feedback = recovery.busy ? 'Sending email…'
    : recovery.review ? ''
    : pending ? 'Check the email change in Details before sending.'
    : changed ? 'This email address changed. Copy your draft and start a new email to the updated address.'
    : gaps.length ? 'Fill in the marked details before sending.'
    : draft.missing ? 'Restore the meeting link before sending.'
    : draft.blockSend ? 'Review the meeting above before sending.'
    : !subject.trim() && !body.trim() ? 'Add a subject and message to send.'
    : !subject.trim() ? 'Add a subject to send.'
    : !body.trim() || (reply && !dirty) ? 'Add a message to send.' : '';

  return (
    <MessageDialog title={title} onClose={closeDraft}>
      <fieldset className="min-w-0 space-y-3 [overflow-wrap:anywhere]" disabled={recovery.busy}>
        {recipient}
        {usable.length > 0 && (
          <div>
            <label className="label" htmlFor="outgoing-template">Template</label>
            <select
              id="outgoing-template"
              className="field min-w-0 max-w-full truncate"
              value={templateId ?? ''}
              disabled={!fields.ready || draft.locked || recovery.busy}
              onChange={(e) => chooseTemplate(e.target.value)}
            >
              <option value="">(blank)</option>
              {usable.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label className="label" htmlFor="outgoing-subject">Subject</label>
          <input id="outgoing-subject" className="field" value={subject} readOnly={!!reply} onChange={reply ? undefined : (e) => setSubject(e.target.value)}
            autoFocus={!reply && recovery.focusAfterChoice} aria-required="true" aria-invalid={subjectGap}
            aria-describedby={subjectGap ? 'outgoing-address outgoing-gaps' : 'outgoing-address'} />
        </div>
        {gaps.length > 0 && (
          <div id="outgoing-gaps" role="status" className="rounded-lg border border-amber-600/40 bg-amber-500/10 p-2.5 text-sm text-ink-700 dark:text-ink-200">
            <div className="font-semibold text-amber-700 dark:text-amber-400">
              This email is not ready to send
            </div>
            <p>
              {listWords(gaps)} {gaps.length === 1 ? 'is' : 'are'} still open. Type over each [[...]] marker for this
              email.
              {gapHomes.has('charity') && (
                <>
                  {' '}
                  {isAdmin ? (
                    <Link to={`/admin/charities/${customer.charity_id}?section=facts`} className="font-semibold text-accent underline dark:text-blue-300">
                      Or fill the fact in on the charity's page.
                    </Link>
                  ) : (
                    "Or ask an admin to fill the fact in on the charity's page."
                  )}
                </>
              )}
              {gapHomes.has('person') && (
                <>
                  {' '}
                  <Link to={`/update?id=${customer.id}`} className="font-semibold text-accent underline dark:text-blue-300">
                    A person's name is saved under People, on this sponsor's Update page.
                  </Link>
                </>
              )}
              {gapHomes.has('signature') && (
                <>
                  {' '}
                  <Link to="/settings?section=email" className="font-semibold text-accent underline dark:text-blue-300">
                    Edit your signature in Email signature &amp; privacy.
                  </Link>
                </>
              )}
              {gapHomes.has('name') && (
                <>
                  {' '}
                  <Link to="/settings?section=profile" className="font-semibold text-accent underline dark:text-blue-300">
                    Your name is saved in Profile &amp; sign-in.
                  </Link>
                </>
              )}
            </p>
          </div>
        )}
        <MeetingDraft draft={draft} sending={recovery.busy} />
        <div>
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            {preview ? <span className="label">Email preview</span> : <label className="label" htmlFor="outgoing-body">Message</label>}
            {!preview && <MessageMacros charityId={customer.charity_id}
              disabled={!fields.ready || changed || pending || recovery.busy}
              draft={{ channel: 'email', values: vars, body, signature, onInsert: setBody }} />}
            <button type="button" className="min-h-11 text-sm font-medium text-accent dark:text-blue-300"
              disabled={!preview && !body.trim()} aria-expanded={preview}
              aria-controls={preview ? 'outgoing-preview' : 'outgoing-body'} onClick={() => setPreview(!preview)}>
              {preview ? 'Edit message' : 'Preview email'}
            </button>
          </div>
          {preview ? (
            <>
              <MessagePreview body={body} donate={stripeReady && includeDonate} />
              {stripeReady && includeDonate && <p className="text-xs">The donation link is created when you send.</p>}
            </>
          ) : (
            <textarea id="outgoing-body" className="field text-base" rows={7} value={body} autoFocus={!!reply && recovery.focusAfterChoice}
              aria-required="true" aria-invalid={bodyGap || draft.missing} aria-describedby={bodyGap ? 'outgoing-gaps' : undefined}
              placeholder="Write a message. You can use Markdown." onChange={(e) => setBody(e.target.value)} />
          )}
        </div>
        {attached.length > 0 && (
          <ul aria-label="Attachments" className="space-y-1">
            {attached.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="min-w-0 break-words">
                  <span className="mr-1 rounded-full bg-ink-100 px-2 py-0.5 text-[11px] font-semibold text-ink-700 dark:bg-ink-800 dark:text-ink-200">
                    Attached
                  </span>
                  {m.file_name} · {formatBytes(m.size_bytes)}
                </span>
                <button type="button" aria-label={`Remove ${m.file_name}`} className="min-h-11 shrink-0 text-sm text-red-700 dark:text-red-300" onClick={() => toggleAttached(m)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        {hasMaterials && (
          <div className="border-t border-ink-100 dark:border-ink-800 pt-3 space-y-2">
            <div className="label mb-0">Add material</div>
            {library.length === 0 ? (
              <p className="text-sm text-ink-500 dark:text-ink-400">
                The library is empty.{' '}
                {isAdmin ? (
                  <Link to={`/admin/charities/${customer.charity_id}?section=templates`} className="text-accent underline dark:text-blue-300">
                    Add links and files on the charity's page.
                  </Link>
                ) : (
                  'An admin adds links and files on the charity\'s page.'
                )}
              </p>
            ) : (
              <ul aria-label="Available materials" className="divide-y divide-ink-100 dark:divide-ink-800">
                {library.map((m) => {
                  const inBody = m.kind === 'link' && bodyHasLink(body, m.url);
                  const isAttached = attachedIds.includes(m.id);
                  const access = linkAccessLine(m);
                  const tooBig =
                    m.kind === 'file' && !isAttached && attachedBytes + (m.size_bytes ?? 0) > MAX_EMAIL_ATTACH_BYTES;
                  return (
                    <li key={m.id} className="flex items-center justify-between gap-3 py-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium break-words">{m.title}</div>
                        <div className="text-xs text-ink-500 dark:text-ink-400">
                          {materialKindLine(m)}
                          {access && (
                            <>
                              {' · '}
                              <span className={access.tone === 'ok' ? 'text-green-700 dark:text-green-400' : 'text-amber-700 dark:text-amber-400'}>
                                {access.text}
                              </span>
                            </>
                          )}
                          {tooBig && ' · too big to add to this email'}
                        </div>
                      </div>
                      {inBody || isAttached ? (
                        <span className="shrink-0 rounded-full border border-green-600/40 bg-green-600/10 px-2 py-0.5 text-[11px] font-semibold text-green-700 dark:text-green-400">
                          {inBody ? 'Added' : 'Attached'}
                        </span>
                      ) : (
                        <button
                          type="button"
                          aria-label={`${m.kind === 'link' ? 'Add' : 'Attach'} ${m.title}`}
                          className="min-h-11 min-w-11 shrink-0 text-sm bg-white dark:bg-ink-900 border border-ink-200 dark:border-ink-700 rounded-md px-2 py-1 disabled:opacity-50"
                          disabled={tooBig || recovery.busy}
                          onClick={() =>
                            m.kind === 'link'
                              ? setBody((b) => addToMessage(b, markdownLink(m.title, m.url!), signature))
                              : toggleAttached(m)
                          }
                        >
                          {m.kind === 'link' ? 'Add' : 'Attach'}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
        {meeting.data?.available && !draft.locked && !draft.open && (
          <div className="border-t border-ink-100 dark:border-ink-800 pt-3 space-y-2">
            <div className="label mb-0">Meeting link</div>
            {meetingUrl ? (
              <>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="text-sm font-medium break-all">{meetingLinkLabel(meetingUrl)}</div>
                    <div className="text-xs text-ink-500 dark:text-ink-400">
                      Your own video call link{meetingKind ? ` · ${meetingKind}` : ''}
                    </div>
                  </div>
                  {meetingInBody ? (
                    <span className="shrink-0 rounded-full border border-green-600/40 bg-green-600/10 px-2 py-0.5 text-[11px] font-semibold text-green-700 dark:text-green-400">
                      Added
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="min-h-11 shrink-0 text-sm bg-white dark:bg-ink-900 border border-ink-200 dark:border-ink-700 rounded-md px-2 py-1 disabled:opacity-50"
                      disabled={recovery.busy}
                      onClick={() => setBody((b) => addToMessage(b, meetingMarkdown(meetingUrl), signature))}
                    >
                      {draft.status?.available ? 'Use my saved link' : 'Add a meeting link'}
                    </button>
                  )}
                </div>
                {meetingInBody && (
                  <p className="text-xs text-ink-500 dark:text-ink-400">
                    Write the day and time you are offering beside it. Once the email is sent you are asked when the
                    call is, to put it on your calendar.
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-ink-500 dark:text-ink-400">
                You have not saved a meeting link yet.{' '}
                <Link to="/settings?section=phone" className="text-accent underline dark:text-blue-300">
                  Save yours in Settings.
                </Link>
              </p>
            )}
          </div>
        )}
        {stripeReady && (
          <div className="border-t border-ink-100 dark:border-ink-800 pt-3 space-y-2">
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-5 w-5 shrink-0"
                checked={includeDonate}
                onChange={(e) => setIncludeDonate(e.target.checked)}
              />
              Include a "Donate now" Stripe checkout link
            </label>
            {includeDonate && (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label htmlFor="outgoing-amount" className="text-sm text-ink-600 dark:text-ink-300">Suggested amount (USD)</label>
                <input
                  id="outgoing-amount"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="1"
                  className="field min-w-0 sm:w-40"
                  value={donateAmountUsd}
                  onChange={(e) => setDonateAmountUsd(e.target.value)}
                  placeholder="(donor picks)"
                />
              </div>
            )}
          </div>
        )}
        {send.error && !(send.error instanceof OutreachReview) && <p role="alert" className="text-red-700 dark:text-red-300 text-sm">{(send.error as Error).message}
          {draft.meeting && !draft.existing && ' This email and the calendar invitation are separate. Check your calendar before retrying or cancel the meeting above.'}</p>}
        {recovery.notice}
        <p id="email-feedback" role="status" className="text-sm text-ink-700 dark:text-ink-200 empty:sr-only">{feedback}</p>
        <div className="grid grid-cols-2 gap-2 pt-2">
          <button type="button" className="btn-ghost min-w-0 px-2" onClick={closeDraft} disabled={recovery.busy}>
            {draft.locked ? 'Close draft' : dirty && !recovery.failed ? 'Save & close' : 'Cancel'}
          </button>
          <button
            type="button"
            className="btn-primary min-w-0 px-2"
            aria-describedby="email-feedback"
            disabled={pending || changed || !subject.trim() || !body.trim() || (!!reply && !dirty) || gaps.length > 0 || recovery.busy || recovery.review || draft.blockSend}
            onClick={() => void recovery.send(async () => { await send.mutateAsync(); })}
          >
            {recovery.busy ? 'Sending...' : reply ? 'Send reply' : 'Send'}
          </button>
        </div>
        {!draft.locked && dirty && (
          <button type="button" className="btn-ghost w-full" onClick={() => { recovery.discard(); onClose(); }}>Discard draft</button>
        )}
      </fieldset>
    </MessageDialog>
  );
}

// Format the same body the sender uses, but draw just its text and simple
// formatting in the panel. No live links, checkout requests or nested viewport.
function MessagePreview({ body, donate }: { body: string; donate: boolean }) {
  const html = simpleMarkdownToHtml(body) + (donate ? '<p><a>Donate now</a></p>' : '') + CHARITYTOOLING_FOOTER_HTML;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  function render(node: Node, i: number): ReactNode {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    const children = Array.from(node.childNodes, render);
    switch (node.nodeName) {
      case 'P': return <p key={i} className={(node as Element).previousElementSibling?.tagName === 'HR' ? 'text-xs text-ink-500 dark:text-ink-400' : ''}>{children}</p>;
      case 'BR': return <br key={i} />;
      case 'HR': return <hr key={i} className="border-ink-200 dark:border-ink-700" />;
      case 'STRONG': return <strong key={i}>{children}</strong>;
      case 'EM': return <em key={i}>{children}</em>;
      case 'A': return <span key={i} className="text-accent underline dark:text-blue-300">{children}</span>;
      default: return null;
    }
  }
  return (
    <div id="outgoing-preview" role="region" aria-label="Email preview" tabIndex={0} className="space-y-4 rounded-lg border border-ink-200 bg-white p-3 text-base text-ink-900 [overflow-wrap:anywhere] dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100">
      {Array.from(doc.body.childNodes, render)}
    </div>
  );
}

// A refusal from the send function, in words a rep can act on. Null for one
// this screen has no better words for.
function sendRefusalWords(refusal: { error: string; [k: string]: unknown } | null): string | null {
  if (!refusal) return null;
  if (refusal.error === 'reply-unavailable') return 'Your reply was not sent. Check the sender in People and reopen the original email in History.';
  if (refusal.error === 'meeting-changed') return 'The meeting or recipient changed. Check the address and reopen the meeting from your calendar.';
  if (refusal.error === 'attachments-too-large') return 'These files are too big to send in one email. Remove one and send it apart.';
  if (refusal.error === 'material-unavailable') return 'One of the files could not be read from the library. Remove it and try again, or ask an admin to upload it again.';
  if (refusal.error === 'customer-missing-email') return 'This person has no email address.';
  if (refusal.error === 'resend-not-configured') return 'This email was not sent: the mail service is not set up. Tell an admin.';
  // The mail service turned it away. Its own words say why, so they are shown
  // rather than guessed at (card #17's tenth fault was found with none).
  if (refusal.error === 'resend-failed') {
    const said = mailServiceSaid(refusal);
    return said
      ? `This email was not sent: the mail service refused it, and said: “${said}”`
      : 'This email was not sent: the mail service refused it and gave no reason. Try again in a little while; if it keeps happening, tell an admin.';
  }
  if (refusal.error === 'unfilled-field') {
    const names = Array.isArray(refusal.fields) ? refusal.fields.filter((f): f is string => typeof f === 'string') : [];
    return names.length > 0
      ? `This email was not sent: ${listWords(names)} ${names.length === 1 ? 'is' : 'are'} not filled in. Type over the gap, or fill the fact in, and send again.`
      : 'This email was not sent: a fill-in field in it is not filled in.';
  }
  return null;
}

/**
 * Tiny markdown helper - enough for paragraphs, line breaks, and links.
 * For richer templates, replace this with `marked` later.
 */
function simpleMarkdownToHtml(md: string): string {
  const escape = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const blocks = md.split(/\n{2,}/).map((b) => {
    let body = escape(b).replace(/\n/g, '<br/>');
    body = body.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>');
    body = body.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    body = body.replace(/(^|\s)\*([^*]+)\*/g, '$1<em>$2</em>');
    return `<p>${body}</p>`;
  });
  return blocks.join('\n');
}
