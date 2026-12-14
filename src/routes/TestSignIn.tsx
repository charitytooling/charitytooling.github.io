import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { BrandMark } from '@/components/BrandMark';
import { edgeFunctions } from '@/lib/edgeFunctions';
import { isStandalone } from '@/lib/push';
import { supabase } from '@/lib/supabase';

// Test sign-in (to-do card #12). A device asks to be signed in as a test
// account and shows a label. A super admin, already signed in, approves that
// label on the Admin page, and this page signs itself in. Nobody types a
// password, a code or a link.
//
// The device makes a secret, sends only its hash, and shows the secret again
// only to collect. The secret lives in memory: leave the page and the ask is
// lost, which is fine, since asking again takes one tap.

type Stage =
  | { kind: 'idle' }
  | { kind: 'asking' }
  | { kind: 'waiting'; id: string; label: string; expiresAt: number }
  | { kind: 'signing-in' }
  | { kind: 'over'; message: string };

const REASONS: Record<string, string> = {
  off: 'Test sign-in is not switched on.',
  busy: 'Too many devices are waiting. Try again in a few minutes.',
  'too-many-attempts': 'Too many tries from here. Wait a minute and try again.',
};

function randomSecret(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(s: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

// Where to go once signed in: the page that sent the device to sign in (an
// agent's approval, say), as the sign-in page does, or the Ledger.
function backTo(raw: string | null): string {
  if (!raw) return '/ledger';
  let path = raw;
  try {
    path = decodeURIComponent(raw);
  } catch {
    /* keep it as it came */
  }
  return path.startsWith('/') ? path : '/ledger';
}

export function TestSignInPage() {
  const { session, loading } = useAuth();
  const [params] = useSearchParams();
  const redirect = params.get('redirect');
  const [stage, setStage] = useState<Stage>({ kind: 'idle' });
  const [secondsLeft, setSecondsLeft] = useState(0);
  const secret = useRef<string | null>(null);

  // While waiting: ask the server every few seconds, and count down.
  const waitingId = stage.kind === 'waiting' ? stage.id : null;
  const expiresAt = stage.kind === 'waiting' ? stage.expiresAt : 0;
  useEffect(() => {
    if (!waitingId) return;
    let stopped = false;
    let busy = false;

    const tick = () => setSecondsLeft(Math.max(0, Math.round((expiresAt - Date.now()) / 1000)));
    tick();

    async function look() {
      if (stopped || busy || !secret.current) return;
      if (Date.now() >= expiresAt) {
        setStage({ kind: 'over', message: 'Nobody approved it in time.' });
        return;
      }
      busy = true;
      try {
        const r = await edgeFunctions.testSignInCollect({ id: waitingId!, secret: secret.current });
        if (stopped) return;
        if (r.status === 'gone') {
          setStage({ kind: 'over', message: 'This ask is over. It ran out, or an admin dismissed it.' });
        } else if (r.status === 'approved') {
          setStage({ kind: 'signing-in' });
          const { error } = await supabase.auth.verifyOtp({ token_hash: r.token_hash, type: 'magiclink' });
          // On success the session arrives through AuthProvider and this page
          // sends the device on to the app.
          if (error) setStage({ kind: 'over', message: `Approved, but the sign-in did not finish: ${error.message}` });
        }
      } catch {
        // A dropped request is not an answer. Try again on the next turn.
      } finally {
        busy = false;
      }
    }

    const poll = window.setInterval(look, 2500);
    const clock = window.setInterval(tick, 1000);
    return () => {
      stopped = true;
      window.clearInterval(poll);
      window.clearInterval(clock);
    };
  }, [waitingId, expiresAt]);

  if (loading) return null;
  if (session) return <Navigate to={backTo(redirect)} replace />;

  async function ask() {
    setStage({ kind: 'asking' });
    try {
      secret.current = randomSecret();
      const r = await edgeFunctions.testSignInAsk({
        secret_hash: await sha256Hex(secret.current),
        installed: isStandalone(),
      });
      if (!r.ok) {
        setStage({ kind: 'over', message: REASONS[r.reason] ?? 'Could not ask. Try again.' });
        return;
      }
      setStage({ kind: 'waiting', id: r.id, label: r.label, expiresAt: new Date(r.expires_at).getTime() });
    } catch {
      // The function is not there yet, or the network dropped.
      setStage({ kind: 'over', message: 'Test sign-in is not switched on, or the network dropped. Try again.' });
    }
  }

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-ink-50 dark:bg-ink-950 px-6 safe-top safe-bottom">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <BrandMark className="mx-auto h-16 w-16 text-accent" />
          <h1 className="mt-4 text-2xl font-semibold">Test device</h1>
          <p className="text-ink-500 dark:text-ink-400 text-sm">For test accounts only</p>
        </div>

        <div className="card space-y-4">
          {stage.kind === 'waiting' ? (
            <>
              <p className="text-sm text-ink-500 dark:text-ink-400">This device is waiting as</p>
              <p className="text-center font-mono text-2xl font-semibold tracking-wide" aria-live="polite">
                {stage.label}
              </p>
              <p className="text-sm">
                A super admin opens Settings → Platform tools, finds this label under Test sign-ins, and picks the test account. This page
                signs in by itself.
              </p>
              <p className="text-xs text-ink-500 dark:text-ink-400">
                Waiting. {minutes}:{seconds} left.
              </p>
              <button type="button" className="btn-ghost w-full" onClick={() => setStage({ kind: 'idle' })}>
                Cancel
              </button>
            </>
          ) : stage.kind === 'signing-in' ? (
            <p className="text-base">Approved. Signing in...</p>
          ) : (
            <>
              <p className="text-sm">
                This signs the device in as a test account, with nothing to type. An admin approves it from their own
                screen.
              </p>
              <p className="text-xs text-ink-500 dark:text-ink-400">
                It does not work for anyone's real account. If you have one, go back and sign in.
              </p>
              {stage.kind === 'over' && <p className="text-sm text-red-600">{stage.message}</p>}
              <button type="button" className="btn-primary w-full" onClick={ask} disabled={stage.kind === 'asking'}>
                {stage.kind === 'asking' ? 'Asking...' : stage.kind === 'over' ? 'Ask again' : 'Ask to sign in'}
              </button>
            </>
          )}
          <p className="text-center text-sm">
            <Link
              to={redirect ? `/sign-in?redirect=${encodeURIComponent(redirect)}` : '/sign-in'}
              className="text-ink-500 dark:text-ink-400 hover:underline"
            >
              Back to sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
