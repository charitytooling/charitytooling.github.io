import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { endedLine, isLive, liveLine, prettyNumber } from '@/lib/phone';
import { dismissActiveCall, endActiveCall, useActiveCall, useCall, useMyRepPhone, usePhoneLine } from '@/state/phone';
import { CallRingingPanel } from './CallRingingPanel';

// Follows the call the rep placed through the app (card #7): their phone
// ringing, the press of 1, the sponsor's phone ringing, the call itself, and
// how it ended. It sits above the bottom bar on every screen, so it stays put
// when the rep moves from the Calendar to the sponsor's page mid-call.
//
// Until the sponsor answers, the same call is shown as a panel in the middle
// of the screen instead (CallRingingPanel): which phone is ringing, by its
// number, and the one key to press. Hide puts the panel away and leaves this
// bar, with Show to bring it back.
export function ActiveCallBar() {
  const { user } = useAuth();
  const active = useActiveCall();
  const call = useCall(active?.callId);
  // The two numbers the panel names. A call picked up again after a reload
  // does not say which charity it is for, so its own row does.
  const charityId = active?.charityId ?? call.data?.charity_id ?? null;
  const line = usePhoneLine(charityId, !!active);
  const mine = useMyRepPhone(user?.id ?? null, !!active);
  const [hiddenFor, setHiddenFor] = useState<string | null>(null);
  const qc = useQueryClient();
  const status = call.data?.status ?? 'starting';
  const live = isLive(status);
  const refreshedFor = useRef<string | null>(null);

  // When the call is over its note is in History: read History again, once.
  const callId = active?.callId ?? null;
  const ended = !!callId && !live && !!call.data;
  useEffect(() => {
    if (!callId || !ended) return;
    if (refreshedFor.current === callId) return;
    refreshedFor.current = callId;
    endActiveCall(callId);
    qc.invalidateQueries({ queryKey: ['notes'] });
    qc.invalidateQueries({ queryKey: ['calls'] });
    qc.invalidateQueries({ queryKey: ['customer'] });
    qc.invalidateQueries({ queryKey: ['approaches'] });
    qc.invalidateQueries({ queryKey: ['approach_signals'] });
    // The note is written a moment after the call ends.
    setTimeout(() => {
      qc.invalidateQueries({ queryKey: ['notes'] });
      qc.invalidateQueries({ queryKey: ['calls'] });
    }, 4000);
  }, [callId, ended, qc]);

  // How it ended stays up for a while, then the bar goes by itself.
  const over = !!active?.over;
  useEffect(() => {
    if (!over) return;
    const close = setTimeout(dismissActiveCall, 20000);
    return () => clearTimeout(close);
  }, [over, callId]);

  const hide = useCallback(() => setHiddenFor(callId), [callId]);

  if (!active) return null;

  // Before the sponsor answers: the rep's phone ringing, the press of 1, the
  // sponsor's phone ringing.
  const connecting = live && status !== 'answered';
  if (connecting && hiddenFor !== callId) {
    return (
      <CallRingingPanel
        status={status}
        who={active.who}
        myNumber={mine.data?.phone_number ?? null}
        lineNumber={line.data?.phone_number ?? null}
        otherNumber={call.data?.other_number ?? null}
        onHide={hide}
      />
    );
  }

  const lineNumber = prettyNumber(line.data?.phone_number);
  const words = live ? liveLine(status, active.who) : endedLine(status, call.data?.duration_seconds ?? null);

  return (
    <div className="fixed inset-x-0 bottom-24 z-40 px-3" role="status" aria-live="polite">
      <div className="mx-auto max-w-3xl rounded-xl bg-ink-900 text-white shadow-xl px-4 py-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">{words || 'Call ended.'}</p>
          {connecting && <p className="text-xs text-ink-300">To stop, hang up your phone.</p>}
          {status === 'rep_missed' && (
            <p className="text-xs text-ink-300">
              If your phone never rang, your phone company may be holding the call back.{' '}
              {lineNumber ? (
                <>
                  Save <span className="whitespace-nowrap tabular-nums">{lineNumber}</span> as a contact and try again.
                </>
              ) : (
                'Save the charity’s number as a contact and try again.'
              )}
            </p>
          )}
        </div>
        {connecting && (
          <button type="button" className="shrink-0 text-xs text-ink-200 underline" onClick={() => setHiddenFor(null)}>
            Show
          </button>
        )}
        {!live && (
          <button type="button" className="shrink-0 text-xs text-ink-200 underline" onClick={dismissActiveCall}>
            Close
          </button>
        )}
      </div>
    </div>
  );
}
