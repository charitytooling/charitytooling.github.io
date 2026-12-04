import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { useProfile } from '@/state/profile';
import { readAccessHint, useAccessState } from '@/state/accessRequests';

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  const location = useLocation();
  const { data: profile } = useProfile();
  const access = useAccessState();

  const loadingView = (
    <div className="flex h-screen items-center justify-center bg-ink-50 dark:bg-ink-950">
      <div className="text-ink-500 dark:text-ink-400 text-sm">Loading...</div>
    </div>
  );

  if (loading) return loadingView;

  if (!session) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/sign-in?redirect=${redirect}`} replace />;
  }

  // An admin set a temporary password or sent a sign-in link: the person must
  // choose their own password before using the app.
  if (profile?.must_change_password && location.pathname !== '/reset-password') {
    return <Navigate to="/reset-password" replace />;
  }

  // Only a super admin or an active charity member uses the app. Anyone else
  // (a new Google sign-in, a rejected request, a member whose access was turned
  // off) goes to /access. Row security already hides every charity's data from
  // them; this only decides which screen they see.
  //
  // A member seen on this device before is let through while the check runs,
  // and so is everyone if the check itself fails (offline, or the database
  // function is missing): that is how the app behaved before this gate.
  const state =
    access.data?.state ??
    (access.isError || readAccessHint(session.user.id) === 'member' ? 'member' : null);
  if (state === null) return loadingView;
  if (state !== 'member') return <Navigate to="/access" replace />;

  return <>{children}</>;
}
