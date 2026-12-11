import { useSyncExternalStore } from 'react';
import type { Call as VoiceCall, Device as VoiceDevice } from '@twilio/voice-sdk';
import { edgeFunctions } from '@/lib/edgeFunctions';
import { followCall, useLineTalks, usePhoneLine, usePhoneTables } from './phone';

// Talk here (card #7): a call the rep talks on through this tab, with the
// microphone and speakers of the computer or phone the page is open on, and
// no phone call on their side.
//
// Twilio's Voice SDK carries the rep's voice from the page. The phone-call
// function makes the call's row and a short-lived token; the SDK connects
// with it; phone-webhook then dials the sponsor from the charity's number
// with the same notice, recording and History note as Call. From there the
// call's row says how the call is going, and the bar reads it as it does for
// Call. This file holds only what lives in the tab: the connection, mute,
// the keypad and hanging up.
//
// The call lives in this tab. Closing or reloading the tab ends it.

// A plain word for why Talk here could not start, for `refusalWords`.
export class TalkRefused extends Error {
  constructor(public word: string) {
    super(word);
  }
}

// Whether this browser can carry a call at all: a microphone to ask for and
// a way to send it. Phones are let in too, since 2026-12-10 on the owner's
// word: most reps work from one. A phone's browser can cut the microphone
// when the app goes to the background or the screen locks, so the call
// screen keeps the screen awake and says to stay on it.
export function canTalkHere(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return !!navigator.mediaDevices?.getUserMedia && typeof RTCPeerConnection !== 'undefined';
}

// --- Before the call exists -------------------------------------------------------
//
// From the press of Talk here until the phone-call function has made the
// call's row there is no call to follow, and finding a microphone that gives
// sound can take a few seconds. The call screen shows this meanwhile, so the
// press is answered at once.

export type TalkStarting = { who: string; customerId: string; charityId: string; step: 'microphone' | 'placing' };

let starting: TalkStarting | null = null;
const startingListeners = new Set<() => void>();

function setStarting(next: TalkStarting | null) {
  starting = next;
  for (const l of startingListeners) l();
}

// Read through a function, because Cancel can clear it while a step waits.
const startingNow = (): TalkStarting | null => starting;

export function useTalkStarting(): TalkStarting | null {
  return useSyncExternalStore(
    (l) => {
      startingListeners.add(l);
      return () => startingListeners.delete(l);
    },
    () => starting,
  );
}

// --- Keeping the screen awake -----------------------------------------------------
//
// A phone that dims and locks mid-call takes the microphone with it. The
// browser lets go of the lock whenever the page is hidden, so it is asked
// for again each time the page comes back.

type Sentinel = { release: () => Promise<void> };
let awake: Sentinel | null = null;
let wantAwake = false;

async function askAwake() {
  if (!wantAwake || awake || document.visibilityState !== 'visible') return;
  const lock = (navigator as unknown as { wakeLock?: { request: (kind: 'screen') => Promise<Sentinel> } }).wakeLock;
  if (!lock) return;
  try {
    const got = await lock.request('screen');
    if (wantAwake && !awake) awake = got;
    else void got.release().catch(() => undefined);
  } catch {
    // Refused, for example on a low battery. The call goes on.
  }
}

function onVisible() {
  // The browser has already let the old lock go.
  if (document.visibilityState === 'visible') {
    awake = null;
    void askAwake();
  }
}

function keepAwake(on: boolean) {
  if (on === wantAwake) return;
  wantAwake = on;
  if (on) {
    document.addEventListener('visibilitychange', onVisible);
    void askAwake();
  } else {
    document.removeEventListener('visibilitychange', onVisible);
    const had = awake;
    awake = null;
    void had?.release().catch(() => undefined);
  }
}

// Whether to offer Talk here for a charity: its line has it switched on, and
// this browser can carry a call.
export function useTalkHere(charityId: string | null | undefined): boolean {
  const hasTables = usePhoneTables();
  const line = usePhoneLine(charityId, hasTables);
  const talks = useLineTalks(line.data?.id);
  return talks && canTalkHere();
}

// --- The call in this tab -------------------------------------------------------

// `connected` once the browser is through to the phone service. Whether the
// sponsor has answered is on the call's row, not here. `mic` is the name of
// the microphone the call uses. `quiet` once Twilio's code says the
// microphone has stopped giving any sound mid-call. `volume` is how loud the
// other side is played, as a percentage; `volumeStuck` once this browser has
// refused to let the page change it.
export type Talk = {
  callId: string;
  connected: boolean;
  muted: boolean;
  mic: string | null;
  quiet: boolean;
  volume: number;
  volumeStuck: boolean;
};

