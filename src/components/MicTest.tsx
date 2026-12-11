import { useEffect, useRef, useState } from 'react';
import { Modal } from '@/components/Modal';
import { thisDevice } from '@/lib/phone';
import { chooseMicrophone, chosenMicrophone, micName } from '@/state/talk';

// "Test my microphone" (card #7), for calls placed with Call here.
//
// A rep whose sponsor could not hear them has no way to tell where the fault
// is: the microphone, the browser's choice of microphone, or the call. This
// shows them. It lists the microphones, shows the sound coming from the one
// picked, records a few seconds and plays them back, and plays a sound to
// try the speaker. Nothing recorded here leaves the page.
//
// The microphone picked here is the one calls then use, kept on this
// computer or phone (chooseMicrophone in state/talk).

type Device = { deviceId: string; label: string };

const RECORD_SECONDS = 4;

type AudioCtor = typeof AudioContext;
const audioContext = (): AudioCtor | undefined =>
  window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;

export function MicTestModal({ onClose }: { onClose: () => void }) {
  const device = thisDevice();
  // '' is "let the app choose": the browser's own pick is opened here.
  const [deviceId, setDeviceId] = useState<string>(() => chosenMicrophone()?.deviceId ?? '');
  const [devices, setDevices] = useState<Device[]>([]);
  // The microphone the open stream really is, by its name.
  const [inUse, setInUse] = useState<string | null>(null);
  const [problem, setProblem] = useState<'refused' | 'gone' | null>(null);
  // 0 to 1, for the bar. `heard` is null until enough has been listened to,
  // and stays null where the browser gives no way to listen.
  const [level, setLevel] = useState(0);
  const [heard, setHeard] = useState<boolean | null>(null);
  const [meter, setMeter] = useState(true);
  const [rec, setRec] = useState<'idle' | 'recording' | 'done' | 'failed'>('idle');
  const [left, setLeft] = useState(RECORD_SECONDS);
  const [clip, setClip] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const clipRef = useRef<string | null>(null);

  // Open the microphone picked, and listen to it for the bar.
  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let timer = 0;
    setProblem(null);
    setInUse(null);
    setHeard(null);
    setLevel(0);
    setMeter(true);
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: deviceId ? { deviceId: { exact: deviceId } } : true });
      } catch (err) {
        if (stopped) return;
        const name = err instanceof DOMException ? err.name : '';
        setProblem(name === 'NotAllowedError' || name === 'SecurityError' ? 'refused' : 'gone');
        return;
      }
      if (stopped) {
        for (const t of stream.getTracks()) t.stop();
        return;
      }
      streamRef.current = stream;
      setInUse(micName(stream.getAudioTracks()[0]?.label ?? '') || 'Microphone');
      // A browser gives the microphones' names only once one is allowed.
      try {
        const all = await navigator.mediaDevices.enumerateDevices();
        if (!stopped) {
          setDevices(
            all
              .filter((d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'communications')
              .map((d) => ({
                deviceId: d.deviceId,
                label: d.deviceId === 'default' ? `This ${thisDevice()}’s default: ${micName(d.label)}` : micName(d.label) || 'Microphone',
              })),
          );
        }
      } catch {
        // The list stays as it was.
      }
      const Ctx = audioContext();
      if (!Ctx) {
        if (!stopped) setMeter(false);
        return;
      }
      ctx = new Ctx();
      if (ctx.state !== 'running') {
        await Promise.race([ctx.resume().catch(() => undefined), new Promise((r) => setTimeout(r, 400))]);
      }
      if (stopped) return;
      if (ctx.state !== 'running') {
        setMeter(false);
        return;
      }
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      const from = Date.now();
      let any = false;
      timer = window.setInterval(() => {
        analyser.getFloatTimeDomainData(samples);
        let peak = 0;
        for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
        // A live microphone is never exactly silent, even in a quiet room.
        if (peak > 1e-5) any = true;
        setLevel(Math.min(1, Math.sqrt(peak) * 1.3));
        if (any) setHeard(true);
        else if (Date.now() - from > 2000) setHeard(false);
      }, 80);
    })();
    return () => {
      stopped = true;
      window.clearInterval(timer);
      void ctx?.close().catch(() => undefined);
      for (const t of stream?.getTracks() ?? []) t.stop();
      streamRef.current = null;
    };
  }, [deviceId]);

  // The clip is let go of when it is replaced and when the test closes.
  useEffect(() => {
    clipRef.current = clip;
  }, [clip]);
  useEffect(
    () => () => {
      if (clipRef.current) URL.revokeObjectURL(clipRef.current);
    },
    [],
  );

  function pick(id: string) {
    const found = devices.find((d) => d.deviceId === id);
    chooseMicrophone(id && found ? { deviceId: id, label: found.label } : null);
    if (clip) URL.revokeObjectURL(clip);
    setClip(null);
    setRec('idle');
    setDeviceId(id);
  }

  function record() {
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === 'undefined') {
      setRec('failed');
      return;
    }
    if (clip) URL.revokeObjectURL(clip);
    setClip(null);
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream);
    } catch {
      setRec('failed');
      return;
    }
    const parts: Blob[] = [];
    let tick = 0;
    recorder.ondataavailable = (e) => {
      if (e.data.size) parts.push(e.data);
    };
    recorder.onerror = () => setRec('failed');
    recorder.onstop = () => {
      window.clearInterval(tick);
      if (!parts.length) {
        setRec('failed');
        return;
      }
      setClip(URL.createObjectURL(new Blob(parts, { type: recorder.mimeType || parts[0].type })));
      setRec('done');
    };
    setRec('recording');
    setLeft(RECORD_SECONDS);
    recorder.start();
    tick = window.setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    window.setTimeout(() => {
      if (recorder.state !== 'inactive') recorder.stop();
    }, RECORD_SECONDS * 1000);
  }

  function beep() {
    const Ctx = audioContext();
    if (!Ctx) return;
    const ctx = new Ctx();
    const tone = ctx.createOscillator();
    const gain = ctx.createGain();
    tone.frequency.value = 523;
    gain.gain.value = 0.2;
    tone.connect(gain).connect(ctx.destination);
    tone.start();
    tone.stop(ctx.currentTime + 0.7);
    tone.onended = () => void ctx.close().catch(() => undefined);
  }

  const saved = deviceId !== '' && !problem;
  // The one picked is not in the list: it was unplugged since.
  const listed = deviceId === '' || devices.some((d) => d.deviceId === deviceId);

  return (
    <Modal title="Test your microphone" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-ink-600 dark:text-ink-300">
          Call here uses this {device}&rsquo;s microphone and speaker. Check both here before a call. Nothing you
          record leaves this {device}.
        </p>

        {problem === 'refused' ? (
          <p className="rounded-xl bg-amber-500/15 px-3 py-2 text-sm font-medium text-amber-800 dark:text-amber-300">
            This browser was not allowed to use the microphone. Allow it for this site in the browser&rsquo;s
            settings, then open this test again.
          </p>
        ) : (
          <>
            <section className="space-y-2">
              <label className="label" htmlFor="mic-test-device">
                1. Microphone
              </label>
              <select
                id="mic-test-device"
                className="field"
                value={listed ? deviceId : ''}
                disabled={rec === 'recording'}
                onChange={(e) => pick(e.target.value)}
              >
                <option value="">Let the app choose</option>
                {devices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label}
                  </option>
                ))}
              </select>
              {problem === 'gone' ? (
                <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                  That microphone could not be opened. It may be unplugged or in use by another app. Choose another.
                </p>
              ) : (
                <>
                  <div
                    className="h-3 w-full overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800"
                    role="meter"
                    aria-label="Sound from the microphone"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(level * 100)}
                  >
                    <div className="h-full rounded-full bg-emerald-500 transition-[width] duration-75" style={{ width: `${Math.round(level * 100)}%` }} />
                  </div>
                  <p className="text-xs text-ink-500 dark:text-ink-400" role="status" aria-live="polite">
                    {!inUse
                      ? 'Opening the microphone...'
                      : !meter
                        ? `Listening to ${inUse}. This browser cannot show the sound here, so record and listen below.`
                        : heard === false
                          ? ''
                          : `Listening to ${inUse}. Speak, and the bar should move.`}
                  </p>
                  {inUse && meter && heard === false && (
                    <p className="rounded-xl bg-amber-500/15 px-3 py-2 text-sm font-medium text-amber-800 dark:text-amber-300">
                      {inUse} is giving no sound at all. Choose another microphone above, or check that this one is
                      switched on and not muted.
                    </p>
                  )}
                </>
              )}
            </section>

            <section className="space-y-2">
              <p className="label">2. Hear yourself</p>
              <button type="button" className="btn-primary w-full" disabled={!inUse || rec === 'recording'} onClick={record}>
                {rec === 'recording'
                  ? `Recording, say a few words... ${left}`
                  : rec === 'done'
                    ? `Record ${RECORD_SECONDS} seconds again`
                    : `Record ${RECORD_SECONDS} seconds`}
              </button>
              {rec === 'done' && clip && (
                <>
                  <audio className="w-full" controls autoPlay src={clip} />
                  <p className="text-xs text-ink-500 dark:text-ink-400">
                    If you hear yourself clearly, the other side will too. If you hear nothing, or it is faint, the
                    fault is this microphone or its setting, not the call.
                  </p>
                </>
              )}
              {rec === 'failed' && (
                <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                  This browser could not record here. The bar above still shows whether the microphone gives sound.
                </p>
              )}
            </section>
          </>
        )}

        <section className="space-y-2">
          <p className="label">3. Speaker</p>
          <button type="button" className="btn-ghost w-full" onClick={beep}>
            Play a test sound
          </button>
          <p className="text-xs text-ink-500 dark:text-ink-400">
            If you cannot hear it, check this {device}&rsquo;s volume and where its sound is going.
          </p>
        </section>

        <p className="text-sm text-ink-700 dark:text-ink-200">
          {saved && listed
            ? `Calls from this ${device} will use ${inUse ?? 'the microphone you chose'}.`
            : 'Calls use the first microphone that gives sound. Choose one above and calls will keep to it.'}
        </p>

        <button type="button" className="btn-ghost w-full" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}
