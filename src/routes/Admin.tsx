import { Navigate, Route, Routes } from 'react-router-dom';
import { useMyMemberships, useProfile } from '@/state/profile';
import { AdminBack } from './admin/AdminBack';
import { AdminIndex, PlatformUsers } from './admin/AdminIndex';
import { CharitiesList } from './admin/CharitiesList';
import { CharityNew } from './admin/CharityNew';
import { CharityDetail } from './admin/CharityDetail';
import { Digests } from './admin/Digests';
import { AccessRequests } from './admin/AccessRequests';
import { PhoneLines } from './admin/PhoneLines';

export function AdminPage() {
  const profile = useProfile();
  const memberships = useMyMemberships();
  const isSuper = profile.data?.is_super_admin === true;
  // On a direct link a membership may arrive before the platform role.
  // Wait before redirecting, or a platform admin can lose the requested page.
  if (profile.isLoading || (!isSuper && memberships.isLoading)) {
    return <p role="status" className="mx-auto max-w-3xl px-4 py-6">Checking access…</p>;
  }
  const failed = profile.isError || (!isSuper && memberships.isError);
  if (failed || (!isSuper && !memberships.data?.some(m => m.role === 'admin'))) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6">
        <AdminBack />
        <h1 className="text-xl font-semibold">Charity settings</h1>
        <p className="mt-2 text-ink-500 dark:text-ink-400 text-sm">
          {failed ? 'Couldn’t check your access. Reopen Settings to try again.' : 'Only charity admins can manage shared settings.'}
        </p>
      </div>
    );
  }

  return (
    <Routes>
      <Route index element={isSuper ? <AdminIndex /> : <CharitiesList />} />
      <Route path="users" element={isSuper ? <PlatformUsers /> : <Navigate to="/admin" replace />} />
      <Route path="charities" element={<CharitiesList />} />
      <Route
        path="charities/new"
        element={isSuper ? <CharityNew /> : <Navigate to="/admin/charities" replace />}
      />
      <Route path="charities/:id" element={<CharityDetail />} />
      <Route
        path="digests"
        element={isSuper ? <Digests /> : <Navigate to="/admin" replace />}
      />
      <Route
        path="requests"
        element={isSuper ? <AccessRequests /> : <Navigate to="/admin" replace />}
      />
      <Route
        path="lines"
        element={isSuper ? <PhoneLines /> : <Navigate to="/admin" replace />}
      />
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
