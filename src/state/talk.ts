import { useSyncExternalStore } from 'react';
import type { Call as VoiceCall, Device as VoiceDevice } from '@twilio/voice-sdk';
import { edgeFunctions } from '@/lib/edgeFunctions';
import { followCall, useLineTalks, usePhoneLine, usePhoneTables } from './phone';

// Talk here (card #7): a call the rep talks on through this tab, with the
// computer's microphone and speakers, and no phone on their side.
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

// Whether this browser can carry a call at all: a microphone to ask for, and
// a computer. A phone's browser drops a call when the app goes to the
// background, so phones keep Call.
export function canTalkHere(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === 'undefined') return false;
  return window.matchMedia?.('(hover: hover) and (pointer: fine)').matches === true;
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
// sponsor has answered is on the call's row, not here.
export type Talk = { callId: string; connected: boolean; muted: boolean };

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
  setTalk(null);
  try {
    d?.destroy();
  } catch {
    // Already gone.
  }
  void edgeFunctions.phoneTalkEnd({ call_id: callId, reason: hungUp ? 'hung-up' : reason }).catch(() => undefined);
}

export async function startTalk(vars: {
  charityId: string;
  customerId: string;
  contactId?: string | null;
  who: string;
}): Promise<void> {
  if (talk) throw new TalkRefused('call-in-progress');

  // Ask for the microphone before anything else, so a no costs nothing.
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    for (const t of stream.getTracks()) t.stop();
  } catch {
    throw new TalkRefused('no-microphone');
  }

  // A refusal here is the function's own and carries its own word.
  const res = await edgeFunctions.phoneTalkStart({
    charity_id: vars.charityId,
    customer_id: vars.customerId,
    ...(vars.contactId ? { contact_id: vars.contactId } : {}),
  });
  const callId = res.call_id;
  hungUp = false;
  setTalk({ callId, connected: false, muted: false });
  followCall({ callId, customerId: vars.customerId, who: vars.who, charityId: vars.charityId, via: 'browser' });

  try {
    // Twilio's code is large and only a rep who talks here needs it.
    const { Device } = await import('@twilio/voice-sdk');
    const d = new Device(res.token, {
      closeProtection: 'A call is going on in this tab. Leaving the page ends it.',
      logLevel: 'error',
    });
    device = d;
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

    const c = await d.connect({ params: { call: callId } });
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
