import { useState, type ReactNode } from 'react';
import { functionRefusal } from '@/lib/edgeFunctions';
import { askConfirm } from '@/components/ConfirmDialog';
import { refusalWords, thisDevice, usNumber } from '@/lib/phone';
import { followCall, useActiveCall } from '@/state/phone';
import { TalkRefused, startTalk, useTalkHere } from '@/state/talk';

// Call here, beside Call (card #7). It was first named "Talk here", which did
// not say it is a call; the code, the database and the card keep that name.
// The rep talks through the microphone and speakers of the computer or phone
// the page is open on, and no phone rings on their side. The sponsor's side
// is the same as for Call: the charity's number, the spoken notice, the
// recording, and the call filed in History.
//
// It shows only where it can work: the charity's line has Talk here switched
// on, the browser can use a microphone, and the number is one the line can
// dial. The press is answered at once by the call screen (CallScreen), which
// the bar puts up while the microphone is checked and the call is made.
// Everywhere else there is no second button, and Call is what it always was.
export function TalkButton({
  className,
  charityId,
  customerId,
  contactId,
  phone,
  who,
  lockedFor,
  children = 'Call here',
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
  children?: ReactNode;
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
          : `Places the call through this ${thisDevice()}’s microphone. No phone rings on your side.`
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
            // Cancel was pressed on the call screen: nothing to say.
            if (err.word !== 'given-up') alert(refusalWords(err.word));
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
      {starting ? 'Connecting...' : children}
    </button>
  );
}
