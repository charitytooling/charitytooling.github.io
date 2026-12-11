import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { askConfirm } from '@/components/ConfirmDialog';
import { supabase } from '@/lib/supabase';
import { cameBackFromConnect, forgetConnect, leaveForGoogle } from '@/lib/mailboxConnect';
import { useActiveCharity } from '@/state/activeCharity';
import { refusalWords } from '@/lib/sponsorMail';
import {
  refusalWord,
  useDisconnectMailbox,
  useGoogleMailboxes,
  useMailReading,
  useMyMail,
  useSetMailReading,
  type GoogleMailbox,
} from '@/state/sponsorMail';

// Settings, "Google mailboxes".
//
// On a sponsor's page a person can see their own Google Mail with that
// sponsor. The app reads only a mailbox the person has proved is theirs, and
// the proof is Google's own sign-in: the address they sign in to the app with,
// and any further one they connect here. Connecting sends them to Google to
// sign in as that address, and the sign-in server then keeps it on their
// account. Nobody can type an address onto someone's account, an admin
// included.
//
// Why more than one: a person who works for several charities may have a
// mailbox at each. In a charity, the app reads the mailbox on that charity's
// mail domain.
//
// The switch: a person can turn mail reading off for themself. With it off
// the app reads none of their mailboxes, in any charity, and no page offers
// their mail; what they already saved on sponsors stays. Only they can see
// or change it, and it is here so they can turn it back on. Hidden until the
// function and its table can keep the choice.
//
// Shown only where it can matter: the charity in view offers mail to this
// person (or would, once they connect a mailbox or sign in with Google), they
// already have a mailbox connected, or they turned mail reading off. Everyone
// else sees nothing.
export function MailboxesSection() {
  const { user } = useAuth();
  const { activeCharityId } = useActiveCharity();
  const mail = useMyMail(user?.id, activeCharityId ?? '');
  const boxes = useGoogleMailboxes(user?.id);
  const disconnect = useDisconnectMailbox(user?.id);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(() => returnedWords());
  // Back from Google after pressing Connect here: what the person left with,
  // read once. With it the card can say what came of it, and bring itself
  // into view, in place of a silent page.
  const [back] = useState(() => cameBackFromConnect());
  const [connected, setConnected] = useState<string[] | null>(null);
  const card = useRef<HTMLElement>(null);
  const loaded = !!boxes.data;
  const now = (boxes.data?.mailboxes ?? []).map((m) => m.address).join(' ');

  useEffect(() => {
    if (!back || !loaded) return;
    forgetConnect();
    // The reason is in the address bar. Once it is on screen, drop it, so a
    // reload or a bookmark does not show it again.
    if (new URLSearchParams(window.location.search).has('error')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    }
    const fresh = now.split(' ').filter((a) => a && !back.had.includes(a));
    if (!said) setConnected(fresh);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    card.current?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
    // Once, when the list of mailboxes has loaded after the return.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [back, loaded]);

  const mailboxes = boxes.data?.mailboxes ?? [];
  // Someone just back from Google is always told what came of it.
  const matters = mail.state !== 'no' || mailboxes.length >= 2 || !!back;
  // Their own switch, asked only where the section shows at all.
  const reading = useMailReading(user?.id, matters && !boxes.isLoading);
  const setReading = useSetMailReading(user?.id);
  if (!user || boxes.isLoading) return null;
  if (!matters) return null;
  const readingOff = reading.data ? reading.data.off : mail.state === 'off';

  const turnReading = async (on: boolean) => {
    setSaid(null);
    try {
      await setReading.mutateAsync(!on);
    } catch (err) {
      setSaid(refusalWords(await refusalWord(err)));
    }
  };

  const signIn = (user.email ?? '').trim().toLowerCase();

  const connect = async () => {
    setSaid(null);
    setConnected(null);
    setBusy(true);
    try {
      leaveForGoogle(mailboxes.map((m) => m.address));
      const { error } = await supabase.auth.linkIdentity({
        provider: 'google',
        options: {
          // Back to this page. Google asks which account each time, so the
          // one already signed in is not picked without a word.
          redirectTo: `${window.location.origin}${window.location.pathname}#/settings`,
          queryParams: { prompt: 'select_account' },
        },
      });
      if (error) throw error;
      // The browser is leaving for Google now; keep the button disabled.
    } catch (err) {
      forgetConnect();
      setSaid(linkWords(err));
      setBusy(false);
    }
  };

  const remove = async (m: GoogleMailbox) => {
    const yes = await askConfirm(
      `Disconnect ${m.address}? The app will no longer read that mailbox for you, and you will no longer be able to sign in with it. Conversations already saved on sponsors stay.`,
      { confirmLabel: 'Disconnect' },
    );
    if (!yes) return;
    setSaid(null);
    try {
      await disconnect.mutateAsync(m.identity);
    } catch (err) {
      setSaid(linkWords(err));
    }
  };

  return (
    <section ref={card} id="settings-mailboxes" className="card space-y-3 scroll-under-tall-top-bar">
      <div>
        <h2 className="font-semibold">Google mailboxes</h2>
        <p className="text-xs text-ink-500 dark:text-ink-400">
          On a sponsor’s page you can see your own Google Mail with that sponsor. The app reads only a mailbox you have proved is yours by
          signing in to Google as it. If you have a mailbox at more than one charity, connect each: in a charity, the one on that
          charity’s mail domain is read.
        </p>
      </div>
      {reading.data ? (
        <label className="flex items-start justify-between gap-3">
          <div>
            <div className="text-sm font-medium">Read my Google Mail with sponsors</div>
            <div className="text-xs text-ink-500 dark:text-ink-400">
              {readingOff
                ? 'Off. The app reads none of your mailboxes, in any charity. Your mail is not shown on a sponsor’s page or under “My mail to file” on the Calls page. Conversations already saved on sponsors stay in their History.'
                : 'On. Only you see your mail, and nothing is kept until you save a conversation on a sponsor. Turn this off and the app reads none of your mailboxes, in any charity. Nobody else sees whether this is on or off.'}
            </div>
          </div>
          <input
            type="checkbox"
            className="mt-1 h-5 w-5 shrink-0"
            checked={!readingOff}
            disabled={setReading.isPending}
            onChange={(e) => void turnReading(e.target.checked)}
          />
        </label>
      ) : (
        readingOff && <p className="text-sm">Mail reading is off for you. The app reads none of your mailboxes.</p>
      )}
      {mailboxes.length === 0 ? (
        <p className="text-sm text-ink-500 dark:text-ink-400">No Google mailbox is connected to your account.</p>
      ) : (
        <ul className="divide-y divide-ink-100 dark:divide-ink-800">
          {mailboxes.map((m) => (
            <li key={m.identity.identity_id} className="flex items-center justify-between gap-3 py-1">
              <span className="min-w-0 text-sm">
                <span className="break-all">{m.address}</span>
                {m.address === signIn && <span className="block text-xs text-ink-500 dark:text-ink-400">The address on your account</span>}
                {m.address === mail.address && <span className="block text-xs text-ink-500 dark:text-ink-400">Read in the charity in view</span>}
              </span>
              {m.address !== signIn && (boxes.data?.identities ?? 0) >= 2 && (
                <button
                  type="button"
                  className="btn-ghost min-h-[44px] shrink-0"
                  onClick={() => void remove(m)}
                  disabled={disconnect.isPending || busy}
                  aria-label={`Disconnect ${m.address}`}
                >
                  Disconnect
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {mail.state === 'connect' && mail.domains.length > 0 && (
        <p className="text-sm">
          The charity in view reads mail on {mail.domains.join(', ')}. Connect your mailbox there to see your mail with its sponsors.
        </p>
      )}
      {mail.state === 'sign-in' && (
        <p className="text-sm">To have your mail read in the charity in view, sign out and sign in again with the Google button.</p>
      )}
      <div className="space-y-1">
        <button type="button" className="btn-ghost min-h-[44px] w-full sm:w-auto" onClick={() => void connect()} disabled={busy}>
          Connect a Google mailbox
        </button>
        <p className="text-xs text-ink-500 dark:text-ink-400">
          You are sent to Google to sign in as that address, then brought back here. Afterwards you can sign in to the app with it too.
        </p>
      </div>
      {said && (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {said}
        </p>
      )}
      {connected && connected.length > 0 && (
        <p className="text-sm text-emerald-700 dark:text-emerald-400" role="status">
          Connected {connected.join(', ')}. In a charity that reads mail on its domain, your mail with a sponsor now shows on the sponsor’s
          page.
        </p>
      )}
      {connected && connected.length === 0 && (
        <p className="text-sm text-ink-500 dark:text-ink-400" role="status">
          No new mailbox was connected. If you chose an address that is already in the list above, there was nothing to add.
        </p>
      )}
    </section>
  );
}

// What the sign-in server said when connecting or disconnecting did not work.
function linkWords(err: unknown): string {
  const e = err as { code?: unknown; message?: unknown } | null;
  return wordsFor(typeof e?.code === 'string' ? e.code : '', typeof e?.message === 'string' ? e.message : '');
}

function wordsFor(code: string, message: string): string {
  const m = message.toLowerCase();
  if (code === 'manual_linking_disabled' || m.includes('manual linking')) {
    return 'Connecting a mailbox is not switched on for this app yet. Its owner can switch it on in the sign-in settings.';
  }
  if (code === 'identity_already_exists' || m.includes('already linked') || m.includes('already exists')) {
    return 'That Google address already has an account of its own here, so it cannot be connected to this one. To see its mail, sign out and sign in with the Google button as that address.';
  }
  if (code === 'single_identity_not_deletable') return 'That is the only way into your account, so it cannot be disconnected.';
  return 'That did not work. Try again.';
}

// Coming back from Google with a refusal: the sign-in server puts its words in
// the page's address. Read once, when the section is first drawn.
function returnedWords(): string | null {
  try {
    for (const raw of [window.location.search, window.location.hash.replace(/^#/, '?').replace(/^\?[^?]*\?/, '?')]) {
      const q = new URLSearchParams(raw);
      const code = q.get('error_code') ?? '';
      const message = q.get('error_description') ?? '';
      if (code || message) return wordsFor(code, message);
    }
  } catch {
    // Nothing to say.
  }
  return null;
}
