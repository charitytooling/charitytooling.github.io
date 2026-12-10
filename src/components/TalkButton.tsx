import { useState } from 'react';
import { functionRefusal } from '@/lib/edgeFunctions';
import { askConfirm } from '@/components/ConfirmDialog';
import { refusalWords, usNumber } from '@/lib/phone';
import { followCall, useActiveCall } from '@/state/phone';
import { TalkRefused, startTalk, useTalkHere } from '@/state/talk';

// Talk here, beside Call (card #7). The rep talks through this computer's
// microphone and speakers, and no phone rings on their side. The sponsor's
// side is the same as for Call: the charity's number, the spoken notice, the
// recording, and the call filed in History.
//
// It shows only where it can work: the charity's line has Talk here switched
// on, the browser is on a computer with a microphone, and the number is one
// the line can dial. Everywhere else there is no second button, and Call is
// what it always was.
export function TalkButton({
  className,
  charityId,
  customerId,
  contactId,
  phone,
  who,
  lockedFor,
}: {
  className: string;
  charityId: string;
  customerId: string;
  // The person being called, when there is one.
  contactId: string | null;
  // The number as it is written on the record, or null when there is none.
  phone: string | null;
  // Who the bar says is being called: the person's name, or the sponsor's.
  who: string;
  // Card #6: the other charity this rep is locked in for at this sponsor, or
  // null. Asked first, as Call does.
  lockedFor: string | null;
}) {
  const offered = useTalkHere(charityId);
  const active = useActiveCall();
  const [starting, setStarting] = useState(false);

  if (!offered || !usNumber(phone)) return null;

  const going = !!active && !active.over;
  const busy = starting || going;
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      aria-disabled={busy}
      title={
        going
          ? 'A call is already going'
          : 'Talk through this computer’s microphone. No phone rings on your side.'
      }
      onClick={async () => {
        if (busy) return;
        if (
          lockedFor &&
          !(await askConfirm(`You are locked in with this sponsor for ${lockedFor}. Call anyway?`, {
            confirmLabel: 'Call anyway',
          }))
        ) {
          return;
        }
        setStarting(true);
        try {
          await startTalk({ charityId, customerId, contactId, who });
        } catch (err) {
          if (err instanceof TalkRefused) {
            alert(refusalWords(err.word));
            return;
          }
          const refusal = await functionRefusal(err);
          // A call from before a reload is still going: show it again.
          if (refusal?.error === 'call-in-progress' && typeof refusal.call_id === 'string') {
            followCall({ callId: refusal.call_id, customerId: '', who: '' });
            return;
          }
          alert(refusalWords(refusal?.error));
        } finally {
          setStarting(false);
        }
      }}
    >
      {starting ? 'Connecting...' : 'Talk here'}
    </button>
  );
}
