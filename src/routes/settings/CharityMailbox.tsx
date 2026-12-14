import { useLayoutEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { askConfirm } from '@/components/ConfirmDialog';
import { edgeFunctions } from '@/lib/edgeFunctions';
import { startMailboxChoice } from '@/lib/mailboxChoice';
import { refreshMail, refusalWord, useMailExpired, type useMailboxSetting } from '@/state/sponsorMail';
import { MailIcon } from '../contact/ReachOut';

type Setting = NonNullable<ReturnType<typeof useMailboxSetting>['data']>;
type Inbox = NonNullable<Setting['inboxes']>[number];
type Stage = 'idle' | 'loading' | 'choose' | 'reviewing' | 'review' | 'saving';

const muted = 'text-xs text-ink-500 dark:text-ink-400';
const date = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

function InboxRow({ inbox, active, paused, allowed, disabled, canRemove, onRemove, onSwitch, onRenew }: {
  inbox: Inbox; active: boolean; paused: boolean; allowed: boolean; disabled: boolean; canRemove: boolean;
  onRemove: () => void; onSwitch: () => void; onRenew: () => void;
}) {
  const expired = useMailExpired(inbox.until);
  const [more, setMore] = useState(false);
  const ready = !expired && allowed && !paused;
  const label = !allowed ? 'Unavailable' : expired ? 'Verification expired' : paused ? 'Paused' : 'Connected';
  return (
    <li className="py-2">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <div className="flex min-w-0 flex-[1_1_12rem] items-center gap-3">
          <span aria-hidden="true" className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-500 dark:bg-ink-800 dark:text-ink-300 sm:flex"><MailIcon /></span>
          <div className="min-w-0">
            <div className="font-medium [overflow-wrap:anywhere]">{inbox.address}</div>
            <div className={'mt-1 flex flex-wrap items-center gap-x-2 ' + muted}>
              <span className={'inline-flex items-center gap-1.5 font-medium ' + (!allowed || expired
                ? 'text-amber-800 dark:text-amber-300' : ready ? 'text-emerald-700 dark:text-emerald-300' : '')}>
                {ready && <span aria-hidden="true" className="h-2 w-2 rounded-full bg-current" />}
                {label}
              </span>
              {!expired && allowed && <time dateTime={inbox.until}>· Expires {date.format(new Date(inbox.until))}</time>}
            </div>
            {active && !canRemove && <p className={muted}>Default for My mail to file</p>}
          </div>
        </div>
        <div className="ml-auto flex items-center gap-1">
          {allowed && !paused && expired && (
            <button type="button" disabled={disabled} className="btn-ghost min-h-11 px-3 text-sm"
              aria-label={'Verify ' + inbox.address} onClick={onRenew}>
              Verify again
            </button>
          )}
          {!!inbox.id && <button type="button" className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-500 hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-ink-800"
            disabled={disabled} aria-expanded={more} aria-label={'Manage ' + inbox.address} onClick={() => setMore(!more)}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
              <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
            </svg>
          </button>}
        </div>
      </div>
      {more && !disabled && <div className="mt-2 flex flex-wrap items-center justify-end gap-2 rounded-lg bg-ink-50 px-3 dark:bg-ink-800">
        {ready && !active && <button type="button" className="min-h-11 text-sm font-medium text-accent dark:text-blue-300"
          onClick={() => { setMore(false); onSwitch(); }}>Use for My mail to file</button>}
        {ready && <button type="button" className="min-h-11 text-sm font-medium text-accent dark:text-blue-300" onClick={() => { setMore(false); onRenew(); }}>Renew verification</button>}
        {canRemove ? <button type="button" className="min-h-11 px-2 text-sm font-medium text-red-700 dark:text-red-300" onClick={() => { setMore(false); onRemove(); }}>Remove inbox</button>
          : <p className={'py-3 ' + muted}>Choose another inbox for My mail to file before removing this one.</p>}
      </div>}
    </li>
  );
}

export function CharityMailbox({ charityId, name, account, setting, automatic, readingOff }: {
  charityId: string; name: string; account: string; setting: Setting; automatic: string | null; readingOff: boolean;
}) {
  const qc = useQueryClient();
  const button = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage>('idle');
  const prompt = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (stage === 'choose' || stage === 'review') prompt.current?.focus();
  }, [stage]);
  const choice = useRef<ReturnType<typeof startMailboxChoice>>();
  const [candidate, setCandidate] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const { selected, until, domains, signed_in: signedIn, enabled } = setting;
  const busy = stage !== 'idle';
  const paused = readingOff || !signedIn;
  // A cached single-inbox service would replace a working connection.
  const multiple = Array.isArray(setting.inboxes);
  const inboxes = setting.inboxes ?? (selected && until ? [{ id: '', address: selected, until }] : []);

  useLayoutEffect(() => () => choice.current?.cancel(), []);

  function stop() {
    choice.current?.cancel();
    choice.current = undefined;
    setCandidate('');
    setStage('idle');
  }
  async function failed(err: unknown) {
    const attempt = choice.current;
    const reason = await refusalWord(err);
    if (choice.current !== attempt) return;
    stop();
    setError(err === null ? 'No account selected. Try again.'
      : reason === 'wrong-domain' ? 'Choose an address on ' + domains.join(' or ') + '.'
      : reason === 'verify-again' ? 'Please verify this inbox again.'
      : reason === 'reading-off' ? 'Turn on sponsor email to continue.'
      : reason === 'google-sign-in' ? 'Sign in to Charity Tooling with Google first.'
      : reason === 'forbidden' ? 'Ask your charity admin to check your membership.'
      : reason === 'switch-first' ? 'Choose another inbox for My mail to file first.'
      : reason === 'inbox-changed' ? 'Your inboxes changed. Check the list and try again.'
      : 'Couldn’t confirm the change. Refresh Settings and check your inboxes.');
  }
  function begin(renew?: string) {
    if (!button.current || choice.current || busy) return;
    setResult('');
    setError('');
    setStage('loading');
    choice.current = startMailboxChoice(charityId, button.current, {
      choose: () => setStage('choose'),
      reviewing: () => setStage('reviewing'),
      review: (address) => {
        if (renew && address !== renew) {
          stop();
          setError('Choose ' + renew + ' to renew it, or use Add inbox for another address.');
          return;
        }
        setCandidate(address);
        setStage('review');
      },
      failed,
      expired: () => { stop(); setError('The five-minute window closed. Try again.'); },
    });
  }
  async function save(action: 'verify' | 'select' | 'remove', inbox?: Inbox) {
    if (action === 'remove' && inbox && !await askConfirm(
      'Remove ' + inbox.address + ' from ' + name + '? Saved History stays.' +
      (inboxes.length === 1 ? ' A matching Google sign-in address may be used automatically.' : ''),
      { confirmLabel: 'Remove inbox' },
    )) return;
    const pending = inbox ? (action === 'remove' ? edgeFunctions.removeInbox(charityId, inbox.id)
      : edgeFunctions.selectInbox(charityId, inbox.id)) : choice.current?.confirm();
    if (!pending) return;
    setError('');
    setResult('');
    setStage('saving');
    try {
      const reply = await pending;
      if (!reply?.ok || (action === 'verify' && (!('address' in reply) || reply.address !== candidate))) throw new Error();
      setResult(action === 'remove' ? 'Inbox removed.' : (inbox?.address ?? candidate) + ' is now used for My mail to file.');
    } catch (err) { await failed(err); }
    finally {
      try { await refreshMail(qc); } finally { stop(); }
    }
  }

  return (
    <div className="space-y-3 text-sm [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-base font-semibold">Google mailboxes</h2>
          <p className="text-ink-500 dark:text-ink-400">{name}</p>
        </div>
        {enabled && multiple && !paused && !busy && (
          <button type="button" className="btn-primary min-h-11 gap-2 px-3 text-sm" onClick={() => begin()}>
            <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M12 4v16M4 12h16" /></svg>
            Add inbox
          </button>
        )}
      </div>
      {inboxes.length > 1 && !paused && <p className={muted}>Sponsor pages show mail from all verified inboxes.</p>}
      {inboxes.length ? <ul aria-label={'Inboxes for ' + name} className="divide-y divide-ink-200 border-y border-ink-200 dark:divide-ink-800 dark:border-ink-800">
        {inboxes.map(inbox => <InboxRow key={[inbox.id || inbox.address, selected, inbox.until].join('/')} inbox={inbox} active={selected === inbox.address}
          allowed={enabled && domains.includes(inbox.address.split('@')[1])} paused={paused} disabled={busy || !multiple}
          canRemove={inbox.address !== selected || inboxes.length === 1} onSwitch={() => void save('select', inbox)}
          onRemove={() => void save('remove', inbox)} onRenew={() => begin(inbox.address)} />)}
      </ul> : automatic && !paused ? <p>{automatic} <span className={muted}>· Automatic</span></p>
        : !busy && !paused && <p className={muted}>Add a work inbox to see your email with sponsors.</p>}
      {readingOff ? <p className={muted}>Turn on sponsor email to manage inboxes.</p>
        : !signedIn ? <p>Sign in to Charity Tooling with Google to manage inboxes.</p>
        : !multiple && <p>Inbox changes are unavailable. Refresh Settings to try again.</p>}
      <div className={busy ? 'space-y-3 rounded-xl bg-ink-50 p-3 dark:bg-ink-800' : 'hidden'}>
        <div ref={prompt} tabIndex={-1} role="status">{stage === 'loading' ? 'Opening Google…' : stage === 'saving' ? 'Saving…'
          : stage === 'reviewing' ? 'Checking your account…'
          : stage === 'choose' ? <>Choose a work account on {domains.join(', ')}. Verify every 90 days.</>
          : stage === 'review' ? <>
            <p>Use <strong>{candidate}</strong> for {name}?</p>
            <p className={'mt-1 ' + muted}>Your login ({account}), sender and Calendar stay the same.
              {selected && selected !== candidate && ' This becomes your default for My mail to file.'}</p>
          </> : null}</div>
        <div ref={button} className="max-w-full overflow-x-auto" />
        <div className="flex flex-wrap gap-2">
          {stage === 'review' && <button type="button" className="btn-primary min-h-11" onClick={() => void save('verify')}>Use this inbox</button>}
          {stage !== 'saving' && <button type="button" className="btn-ghost min-h-11" onClick={stop}>Cancel</button>}
        </div>
      </div>
      <span className="sr-only" role="status">{result}</span>
      {error && <p className="text-red-700 dark:text-red-400" role="alert">{error}</p>}
    </div>
  );
}
