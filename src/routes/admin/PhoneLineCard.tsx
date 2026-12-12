import { useState } from 'react';
import { askConfirm } from '@/components/ConfirmDialog';
import { prettyNumber } from '@/lib/phone';
import { useLineTalkSwitch, usePhoneLine, usePhoneTables } from '@/state/phone';
import { useAllLines } from '@/state/phoneLines';
import { useLineTextsBrand, useLineTextsSwitch, useSetLineTexts, useSetLineTextsBrand } from '@/state/texts';
import { useLineLiveSwitch, useSetLineLive } from '@/state/liveWords';
import { liveSwitchQuestion } from '@/lib/liveWords';
import { More } from './More';
import { AddLineForm, EarlierLines, LineRecord, LineSwitchButton, MoveOrRetire } from './PhoneLineAdmin';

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
// body, so it is not asked for a profile.
//
// Where the phone_line_admin migration has run, the card is also where the
// line is kept: "Add this charity's line" for a charity with none, a sandbox
// too; for a charity with one, buttons for Call here and calls coming in,
// "Move this line to another charity" and "Retire this line"; and the
// charity's earlier lines. Where it has not run, list_phone_lines() is
// refused, `lines` is null, and the card is as it was: a sandbox with no line
// shows nothing.
export function PhoneLineCard({
  charityId,
  charityName,
  isSandbox,
}: {
  charityId: string;
  charityName: string;
  isSandbox: boolean;
}) {
  const hasPhone = usePhoneTables();
  const line = usePhoneLine(charityId, hasPhone);
  const talk = useLineTalkSwitch(line.data?.id);
  const texts = useLineTextsSwitch(line.data?.id);
  const liveWords = useLineLiveSwitch(line.data?.id);
  const all = useAllLines(hasPhone);
  const lines = all.data ?? null;

  if (!hasPhone || line.isLoading || line.error) return null;

  const earlier = (lines ?? []).filter((l) => l.charity_id === charityId && !l.active);

  if (line.data) {
    // The same line as the list has it, with the switches and the record
    // only a super admin reads. Missing for a moment after a change.
    const row = (lines ?? []).find((l) => l.id === line.data!.id) ?? null;
    return (
      <section className="card space-y-2">
        <h2 className="font-semibold">Phone line</h2>
        <p className="text-sm">
          Calls from the app go out from {prettyNumber(line.data.phone_number)}.
        </p>
        {row && lines && <LineRecord line={row} lines={lines} />}
        {talk.known && talk.on && (
          <p className="text-sm">Call here is on for this line: a rep can talk through the app, with no phone of their own ringing.</p>
        )}
        {talk.known && !talk.on && (
          <div>
            <p className="text-sm">Call here is off for this line, so its reps see Call alone.</p>
            <More label="What it needs first">
              <CallHereSteps />
            </More>
          </div>
        )}
        {talk.known && lines && <LineSwitchButton lineId={line.data.id} which="talk" on={talk.on} />}
        {row && typeof row.inbound_enabled === 'boolean' && (
          <div className="space-y-2 border-t border-ink-100 pt-2 dark:border-ink-800">
            <p className="text-sm">
              {row.inbound_enabled
                ? 'Calls coming in are on for this line: a call to the number rings the charity’s people, and one nobody takes is on the Calls page.'
                : 'Calls coming in are off for this line, so every call to the number is turned away.'}
            </p>
            {!row.inbound_enabled && (
              <More label="What they need first">
                <CallsInSteps />
              </More>
            )}
            <LineSwitchButton lineId={line.data.id} which="inbound" on={row.inbound_enabled} />
          </div>
        )}
        {texts.known && <TextsSwitch lineId={line.data.id} on={texts.on} />}
        {texts.known && <TextPages lineId={line.data.id} />}
        {liveWords.known && lines && <LiveWordsSwitch lineId={line.data.id} on={liveWords.on} />}
        {!isSandbox && (
          <More label="Getting carriers to trust the number">
            <p>
              Carriers trust the number once its Twilio sub-account has an approved profile with the number
              registered under it.
            </p>
            <TwilioLink />
          </More>
        )}
        {row && lines && <MoveOrRetire line={row} lines={lines} />}
        <EarlierLines rows={earlier} />
      </section>
    );
  }

  if (isSandbox) {
    // A sandbox is asked for nothing at Twilio. It can still be given a line,
    // to try the screens with.
    if (!lines) return null;
    return (
      <section className="card space-y-3">
        <div>
          <h2 className="font-semibold">Phone line: none</h2>
          <p className="text-xs text-ink-500 dark:text-ink-400">
            This sandbox has no number, so Call opens each rep’s own dialer and nothing is recorded.
          </p>
        </div>
        <AddLineForm charityId={charityId} charityName={charityName} />
        <EarlierLines rows={earlier} />
      </section>
    );
  }

  return (
    <section className="card space-y-3 border-amber-600/40">
      <div>
        <h2 className="font-semibold">Phone line: not set up</h2>
        <p className="text-xs text-ink-500 dark:text-ink-400">
          This charity has no number of its own yet, so Call opens each rep's own dialer and nothing is
          recorded.
        </p>
      </div>
      <More label="What to do at Twilio first">
        <p>Every new charity needs these steps done at Twilio. Making the charity here does none of them.</p>
        <PhoneSetupSteps />
        <TwilioLink />
      </More>
      {lines && <AddLineForm charityId={charityId} charityName={charityName} />}
      <More label="Then, to set up Call here">
        <p>Call here is where a rep talks through the app and no phone of their own rings.</p>
        <CallHereSteps />
      </More>
      <EarlierLines rows={earlier} />
    </section>
  );
}

