import { Link, useSearchParams } from 'react-router-dom';
import { SettingsGroup, SettingsLink } from '@/components/SettingsMenu';
import { usePendingAccessCount } from '@/state/accessRequests';
import { usePhoneTables } from '@/state/phone';
import { useAllLines } from '@/state/phoneLines';
import { AdminBack } from './AdminBack';
import { TestSignInsCard } from './TestSignInsCard';
import { UsersOverview } from './UsersOverview';

// Only platform admins reach these pages. Keep the full account and charity
// lists on their own routes so opening the menu doesn't load both.
export function AdminIndex() {
  const waiting = usePendingAccessCount();
  const hasPhone = usePhoneTables();
  const lines = useAllLines(hasPhone).data;
  const count = lines?.filter(line => line.active).length ?? 0;
  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 pb-6 [overflow-wrap:anywhere]">
      <header>
        <AdminBack />
        <h1 className="text-2xl font-semibold">Platform tools</h1>
      </header>
      <div className="flex flex-wrap gap-2">
        <Link className="btn-primary" to="/admin/users?add=1">+ Add a user</Link>
        <Link className="btn-ghost" to="/admin/charities/new">+ New charity</Link>
      </div>
      <SettingsGroup title="Across charities">
        <SettingsLink to="/admin/requests" label="Sign-in requests"
          hint={waiting ? `${waiting} waiting for approval` : 'Review requests for access'} />
        <SettingsLink to="/admin/users" label="Users & access" hint="Accounts, activity and memberships" />
        <SettingsLink to="/admin/charities" label="All charities" hint="Setup, verification and mail domains" />
        {lines && <SettingsLink to="/admin/lines" label="Phone lines"
          hint={count ? `${count} ${count === 1 ? 'number' : 'numbers'} in use` : 'View number assignments'} />}
        <SettingsLink to="/admin/digests" label="Activity digests" hint="Email reports and recipients" />
      </SettingsGroup>
      <TestSignInsCard />
    </div>
  );
}

export function PlatformUsers() {
  const [params, setParams] = useSearchParams();
  return (
    <div className="mx-auto max-w-3xl px-4 pb-6 space-y-3 [overflow-wrap:anywhere]">
      <AdminBack platform />
      <UsersOverview adding={params.get('add') === '1'}
        setAdding={open => setParams(open ? { add: '1' } : {}, { replace: true })} />
    </div>
  );
}
