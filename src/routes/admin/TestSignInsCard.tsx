import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Chip } from '@/components/FollowUpParts';
import { edgeFunctions, type TestSignInAccount, type TestSignInWaiting } from '@/lib/edgeFunctions';

// Admin > Test sign-ins (super admin only; to-do card #12).
//
// Devices that opened "Test device" on the sign-in screen and are waiting.
// Approving one signs that device in as a test account. Nobody types a
// password, a code or a link: the server hands the sign-in to the device that
// asked, and only an account marked as a test account can be picked.
//
// The card is not shown until the function is deployed and at least one
// account is marked, so it stays out of the way everywhere else.

const REASONS: Record<string, string> = {
  gone: 'That device is no longer waiting. It ran out, or it was approved already.',
  'not-a-test-account': 'That account is not marked as a test account.',
  'not-in-sandbox': 'That account belongs to a charity that is not a sandbox. Take it out of that charity first.',
};

function accountName(a: TestSignInAccount): string {
  return a.name?.trim() || (a.email ?? '').split('@')[0] || 'Test account';
}

function askedAgo(iso: string): string {
  const secs = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (secs < 60) return `${secs} s ago`;
  return `${Math.floor(secs / 60)} min ago`;
}

export function TestSignInsCard() {
  const list = useQuery({
    queryKey: ['test-sign-ins'],
    queryFn: () => edgeFunctions.testSignInList(),
    retry: false,
    // Look again every few seconds, but only once there is a test account to
    // sign anyone in as.
    refetchInterval: (q) => (q.state.data?.accounts.length ? 5000 : false),
  });

  if (list.isError || !list.data || list.data.accounts.length === 0) return null;
  const { waiting, accounts } = list.data;

  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-semibold">Test sign-ins ({waiting.length})</h2>
        <p className="text-xs text-ink-500 dark:text-ink-400">
          A device opens Test device on the sign-in screen and shows a label. Match the label, pick a test account, and
          the device signs in with nothing typed. Only accounts marked as test accounts can be picked, and they live
          only in sandbox charities.
        </p>
      </div>
      {waiting.length === 0 ? (
        <p className="text-sm text-ink-500 dark:text-ink-400">No device is waiting.</p>
      ) : (
        <ul className="divide-y divide-ink-100 dark:divide-ink-800">
          {waiting.map((w) => (
            <WaitingDevice key={w.id} device={w} accounts={accounts} />
          ))}
        </ul>
      )}
    </section>
  );
}

function WaitingDevice({ device, accounts }: { device: TestSignInWaiting; accounts: TestSignInAccount[] }) {
  const qc = useQueryClient();
  const [to, setTo] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['test-sign-ins'] });

  const approve = useMutation({
    mutationFn: () => edgeFunctions.testSignInApprove({ id: device.id, user_id: to! }),
    onSuccess: (r) => {
      setMessage(r.ok ? null : REASONS[r.reason] ?? 'Could not approve it.');
      refresh();
    },
    onError: () => setMessage('Could not approve it. Try again.'),
  });
  const dismiss = useMutation({
    mutationFn: () => edgeFunctions.testSignInDismiss({ id: device.id }),
    onSuccess: refresh,
    onError: () => setMessage('Could not dismiss it. Try again.'),
  });
  const busy = approve.isPending || dismiss.isPending;
  const picked = accounts.find((a) => a.id === to) ?? null;

  return (
    <li className="space-y-2 py-3 first:pt-0 last:pb-0">
      <div>
        <div className="font-mono text-lg font-semibold tracking-wide">{device.label}</div>
        <div className="text-xs text-ink-500 dark:text-ink-400">
          {device.device ?? 'Unknown device'} · asked {askedAgo(device.created_at)}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {accounts.map((a) => (
          <Chip key={a.id} active={to === a.id} onClick={() => setTo(a.id)} disabled={busy || !a.ready}>
            {accountName(a)}
          </Chip>
        ))}
      </div>
      {picked && (
        <p className="text-xs text-ink-500 dark:text-ink-400">
          {picked.email}
          {picked.charities.length > 0 ? ` · ${picked.charities.join(', ')}` : ' · in no charity yet'}
        </p>
      )}
      {accounts.some((a) => !a.ready) && (
        <p className="text-xs text-ink-500 dark:text-ink-400">
          A greyed-out account is suspended, or belongs to a charity that is not a sandbox.
        </p>
      )}
      <div className="flex gap-2">
        <button type="button" className="btn-ghost flex-1 py-2 text-sm" onClick={() => dismiss.mutate()} disabled={busy}>
          {dismiss.isPending ? 'Dismissing...' : 'Dismiss'}
        </button>
        <button type="button" className="btn-primary flex-1 py-2 text-sm" onClick={() => approve.mutate()} disabled={busy || !picked}>
          {approve.isPending ? 'Signing in...' : picked ? `Sign in as ${accountName(picked)}` : 'Pick an account'}
        </button>
      </div>
      {message && <p className="text-sm text-red-600">{message}</p>}
    </li>
  );
}
