import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigationType } from 'react-router-dom';
import { mailboxLink, mailboxVisit, matchesMailboxSponsor } from '@/lib/mailboxVisit';
import { releaseTopHold } from '@/lib/scrollToTop';
import { displayName, useCustomer } from '@/state/customers';
import { CharityMailbox } from './CharityMailbox';
import { useMyCharities } from '@/state/charities';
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
  useMailboxSetting,
  useMailReading,
  useMyMail,
  useSetMailReading,
  type GoogleMailbox,
} from '@/state/sponsorMail';

// Settings, "Google mailboxes".
//
// A charity-specific choice verifies a Workspace mailbox separately. The
// sign-in list below is only for app identities and automatic selection.
// A mailbox choice cannot be added by typing an address or by an admin.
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
  const charities = useMyCharities();
  const name = charities.data?.find((row) => row.id === activeCharityId)?.name;
  const location = useLocation();
  const visit = mailboxVisit(location.state, useNavigationType(), user?.id, activeCharityId);
  const sponsor = useCustomer(name && !charities.isError ? visit?.customerId : undefined);
  const canReturn = !!name && !charities.isError && !sponsor.isFetching && !sponsor.isError &&
    matchesMailboxSponsor(visit, sponsor.data);
  const setting = useMailboxSetting(user?.id, activeCharityId);
  const scoped = setting.data?.enabled || setting.data?.selected;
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
  const matters = mail.state !== 'no' || mailboxes.length >= 2 || !!back || !!scoped;
  // Their own switch, asked only where the section shows at all.
  const reading = useMailReading(user?.id, matters && !boxes.isLoading);
  const setReading = useSetMailReading(user?.id);
  const focused = useRef<string | null>(null);
  useEffect(() => {
    if (!visit || !canReturn || !card.current || focused.current === location.key) return;
    focused.current = location.key;
    releaseTopHold();
    card.current.focus({ preventScroll: true });
    card.current.scrollIntoView({ block: 'start' });
  }, [visit, canReturn, location.key]);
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
      `Disconnect ${m.address}? You will lose this way to sign in and its automatic mailbox selection. Separately verified mailbox choices stay connected. Conversations already saved on sponsors stay.`,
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
    <section ref={card} id="settings-mailboxes" tabIndex={-1} aria-label="Google mailboxes" className="card space-y-3 scroll-under-tall-top-bar">
      {(!scoped || !name || !setting.data || setting.isError || setReading.isPending) &&
          <h2 className="font-semibold">Google mailboxes</h2>}
      {visit && canReturn && (
        <Link {...mailboxLink(visit, 'sponsor')}
          className="inline-flex min-h-11 items-center text-sm font-medium text-accent underline [overflow-wrap:anywhere] dark:text-blue-300">
          Return to sponsor · {displayName(sponsor.data)}
        </Link>
      )}
      {activeCharityId && name && scoped && setting.data && !setting.isError && !setReading.isPending && (
        <CharityMailbox
          key={[user.id, activeCharityId, readingOff, setting.data.signed_in, setting.data.enabled, ...setting.data.domains].join('/')}
          charityId={activeCharityId} name={name} account={signIn} setting={setting.data} automatic={mail.address} readingOff={readingOff}
        />
      )}
      {setting.isError && <p role="alert" className="text-sm">Couldn’t check this charity’s mailbox. Refresh Settings to try again.</p>}
      {!scoped && mail.address && !readingOff &&
        <p className="text-sm [overflow-wrap:anywhere]">{name} · {mail.address}</p>}
      {!scoped && mail.state === 'connect' && mail.domains.length > 0 && (
        <p className="text-sm">
          {name ?? 'This charity'} uses {mail.domains.join(', ')}. If you already use your work address to sign in to Charity Tooling, open the app in a separate browser profile and sign in with that address.
        </p>
      )}
      {!scoped && mail.state === 'sign-in' && (
        <p className="text-sm">To have your mail read in the charity in view, sign out and sign in again with the Google button.</p>
      )}
      {reading.data ? (
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
          <span>
            <span className="block text-sm font-medium">Show sponsor email</span>
            <span className="block text-xs text-ink-500 dark:text-ink-400">
              {readingOff ? 'Paused for all charities. Saved History stays visible.' : 'All charities · Private until you save to History.'}
            </span>
          </span>
          <span className="relative inline-flex shrink-0">
            <input type="checkbox" role="switch" className="peer sr-only" checked={!readingOff}
              disabled={setReading.isPending} onChange={(e) => void turnReading(e.target.checked)} />
            <span className="h-6 w-11 rounded-full bg-ink-400 transition-colors peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-blue-400 peer-focus-visible:ring-offset-2 peer-disabled:opacity-50" />
            <span className="absolute left-1 top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-5" />
          </span>
        </label>
      ) : readingOff && <p className="text-sm">Sponsor mail is paused for all charities.</p>}
      <details className="border-t border-ink-200 dark:border-ink-800">
        <summary className="min-h-11 cursor-pointer pt-3 text-sm font-medium text-ink-600 dark:text-ink-300">Google sign-in addresses</summary>
        {mailboxes.length === 0 ? (
          <p className="text-sm text-ink-500 dark:text-ink-400">You have no Google sign-in addresses.</p>
        ) : (
          <ul className="divide-y divide-ink-100 dark:divide-ink-800">
            {mailboxes.map((m) => (
              <li key={m.identity.identity_id} className="flex items-center justify-between gap-3 py-1">
                <span className="min-w-0 text-sm">
                  <span className="break-all">{m.address}</span>
                  {m.address === signIn && <span className="block text-xs text-ink-500 dark:text-ink-400">The address on your account</span>}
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
        {import.meta.env.MODE !== 'standin' && (
          <div className="space-y-1">
            <p className="text-xs text-ink-500 dark:text-ink-400">
              Add another login only if it has no Charity Tooling account. {scoped && 'For sponsor email, use Add inbox above.'}
            </p>
            <button type="button" className="btn-ghost min-h-11" onClick={() => void connect()} disabled={busy}>
              Add Google sign-in
            </button>
          </div>
        )}
      </details>
      {said && (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {said === 'existing-account'
            ? setting.data?.enabled
              ? 'That address already signs in to another account. Verify the mailbox above to read its mail here. Both accounts will stay separate.'
              : 'That address already signs in to another account. Open Charity Tooling in a separate browser profile and sign in with that Google address. Select the charity there. If it’s missing, ask the charity admin to check membership. Keep both accounts.'
            : said}
        </p>
      )}
      {connected && connected.length > 0 && (
        <p className="text-sm text-emerald-700 dark:text-emerald-400" role="status">
          Added {connected.join(', ')} as a way to sign in. Check the mailbox shown for this charity.
        </p>
      )}
      {connected && connected.length === 0 && (
        <p className="text-sm text-ink-500 dark:text-ink-400" role="status">
          No new Google sign-in was added. If you chose an address that is already in the list above, there was nothing to add.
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
    return 'existing-account';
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
