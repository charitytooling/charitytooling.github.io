import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { BrandMark } from '@/components/BrandMark';
import { supabase } from '@/lib/supabase';

// A failed or cancelled Google sign-in returns here with the reason in the
// query string (before the hash route).
function readOAuthError(): string | null {
  const q = new URLSearchParams(window.location.search);
  const code = q.get('error');
  if (!code) return null;
  const detail = q.get('error_description') ?? '';
  if (/banned/i.test(detail)) return 'This account has been blocked. Ask your admin for help.';
  if (code === 'access_denied') return 'Google sign-in was cancelled. Try again when you are ready.';
  return detail || 'Google sign-in did not finish. Try again.';
}

export function SignIn() {
  const { session, loading } = useAuth();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(readOAuthError);

  // Once the message is on screen, drop the error from the address bar so a
  // reload or a bookmark does not show it again.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('error')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    }
    // Coming back from Google with the browser's Back button can restore this
    // page as it was left, buttons disabled. Turn them back on.
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) setSubmitting(false);
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  if (loading) return null;
  if (session) {
    const redirect = params.get('redirect');
    return <Navigate to={redirect ? decodeURIComponent(redirect) : '/ledger'} replace />;
  }

  // Where Supabase sends the browser back to after a magic link or Google.
  // Preserve any deep-link redirect through the round trip by tacking it onto
  // the hash route. Supabase appends `?code=...` to the base URL (PKCE flow);
  // supabase-js exchanges + strips the code on load while leaving the hash
  // intact, so this component re-renders with a valid session AND the
  // original `redirect` query in the URL.
  function returnTarget(): string {
    const redirect = params.get('redirect');
    const target = new URL(window.location.origin);
    if (redirect) {
      target.hash = `#/sign-in?redirect=${redirect}`;
    }
    return target.toString();
  }

  // Google sign-in. Someone CharityTooling already knows goes straight in: a
  // Google sign-in with the email of an existing account is the same account.
  // Anyone else gets an account and waits on /access for an admin's approval
  // (RequireAuth sends them there).
  async function signInWithGoogle() {
    setError(null);
    setGoogleError(null);
    setSubmitting(true);
    try {
      const { error: err } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: returnTarget() },
      });
      if (err) throw err;
      // The browser is leaving for Google now; keep the buttons disabled.
    } catch (err) {
      setGoogleError(err instanceof Error ? err.message : 'Google sign-in did not start. Try again.');
      setSubmitting(false);
    }
  }

  async function sendMagicLink() {
    setError(null);
    setSubmitting(true);
    try {
      const { error: err } = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: false,
          emailRedirectTo: returnTarget(),
        },
      });
      if (err) throw err;
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  }

  async function signInWithPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const { error: err } = await supabase.auth.signInWithPassword({ email, password });
      if (err) throw err;
      // AuthProvider's onAuthStateChange will fire; the `if (session)` guard
      // above then Navigates to /ledger or the `?redirect=` target.
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-ink-50 dark:bg-ink-950 px-6 safe-top safe-bottom">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <BrandMark className="mx-auto h-16 w-16 text-accent" />
          <h1 className="mt-4 text-2xl font-semibold">CharityTooling</h1>
          <p className="text-ink-500 dark:text-ink-400 text-sm">Sign in to continue</p>
        </div>

        {sent ? (
          <div className="card text-center">
            <p className="text-base">Check your email for a magic link.</p>
            <p className="mt-2 text-sm text-ink-500 dark:text-ink-400">
              The link will sign you in to this device. It expires in one hour.
            </p>
            <button
              type="button"
              className="btn-ghost mt-6 w-full"
              onClick={() => {
                setSent(false);
                setEmail('');
              }}
            >
              Use a different email
            </button>
          </div>
        ) : (
          <form className="card space-y-4" onSubmit={signInWithPassword}>
            <button
              type="button"
              className="btn w-full border border-ink-200 bg-white text-ink-800 hover:bg-ink-50 disabled:opacity-60 disabled:cursor-not-allowed dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100 dark:hover:bg-ink-800"
              onClick={signInWithGoogle}
              disabled={submitting}
            >
              <GoogleMark className="h-5 w-5" />
              Continue with Google
            </button>
            {googleError && <p className="text-sm text-red-600">{googleError}</p>}

            <OrDivider />

            <div>
              <label className="label" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                className="field"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.org"
              />
            </div>

            <button
              type="button"
              className="btn-primary w-full"
              onClick={sendMagicLink}
              disabled={submitting || !email}
            >
              {submitting ? 'Sending...' : 'Send magic link'}
            </button>

            <OrDivider />

            <div>
              <label className="label" htmlFor="password">
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                className="field"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button
              type="submit"
              className="btn-primary w-full"
              disabled={submitting || !email || !password}
            >
              {submitting ? 'Signing in...' : 'Sign in'}
            </button>

            {error && (
              <p className="text-sm text-red-600">
                {error}
                <br />
                <span className="text-ink-500 dark:text-ink-400">
                  Forgot your password? Reset it below. New here? Continue with Google, or ask your charity admin for an invite code.
                </span>
              </p>
            )}

            <div className="flex items-center justify-between text-sm pt-1">
              <Link to="/forgot-password" className="text-ink-500 dark:text-ink-400 hover:underline">Forgot password?</Link>
              <Link to="/join" className="text-ink-500 dark:text-ink-400 hover:underline">Have an invite code?</Link>
            </div>
          </form>
        )}
        {/* For test accounts (to-do card #11). The app on the Home Screen has
            no address bar, so the way in has to be on this page. */}
        <p className="mt-6 text-center text-xs">
          <Link to="/test-sign-in" className="text-ink-400 dark:text-ink-500 hover:underline">Test device</Link>
        </p>
      </div>
    </div>
  );
}

function OrDivider() {
  return (
    <div className="relative my-2">
      <div className="absolute inset-x-0 top-1/2 h-px bg-ink-100 dark:bg-ink-800" />
      <div className="relative flex justify-center">
        <span className="bg-white dark:bg-ink-900 px-3 text-xs text-ink-500 dark:text-ink-400 uppercase">or</span>
      </div>
    </div>
  );
}

// Google's "G" mark, in Google's colours, as their sign-in button guidelines ask.
function GoogleMark(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" {...props}>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