let talk: Talk | null = null;
let device: VoiceDevice | null = null;
let voice: VoiceCall | null = null;
// Hang up was pressed, perhaps before the connection existed.
let hungUp = false;
const listeners = new Set<() => void>();

// Read through a function, because the call can end while a step waits.
const current = (): Talk | null => talk;

function setTalk(next: Talk | null) {
  talk = next;
  for (const l of listeners) l();
}

export function useTalk(): Talk | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => talk,
  );
}

// The connection is over, however it ended. Twilio's own messages close a
// call it knows about; one it never heard of is closed here, so the rep is
// not held to a call that never was.
function over(callId: string, reason: string) {
  if (!talk || talk.callId !== callId) return;
  const d = device;
  device = null;
  voice = null;
  keepAwake(false);
  setTalk(null);
  try {
    d?.destroy();
  } catch {
    // Already gone.
  }
  quietDown();
  void edgeFunctions.phoneTalkEnd({ call_id: callId, reason: hungUp ? 'hung-up' : reason }).catch(() => undefined);
}

// --- How loud the other side is ----------------------------------------------------
//
// A sponsor on a faint line is hard to hear, and the computer's own volume
// only goes so far (the owner's test calls, 2026-12-10). Twilio's code lets a
// page pass the other side's sound through its own steps before it is played,
// so it is passed through a volume control: up to five times as loud, with
// the loudest peaks rounded off so a voice that is suddenly near does not
// crackle. This changes only what the rep hears. The recording is made at
// Twilio and is not touched.
//
// At exactly 100% nothing is added and the sound is played as Twilio's code
// plays it. Moving the slider back there is the way out if a browser ever
// handles the rest badly.

const VOLUME_KEY = 'ct.talk.volume';
export const VOLUME_MIN = 50;
// Three times as loud at first; five since 2026-12-11, on the owner's word
// after trying it on a call. Past about 300% a voice at an ordinary level is
// rounded off hard and sounds rough: the top of the range is for faint lines.
export const VOLUME_MAX = 500;

function keptVolume(): number {
  try {
    const kept = localStorage.getItem(VOLUME_KEY);
    const n = kept === null ? 100 : Number(kept);
    return Number.isFinite(n) && n >= VOLUME_MIN && n <= VOLUME_MAX ? Math.round(n) : 100;
  } catch {
    return 100;
  }
}

const AudioCtx = (): typeof AudioContext | undefined =>
  typeof window === 'undefined'
    ? undefined
    : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);

// Whether this browser has what the volume control is built from.
export function canSetVolume(): boolean {
  const Ctx = AudioCtx();
  return !!Ctx && typeof Ctx.prototype.createMediaStreamDestination === 'function' && typeof Ctx.prototype.createWaveShaper === 'function';
}

type Graph = { out: MediaStream; gain: GainNode; nodes: AudioNode[]; keep: HTMLAudioElement };
let soundCtx: AudioContext | null = null;
const graphs = new Set<Graph>();
// Whether Twilio's code has been handed the volume control for this call.
let louderOn = false;

function soundContext(): AudioContext | null {
  if (soundCtx && soundCtx.state !== 'closed') return soundCtx;
  const Ctx = AudioCtx();
  if (!Ctx) return null;
  try {
    soundCtx = new Ctx();
  } catch {
    soundCtx = null;
  }
  return soundCtx;
}

// Sound comes in already multiplied by the volume, so as much as five times
// full strength. It is brought back into range and shaped: unchanged up to
// seven tenths of full strength, then eased toward full, never past it.
const CEILING = VOLUME_MAX / 100;
const KNEE = 0.7;
let curve: Float32Array<ArrayBuffer> | null = null;
function softCurve(): Float32Array<ArrayBuffer> {
  if (curve) return curve;
  const n = 8193;
  const made = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * CEILING;
    const size = Math.abs(x);
    const eased = size <= KNEE ? size : KNEE + (1 - KNEE) * Math.tanh((size - KNEE) / (1 - KNEE));
    made[i] = Math.sign(x) * eased;
  }
  curve = made;
  return made;
}

function dropGraph(g: Graph) {
  graphs.delete(g);
  for (const node of g.nodes) {
    try {
      node.disconnect();
    } catch {
      // Already apart.
    }
  }
  g.keep.srcObject = null;
}

