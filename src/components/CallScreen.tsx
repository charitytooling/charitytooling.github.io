import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import { edgeFunctions } from '@/lib/edgeFunctions';
import { freezePage } from '@/lib/freezePage';
import { endedLine, isLive, prettyNumber, thisDevice, type Call, type CallStatus, type CallVia } from '@/lib/phone';
import {
  canSetVolume,
  giveUpStarting,
  hangUpTalk,
  sendTalkDigit,
  setTalkVolume,
  toggleTalkMute,
  VOLUME_MAX,
  VOLUME_MIN,
  type Talk,
  type TalkStarting,
} from '@/state/talk';
import { useLineLive, useLiveWords } from '@/state/liveWords';
import { NextStep } from '@/routes/contact/NextStep';
import { callOutreach } from '@/routes/contact/outreach';
import { CallScript } from '@/routes/contact/CallScriptModal';
import { Faq } from '@/routes/contact/FaqModal';
import { NotRingingHelp } from './CallNotRinging';
import { LiveWordsPanel } from './LiveWords';

// How long the line rings the rep's own phone before it gives up. The
// phone-call function sets the same number (RING_SECONDS there).
const RING_SECONDS = 25;

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];

// The screen a rep has in front of them for the whole of a call placed
// through the app (card #7), for Call and for Talk here alike.
//
// It comes up at the press of the button and says how the call is getting
// on: for Call, the rep's phone ringing, the press of 1, the sponsor's phone
// ringing; for Talk here, the microphone being checked, this computer or
// phone connecting, the sponsor's phone ringing. Once the sponsor answers,
// the same screen carries what the rep reads from while they talk: the call
// script and the FAQ. A call talked on through the page also has its Mute,
// keypad and Hang up here, since there is no phone to press them on.
//
// Where the line has live words switched on (the phone_live_words
// migration), a third part shows what each side says, a moment after it is
// said. It is read once a second while the call is answered. With the switch
// off, or not readable, the screen is exactly as it was.
//
// While the rep's own phone is being rung there is a way to say it is not
// ringing. That stops the call, and the screen then says what to try
// (NotRingingHelp), as it does when the ring runs out with nobody picking up.
//
// It fills a phone's screen. On a computer it is a large panel in the middle.
// Minimize call leaves the bar (ActiveCallBar) so a rep can read the
// sponsor’s page mid-call and return without losing a script edit.
export function CallScreen({
  minimized = false,
  via,
  who,
  starting,
  call,
  talk,
  myNumber,
  lineNumber,
  customerId,
  charityId,
  charityName,
  onHide,
  onClose,
}: {
  minimized?: boolean;
  via: CallVia;
  // The person or sponsor being called, or '' when the call was picked up
  // again after a reload.
  who: string;
  // Talk here, between the press and the call's row existing. Null after.
  starting: TalkStarting | null;
  // The call's row, or null while it is still being read or does not exist yet.
  call: Call | null;
  // The connection in this tab, when this call is talked on here.
  talk: Talk | null;
  // The rep's own proved phone and the charity's line, as stored (+1 and ten
  // digits), or null while they are still being read.
  myNumber: string | null;
  lineNumber: string | null;
  // Whose script and whose questions. Null until they are known.
  customerId: string | null;
  charityId: string | null;
  // The charity the call is placed for, as the sponsor hears it named. ''
  // while it is not known.
  charityName: string;
  onHide: () => void;
  // Once the call is over: put the screen away for good.
  onClose: () => void;
}) {
  const browser = via === 'browser';
  const status: CallStatus = call?.status ?? 'starting';
  const preparing = !!starting;
  const live = preparing || isLive(status);
  const talking = !preparing && status === 'answered';
  const connecting = live && !talking;
  // It connected at some point, so there was something to read from.
  const connected = !!call?.answered_at;
  const outreach = call && callOutreach(call, customerId, charityId);
  const device = thisDevice();
  const them = who || 'the sponsor';

  const [picked, setTab] = useState<'script' | 'faq' | 'live'>('script');
  // Live words: only where the line's switch is on, and only once the
  // sponsor has answered.
  const liveOn = useLineLive(call?.line_id);
  const words = useLiveWords(call?.id, liveOn && connected && !minimized, talking);
  // With a third part there is room for all three side by side only on a
  // wide screen, so the tabs stay up to there.
  const wide = liveOn ? 'lg' : 'md';
  // A switch turned off while its part was in view: back to the script.
  const tab = picked === 'live' && !liveOn ? 'script' : picked;
  const part = (mine: boolean) =>
    (mine ? 'block' : 'hidden') + ' h-full overflow-y-auto overscroll-contain px-4 py-3 ' + (wide === 'lg' ? 'lg:block' : 'md:block');
  const partHeading = 'mb-2 hidden text-sm font-semibold ' + (wide === 'lg' ? 'lg:block' : 'md:block');
  const [keypad, setKeypad] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();

  // The call the rep said never rang their phone. Only while that phone is
  // the one being rung: if it rings late and they answer, the call goes on
  // and the screen follows it as usual.
  const [toldFor, setToldFor] = useState<string | null>(null);
  const callId = call?.id ?? null;
  const told = !!callId && toldFor === callId;
  const noRing =
    !browser && !!call && (status === 'rep_missed' || (told && (status === 'starting' || status === 'ringing_rep')));
  async function notRinging() {
    if (!callId) return;
    setToldFor(callId);
    try {
      await edgeFunctions.phoneNotRinging({ call_id: callId });
    } catch {
      // Not stopped from here. The ring runs out by itself in a few seconds.
    }
    qc.invalidateQueries({ queryKey: ['call', callId] });
  }

  // Freeze the page behind, as Modal does, and keep it where it was.
  // Keep the script and FAQ editors mounted while minimized, but let the
  // page behind them take the keyboard, focus and scroll again.
  useEffect(() => {
    if (!minimized) return freezePage();
  }, [minimized]);

  // Escape puts it away, and the focus goes back where it was. Before the
  // call exists there is no bar to go to, so Escape does nothing then.
  const canHide = !preparing && live && !minimized;
  useEffect(() => {
    if (minimized) return;
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    boxRef.current?.focus();
    return () => {
      if (before && document.contains(before)) before.focus({ preventScroll: true });
    };
  }, [minimized]);
  useEffect(() => {
    if (!canHide) return;
    function onKey(e: KeyboardEvent) {
      // A question of the app's own (ConfirmDialog) is on top: it is that one's key.
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (document.querySelector('[role="alertdialog"]')) return;
      onHide();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [canHide, onHide]);

  return createPortal(
    <div
      style={minimized ? { display: 'none' } : undefined}
      className="fixed inset-0 z-[45] sm:flex sm:items-center sm:justify-center sm:bg-ink-900/60 sm:p-6 overscroll-contain"
    >
      <div
        ref={boxRef}
        tabIndex={-1}
        className={
          'flex h-full w-full flex-col bg-white dark:bg-ink-900 outline-none sm:h-[min(86vh,780px)] sm:rounded-2xl sm:shadow-2xl sm:overflow-hidden ' +
          (liveOn ? 'sm:max-w-5xl' : 'sm:max-w-3xl')
        }
        role="dialog"
        aria-modal="true"
        // dialogFocus uses this attribute to identify the topmost dialog.
        aria-labelledby={minimized ? undefined : 'call-screen-headline'}
      >
        {noRing && call ? (
          <NotRingingHelp
            told={told}
            stopping={live}
            call={call}
            who={who}
            customerId={customerId}
            charityId={charityId}
            charityName={charityName}
            myNumber={myNumber}
            lineNumber={lineNumber}
          />
        ) : connecting ? (
          <Progress
            browser={browser}
            status={status}
            starting={starting}
            them={them}
            device={device}
            charityName={charityName}
            myNumber={myNumber}
            lineNumber={lineNumber}
            otherNumber={call?.other_number ?? null}
            onNotRinging={callId ? notRinging : null}
          />
        ) : (
          <>
            <Header
              callId={call?.id ?? ''}
              live={live}
              minimized={minimized}
              status={status}
              them={who}
              answeredAt={call?.answered_at ?? null}
              seconds={call?.duration_seconds ?? null}
              talk={browser ? talk : null}
              onHide={canHide ? onHide : null}
            />
            {connected && customerId && charityId ? (
              <>
                {/* One at a time on a phone; side by side where there is room. */}
                <div
                  className={
                    'flex shrink-0 gap-1 border-b border-ink-100 px-3 pt-2 dark:border-ink-800 ' +
                    (wide === 'lg' ? 'lg:hidden' : 'md:hidden')
                  }
                  role="tablist"
                >
                  <TabButton on={tab === 'script'} onClick={() => setTab('script')} controls="call-screen-script">
                    Call script
                  </TabButton>
                  <TabButton on={tab === 'faq'} onClick={() => setTab('faq')} controls="call-screen-faq">
                    FAQ
                  </TabButton>
                  {liveOn && (
                    <TabButton on={tab === 'live'} onClick={() => setTab('live')} controls="call-screen-live">
                      Live words
                    </TabButton>
                  )}
                </div>
                <div
                  className={
                    'min-h-0 flex-1 ' +
                    (wide === 'lg'
                      ? 'lg:grid lg:grid-cols-3 lg:divide-x lg:divide-ink-100 dark:lg:divide-ink-800'
                      : 'md:grid md:grid-cols-2 md:divide-x md:divide-ink-100 dark:md:divide-ink-800')
                  }
                >
                  <section id="call-screen-script" aria-label="Call script" className={part(tab === 'script')}>
                    <h3 className={partHeading}>Call script</h3>
                    <CallScript customerId={customerId} charityId={charityId} />
                  </section>
                  <section id="call-screen-faq" aria-label="FAQ" className={part(tab === 'faq')}>
                    <h3 className={partHeading}>FAQ</h3>
                    <Faq charityId={charityId} />
                  </section>
                  {liveOn && (
                    <LiveWordsPanel
                      id="call-screen-live"
                      className={part(tab === 'live')}
                      headingClassName={partHeading}
                      rows={words.data ?? []}
                      otherLabel={who || 'The sponsor'}
                      talking={talking}
                      failed={!!words.error}
                      shown={tab === 'live'}
                    />
                  )}
                </div>
              </>
            ) : (
              <div className="flex min-h-0 flex-1 items-center justify-center px-6 text-center">
                <p className="text-sm text-ink-500 dark:text-ink-400">{live ? 'One moment.' : 'Nothing more to show for this call.'}</p>
              </div>
            )}
          </>
        )}

        {/* What the rep can press, at the bottom where a thumb reaches. */}
        <div className="shrink-0 border-t border-ink-100 px-4 pt-3 dark:border-ink-800 safe-bottom">
          {keypad && talking && browser && talk && (
            <div className="mx-auto mb-3 grid w-56 grid-cols-3 gap-2" role="group" aria-label="Keypad">
              {KEYS.map((k) => (
                <button
                  key={k}
                  type="button"
                  className="rounded-xl bg-ink-100 py-3 text-lg font-semibold tabular-nums hover:bg-ink-200 dark:bg-ink-800 dark:hover:bg-ink-700"
                  onClick={() => sendTalkDigit(k)}
                >
                  {k}
                </button>
              ))}
            </div>
          )}

          {preparing ? (
            <div className="flex items-center justify-between gap-3 pb-2">
              <p className="text-xs text-ink-500 dark:text-ink-400">Nobody has been rung yet.</p>
              <button type="button" className="btn-ghost" onClick={giveUpStarting}>
                Cancel
              </button>
            </div>
          ) : !live || noRing ? (
            <div className="pb-2">
              {outreach && <NextStep key={callId} to={outreach} onClose={onClose} />}
              <button type="button" className="btn-primary w-full" onClick={onClose}>
                Close
              </button>
            </div>
          ) : browser && talk ? (
            <div className="pb-2">
              {canSetVolume() && (
                <div className="mb-2">
                  <label className="flex items-center gap-3 text-xs text-ink-600 dark:text-ink-300">
                    <span className="shrink-0">Their volume</span>
                    <input
                      type="range"
                      className="h-6 min-w-0 flex-1"
                      min={VOLUME_MIN}
                      max={VOLUME_MAX}
                      step={10}
                      value={talk.volume}
                      aria-valuetext={`${talk.volume}%`}
                      onChange={(e) => setTalkVolume(Number(e.target.value))}
                    />
                    <span className="w-10 shrink-0 text-right tabular-nums">{talk.volume}%</span>
                  </label>
                  {talk.volumeStuck && (
                    <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                      This browser will not let the page change the volume. Use the {device}’s own volume instead.
                    </p>
                  )}
                </div>
              )}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  className="btn-ghost"
                  aria-pressed={talk.muted}
                  disabled={!talking}
                  onClick={toggleTalkMute}
                >
                  {talk.muted ? 'Unmute' : 'Mute'}
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  aria-expanded={keypad}
                  disabled={!talking}
                  onClick={() => setKeypad((v) => !v)}
                >
                  Keypad
                </button>
                <button type="button" className="btn bg-red-600 text-white hover:bg-red-500" onClick={hangUpTalk}>
                  Hang up
                </button>
              </div>
              <p className="mt-2 text-center text-xs text-ink-500 dark:text-ink-400">
                {device === 'computer'
                  ? 'The call lives in this tab. Closing the tab ends it.'
                  : `Stay in the app. Leaving it or locking the ${device} can cut your voice.`}
              </p>
              {connecting && (
                <div className="mt-2 text-center">
                  <button type="button" className="btn-ghost min-h-11" onClick={onHide}>
                    Minimize call
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 pb-2">
              <p className="text-xs text-ink-500 dark:text-ink-400">
                {browser ? 'This call is being talked on in another tab.' : 'To stop, hang up your phone.'}
              </p>
              {connecting && (
                <button type="button" className="btn-ghost" onClick={onHide}>
                  Minimize call
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

// --- Before the sponsor answers ---------------------------------------------------

// Which of the steps the call is at. Call has three: answer, press 1, we
// ring. Talk here has three of its own: the microphone, the connection, we
// ring.
function stepOf(browser: boolean, status: CallStatus, starting: TalkStarting | null): 1 | 2 | 3 {
  if (browser) {
    if (starting) return starting.step === 'microphone' ? 1 : 2;
    return status === 'dialing' ? 3 : 2;
  }
  if (status === 'rep_answered') return 2;
  if (status === 'dialing') return 3;
  return 1;
}

function Progress({
  browser,
  status,
  starting,
  them,
  device,
  charityName,
  myNumber,
  lineNumber,
  otherNumber,
  onNotRinging,
}: {
  browser: boolean;
  status: CallStatus;
  starting: TalkStarting | null;
  them: string;
  device: string;
  charityName: string;
  myNumber: string | null;
  lineNumber: string | null;
  otherNumber: string | null;
  // Says the rep's own phone is not ringing. Null until the call can be named.
  onNotRinging: (() => void) | null;
}) {
  const step = stepOf(browser, status, starting);
  const ringsMe = !browser && step === 1;

  // Seconds since the rep's phone began to ring, for the bar that shows the
  // ring running out. Counted here, not from the call's own clock, so a phone
  // whose clock is off still counts from zero.
  const [waited, setWaited] = useState(0);
  useEffect(() => {
    if (!ringsMe) return;
    const from = Date.now();
    const tick = setInterval(() => setWaited((Date.now() - from) / 1000), 500);
    return () => clearInterval(tick);
  }, [ringsMe]);
  const left = Math.max(0, Math.ceil(RING_SECONDS - waited));

  const mine = prettyNumber(myNumber);
  const line = prettyNumber(lineNumber);
  const other = prettyNumber(otherNumber);
  // Whose call it is, by name: a rep in more than one charity should see
  // which one the sponsor is about to hear named.
  const theirs = charityName ? `${charityName}’s number` : 'the charity’s number';

  const headline =
    step === 3
      ? `Ringing ${them}`
      : browser
        ? step === 1
          ? 'Checking your microphone'
          : `Connecting this ${device}`
        : step === 1
          ? 'Your phone is ringing'
          : 'Now press 1';
  // The number under the headline: the phone that is ringing right now.
  const number = step === 3 ? other : browser ? '' : mine;
  const pressOne = !browser && step === 2;

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-5 py-6 text-center">
      <div className="w-full max-w-sm">
        <div className="relative mx-auto h-20 w-20">
          {!pressOne && (
            <>
              {/* The ring grows to twice its size: from here it stays inside the box. */}
              <span className="absolute inset-3 rounded-full bg-accent/30 animate-ping motion-reduce:animate-none" />
              <span className="absolute inset-1 rounded-full bg-accent/20 animate-pulse motion-reduce:animate-none" />
            </>
          )}
          <span className="absolute inset-3 flex items-center justify-center rounded-full bg-accent text-white">
            {pressOne ? (
              <span className="text-3xl font-bold leading-none" aria-hidden="true">
                1
              </span>
            ) : (
              <PhoneIcon className="h-7 w-7" />
            )}
          </span>
        </div>

        <p id="call-screen-headline" className="mt-3 text-xl font-semibold" role="status" aria-live="polite">
          {headline}
        </p>
        {number && <p className="mt-1 text-2xl font-bold tabular-nums tracking-tight">{number}</p>}

        <p className="mt-1 text-sm text-ink-600 dark:text-ink-300">
          {browser && step === 1 && 'Making sure the other side will hear you. This takes a few seconds.'}
          {browser && step === 2 && `You talk through this ${device}’s microphone. No phone rings on your side.`}
          {browser &&
            step === 3 &&
            (line ? (
              <>
                They see {theirs}, <span className="font-medium tabular-nums whitespace-nowrap">{line}</span>. The call is
                recorded once they answer.
              </>
            ) : (
              `They see ${theirs}. The call is recorded once they answer.`
            ))}
          {!browser &&
            step === 1 &&
            (line ? (
              <>
                The call comes from {theirs}, <span className="font-medium tabular-nums whitespace-nowrap">{line}</span>.
              </>
            ) : (
              `The call comes from ${theirs}.`
            ))}
          {!browser && step === 2 && 'On your phone’s keypad. Any other key ends the call.'}
          {!browser &&
            step === 3 &&
            (charityName
              ? `Stay on the line. They see ${theirs}, and the call is recorded once they answer.`
              : 'Stay on the line. The call is recorded once they answer.')}
        </p>

        {browser ? (
          <ol className="mt-4 space-y-2 text-left">
            <Step n={1} at={step} label="Check the microphone" />
            <Step n={2} at={step} label={`Connect this ${device}`} />
            <Step n={3} at={step} label={`We ring ${them}`} />
          </ol>
        ) : (
          <ol className="mt-4 space-y-2 text-left">
            <Step n={1} at={step} label="Answer your phone" />
            <Step n={2} at={step} label="Press 1 to connect" />
            <Step n={3} at={step} label={`We ring ${them}`} />
          </ol>
        )}

        {ringsMe && (
          <div className="mt-4">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-500 ease-linear motion-reduce:transition-none"
                style={{ width: `${Math.max(0, 100 - (waited / RING_SECONDS) * 100)}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
              {left > 0 ? `Rings for ${left} more ${left === 1 ? 'second' : 'seconds'}.` : 'No answer yet. The line is giving up.'}
            </p>
            {onNotRinging && (
              <button type="button" className="btn-ghost mt-3 w-full" onClick={onNotRinging}>
                My phone is not ringing
              </button>
            )}
          </div>
        )}

        <p className="mt-4 text-xs text-ink-500 dark:text-ink-400">
          The call script and the FAQ come up here once they answer.
        </p>
      </div>
    </div>
  );
}

// One line of the three: done, the one the call is at, or still to come.
function Step({ n, at, label }: { n: 1 | 2 | 3; at: 1 | 2 | 3; label: string }) {
  const done = n < at;
  const now = n === at;
  return (
    <li
      className={
        'flex items-center gap-3 rounded-xl px-3 py-2 text-sm ' +
        (now ? 'bg-accent/10 font-semibold text-ink-900 dark:text-white' : done ? 'text-ink-500 dark:text-ink-400' : 'text-ink-400 dark:text-ink-500')
      }
      aria-current={now ? 'step' : undefined}
    >
      <span
        className={
          'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ' +
          (now
            ? 'bg-accent text-white'
            : done
              ? 'bg-emerald-600 text-white'
              : 'bg-ink-100 text-ink-500 dark:bg-ink-800 dark:text-ink-400')
        }
        aria-hidden="true"
      >
        {done ? '✓' : n}
      </span>
      <span className="min-w-0 break-words">
        {label}
        {done && <span className="sr-only"> (done)</span>}
      </span>
    </li>
  );
}

// --- Once they answer, and after ---------------------------------------------------

// When this page first saw each call answered, so the clock keeps its count
// while the screen is hidden and shown again.
const seenAnswered = new Map<string, number>();

// 75 -> "1:15".
function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function CallTimer({ callId, answeredAt }: { callId: string; answeredAt: string | null }) {
  // How long they have been talking, counted from when this page first saw
  // the answer, so a clock that is off does not show.
  const [since] = useState(() => {
    const seen = seenAnswered.get(callId);
    if (seen) return seen;
    const first = Date.now();
    if (callId) seenAnswered.set(callId, first);
    return first;
  });
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);
  // Picked up again after a reload: the call's own time is the better guide.
  const fromRow = answeredAt ? (now - new Date(answeredAt).getTime()) / 1000 : 0;
  const fromHere = (now - since) / 1000;
  const talked = fromRow > fromHere + 20 ? fromRow : fromHere;

  return <span className="tabular-nums">{clock(talked)}</span>;
}

function Header({
  minimized,
  callId,
  live,
  status,
  them,
  answeredAt,
  seconds,
  talk,
  onHide,
}: {
  minimized: boolean;
  callId: string;
  live: boolean;
  status: CallStatus;
  them: string;
  answeredAt: string | null;
  seconds: number | null;
  // The connection in this tab, for a call talked on here.
  talk: Talk | null;
  onHide: (() => void) | null;
}) {
  return (
    <div className="shrink-0 border-b border-ink-100 px-4 py-3 safe-top dark:border-ink-800">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white ' + (live ? 'bg-emerald-600' : 'bg-ink-400 dark:bg-ink-600')
            }
          >
            <PhoneIcon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p id="call-screen-headline" className="truncate text-base font-semibold" role="status" aria-live="polite">
              {live
                ? them ? <><span className="sr-only sm:not-sr-only">On the call with </span>{them}</> : 'On the call'
                : endedLine(status, seconds) || 'Call ended.'}
            </p>
            {live && !minimized && (
              <p className="truncate text-xs text-ink-500 dark:text-ink-400">
                <CallTimer callId={callId} answeredAt={answeredAt} /> · Recorded
                {talk?.mic ? ` · ${talk.mic}` : ''}
              </p>
            )}
          </div>
        </div>
        {onHide && (
          <button type="button" className="shrink-0 min-h-11 rounded-lg px-2 py-1 text-sm font-medium text-accent dark:text-blue-300" onClick={onHide}>
            Minimize call
          </button>
        )}
      </div>
      {live && talk?.muted && (
        <p className="mt-2 rounded-lg bg-ink-100 px-3 py-1.5 text-xs font-medium dark:bg-ink-800">You are muted. They cannot hear you.</p>
      )}
      {live && talk?.quiet && !talk.muted && (
        <p className="mt-2 rounded-lg bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
          Your microphone has gone quiet. The other side may not hear you.
        </p>
      )}
    </div>
  );
}

function TabButton({
  on,
  onClick,
  controls,
  children,
}: {
  on: boolean;
  onClick: () => void;
  controls: string;
  children: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={on}
      aria-controls={controls}
      className={
        'flex-1 rounded-t-lg border-b-2 px-3 py-2 text-sm font-semibold ' +
        (on ? 'border-accent text-accent' : 'border-transparent text-ink-500 dark:text-ink-400')
      }
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function PhoneIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3.57 3.6.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1L6.6 10.8z" />
    </svg>
  );
}
