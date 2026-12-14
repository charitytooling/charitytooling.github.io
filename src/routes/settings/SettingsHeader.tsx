import { Link } from 'react-router-dom';
import { useIsAnyCharityAdmin } from '@/state/profile';
import { usePendingAccessCount } from '@/state/accessRequests';

// Admin applies across charities. Keep it reachable even while the active
// charity is one where this person is a rep.
export function SettingsHeader() {
  const isAdmin = useIsAnyCharityAdmin();
  const waiting = usePendingAccessCount();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h1 className="text-xl font-semibold">Settings</h1>
      {isAdmin && (
        <Link to="/admin" className="btn-ghost min-h-11 gap-2">
          Admin
          {waiting > 0 && (
            <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">
              {waiting}<span className="sr-only"> sign-in {waiting === 1 ? 'request' : 'requests'} waiting</span>
            </span>
          )}
          <span aria-hidden="true">›</span>
        </Link>
      )}
    </div>
  );
}