// What Twilio's code calls with the other side's sound, and plays the answer.
const louder = {
  async createProcessedStream(stream: MediaStream): Promise<MediaStream> {
    try {
      const ctx = soundContext();
      if (!ctx) throw new Error('no audio context');
      // A phone's browser can hold this until a touch. Not for long: the
      // rep is waiting to hear the other side.
      if (ctx.state !== 'running') {
        await Promise.race([ctx.resume().catch(() => undefined), new Promise((r) => setTimeout(r, 400))]);
      }
      if (ctx.state !== 'running') throw new Error('audio context not running');
      // Chrome hands a page no sound from a call's stream unless something
      // is also playing that stream, so a silent player holds it.
      const keep = new Audio();
      keep.muted = true;
      keep.srcObject = stream;
      void keep.play().catch(() => undefined);

      const source = ctx.createMediaStreamSource(stream);
      const gain = ctx.createGain();
      gain.gain.value = (current()?.volume ?? keptVolume()) / 100;
      const intoRange = ctx.createGain();
      intoRange.gain.value = 1 / CEILING;
      const soft = ctx.createWaveShaper();
      soft.curve = softCurve();
      soft.oversample = '2x';
      const out = ctx.createMediaStreamDestination();
      source.connect(gain);
      gain.connect(intoRange);
      intoRange.connect(soft);
      soft.connect(out);
      graphs.add({ out: out.stream, gain, nodes: [source, gain, intoRange, soft], keep });
      const t = current();
      if (t?.volumeStuck) setTalk({ ...t, volumeStuck: false });
      return out.stream;
    } catch {
      // The sound must still be played. A copy, because Twilio's code stops
      // what it is handed when it is done with it.
      const t = current();
      if (t && !t.volumeStuck) setTalk({ ...t, volumeStuck: true });
      return stream.clone();
    }
  },
  async destroyProcessedStream(stream: MediaStream): Promise<void> {
    for (const g of [...graphs]) if (g.out === stream) dropGraph(g);
  },
};

// Hands Twilio's code the volume control when the volume is not 100%, and
// takes it back at 100%, where the sound is played untouched.
function routeVolume(volume: number) {
  const audio = device?.audio;
  if (!audio || !canSetVolume()) return;
  try {
    if (volume !== 100 && !louderOn) {
      // Made here, inside the press that moved the slider, which is when a
      // browser is most willing to let a page make sound.
      soundContext();
      louderOn = true;
      void audio.addProcessor(louder, true).catch(() => {
        louderOn = false;
      });
    } else if (volume === 100 && louderOn) {
      louderOn = false;
      void audio.removeProcessor(louder, true).catch(() => undefined);
      for (const g of [...graphs]) dropGraph(g);
      const t = current();
      if (t?.volumeStuck) setTalk({ ...t, volumeStuck: false });
    }
  } catch {
    louderOn = false;
  }
}

// The slider. Kept on this computer or phone for the next call: a quiet
// speaker or headset is quiet every time.
export function setTalkVolume(percent: number) {
  if (!Number.isFinite(percent)) return;
  const volume = Math.min(VOLUME_MAX, Math.max(VOLUME_MIN, Math.round(percent)));
  try {
    localStorage.setItem(VOLUME_KEY, String(volume));
  } catch {
    // Private browsing, or storage is full: it lasts for this call.
  }
  if (!talk) return;
  setTalk({ ...talk, volume });
  for (const g of graphs) g.gain.gain.value = volume / 100;
  routeVolume(volume);
}

// The call is over: let go of everything the volume control made.
function quietDown() {
  louderOn = false;
  for (const g of [...graphs]) dropGraph(g);
  const ctx = soundCtx;
  soundCtx = null;
  void ctx?.close().catch(() => undefined);
}

// --- Which microphone ------------------------------------------------------------
//
// A browser can hand a page a microphone that gives no sound at all: a
// webcam that is asleep, a virtual device another app left behind, an input
// turned right down. The call then connects, the sponsor answers and hears
// nothing, and nothing on the rep's screen says so. That happened on the
// first real Talk here call, 2026-12-10. So before anyone is rung, each
// microphone is listened to for a moment, and the first that gives any sound
// is the one the call uses: the browser's own pick, then the computer's
// default, then the rest.

type Mic = { deviceId: string | null; label: string };

// A microphone's name as the rep knows it, without the browser's additions.
export function micName(label: string): string {
  return label
    .replace(/^Default - /i, '')
    .replace(/\s*\((built-in|[0-9a-f]{4}:[0-9a-f]{4})\)/gi, '')
    .trim();
}

const LISTEN_MS = 1500;

