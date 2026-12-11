import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { endedLine, isLive, liveLine, prettyNumber } from '@/lib/phone';
import { dismissActiveCall, endActiveCall, useActiveCall, useCall, useMyRepPhone, usePhoneLine } from '@/state/phone';
import { hangUpTalk, toggleTalkMute, useTalk, useTalkStarting } from '@/state/talk';
import { useMyCharities } from '@/state/charities';
import { CallScreen } from './CallScreen';

// Follows the call the rep placed through the app (card #7), from the press
// of the button to how it ended, on every screen.
//
// The call is shown on the call screen (CallScreen): how it is getting on,
// then, once the sponsor answers, the call script and the FAQ to read from.
// Hide puts the screen away and leaves this bar above the bottom bar, with
// Show to bring it back, so the rep can read the sponsor's page or move to
// the Calendar mid-call. A call that ends while the screen is up stays up,
// saying how it ended, until the rep closes it.
//
// A call the rep talks on through this page (Talk here) has no phone to mute
// or hang up, so the screen carries those: Mute, a keypad for the other
// side's menu, and Hang up. The bar keeps Mute and Hang up.
export function ActiveCallBar() {
  const { user } = useAuth();
  const active = useActiveCall();
  const call = useCall(active?.callId);
  // The two numbers the panel names. A call picked up again after a reload
  // does not say which charity it is for, so its own row does.
  const charityId = active?.charityId ?? call.data?.charity_id ?? null;
  const line = usePhoneLine(charityId, !!active);
  // The charity by name, for a rep who is in more than one.
  const { data: myCharities } = useMyCharities();
  const nameOf = (id: string | null) => myCharities?.find((c) => c.id === id)?.name ?? '';
  const mine = useMyRepPhone(user?.id ?? null, !!active);
  const [hiddenFor, setHiddenFor] = useState<string | null>(null);
  const talk = useTalk();
  // Talk here was pressed and the call does not exist yet.
  const starting = useTalkStarting();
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

  // How it ended stays on the bar for a while, then the bar goes by itself.
  // The screen does not: a rep may still be ticking the script.
  const over = !!active?.over;
  const onBar = hiddenFor === callId;
  useEffect(() => {
    if (!over || !onBar) return;
    const close = setTimeout(dismissActiveCall, 20000);
    return () => clearTimeout(close);
  }, [over, onBar, callId]);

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

  if (!active) {
    // The press of Talk here is answered at once, before there is a call.
    if (!starting) return null;
    return (
      <CallScreen
        via="browser"
        who={starting.who}
        starting={starting}
        call={null}
        talk={null}
        myNumber={null}
        lineNumber={null}
        customerId={starting.customerId}
        charityId={starting.charityId}
        charityName={nameOf(starting.charityId)}
        onHide={hide}
        onClose={dismissActiveCall}
      />
    );
  }

  const connecting = live && status !== 'answered';
  if (!onBar) {
    return (
      <CallScreen
        via={browser ? 'browser' : 'phone'}
        who={active.who}
        starting={null}
        call={call.data ?? null}
        talk={talking ? talk : null}
        myNumber={mine.data?.phone_number ?? null}
        lineNumber={line.data?.phone_number ?? null}
        // A call picked up again after a reload does not say whose it is; its row does.
        customerId={active.customerId || call.data?.customer_id || null}
        charityId={charityId}
        charityName={nameOf(charityId)}
        onHide={hide}
        onClose={dismissActiveCall}
      />
    );
  }

  const lineNumber = prettyNumber(line.data?.phone_number);
  const words = live
    ? liveLine(status, active.who, browser ? 'browser' : 'phone')
    : endedLine(status, call.data?.duration_seconds ?? null);

  return (
    <div className="fixed inset-x-0 bottom-24 z-40 px-3" role="status" aria-live="polite">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl bg-ink-900 px-4 py-3 text-white shadow-xl">
        <div className="min-w-0 flex-1 basis-48">
          <p className="text-sm font-medium">{words || 'Call ended.'}</p>
          {connecting && !browser && <p className="text-xs text-ink-300">To stop, hang up your phone.</p>}
          {talking && live && talk?.quiet && !talk.muted && (
            <p className="text-xs font-semibold text-amber-300">
              Your microphone has gone quiet. The other side may not hear you.
            </p>
          )}
          {talking && live && talk?.muted && <p className="text-xs text-ink-300">You are muted. They cannot hear you.</p>}
          {status === 'rep_missed' && (
            <p className="text-xs text-ink-300">
              If your phone never rang, it may be silencing callers it does not know.{' '}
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
        {live && (
          <div className="flex shrink-0 items-center gap-3">
            {talking && (
              <button type="button" className="text-xs text-ink-200 underline" aria-pressed={!!talk?.muted} onClick={toggleTalkMute}>
                {talk?.muted ? 'Unmute' : 'Mute'}
              </button>
            )}
            {talking && (
              <button type="button" className="rounded-md bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-500" onClick={hangUpTalk}>
                Hang up
              </button>
            )}
            <button
              type="button"
              className="rounded-md bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-900 hover:bg-ink-100"
              onClick={() => setHiddenFor(null)}
            >
              {connecting ? 'Show' : 'Script and FAQ'}
            </button>
          </div>
        )}
        {!live && (
          <div className="flex shrink-0 items-center gap-3">
            {status === 'rep_missed' && (
              <button
                type="button"
                className="rounded-md bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-900 hover:bg-ink-100"
                onClick={() => setHiddenFor(null)}
              >
                What to try
              </button>
            )}
            <button type="button" className="text-xs text-ink-200 underline" onClick={dismissActiveCall}>
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
