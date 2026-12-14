import type { Meeting } from '@/state/meetings';
import { MeetingDraft, meetingMessage, useMeetingDraft } from './MeetingDraft';
import { useState } from 'react';
import { Modal } from '@/components/Modal';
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
export function TextComposer({
  charityId,
  customerId,
  contactId,
  who,
  number,
  charityName,
  lineNumber,
  lockedFor,
  hasEarlierTexts,
  initialMessage,
  updatedMeeting,
  onClose,
}: {
  charityId: string;
  customerId: string;
  contactId: string | null;
  // Who is being texted: the person's name, or the sponsor's.
  who: string;
  // Their number, a plus and the digits.
  number: string;
  charityName: string;
  lineNumber: string;
  // Card #6: the other charity this rep is locked in for at this sponsor.
  lockedFor: string | null;
  // Whether this sponsor's History already holds a text that went out to
  // this number, so the first-text ending is not promised twice.
  hasEarlierTexts: boolean;
  initialMessage?: string;
  updatedMeeting?: Meeting;
  onClose: () => void;
}) {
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
    charity: charityId, sponsor: customerId, person: contactId, channel: 'text',
    body: words, setBody: setWords, onCanceled: () => setError(null), enabled: !initialMessage && !optedOut && !known.isLoading,
  });
  const closeDraft = () => { if (!send.isPending) void draft.close(onClose); };
  const missingLink = updatedMeeting && !words.includes(updatedMeeting.meet_url);
  const canSend = !optedOut && !missingLink && !draft.blockSend && length > 0 && !tooLong && (!needsTick || agreed) && !send.isPending && !known.isLoading;

  async function onSend() {
    if (!canSend) return;
    setError(null);
    try {
      const meeting = draft.meeting ?? updatedMeeting;
      await send.mutateAsync({ charityId, customerId, contactId, body: words, agreed: needsTick && agreed,
        meeting: meeting ? meetingMessage(meeting, number) : undefined });
      onClose();
    } catch (err) {
      const refusal = await functionRefusal(err);
      setError(textRefusalWords(refusal?.error, typeof refusal?.code === 'number' ? refusal.code : null));
      // The number may have said STOP since the window opened.
      void known.refetch();
    }
  }

  return (
    <Modal title={`Text ${who}`} onClose={closeDraft}>
      <div className="min-w-0 space-y-3 [overflow-wrap:anywhere]">
        <p id="text-recipient" className="text-sm text-ink-600 dark:text-ink-300">
          To {prettyNumber(number)}, from {charityName}&rsquo;s number, {prettyNumber(lineNumber)}. The text and
          whether it was delivered are kept in History, where the whole charity can read them.
        </p>
        {lockedFor && (
          <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-ink-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-ink-200">
            You are locked in with this sponsor for {lockedFor}. This text still goes, and the lock stays with{' '}
            {lockedFor}.
          </p>
        )}
        <MeetingDraft draft={draft} sending={send.isPending} />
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
        ) : (
          <>
            <div>
              <label className="label" htmlFor="text-words">
                Message
              </label>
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
                autoFocus
              />
              <p
                id="text-limit"
                className={
                  tooLong
                    ? 'mt-1 text-xs text-red-700 dark:text-red-300'
                    : 'mt-1 text-xs text-ink-500 dark:text-ink-400'
                }
              >
                {length} of {TEXT_MAX_CHARS} characters.{tooLong ? ' That is too long for a text.' : ' No pictures or files.'}
              </p>
              {/* Announce changes in validity without speaking the count after every keystroke. */}
              <span id="text-feedback" role="status" className="sr-only">
                {tooLong ? `Shorten your text to ${TEXT_MAX_CHARS} characters.`
                  : missingLink || draft.missing ? 'Restore the meeting link before sending.'
                  : send.isPending ? 'Sending text…' : ''}
              </span>
            </div>
            {missingLink && (
              <button type="button" className="btn-ghost w-full" onClick={() => setWords((s) => s.trim() + '\n' + updatedMeeting.meet_url)}>
                Restore the meeting link
              </button>
            )}
            {!hasEarlierTexts && (
              <p className="text-xs text-ink-500 dark:text-ink-400">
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
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="btn-ghost min-w-0 px-2" onClick={closeDraft}>
                {draft.locked ? 'Close draft' : 'Cancel'}
              </button>
              <button type="button" className="btn-primary min-w-0 px-2" onClick={onSend} disabled={!canSend}>
                {send.isPending ? 'Sending...' : 'Send text'}
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
