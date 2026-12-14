import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { endedLine, isLive, liveLine, prettyNumber } from '@/lib/phone';
import { dismissActiveCall, endActiveCall, useActiveCall, useCall, useMyRepPhone, usePhoneLine } from '@/state/phone';
import { hangUpTalk, toggleTalkMute, useTalk, useTalkStarting } from '@/state/talk';
import { useMyCharities } from '@/state/charities';
import { CallScreen, CallTimer, PhoneIcon } from './CallScreen';

// Follows the call the rep placed through the app (card #7), from the press
// of the button to how it ended, on every screen.
//
// The call is shown on the call screen (CallScreen): how it is getting on,
// then, once the sponsor answers, the call script and the FAQ to read from.
// Minimize leaves a bar above navigation that reopens the call controls.
// The rep can read the sponsor's page or move to
// the Calendar mid-call. A call that ends while the screen is up stays up,
// saying how it ended, until the rep closes it.
//
// A call the rep talks on through this page (Talk here) has no phone to mute
// or hang up, so the screen carries those: Mute, a keypad for the other
// side’s menu, and Hang up. On phones, Hang up stays inside the call screen,
// away from the thumb switching between the sponsor’s pages.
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

  // Only auto-dismiss calls that never connected. An answered call may
  // have a script edit or an unfinished FAQ open when the other side hangs up.
  const over = !!active?.over;
  const onBar = !!callId && hiddenFor === callId;
  const answered = !!call.data?.answered_at;
  useEffect(() => {
    if (!over || !onBar || answered) return;
    const close = setTimeout(dismissActiveCall, 20000);
    return () => clearTimeout(close);
  }, [over, onBar, callId, answered]);

  // Keep the last field reachable even if a warning wraps, the phone rotates,
  // or the user increases their text size.
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el || !onBar) return;
    const style = document.documentElement.style;
    const measure = () => style.setProperty('--call-bar-height', el.offsetHeight + 'px');
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      style.removeProperty('--call-bar-height');
    };
  }, [onBar]);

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
  const lineNumber = prettyNumber(line.data?.phone_number);
  const words = live
    ? liveLine(status, active.who, browser ? 'browser' : 'phone')
    : endedLine(status, call.data?.duration_seconds ?? null);

  const show = () => setHiddenFor(null);
  return (
    <>
      <CallScreen
        key={active.callId}
        minimized={onBar}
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
      {onBar && (
        <div ref={bar} data-call-bar className="fixed inset-x-0 above-tabs z-40 lg:px-3 lg:pb-2">
          {live ? (
            <div className="mx-auto flex max-w-3xl items-center gap-2 bg-emerald-950 px-3 py-1.5 text-white shadow-lg lg:rounded-xl">
              <button
                type="button"
                className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-1 text-left hover:bg-emerald-900"
                aria-label={active.who ? `Show call controls for ${active.who}` : 'Show call controls'}
                aria-haspopup="dialog"
                onClick={show}
              >
                <PhoneIcon className="h-5 w-5 shrink-0 text-emerald-200" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{active.who || 'Call'}</span>
                  {connecting ? (
                    <span className="block text-xs [overflow-wrap:anywhere]">{words}</span>
                  ) : (
                    <span className="block text-xs text-emerald-100">
                      <CallTimer key={active.callId} callId={active.callId} answeredAt={call.data?.answered_at ?? null} />
                      {' · Recorded · '}<span className="lg:hidden">Controls</span><span className="hidden lg:inline">Script and FAQ</span>
                    </span>
                  )}
                  {talking && talk?.quiet && !talk.muted && (
                    <span className="block text-xs font-semibold text-amber-200">Your microphone has gone quiet. They may not hear you.</span>
                  )}
                </span>
                <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="m6 15 6-6 6 6" />
                </svg>
              </button>
              <span role="status" className="sr-only">
                {words} {talking && (talk?.muted ? 'You are muted.' : talk?.quiet ? 'Your microphone has gone quiet.' : '')}
              </span>
              {talking && (
                <>
                  <button type="button" className="min-h-11 shrink-0 rounded-lg bg-white px-3 text-sm font-semibold text-emerald-950 aria-pressed:bg-amber-200"
                    aria-pressed={!!talk?.muted} disabled={connecting} onClick={toggleTalkMute}>
                    {talk?.muted ? 'Unmute' : 'Mute'}
                  </button>
                  <button type="button" className="hidden min-h-11 shrink-0 rounded-lg bg-red-600 px-3 text-sm font-semibold text-white hover:bg-red-500 lg:block" onClick={hangUpTalk}>
                    Hang up
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-3 bg-ink-900 px-3 py-1.5 text-white shadow-xl lg:rounded-xl">
              <div className="min-w-0 flex-1 basis-48" role="status">
                <p className="text-sm font-medium">{words || 'Call ended.'}</p>
                {status === 'rep_missed' && (
                  <p className="text-xs text-ink-300">
                    If your phone never rang, it may be silencing callers it does not know.{' '}
                    {lineNumber ? (
                      <>Save <span className="whitespace-nowrap tabular-nums">{lineNumber}</span> as a contact and try again.</>
                    ) : (
                      'Save the charity’s number as a contact and try again.'
                    )}
                  </p>
                )}
              </div>
              {(answered || status === 'rep_missed') && (
                <button type="button" className="min-h-11 rounded-lg bg-white px-3 text-sm font-semibold text-ink-900" onClick={show}>
                  {answered ? 'Review call' : 'What to try'}
                </button>
              )}
              <button type="button" className="min-h-11 px-2 text-sm text-ink-200 underline" onClick={dismissActiveCall}>
                Close
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
