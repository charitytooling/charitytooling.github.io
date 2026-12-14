import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { askConfirm } from '@/components/ConfirmDialog';
import { edgeFunctions } from '@/lib/edgeFunctions';
import { loadMailboxButton } from '@/lib/googleMailboxButton';
import { refusalWord, type useMailboxSetting } from '@/state/sponsorMail';

type Setting = NonNullable<ReturnType<typeof useMailboxSetting>['data']>;

export function CharityMailbox({ charityId, name, setting, readingOff }: {
  charityId: string; name: string; setting: Setting; readingOff: boolean;
}) {
  const qc = useQueryClient();
  const button = useRef<HTMLDivElement>(null);
  const attempt = useRef(0);
  const [stage, setStage] = useState<'idle' | 'loading' | 'choose' | 'checking'>('idle');
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const { selected, until, domains } = setting;
  const expired = !!until && Date.parse(until) <= Date.now();
  const busy = stage !== 'idle';

  // The parent keys this component by charity, user and reading preference.
  // Discard late popup responses on navigation or cancellation.
  useEffect(() => () => { attempt.current++; }, []);
  function stop() {
    attempt.current++;
    button.current?.replaceChildren();
    setStage('idle');
  }
  async function refresh() {
    for (const key of ['sponsor_mail_list', 'sponsor_mail_open', 'unfiled_mail']) {
      qc.removeQueries({ queryKey: [key] });
    }
    await Promise.all(['mailbox_setting', 'sponsor_mail_status'].map((key) => qc.invalidateQueries({ queryKey: [key] })));
  }
  async function failed(err: unknown, id: number) {
    const reason = await refusalWord(err);
    if (attempt.current !== id) return;
    stop();
    setError(reason === 'wrong-domain' ? 'Choose a Google account on ' + domains.join(' or ') + '.'
      : reason === 'verify-again' ? 'Google verification expired or was incomplete. Start again and choose your work account.'
      : reason === 'reading-off' ? 'Turn on mail reading before choosing a mailbox.'
      : reason === 'google-sign-in' ? 'Sign in to Charity Tooling with Google first.'
      : 'We couldn’t confirm the change. Refresh Settings to check your mailbox. If this continues, ask your Workspace admin to check mail access.');
  }
  async function begin() {
    setResult('');
    setError('');
    setStage('loading');
    const id = ++attempt.current;
    try {
      const [client, challenge] = await Promise.all([loadMailboxButton(), edgeFunctions.beginMailbox(charityId)]);
      if (id !== attempt.current || !button.current) return;
      if (!challenge?.nonce || !challenge.client_id) throw new Error();
      client.initialize({
        client_id: challenge.client_id, nonce: challenge.nonce, auto_select: false,
        callback: async ({ credential }) => {
          if (id !== attempt.current) return;
          const request = ++attempt.current;
          setStage('checking');
          button.current?.replaceChildren();
          try {
            if (!credential) throw new Error();
            const reply = await edgeFunctions.verifyMailbox(charityId, credential);
            if (!reply?.ok || !reply.address) throw new Error();
            await refresh();
            if (request !== attempt.current) return;
            stop();
            setResult('Verified ' + reply.address + ' for ' + name + '. Open a sponsor to see your conversations.');
          } catch (err) { await failed(err, request); }
        },
      });
      setStage('choose');
      client.renderButton(button.current, { type: 'standard', size: 'large', text: 'continue_with', theme: 'outline' });
    } catch (err) { await failed(err, id); }
  }
  async function reset() {
    if (!await askConfirm('Remove the mailbox choice for ' + name + '? The app will use a matching Google sign-in address if one is available. Your other charities and saved conversations stay the same.', { confirmLabel: 'Use automatic selection' })) return;
    const id = ++attempt.current;
    setStage('checking');
    setResult('');
    setError('');
    try {
      if (!(await edgeFunctions.resetMailbox(charityId))?.ok) throw new Error();
      await refresh();
      if (id !== attempt.current) return;
      stop();
      setResult('Automatic selection restored for ' + name + '.');
    } catch (err) { await failed(err, id); }
  }
  return (
    <div className="space-y-2 break-words rounded-xl bg-ink-50 p-3 text-sm dark:bg-ink-800">
      <h3 className="font-semibold">Mailbox for {name}</h3>
      {selected && <p className="break-words">{selected}</p>}
      {until && <p>{expired ? 'Verification expired. Choose your mailbox again to resume reading.' :
        'Verified until ' + new Date(until).toLocaleDateString() + '.'}</p>}
      {selected && !setting.enabled && <p>This mailbox is unavailable. Ask the charity admin to check mail setup.</p>}
      {setting.enabled && (
        <>
          <p>Choose your Google Workspace address on {domains.join(' or ')}. This works even if you use that address for another Charity Tooling account.</p>
          <p>Verify with Google every 30 days. This choice only affects sponsor mail here. Your sign-in stays the same.</p>
          {readingOff ? <p>Turn on mail reading to choose a mailbox.</p>
            : !setting.signed_in ? <p>Sign in to Charity Tooling with Google to choose a mailbox.</p>
            : !busy && <button type="button" className="btn-primary min-h-[44px]" onClick={begin}>Choose my mailbox</button>}
        </>
      )}
      {selected && !busy && <button type="button" className="btn-ghost min-h-[44px]" onClick={reset}>Use automatic selection</button>}
      <div role="status">{stage === 'loading' ? 'Opening Google…' : stage === 'checking' ? 'Checking your mailbox…'
        : stage === 'choose' ? (import.meta.env.MODE === 'standin' ? 'Simulate a Google account' : 'Continue with your work account for ' + name + '.') : result}</div>
      <div ref={button} className="max-w-full overflow-x-auto" />
      {(stage === 'choose' || stage === 'loading') && <button type="button" className="btn-ghost min-h-[44px]" onClick={stop}>Cancel</button>}
      {error && <p className="text-red-700 dark:text-red-400" role="alert">{error}</p>}
    </div>
  );
}
