import { MessageMacros } from '@/components/MessageMacros';
import { useFieldValues } from '@/state/fields';
import { OutreachReview } from './OutreachReview';
import type { Meeting } from '@/state/meetings';
import { MeetingDraft, meetingMessage, useMeetingDraft } from './MeetingDraft';
import { useState } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { DraftChoice, Recipient, Refused, useOutgoingDraft } from './DraftRecovery';
import type { Destination } from './outgoingDraft';
import { messageOutreach, type Outreach } from './outreach';
import { usePendingAddress } from './ContactEdits';
import { MessageAddresses } from './MessageAddresses';
import { MessageDialog } from './MessageDialog';
import { functionRefusal } from '@/lib/edgeFunctions';
import { prettyNumber } from '@/lib/phone';
import { TEXT_MAX_CHARS, firstTextTail, textRefusalWords } from '@/lib/texts';
import { useSendText, useTextNumber } from '@/state/texts';

// The small window a rep writes a text in (card #7, step 5). The text goes
// from the charity's own number, and it and its delivery show in History.
//
// Three things it will not let a rep miss: a number that has said STOP is
// not offered a box at all; the first text to a number needs the rep's tick
// that the person agreed to be texted; and the first text ends with the
// charity's name and how to stop, which the phone-text function adds.
type TextProps = {
  charityId: string;
  customerId: string;
  contactId: string | null;
  // Who is being texted: the person's name, or the sponsor's.
  who: string;
  sponsorName: string;
  person?: { first_name: string | null; last_name: string | null } | null;
  // Their number, a plus and the digits.
  number: string;
  charityName: string;
  lineNumber: string;
  // Card #6: the other charity this rep is locked in for at this sponsor.
  lockedFor: string | null;
  // Whether this sponsor's History already holds a text that went out to
  // this number, so the first-text ending is not promised twice.
  hasEarlierTexts: boolean;
  recipientChanged?: boolean;
  initialMessage?: string;
  updatedMeeting?: Meeting;
  onSent?: (to: Outreach) => void;
  onClose: () => void;
};

export function TextComposer(props: TextProps) {
  const { user } = useAuth();
  if (!user) return null;
  const to: Destination = { user: user.id, charity: props.charityId, sponsor: props.customerId,
    person: props.contactId, address: props.number, channel: 'text' };
  return (
    <Recipient key={JSON.stringify([to, props.lineNumber, props.updatedMeeting?.id])} to={to} onClose={props.onClose}>
      {(id) => <TextEditor {...props} draftId={id} to={to} />}
    </Recipient>
  );
}