// Whether a microphone gives any sound: true, false, or null when this
// browser will not let the page listen (then nothing is known, and the call
// goes ahead as it did before this check existed). A working microphone is
// never exactly silent, even in a quiet room, so any sound at all counts.
// A wireless one can take a second to wake, hence the wait.
async function hears(stream: MediaStream): Promise<boolean | null> {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx();
  try {
    // A phone's browser can leave this waiting for a touch that already
    // happened. Not waiting on it for long keeps the call from hanging here.
    if (ctx.state !== 'running') {
      await Promise.race([ctx.resume().catch(() => undefined), new Promise((r) => setTimeout(r, 400))]);
    }
    if (ctx.state !== 'running') return null;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const until = Date.now() + LISTEN_MS;
    while (Date.now() < until) {
      await new Promise((r) => setTimeout(r, 40));
      analyser.getFloatTimeDomainData(samples);
      for (let i = 0; i < samples.length; i++) {
        if (Math.abs(samples[i]) > 1e-5) return true;
      }
    }
    return false;
  } catch {
    return null;
  } finally {
    void ctx.close().catch(() => undefined);
  }
}

// Opens one microphone, unprocessed so that the browser's own noise removal
// cannot make a live one look dead, and says whether it gives sound.
async function tryMic(deviceId: string | null): Promise<{ mic: Mic; heard: boolean | null }> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });
  try {
    const track = stream.getAudioTracks()[0];
    const mic: Mic = { deviceId: track?.getSettings().deviceId ?? deviceId, label: micName(track?.label ?? '') };
    return { mic, heard: track ? await hears(stream) : false };
  } finally {
    for (const t of stream.getTracks()) t.stop();
  }
}

// --- The rep's own choice ----------------------------------------------------------
//
// The microphone test (MicTest) lets a rep pick the microphone calls use,
// after hearing themselves through it. The choice is kept on this computer
// or phone only: a microphone's id means nothing anywhere else. A chosen
// microphone is trusted and is not listened to first, so the test is also
// the way out if the check below is ever wrong about a microphone.

const MIC_KEY = 'ct.talk.microphone';

export type ChosenMic = { deviceId: string; label: string };

export function chosenMicrophone(): ChosenMic | null {
  try {
    const kept = JSON.parse(localStorage.getItem(MIC_KEY) ?? 'null') as ChosenMic | null;
    return kept && typeof kept.deviceId === 'string' && kept.deviceId ? { deviceId: kept.deviceId, label: String(kept.label ?? '') } : null;
  } catch {
    return null;
  }
}

export function chooseMicrophone(mic: ChosenMic | null) {
  try {
    if (mic) localStorage.setItem(MIC_KEY, JSON.stringify(mic));
    else localStorage.removeItem(MIC_KEY);
  } catch {
    // Private browsing, or storage is full: the choice lasts for nothing.
  }
}

const MOST_MICS = 4;

async function pickMicrophone(): Promise<Mic> {
  // The rep's own choice, when they made one and it is still there.
  const chosen = chosenMicrophone();
  if (chosen) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: chosen.deviceId } } });
      const label = micName(stream.getAudioTracks()[0]?.label ?? '') || chosen.label;
      for (const t of stream.getTracks()) t.stop();
      return { deviceId: chosen.deviceId, label };
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'SecurityError') throw new TalkRefused('no-microphone');
      // Unplugged, or in use by something else: choose as if none was chosen.
    }
  }

  // The browser's own pick first. This is also where the rep is asked.
  let first: { mic: Mic; heard: boolean | null };
  try {
    first = await tryMic(null);
  } catch {
    throw new TalkRefused('no-microphone');
  }
  if (first.heard !== false) return first.mic;

  const tried = new Set([first.mic.deviceId]);
  let others: MediaDeviceInfo[] = [];
  try {
    others = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId);
  } catch {
    // Nothing else to try.
  }
  // The computer's default, then real devices. A virtual one carries another
  // app's sound, not the rep's voice.
  const rank = (d: MediaDeviceInfo) => (d.deviceId === 'default' ? 0 : 1);
  const rest = others.filter((d) => !/virtual/i.test(d.label)).sort((a, b) => rank(a) - rank(b));
  for (const d of rest) {
    if (tried.size >= MOST_MICS) break;
    if (tried.has(d.deviceId)) continue;
    tried.add(d.deviceId);
    try {
      const next = await tryMic(d.deviceId);
      if (next.heard !== false) return next.mic;
    } catch {
      // Unplugged, or in use: try the next.
    }
  }
  throw new TalkRefused('silent-microphone');
}

