import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { endedLine, isLive, liveLine, prettyNumber } from '@/lib/phone';
import { dismissActiveCall, endActiveCall, useActiveCall, useCall, useMyRepPhone, usePhoneLine } from '@/state/phone';
import { hangUpTalk, sendTalkDigit, toggleTalkMute, useTalk } from '@/state/talk';
import { CallRingingPanel } from './CallRingingPanel';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];

// Follows the call the rep placed through the app (card #7): their phone
// ringing, the press of 1, the sponsor's phone ringing, the call itself, and
// how it ended. It sits above the bottom bar on every screen, so it stays put
// when the rep moves from the Calendar to the sponsor's page mid-call.
//
// Until the sponsor answers, the same call is shown as a panel in the middle
// of the screen instead (CallRingingPanel): which phone is ringing, by its
// number, and the one key to press. Hide puts the panel away and leaves this
// bar, with Show to bring it back.
//
// A call the rep talks on through this tab (Talk here) has no phone to mute
// or hang up, so the bar carries those itself: Mute, a keypad for the other
// side's menu, and Hang up.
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
  const [keypadFor, setKeypadFor] = useState<string | null>(null);
  const talk = useTalk();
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

  // The connection in this tab ended: read the call's row now, not at the
  // next tick, so the bar says so at once.
  const browser = active?.via === 'browser';
  const talking = browser && !!talk && talk.callId === callId;
  const wasTalking = useRef(false);
  useEffect(() => {
    if (wasTalking.current && !talking && callId) {
      const again = () => qc.invalidateQueries({ queryKey: ['call', callId] });
      again();
      const soon = setTimeout(again, 1500);
      wasTalking.current = talking;
      return () => clearTimeout(soon);
    }
    wasTalking.current = talking;
  }, [talking, callId, qc]);

  if (!active) return null;

  // Before the sponsor answers: the rep's phone ringing, the press of 1, the
  // sponsor's phone ringing.
  const connecting = live && status !== 'answered';
  if (connecting && hiddenFor !== callId) {
    return (
      <CallRingingPanel
        status={status}
        via={browser ? 'browser' : 'phone'}
        onHangUp={talking ? hangUpTalk : undefined}
        who={active.who}
        myNumber={mine.data?.phone_number ?? null}
        lineNumber={line.data?.phone_number ?? null}
        otherNumber={call.data?.other_number ?? null}
        onHide={hide}
      />
    );
  }

  const lineNumber = prettyNumber(line.data?.phone_number);
  const words = live
    ? liveLine(status, active.who, browser ? 'browser' : 'phone')
    : endedLine(status, call.data?.duration_seconds ?? null);
  const keypad = talking && live && keypadFor === callId;

  return (
    <div className="fixed inset-x-0 bottom-24 z-40 px-3" role="status" aria-live="polite">
      {keypad && (
        <div className="mx-auto mb-2 grid w-44 grid-cols-3 gap-1.5 rounded-xl bg-ink-900 p-2 shadow-xl" role="group" aria-label="Keypad">
          {KEYS.map((k) => (
            <button
              key={k}
              type="button"
              className="rounded-lg bg-ink-700 py-2 text-base font-semibold text-white tabular-nums hover:bg-ink-600"
              onClick={() => sendTalkDigit(k)}
            >
              {k}
            </button>
          ))}
        </div>
      )}
      <div className="mx-auto max-w-3xl rounded-xl bg-ink-900 text-white shadow-xl px-4 py-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">{words || 'Call ended.'}</p>
          {connecting && !browser && <p className="text-xs text-ink-300">To stop, hang up your phone.</p>}
          {talking && live && talk?.quiet && !talk.muted && (
            <p className="text-xs font-semibold text-amber-300">
              Your microphone has gone quiet. The other side may not hear you.
            </p>
          )}
          {talking && live && (
            <p className="text-xs text-ink-300">
              {talk?.muted ? 'You are muted. ' : ''}
              {talk?.mic ? `Microphone: ${talk.mic}. ` : ''}The call lives in this tab. Closing the tab ends it.
            </p>
          )}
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
        {talking && live && (
          <div className="flex shrink-0 items-center gap-3">
            <button type="button" className="text-xs text-ink-200 underline" aria-pressed={!!talk?.muted} onClick={toggleTalkMute}>
              {talk?.muted ? 'Unmute' : 'Mute'}
            </button>
            <button
              type="button"
              className="text-xs text-ink-200 underline"
              aria-expanded={keypad}
              onClick={() => setKeypadFor(keypad ? null : callId)}
            >
              Keypad
            </button>
            <button type="button" className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-500" onClick={hangUpTalk}>
              Hang up
            </button>
          </div>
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