function TextEditor({
  draftId, to,
  charityId,
  customerId,
  contactId,
  who, sponsorName, person,
  number,
  charityName,
  lineNumber,
  lockedFor,
  hasEarlierTexts,
  recipientChanged,
  initialMessage,
  updatedMeeting,
  onSent,
  onClose,
}: TextProps & { draftId: string; to: Destination }) {
  const fields = useFieldValues(charityId);
  const known = useTextNumber(charityId, number, true);
  const send = useSendText();
  const [words, setWords] = useState(initialMessage ?? '');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const optedOut = !!known.data?.opted_out_at;
  const needsTick = !known.isLoading && !known.data?.agreed_at;
  const length = [...words.trim()].length;
  const tooLong = length > TEXT_MAX_CHARS;
  const draft = useMeetingDraft({
    charity: charityId, sponsor: customerId, person: contactId, channel: 'text', draftId,
    onMade: () => recovery.discard(),
    body: words, setBody: setWords, onCanceled: () => setError(null), enabled: !initialMessage && !optedOut && !known.isLoading,
  });
  const recoverable = !initialMessage && !updatedMeeting && !draft.meeting;
  const recovery = useOutgoingDraft(draftId, to, { subject: '', body: words }, recoverable, length > 0);
  const closeDraft = () => {
    if (recovery.offer) onClose();
    else void recovery.leave(() => void draft.close(onClose));
  };
  const missingLink = updatedMeeting && !words.includes(updatedMeeting.meet_url);
  const pending = usePendingAddress(contactId, 'phone');
  const canSend = !pending && !recipientChanged && !optedOut && !recovery.review && !missingLink && !draft.blockSend && length > 0 && !tooLong && (!needsTick || agreed) && !recovery.busy && !known.isLoading;

  const feedback = recovery.busy ? 'Sending text…'
    : recovery.review ? ''
    : pending ? 'Check the phone change in Details before sending.'
    : recipientChanged ? 'This phone number changed. Copy your draft and start a new text to the updated number.'
    : tooLong ? `Shorten your text to ${TEXT_MAX_CHARS} characters.`
    : missingLink || draft.missing ? 'Restore the meeting link before sending.'
    : draft.blockSend ? 'Review the meeting above before sending.'
    : !length ? 'Write a message to send.'
    : needsTick && !agreed ? 'Confirm permission to send this text.' : '';

  async function onSend() {
    if (!canSend) return;
    setError(null);
    try {
      const meeting = draft.meeting ?? updatedMeeting;
      const result = await send.mutateAsync({ charityId, customerId, contactId, body: words, agreed: needsTick && agreed,
        meeting: meeting ? meetingMessage(meeting, number) : undefined });
      if (!result?.ok) throw new Error('No confirmation received.');
      draft.sent();
      if (!recovery.isCurrent()) return;
      onClose();
      const outreach = messageOutreach(to, words, !!meeting, result.status);
      if (outreach) onSent?.(outreach);
    } catch (err) {
      const refusal = await functionRefusal(err);
      const review = OutreachReview.fromCode(refusal?.error);
      if (review) throw review;
      setError(refusal ? textRefusalWords(refusal.error, typeof refusal.code === 'number' ? refusal.code : null) : null);
      // The number may have said STOP since the window opened.
      void known.refetch();
      if (refusal && ['opted-out', 'need-agreement', 'too-long', 'meeting-changed', 'texts-off', 'no-number'].includes(refusal.error)) {
        throw new Refused();
      }
      throw err;
    }
  }

  return (
    <MessageDialog title={`Text ${who}`} onClose={closeDraft}>
      <div className="min-w-0 space-y-3 [overflow-wrap:anywhere]">
        <MessageAddresses id="text-recipient" to={prettyNumber(number)}
          from={`${charityName} · ${prettyNumber(lineNumber)}`}>
          Your team can see this text and its delivery status in History.
        </MessageAddresses>
        {lockedFor && (
          <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-ink-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-ink-200">
            You are locked in with this sponsor for {lockedFor}. This text still goes, and the lock stays with{' '}
            {lockedFor}.
          </p>
        )}
        {optedOut ? (
          <>
            <p
              className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
              role="status"
            >
              This number has asked not to be texted: they replied STOP. The line cannot text it again unless they
              text START to {prettyNumber(lineNumber)}. You can still call or email.
            </p>
            <button type="button" className="btn-ghost w-full" onClick={closeDraft}>
              Close
            </button>
          </>
        ) : known.isLoading ? <p role="status">Checking text permissions…</p> : recovery.offer ? (
          <DraftChoice draft={recovery} restore={(saved) => setWords(saved.body)} />
        ) : (
          <fieldset className="min-w-0 space-y-3" disabled={recovery.busy}>
            <MeetingDraft draft={draft} sending={recovery.busy} />
            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="label" htmlFor="text-words">Message</label>
                <MessageMacros charityId={charityId} disabled={!fields.ready || pending || recipientChanged || recovery.busy}
                  draft={{ channel: 'text', body: words, onInsert: setWords, values: {
                    ...fields.values,
                    'customer.display_name': sponsorName,
                    'contact.first_name': person?.first_name ?? '',
                    'contact.last_name': person?.last_name ?? '',
                  } }} />
              </div>
              <textarea
                id="text-words"
                aria-required="true"
                aria-invalid={tooLong || !!missingLink || draft.missing}
                aria-describedby="text-recipient text-limit text-feedback"
                className="field text-base"
                rows={5}
                value={words}
                onChange={(e) => setWords(e.target.value)}
                placeholder="Write as you would from your own phone."
                autoFocus={recovery.focusAfterChoice}
              />
              <p
                id="text-limit"
                className={
                  tooLong
                    ? 'mt-1 text-sm text-red-700 dark:text-red-300'
                    : 'mt-1 text-sm text-ink-600 dark:text-ink-300'
                }
              >
                {length} of {TEXT_MAX_CHARS} characters.{tooLong ? ' That is too long for a text.' : ' No pictures or files.'}
              </p>
            </div>
            {missingLink && (
              <button type="button" className="btn-ghost w-full" onClick={() => setWords((s) => s.trim() + '\n' + updatedMeeting.meet_url)}>
                Restore the meeting link
              </button>
            )}
            {!hasEarlierTexts && (
              <p className="text-sm text-ink-600 dark:text-ink-300">
                The first text to a number ends with a line the app adds: &ldquo;
                {firstTextTail(charityName === 'this charity' ? 'The charity\u2019s name' : charityName)}&rdquo;
              </p>
            )}
            {needsTick && (
              <label className="flex min-h-11 items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  aria-required="true"
                  className="mt-1 h-5 w-5 shrink-0"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                />
                <span>
                  {who} agreed to get texts from {charityName} at this number. Asked once for each number, and kept
                  with your name.
                </span>
              </label>
            )}
            {error && (
              <p className="text-sm text-red-700 dark:text-red-300" role="alert">
                {error}
                {draft.meeting && ' Check the meeting above before retrying. You can also cancel it there.'}
              </p>
            )}
            {recovery.notice}
            {/* Announce changes in validity without reading the count on each keystroke. */}
            <p id="text-feedback" role="status" className="text-sm text-ink-700 dark:text-ink-200 empty:sr-only">{feedback}</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="btn-ghost min-w-0 px-2" onClick={closeDraft}>
                {draft.locked ? 'Close draft' : recoverable && length > 0 && !recovery.failed ? 'Save & close' : 'Cancel'}
              </button>
              <button type="button" className="btn-primary min-w-0 px-2" aria-describedby="text-feedback" onClick={() => void recovery.send(onSend)} disabled={!canSend}>
                {recovery.busy ? 'Sending...' : 'Send text'}
              </button>
            </div>
            {recoverable && !draft.locked && length > 0 && (
              <button type="button" className="btn-ghost w-full" onClick={() => { recovery.discard(); onClose(); }}>Discard draft</button>
            )}
          </fieldset>
        )}
      </div>
    </MessageDialog>
  );
}
