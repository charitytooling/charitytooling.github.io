import { useLayoutEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { edgeFunctions } from '@/lib/edgeFunctions';
import { startMailboxChoice } from '@/lib/mailboxChoice';
import { refreshMail, refusalWord, useMailExpired, type useMailboxSetting } from '@/state/sponsorMail';

type Setting = NonNullable<ReturnType<typeof useMailboxSetting>['data']>;
type Stage = 'idle' | 'loading' | 'choose' | 'reviewing' | 'review' | 'reset' | 'saving';

export function CharityMailbox({ charityId, name, account, setting, readingOff }: {
  charityId: string; name: string; account: string; setting: Setting; readingOff: boolean;
}) {
  const qc = useQueryClient();
  const button = useRef<HTMLDivElement>(null);
  const choice = useRef<ReturnType<typeof startMailboxChoice>>();
  const [stage, setStage] = useState<Stage>('idle');
  const [candidate, setCandidate] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const { selected, until, domains } = setting;
  const expired = useMailExpired(until);
  const busy = stage !== 'idle';

  // The parent keys this component by user, charity and permission changes.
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
    setError(err === null ? 'Google returned no account. Choose your mailbox again.'
      : reason === 'wrong-domain' ? 'Choose a Google account on ' + domains.join(' or ') + '.'
      : reason === 'verify-again' ? 'Google verification expired or was incomplete. Start again and choose your work account.'
      : reason === 'reading-off' ? 'Turn on mail reading before choosing a mailbox.'
      : reason === 'google-sign-in' ? 'Sign in to Charity Tooling with Google first.'
      : reason === 'forbidden' ? 'Ask your charity admin to check your membership.'
      : 'We couldn’t confirm the change. Refresh Settings to check your mailbox. If this continues, ask your Workspace admin to check mail access.');
  }
  function begin() {
    if (!button.current || choice.current) return;
    setResult('');
    setError('');
    setStage('loading');
    choice.current = startMailboxChoice(charityId, button.current, {
      choose: () => setStage('choose'),
      reviewing: () => setStage('reviewing'),
      review: (address) => { setCandidate(address); setStage('review'); },
      failed,
      expired: () => { stop(); setError('The five minutes to choose a mailbox have passed. Start again.'); },
    });
  }
  async function save() {
    const reset = stage === 'reset';
    const pending = reset ? edgeFunctions.resetMailbox(charityId) : choice.current?.confirm();
    if (!pending) return;
    setStage('saving');
    try {
      const reply = await pending;
      if (!reply?.ok || (!reset && (!('address' in reply) || reply.address !== candidate))) throw new Error();
      setResult(reset ? 'Automatic selection restored for ' + name + '.'
        : 'Verified ' + candidate + ' for ' + name + '.');
      stop();
    } catch (err) { await failed(err); }
    finally { await refreshMail(qc); }
  }
  return (
    <div className="space-y-2 break-words rounded-xl bg-ink-50 p-3 text-sm dark:bg-ink-800">
      <h3 className="font-semibold">Mailbox for {name}</h3>
      <p>Signed in to Charity Tooling as <strong>{account}</strong>.</p>
      {selected && <p>Current choice · {selected}</p>}
      {until && (expired
        ? <p role="status" className="text-amber-800 dark:text-amber-200">
            Verification expired. Reading is paused for {name}. Verify again to see your mail.
            Saved conversations stay in History.
          </p>
        : <p>Verified until {new Date(until).toLocaleString()}.</p>)}
      {selected && (!setting.enabled || !domains.includes(selected.split('@')[1])) &&
        <p>This mailbox is unavailable. Ask the charity admin to check mail setup.</p>}
      {setting.enabled && (
        <>
          <p>Choose your Google Workspace address on {domains.join(' or ')}. This works even if you use that address for another Charity Tooling account.</p>
          <p>Verify every 90 days to read sponsor Gmail here. Your sign-in, sending address and Calendar stay the same.</p>
          {readingOff ? <p>Turn on mail reading to choose a mailbox.</p>
            : !setting.signed_in ? <p>Sign in to Charity Tooling with Google to choose a mailbox.</p>
            : !busy && <button type="button" className="btn-primary min-h-[44px]" onClick={begin}>
                {expired ? 'Verify mailbox again' : 'Choose my mailbox'}
              </button>}
        </>
      )}
      {selected && !busy && <button type="button" className="btn-ghost min-h-[44px]" onClick={() => {
        setResult(''); setError(''); setStage('reset');
      }}>Use automatic selection</button>}
      <div role="status">{stage === 'loading' ? 'Opening Google…' : stage === 'saving' ? 'Saving your choice…'
        : stage === 'reviewing' ? 'Checking the Google account…'
        : stage === 'choose' ? 'Choose an account within five minutes. If you closed Google, press Cancel to start again.'
        : stage === 'review' ? <>Read Gmail from <strong>{candidate}</strong> for <strong>{name}</strong> while signed in as {account}?</>
        : stage === 'reset' ? <>Remove {selected} for {name}? A matching Google sign-in address may be used automatically. Other charities and saved conversations stay the same.</>
        : result}</div>
      <div ref={button} className="max-w-full overflow-x-auto" />
      {busy && stage !== 'saving' && <button type="button" className="btn-ghost min-h-[44px]" onClick={stop}>Cancel</button>}
      {(stage === 'review' || stage === 'reset') &&
        <button type="button" className="btn-primary min-h-[44px]" onClick={save}>
          {stage === 'review' ? 'Use this mailbox' : 'Use automatic selection'}
        </button>}
      {error && <p className="text-red-700 dark:text-red-400" role="alert">{error}</p>}
    </div>
  );
}
