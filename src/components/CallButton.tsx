import { useState, type ReactNode } from 'react';
import { functionRefusal } from '@/lib/edgeFunctions';
import { askConfirm } from '@/components/ConfirmDialog';
import { refusalWords, usNumber } from '@/lib/phone';
import { followCall, useActiveCall, useAppCalling, useStartCall } from '@/state/phone';
import { useAuth } from '@/auth/AuthProvider';

// The Call button, on a sponsor's page and on a Calendar row (card #7).
//
// When the charity has a line and the rep has proved the phone they answer
// on, Call rings the rep's own phone and the line then connects the sponsor
// from the charity's number. The call, its recording and its transcript file
// themselves in History.
//
// For everyone else it is what it always was: a link that opens the rep's own
// dialer, with `onDialerNote` writing the "Initiated call" note.
export function CallButton({
  className,
  charityId,
  customerId,
  contactId,
  phone,
  who,
  lockedFor,
  noPhoneTitle,
  onDialerNote,
  children = 'Call',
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
  // null. Call asks first; it does not refuse.
  lockedFor: string | null;
  noPhoneTitle?: string;
  onDialerNote: () => void;
  children?: ReactNode;
}) {
  const { user } = useAuth();
  const calling = useAppCalling(charityId, user?.id ?? null);
  const start = useStartCall();
  const active = useActiveCall();
  const [error, setError] = useState<string | null>(null);

  const blocked = !phone;
  const title = !phone ? noPhoneTitle : lockedFor ? `You are locked in here for ${lockedFor}` : undefined;
  // A rep locked in elsewhere is asked before the call goes (card #6).
  const goAhead = async () =>
    !lockedFor ||
    (await askConfirm(`You are locked in with this sponsor for ${lockedFor}. Call anyway?`, { confirmLabel: 'Call anyway' }));
  // The line calls US numbers only. Anything else keeps the rep's own dialer.
  const throughApp = calling.ready && !!usNumber(phone);

  if (!throughApp) {
    return (
      <a
        className={className}
        href={!blocked ? `tel:${phone}` : undefined}
        aria-disabled={blocked}
        title={title ?? phone ?? undefined}
        onClick={async (e) => {
          if (blocked) {
            e.preventDefault();
            return;
          }
          if (lockedFor) {
            // The question is the app's own and answers later than the link
            // would have opened. So hold the link, ask, and open the dialer
            // from the answer: the tap on "Call anyway" is what opens it.
            e.preventDefault();
            if (!(await goAhead())) return;
            onDialerNote();
            window.location.href = `tel:${phone}`;
            return;
          }
          // Fire-and-forget so the dialer launch is not held up.
          onDialerNote();
        }}
      >
        {children}
      </a>
    );
  }

  const going = !!active && !active.over;
  const busy = start.isPending || going;
  return (
    <button
      type="button"
      className={className}
      disabled={blocked || busy}
      aria-disabled={blocked || busy}
      title={
        title ??
        error ??
        (going ? 'A call is already going' : 'Rings your phone, then connects the call from the charity’s number')
      }
      onClick={async () => {
        if (blocked || busy || !(await goAhead())) return;
        setError(null);
        try {
          await start.mutateAsync({ charityId, customerId, contactId, who });
        } catch (err) {
          const refusal = await functionRefusal(err);
          // A call from before a reload is still going: show it again.
          if (refusal?.error === 'call-in-progress' && typeof refusal.call_id === 'string') {
            followCall({ callId: refusal.call_id, customerId: '', who: '' });
            return;
          }
          const words = refusalWords(refusal?.error);
          setError(words);
          alert(words);
        }
      }}
    >
      {start.isPending ? 'Calling...' : children}
    </button>
  );
}
