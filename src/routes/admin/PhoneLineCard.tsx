import { useState } from 'react';
import { askConfirm } from '@/components/ConfirmDialog';
import { prettyNumber } from '@/lib/phone';
import { useLineTalkSwitch, usePhoneLine, usePhoneTables } from '@/state/phone';
import { useLineTextsSwitch, useSetLineTexts } from '@/state/texts';

// Twilio's console, at the compliance profiles of whichever account was open
// last. The address names no account, so it is the same for every charity.
export const TWILIO_PROFILES_URL =
  'https://1console.twilio.com/go?to=/account/__account__/us1/trusthub/compliance-profiles';
const TWILIO_A2P_GUIDE = 'https://www.twilio.com/docs/messaging/compliance/a2p-10dlc';
const TWILIO_SHAKEN_GUIDE =
  'https://www.twilio.com/docs/voice/trusted-calling-with-shakenstir/shakenstir-onboarding/shakenstir-onboarding-in-the-twilio-console';

// A charity's phone line, for a super admin (card #7).
//
// Each charity calls from a number of its own, held in a Twilio sub-account
// of its own, and Twilio wants a compliance profile in that sub-account
// before it will vouch for the number's calls. None of that happens when a
// charity is made here, so this card says what is left and links to where it
// is done. A charity that has its line shows the number, and whether Call
// here is switched on for it. Call here needs three more steps for each
// charity, none of them done by adding the line, so a line with it off lists
// them. Texts (step 5) have a switch of their own here, off to start, and
// their own steps at Twilio.
//
// Hidden until the phone tables exist. A sandbox charity stands for no legal
// body, so it is not asked for a profile: it shows a line only if it has one.
export function PhoneLineCard({ charityId, isSandbox }: { charityId: string; isSandbox: boolean }) {
  const hasPhone = usePhoneTables();
  const line = usePhoneLine(charityId, hasPhone);
  const talk = useLineTalkSwitch(line.data?.id);
  const texts = useLineTextsSwitch(line.data?.id);

  if (!hasPhone || line.isLoading || line.error) return null;

  if (line.data) {
    return (
      <section className="card space-y-2">
        <h2 className="font-semibold">Phone line</h2>
        <p className="text-sm">
          Calls from the app go out from {prettyNumber(line.data.phone_number)}.
        </p>
        {talk.known && talk.on && (
          <p className="text-sm">Call here is on for this line: a rep can talk through the app, with no phone of their own ringing.</p>
        )}
        {talk.known && !talk.on && (
          <div className="space-y-2">
            <p className="text-sm">
              Call here is off for this line, so its reps see Call alone. To switch it on:
            </p>
            <CallHereSteps />
          </div>
        )}
        {texts.known && <TextsSwitch lineId={line.data.id} on={texts.on} />}
        {!isSandbox && (
          <p className="text-xs text-ink-500 dark:text-ink-400">
            Carriers trust the number once its Twilio sub-account has an approved profile with the number
            registered under it.{' '}
            <TwilioLink />
          </p>
        )}
      </section>
    );
  }

  if (isSandbox) return null;

  return (
    <section className="card space-y-3 border-amber-600/40">
      <div>
        <h2 className="font-semibold">Phone line: not set up</h2>
        <p className="text-xs text-ink-500 dark:text-ink-400">
          This charity has no number of its own yet, so Call opens each rep's own dialer and nothing is
          recorded. Every new charity needs these steps done at Twilio. Making the charity here does none of
          them.
        </p>
      </div>
      <PhoneSetupSteps />
      <TwilioLink />
      <div className="space-y-2">
        <p className="text-sm">
          Then, for Call here, where a rep talks through the app and no phone of their own rings:
        </p>
        <CallHereSteps />
      </div>
    </section>
  );
}

// What a new charity needs at Twilio, in order. Also shown on the New charity
// page, so it is read before the charity is made.
export function PhoneSetupSteps() {
  return (
    <ol className="list-decimal space-y-1 pl-5 text-sm">
      <li>Make a sub-account for the charity, named for it.</li>
      <li>
        In that sub-account, fill out a new compliance profile: Trust Hub, Profiles, Secondary profiles. It
        asks for the charity's legal name, its EIN, its address and an authorised person. Twilio reviews it
        within two days.
      </li>
      <li>Buy the charity's number in that sub-account.</li>
      <li>
        Once the profile is approved, put the number on it and register SHAKEN/STIR and Voice Integrity.
        Without these, carriers may drop the charity's calls without ringing.{' '}
        <a href={TWILIO_SHAKEN_GUIDE} target="_blank" rel="noreferrer" className="text-accent hover:underline">
          Twilio's guide
        </a>
      </li>
      <li>Have the number added here as the charity's line. There is no screen for that yet.</li>
    </ol>
  );
}

