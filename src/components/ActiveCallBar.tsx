import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { endedLine, isLive, liveLine } from '@/lib/phone';
import { dismissActiveCall, endActiveCall, useActiveCall, useCall } from '@/state/phone';

// Follows the call the rep placed through the app (card #7): their phone
// ringing, the press of 1, the sponsor's phone ringing, the call itself, and
// how it ended. It sits above the bottom bar on every screen, so it stays put
// when the rep moves from the Calendar to the sponsor's page mid-call.
export function ActiveCallBar() {
  const active = useActiveCall();
  const call = useCall(active?.callId);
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

  if (!active) return null;

  const words = live ? liveLine(status, active.who) : endedLine(status, call.data?.duration_seconds ?? null);

  return (
    <div className="fixed inset-x-0 bottom-24 z-40 px-3" role="status" aria-live="polite">
      <div className="mx-auto max-w-3xl rounded-xl bg-ink-900 text-white shadow-xl px-4 py-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">{words || 'Call ended.'}</p>
          {live && status !== 'answered' && (
            <p className="text-xs text-ink-300">To stop, hang up your phone.</p>
          )}
        </div>
        {!live && (
          <button type="button" className="shrink-0 text-xs text-ink-200 underline" onClick={dismissActiveCall}>
            Close
          </button>
        )}
      </div>
    </div>
  );
}