// What a new charity needs at Twilio, in order. Also shown on the New charity
// page, so it is read before the charity is made.
export function PhoneSetupSteps() {
  // Whether this database has the screen for adding a line.
  const canAdd = !!useAllLines(true).data;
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
      <li>
        {canAdd
          ? 'Add the number here as the charity’s line: on the charity’s admin page, under Phone line, “Add this charity’s line”. It asks for the number and the sub-account’s id.'
          : 'Have the number added here as the charity’s line.'}
      </li>
    </ol>
  );
}

// What Call here needs for a line, on top of the line itself (card #7,
// "Talk here as built"). The key belongs to the account that holds the
// charity's number: Twilio refuses a main account's key a sub-account's calls.
export function CallHereSteps() {
  const canTurn = !!useAllLines(true).data;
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
        {canTurn
          ? 'Turn Call here on for the line, with the button on the charity’s Phone line card.'
          : 'Have Call here switched on for the line.'}{' '}
        The Call here button then shows for its reps after a reload, and the first press sets up the rest at
        Twilio by itself.
      </li>
    </ol>
  );
}

// Where Twilio asks about a call that comes in to a line, and where it says
// how that call went: this project's phone-webhook function. Built from the
// address the app itself uses, as the texts' address below is.
function callsInAddress(step: 'incoming' | 'in-status'): string {
  const base = String(import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
  return `${base}/functions/v1/phone-webhook?step=${step}`;
}

// What a line needs at Twilio before calls coming in are worth turning on
// (card #7, step 2). Only the owner does these.
export function CallsInSteps() {
  return (
    <ol className="list-decimal space-y-1 pl-5 text-sm">
      <li>
        At Twilio, on the number itself, under its voice settings, set "A call comes in" to this address, as
        a webhook, HTTP POST: <code className="break-all text-xs">{callsInAddress('incoming')}</code>
      </li>
      <li>
        On the same page set "Call status changes" to this address, HTTP POST:{' '}
        <code className="break-all text-xs">{callsInAddress('in-status')}</code>
      </li>
      <li>
        Turn calls coming in on with the button below. An admin who should be rung needs a proved phone, in
        their own Settings.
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
          : 'Texts are off for this line, so its reps see no Text button.'}
      </p>
      {!on && (
        <More label="What they need first">
          <TextSteps />
        </More>
      )}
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

// Live words (the phone_live_words migration): what is said on a call going
// out, shown on the call screen as it is said. Off to start on every line,
// and a super admin's to turn. Shown only where the switch can be read.
function LiveWordsSwitch({ lineId, on }: { lineId: string; on: boolean }) {
  const set = useSetLineLive();
  const [error, setError] = useState<string | null>(null);

  async function turn(next: boolean) {
    setError(null);
    const sure = await askConfirm(liveSwitchQuestion(next), {
      confirmLabel: next ? 'Turn live words on' : 'Turn live words off',
    });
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
          ? 'Live words are on for this line: on a call going out, the rep sees what each side says on the call screen, a moment after it is said.'
          : 'Live words are off for this line, so a call shows no words while it goes on. The transcript still comes to History afterwards.'}
      </p>
      <More label={on ? 'What it costs and keeps' : 'What they need first'}>
        <LiveWordsSteps />
      </More>
      <button type="button" className="btn-ghost min-h-[44px] w-full sm:w-auto" onClick={() => turn(!on)} disabled={set.isPending}>
        {set.isPending ? 'Saving...' : on ? 'Turn live words off' : 'Turn live words on'}
      </button>
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function LiveWordsSteps() {
  return (
    <ul className="list-disc space-y-1 pl-5">
      <li>
        Twilio’s AI/ML addendum has to be accepted in this line’s own Twilio account, the same one transcripts need.
        Turning this on is using the feature, which is agreeing to it.
      </li>
      <li>
        Twilio charges for it by the minute, from the moment the sponsor’s phone starts to ring, on top of what the
        transcript costs.
      </li>
      <li>
        It listens on calls going out, with Call and with Call here. Calls coming in and messages left on the line
        are not listened to.
      </li>
      <li>
        The words are kept only until the call’s transcript is filed in History, and then deleted. Where no
        transcript comes, they stay and History shows them in its place.
      </li>
      <li>The recording notice says the call is recorded. Leave this off until the owner has said that covers it.</li>
    </ul>
  );
}

// Where a line's three public pages are served. Built from the address the
// site is open at, so it names no charity and is right on any copy of it.
function textPagesAddress(lineId: string): string {
  return `${window.location.origin}/#/texts/${lineId}`;
}

// The public pages the registration at Twilio asks for (how people agree to
// texts, a privacy policy, terms), and the name they show. The name is typed
// here and kept on the line, so it is in the database and not in the code.
// The pages show "not set up" until a name is saved, and again if it is
// cleared. Shown only where the text_terms migration has run.
function TextPages({ lineId }: { lineId: string }) {
  const brand = useLineTextsBrand(lineId);
  const set = useSetLineTextsBrand();
  const [typed, setTyped] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!brand.known) return null;

  const saved = brand.name ?? '';
  const value = typed ?? saved;
  const changed = value.trim() !== saved;
  const base = textPagesAddress(lineId);

  async function save() {
    setError(null);
    try {
      await set.mutateAsync({ lineId, name: value });
      setTyped(null);
    } catch {
      setError('The name was not saved. Only a super admin can set it, and it can be 120 characters at most.');
    }
  }

  return (
    <div className="space-y-2 border-t border-ink-100 pt-2 dark:border-ink-800">
      <div>
        <label className="label" htmlFor={`texts-brand-${lineId}`}>
          Name as registered at Twilio
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id={`texts-brand-${lineId}`}
            className="field min-h-[44px] sm:flex-1"
            value={value}
            maxLength={120}
            autoComplete="off"
            onChange={(e) => setTyped(e.target.value)}
          />
          <button type="button" className="btn-ghost min-h-[44px]" onClick={save} disabled={!changed || set.isPending}>
            {set.isPending ? 'Saving...' : 'Save name'}
          </button>
        </div>
        <More label="What this is for">
          <p>
            Twilio's campaign form asks for three public pages that name the charity. This site serves them for
            this line once the name is saved here, spelled as it is registered at Twilio. Anyone with an address
            below can then read that name and this line's number.
          </p>
        </More>
      </div>
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
      {saved ? (
        <dl className="space-y-1 text-sm">
          <TextPageAddress label="How people agree to texts (the sign-up flow)" address={base} />
          <TextPageAddress label="Privacy policy" address={`${base}/privacy`} />
          <TextPageAddress label="Terms and conditions" address={`${base}/terms`} />
        </dl>
      ) : (
        <p className="text-sm text-ink-500 dark:text-ink-400">Three page addresses for Twilio show here once it is saved.</p>
      )}
    </div>
  );
}

function TextPageAddress({ label, address }: { label: string; address: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <a href={address} target="_blank" rel="noreferrer" className="break-all text-xs text-accent hover:underline">
          {address}
        </a>
      </dd>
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
        it, which takes days to weeks. Until it is approved, Twilio refuses every text from the number. The
        campaign form asks for three public pages: their addresses are below, once the charity's name is
        saved.{' '}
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