export async function startTalk(vars: {
  charityId: string;
  customerId: string;
  contactId?: string | null;
  who: string;
}): Promise<void> {
  if (talk || starting) throw new TalkRefused('call-in-progress');

  // The call screen comes up now, before there is a call to show.
  setStarting({ who: vars.who, customerId: vars.customerId, charityId: vars.charityId, step: 'microphone' });
  let mic: Mic;
  let res: Awaited<ReturnType<typeof edgeFunctions.phoneTalkStart>>;
  try {
    // Ask for the microphone before anything else, so a no costs nothing, and
    // find one that gives sound, so the sponsor is never rung to hear nothing.
    mic = await pickMicrophone();
    const still = startingNow();
    if (!still) throw new TalkRefused('given-up');
    setStarting({ ...still, step: 'placing' });

    // A refusal here is the function's own and carries its own word.
    res = await edgeFunctions.phoneTalkStart({
      charity_id: vars.charityId,
      customer_id: vars.customerId,
      ...(vars.contactId ? { contact_id: vars.contactId } : {}),
    });
  } catch (err) {
    // Cancel came first: whatever went wrong after it is not worth a message.
    const givenUp = !startingNow();
    setStarting(null);
    throw givenUp ? new TalkRefused('given-up') : err;
  }
  const callId = res.call_id;
  // Cancel was pressed while the call was being made: it is not placed.
  const givenUp = !startingNow();
  hungUp = givenUp;
  setTalk({ callId, connected: false, muted: false, mic: mic.label || null, quiet: false, volume: keptVolume(), volumeStuck: false });
  if (givenUp) {
    over(callId, 'hung-up');
    return;
  }
  keepAwake(true);
  followCall({ callId, customerId: vars.customerId, who: vars.who, charityId: vars.charityId, via: 'browser' });
  setStarting(null);

  try {
    // Twilio's code is large and only a rep who talks here needs it.
    const { Device } = await import('@twilio/voice-sdk');
    const d = new Device(res.token, {
      closeProtection: 'A call is going on in this page. Leaving it ends the call.',
      logLevel: 'error',
    });
    device = d;
    // The volume the rep left it at, in place before the other side is heard.
    routeVolume(keptVolume());
    d.on('tokenWillExpire', () => {
      void edgeFunctions
        .phoneTalkToken({ call_id: callId })
        .then((t) => {
          if (device === d) d.updateToken(t.token);
        })
        .catch(() => undefined);
    });
    d.on('error', () => {
      // Before the call exists there is nothing else to say it failed.
      if (!voice) over(callId, 'no-connection');
    });

    const c = await d.connect({
      params: { call: callId },
      // The microphone that was just heard, not whichever the browser hands over.
      ...(mic.deviceId ? { rtcConstraints: { audio: { deviceId: { exact: mic.deviceId } } } } : {}),
    });
    if (current()?.callId !== callId) {
      // It failed, or was given up, while connecting.
      c.disconnect();
      return;
    }
    voice = c;
    c.on('accept', () => {
      if (talk?.callId === callId) setTalk({ ...talk, connected: true });
    });
    c.on('mute', (muted: boolean) => {
      if (talk?.callId === callId) setTalk({ ...talk, muted });
    });
    // Twilio's code watches the microphone's level through the call.
    c.on('warning', (name: string) => {
      if (name === 'constant-audio-input-level' && talk?.callId === callId) setTalk({ ...talk, quiet: true });
    });
    c.on('warning-cleared', (name: string) => {
      if (name === 'constant-audio-input-level' && talk?.callId === callId) setTalk({ ...talk, quiet: false });
    });
    c.on('disconnect', () => over(callId, 'ended'));
    c.on('cancel', () => over(callId, 'ended'));
    c.on('reject', () => over(callId, 'refused'));
    c.on('error', () => over(callId, 'no-connection'));
    if (hungUp) c.disconnect();
  } catch {
    over(callId, 'no-connection');
    throw new TalkRefused('no-connection');
  }
}

// Cancel, pressed before the call exists. Nobody has been rung yet.
export function giveUpStarting() {
  setStarting(null);
}

export function hangUpTalk() {
  if (!talk) return;
  hungUp = true;
  if (voice) voice.disconnect();
  // Not connected yet: give the call up now, and drop the connection when it comes.
  else over(talk.callId, 'hung-up');
}

export function toggleTalkMute() {
  if (voice) voice.mute(!voice.isMuted());
}

// A key for the other side's menu: "press 2 for the office".
export function sendTalkDigit(digit: string) {
  if (voice && /^[0-9*#]$/.test(digit)) voice.sendDigits(digit);
}
