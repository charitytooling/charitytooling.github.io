import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { functionRefusal } from '@/lib/edgeFunctions';
import { prettyNumber, refusalWords, thisDevice, type Call } from '@/lib/phone';
import { dismissActiveCall, followCall, useStartCall } from '@/state/phone';
import { TalkRefused, startTalk, useTalkHere } from '@/state/talk';

// What the call screen shows when the rep's own phone was never picked up
// (card #7): because they pressed "My phone is not ringing", or because the
// ring ran out.
//
// The owner's first test, 2026-12-10: two calls in a row never rang their
// phone, and the third did once the charity's number was saved as a contact.
// A phone that silences callers it does not know gives no sign of it, so the
// screen has to say what to try, and offer the next step from where the rep
// already is: try again, or place the call through this phone or computer.
export function NotRingingHelp({
  told,
  stopping,
  call,
  who,
  customerId,
  charityId,
  charityName,
  myNumber,
  lineNumber,
}: {
  // The rep pressed "My phone is not ringing". False when the ring ran out.
  told: boolean;
  // The call has not ended on our side yet, so a new one would be refused.
  stopping: boolean;
  call: Call;
  who: string;
  customerId: string | null;
  charityId: string | null;
  // The charity the call is placed for, or '' while it is not known.
  charityName: string;
  myNumber: string | null;
  lineNumber: string | null;
}) {
  const start = useStartCall();
  const canTalk = useTalkHere(charityId);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const device = thisDevice();
  const mine = prettyNumber(myNumber);
  const line = prettyNumber(lineNumber);
  const from = charityName || 'The charity';

  // The charity's number as a contact card, for the phone's own contacts.
  const card = useMemo(() => {
    if (!lineNumber) return null;
    const safe = (s: string) => s.replace(/[\;,]/g, (c) => `\\${c}`).replace(/\s+/g, ' ');
    const name = safe(charityName || 'Charity phone line');
    const text = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${name}`,
      `ORG:${name}`,
      `TEL;TYPE=WORK,VOICE:${lineNumber}`,
      'NOTE:Calls I place through CharityTooling ring me from this number first.',
      'END:VCARD',
      '',
    ].join('\r\n');
    return URL.createObjectURL(new Blob([text], { type: 'text/vcard' }));
  }, [lineNumber, charityName]);
  useEffect(() => {
    return () => {
      if (card) URL.revokeObjectURL(card);
    };
  }, [card]);

  const ready = !!customerId && !!charityId;

  async function again() {
    if (!ready || start.isPending) return;
    setError(null);
    try {
      await start.mutateAsync({ charityId: charityId!, customerId: customerId!, contactId: call.contact_id, who });
    } catch (err) {
      const refusal = await functionRefusal(err);
      if (refusal?.error === 'call-in-progress') {
        // Another call of the rep's own is going: show that one.
        if (typeof refusal.call_id === 'string' && refusal.call_id !== call.id) {
          followCall({ callId: refusal.call_id, customerId: '', who: '' });
          return;
        }
        setError('The first call is still stopping. Try again in a few seconds.');
        return;
      }
      setError(refusalWords(refusal?.error));
    }
  }

  async function talkInstead() {
    if (!ready) return;
    setError(null);
    // This screen belongs to the call that never rang. Put it away, so the
    // new call's own screen comes up at the press.
    dismissActiveCall();
    try {
      await startTalk({ charityId: charityId!, customerId: customerId!, contactId: call.contact_id, who });
    } catch (err) {
      if (err instanceof TalkRefused) {
        if (err.word !== 'given-up') alert(refusalWords(err.word));
        return;
      }
      const refusal = await functionRefusal(err);
      if (refusal?.error === 'call-in-progress' && typeof refusal.call_id === 'string') {
        followCall({ callId: refusal.call_id, customerId: '', who: '' });
        return;
      }
      alert(refusalWords(refusal?.error));
    }
  }

  async function copy() {
    if (!lineNumber) return;
    try {
      await navigator.clipboard.writeText(line || lineNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* The number is on the screen to type in. */
    }
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-6">
      <div className="mx-auto w-full max-w-md">
        <p id="call-screen-headline" className="text-xl font-semibold" role="status" aria-live="polite">
          {told ? 'We stopped the call' : 'The call did not go ahead'}
        </p>
        <p className="mt-1 text-sm text-ink-600 dark:text-ink-300">
          {!told && 'You did not pick up and press 1. '}
          {who ? `${who} was not rung` : 'Nobody else was rung'}, and nothing was added to History.
          {told && stopping && ' Your phone may still ring for a few seconds.'}
        </p>

        <p className="mt-5 text-sm font-semibold">If your phone never rang</p>
        <ol className="mt-2 space-y-3 text-sm">
          <li className="rounded-xl bg-ink-50 px-3 py-3 dark:bg-ink-800/60">
            <p className="font-medium">1. Save the number that calls you as a contact</p>
            <p className="mt-1 text-ink-600 dark:text-ink-300">
              {from} rings you from{' '}
              {line ? <span className="whitespace-nowrap font-semibold tabular-nums">{line}</span> : 'its own number'}. Many
              phones silence callers they do not know, or send them to voicemail, without a sound.
            </p>
            {lineNumber && (
              <div className="mt-2 flex flex-wrap gap-2">
                {card && (
                  <a className="btn-ghost text-xs" href={card} download="charity-phone-line.vcf">
                    Save as a contact
                  </a>
                )}
                <button type="button" className="btn-ghost text-xs" onClick={copy}>
                  {copied ? 'Copied' : 'Copy the number'}
                </button>
              </div>
            )}
          </li>
          <li className="rounded-xl bg-ink-50 px-3 py-3 dark:bg-ink-800/60">
            <p className="font-medium">2. Check the number we ring</p>
            <p className="mt-1 text-ink-600 dark:text-ink-300">
              {mine ? (
                <>
                  We ring <span className="whitespace-nowrap font-semibold tabular-nums">{mine}</span>. If that is not the
                  phone in your hand, change it in{' '}
                </>
              ) : (
                'The phone we ring is the one you saved in '
              )}
              <Link to="/settings?section=phone" className="text-accent underline" onClick={dismissActiveCall}>
                Settings
              </Link>
              .
            </p>
          </li>
          <li className="rounded-xl bg-ink-50 px-3 py-3 dark:bg-ink-800/60">
            <p className="font-medium">3. Check the phone itself</p>
            <p className="mt-1 text-ink-600 dark:text-ink-300">
              Do Not Disturb or a Focus, a call-blocking app, or no signal will each keep it quiet.
            </p>
          </li>
        </ol>

        {error && (
          <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100" role="alert">
            {error}
          </p>
        )}

        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            className="btn-primary flex-col gap-0 py-2 leading-tight"
            disabled={!ready || stopping || start.isPending}
            onClick={again}
          >
            <span className="text-sm font-semibold">
              {start.isPending ? 'Calling...' : stopping ? 'Stopping the first call...' : 'Try again'}
            </span>
            <span className="text-[11px] font-normal opacity-90">rings my phone</span>
          </button>
          {canTalk && (
            <button
              type="button"
              className="btn-ghost flex-col gap-0 py-2 leading-tight"
              disabled={!ready || stopping || start.isPending}
              onClick={talkInstead}
            >
              <span className="text-sm font-semibold">Call here instead</span>
              <span className="text-[11px] font-normal opacity-90">through this {device}, no phone rings</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