// What Call here needs for a line, on top of the line itself (card #7,
// "Talk here as built"). The key belongs to the account that holds the
// charity's number: Twilio refuses a main account's key a sub-account's calls.
export function CallHereSteps() {
  return (
    <ol className="list-decimal space-y-1 pl-5 text-sm">
      <li>
        At Twilio, with the charity's sub-account open, make an API key of the Standard kind: from the
        account's home, "API keys &amp; auth tokens", then "Create API key". Twilio shows the key's secret
        once.
      </li>
      <li>
        Save it as a function secret in the Supabase dashboard. Its name is{' '}
        <code className="break-all text-xs">TWILIO_VOICE_KEY_</code> followed by the sub-account's id, and its
        value is the key's id, a colon, then the key's secret. Neither is written anywhere else.
      </li>
      <li>
        Have Call here switched on for the line. There is no screen for that yet. The button then shows
        after a reload, and the first press sets up the rest at Twilio by itself.
      </li>
    </ol>
  );
}

// The line's switch for texts (card #7, step 5), and what has to be true at
// Twilio before it is worth turning on. Shown only where the switch can be
// read, which is where the text_messages migration has run. The database
// lets only a super admin turn it, and this card is a super admin's.
function TextsSwitch({ lineId, on }: { lineId: string; on: boolean }) {
  const set = useSetLineTexts();
  const [error, setError] = useState<string | null>(null);

  async function turn(next: boolean) {
    setError(null);
    const sure = await askConfirm(
      next
        ? 'Turn texts on for this line? Its reps will see a Text button. Until the number is registered for texting at Twilio, every text will come back "not sent".'
        : 'Turn texts off for this line? Its reps will no longer see a Text button. Texts already in History stay.',
      { confirmLabel: next ? 'Turn texts on' : 'Turn texts off' },
    );
    if (!sure) return;
    try {
      await set.mutateAsync({ lineId, on: next });
    } catch {
      setError('The switch did not change. Only a super admin can turn it.');
    }
  }

  return (
    <div className="space-y-2 border-t border-ink-100 pt-2 dark:border-ink-800">
      <p className="text-sm">
        {on
          ? 'Texts are on for this line: a rep can text a sponsor from the sponsor\u2019s page, and replies are filed in History.'
          : 'Texts are off for this line, so its reps see no Text button. Before turning them on:'}
      </p>
      {!on && <TextSteps />}
      <button type="button" className="btn-ghost min-h-[44px] w-full sm:w-auto" onClick={() => turn(!on)} disabled={set.isPending}>
        {set.isPending ? 'Saving...' : on ? 'Turn texts off' : 'Turn texts on'}
      </button>
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

// Where Twilio sends a text that comes in to a line: this project's
// text-webhook function. Built from the address the app itself uses, so it
// is right for whichever project the site is built against, and is written
// nowhere else.
function incomingTextAddress(): string {
  const base = String(import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
  return `${base}/functions/v1/text-webhook?step=incoming`;
}

// What a line needs at Twilio before it may text (card #7, step 5). Only
// the owner can do these: they are made in the charity's own name.
export function TextSteps() {
  return (
    <ol className="list-decimal space-y-1 pl-5 text-sm">
      <li>
        At Twilio, with the charity's sub-account open, register the charity for texting: Messaging,
        Regulatory Compliance, A2P 10DLC. It asks for a brand (the charity, with its EIN) and a campaign
        (what the texts are for, two sample texts, and how people agree to get them). The carriers review
        it, which takes days to weeks. Until it is approved, Twilio refuses every text from the number.{' '}
        <a href={TWILIO_A2P_GUIDE} target="_blank" rel="noreferrer" className="text-accent hover:underline">
          Twilio's guide
        </a>
      </li>
      <li>
        The campaign has a Messaging Service. Add the charity's number to that service's sender pool, and
        in the service's Integration settings choose to defer to the sender's webhook, so a text coming in
        goes to the number's own address.
      </li>
      <li>
        On the number itself, under Messaging, set "A message comes in" to this address, as a webhook, HTTP
        POST: <code className="break-all text-xs">{incomingTextAddress()}</code>
      </li>
      <li>
        Turn texts on with the button below. Delivery reports need no setting: each text names where its
        own report goes.
      </li>
    </ol>
  );
}

function TwilioLink() {
  return (
    <a href={TWILIO_PROFILES_URL} target="_blank" rel="noreferrer" className="text-sm text-accent hover:underline">
      Open Twilio's compliance profiles
    </a>
  );
}
