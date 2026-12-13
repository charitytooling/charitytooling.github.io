import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { BrandMark } from '@/components/BrandMark';
import { supabase } from '@/lib/supabase';

// The approval screen for an agent that wants to act as this person.
//
// An agent connects to mcp.charitytooling.com, which sends its person here by
// way of Supabase's OAuth server (see mcp/README.md). Approving hands the
// agent a sign-in of this person's own: from then on it can do what they can.
// That is the whole of what is being agreed to, so the page says it plainly.
//
// Supabase lands on /oauth/consent?authorization_id=...; the static page at
// public/oauth/consent/index.html passes that on to this route.
//
// The page first names the account this browser is signed in as, from its own
// sign-in, and reads the request only after Continue. Supabase ties a pending
// request to the first account that reads it, and answers any other account
// "authorization not found". So "Not you? Use a different account" must come
// before the read: it signs out here only, the guard below sends the person to
// sign in with this address as the way back, and the request, still unread,
// is then read as the new account.

interface Details {
  authorization_id: string;
  redirect_uri: string;
  client: { id: string; name: string; uri: string };
  user: { id: string; email: string };
  scope: string;
}

function hostOf(uri: string): string | null {
  try {
    return new URL(uri).host;
  } catch {
    return null;
  }
}

export function OAuthConsentPage() {
  const { session, loading, signOut } = useAuth();
  const location = useLocation();
  const [params] = useSearchParams();
  const authorizationId = params.get('authorization_id');

  const [details, setDetails] = useState<Details | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'approve' | 'deny' | null>(null);
  // Continue pressed: the request may be read, and is then this account's.
  const [goOn, setGoOn] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (!session || !authorizationId || !goOn) return;
    let cancelled = false;
    (async () => {
      const { data, error: err } = await supabase.auth.oauth.getAuthorizationDetails(authorizationId);
      if (cancelled) return;
      if (err || !data) {
        setError(err?.message ?? 'This request is no longer valid. Start again from the agent.');
        return;
      }
      // Already approved for this agent: nothing to ask, so carry on.
      if (!('authorization_id' in data)) {
        window.location.href = data.redirect_url;
        return;
      }
      setDetails(data as Details);
    })();
    return () => {
      cancelled = true;
    };
  }, [session, authorizationId, goOn]);

  async function switchAccount() {
    setLeaving(true);
    // This browser only, as Sign out does. With no sign-in the guard below
    // sends the person to sign in, carrying this address back.
    await signOut();
  }

  async function decide(decision: 'approve' | 'deny') {
    if (!authorizationId) return;
    setBusy(decision);
    setError(null);
    const { data, error: err } =
      decision === 'approve'
        ? await supabase.auth.oauth.approveAuthorization(authorizationId)
        : await supabase.auth.oauth.denyAuthorization(authorizationId);
    if (err || !data) {
      setError(err?.message ?? 'That did not go through. Start again from the agent.');
      setBusy(null);
      return;
    }
    window.location.href = data.redirect_url;
  }

  if (loading) return null;
  if (!session) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/sign-in?redirect=${redirect}`} replace />;
  }

  const returnsTo = details ? hostOf(details.redirect_uri) : null;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-ink-50 dark:bg-ink-950 px-6 safe-top safe-bottom">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <BrandMark className="mx-auto h-16 w-16 text-accent" />
          <h1 className="mt-4 text-2xl font-semibold">Let an agent act as you?</h1>
        </div>

        {!authorizationId ? (
          <div className="card space-y-3">
            <p className="text-sm text-ink-500 dark:text-ink-400">
              This page is reached from an agent that is asking to connect. There is nothing to approve here.
            </p>
            <Link to="/ledger" className="btn-primary w-full">Back to the app</Link>
          </div>
        ) : error ? (
          <div className="card space-y-3">
            <p className="text-sm text-red-600">{error}</p>
            <Link to="/ledger" className="btn-ghost w-full">Back to the app</Link>
          </div>
        ) : !goOn ? (
          <div className="card space-y-4">
            <p className="text-base">
              You are signed in as{' '}
              <span className="font-medium break-all">{session.user.email ?? 'an account with no email'}</span>.
            </p>
            <p className="text-sm text-ink-600 dark:text-ink-300">
              An agent is asking to act as you. Go on only as the account you want it to act as.
            </p>
            <button type="button" className="btn-primary w-full" disabled={leaving} onClick={() => setGoOn(true)}>
              Continue
            </button>
            <button
              type="button"
              className="w-full min-h-[44px] text-sm font-medium text-accent hover:underline disabled:opacity-60"
              disabled={leaving}
              onClick={() => void switchAccount()}
            >
              {leaving ? 'Signing out...' : 'Not you? Use a different account'}
            </button>
          </div>
        ) : !details ? (
          <div className="card">
            <p className="text-sm text-ink-500 dark:text-ink-400">Checking the request...</p>
          </div>
        ) : (
          <div className="card space-y-4">
            <p className="text-base">
              <span className="font-semibold">{details.client.name || 'An agent'}</span> is asking to act as{' '}
              <span className="font-medium">{details.user.email}</span>.
            </p>
            <div className="space-y-2 text-sm text-ink-600 dark:text-ink-300">
              <p>
                If you approve, it can do anything you can do in CharityTooling and CostTooling: read and change
                what you can, and, where you are an admin, invite and remove people.
              </p>
              <p>It cannot do more than your account can, and it is never given your password.</p>
              <p className="font-medium text-ink-900 dark:text-ink-50">
                Approve only an agent you started yourself, just now.
              </p>
            </div>
            <dl className="rounded-lg bg-ink-100 dark:bg-ink-900 p-3 text-xs text-ink-600 dark:text-ink-300 space-y-1">
              <div className="flex justify-between gap-3">
                <dt>Agent</dt>
                <dd className="text-right break-all">{details.client.name || details.client.id}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Returns to</dt>
                <dd className="text-right break-all">{returnsTo ?? details.redirect_uri}</dd>
              </div>
            </dl>
            <div className="flex gap-3">
              <button type="button" className="btn-ghost flex-1" disabled={busy !== null} onClick={() => decide('deny')}>
                {busy === 'deny' ? 'Refusing...' : 'Refuse'}
              </button>
              <button type="button" className="btn-primary flex-1" disabled={busy !== null} onClick={() => decide('approve')}>
                {busy === 'approve' ? 'Approving...' : 'Approve'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
