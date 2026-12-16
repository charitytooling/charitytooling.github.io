import { Link } from 'react-router-dom';
import { SettingsGroup, SettingsLink } from '@/components/SettingsMenu';
import { useMyMemberships, useProfile } from '@/state/profile';
import { useFactsEmptyCounts } from '@/state/fields';
import { FactsCountBadge } from '../admin/FactsCountBadge';
import { useMyCharities, type CharitySummary } from '@/state/charities';
import { useActiveCharity } from '@/state/activeCharity';
import { usePendingAccessCount } from '@/state/accessRequests';

export const titles = {
  profile: 'Profile & sign-in',
  email: 'Email signature & privacy',
  phone: 'My phone & meeting link',
  app: 'App preferences & help',
  inboxes: 'My Google inboxes',
  macros: 'My macros',
  calendar: 'My follow-up calendar',
};

const paths = {
  profile: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1',
  email: 'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM3 7l9 6 9-6',
  phone: 'M6 3h3l2 5-3 2a16 16 0 0 0 6 6l2-3 5 2v3q0 3-3 3A18 18 0 0 1 3 6q0-3 3-3Z',
  app: 'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm8 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  macros: 'M13 2 4 14h7l-1 8 10-13h-8l1-7Z',
  inboxes: 'M3 13l3-9h12l3 9v7H3ZM3 13h5l2 3h4l2-3h5',
  calendar: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18m-13 5h2',
  team: 'M13 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM2 20v-1q0-5 6-5h3q6 0 6 5v1M17 5a3.5 3.5 0 0 1 0 6m1 3q4 1 4 5v1',
  platform: 'M2 12h20M12 2c-6 6-6 14 0 20 6-6 6-14 0-20Zm10 10a10 10 0 1 1-20 0 10 10 0 1 1 20 0Z',
};

function icon(name: keyof typeof paths) {
  return <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor"
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7"><path d={paths[name]} /></svg>;
}

function item(section: keyof typeof titles) {
  return <SettingsLink to={'/settings?section=' + section} state={{ settingsMenu: true }} label={titles[section]} icon={icon(section)} />;
}

export function SettingsHeader() {
  const { activeCharityId } = useActiveCharity();
  const charities = useMyCharities();
  const memberships = useMyMemberships();
  const profile = useProfile();
  const waiting = usePendingAccessCount();
  const failed = charities.isError || memberships.isError || profile.isError;
  const loading = charities.isLoading || memberships.isLoading || profile.isLoading;
  const platform = !profile.isError && profile.data?.is_super_admin === true;
  const managed = new Set(memberships.data?.filter(m => m.role === 'admin').map(m => m.charity_id));
  const teams = failed ? [] : (charities.data ?? []).filter(c => platform || managed.has(c.id));
  const active = !charities.isError && charities.data?.find(c => c.id === activeCharityId);
  const member = active && memberships.data?.some(m => m.charity_id === active.id);

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-x-3">
        <h1 tabIndex={-1} className="text-2xl font-semibold">Settings</h1>
        <Link state={{ settingsMenu: true }} to="/settings?setup=1" className="inline-flex min-h-11 items-center text-sm font-medium text-accent dark:text-blue-300">
          Getting started
        </Link>
      </header>
      <SettingsGroup title="My settings">
        {item('profile')}
        {item('email')}
        {item('phone')}
        {item('app')}
      </SettingsGroup>
      {failed ? (
        <p role="alert" className="card text-sm">Couldn’t check your charity access.{' '}
          <button type="button" className="text-accent underline dark:text-blue-300" onClick={() => {
            void charities.refetch();
            void memberships.refetch();
            void profile.refetch();
          }}>Try again</button>
        </p>
      ) : loading ? <p role="status">Checking your charities…</p> : active && (
        <SettingsGroup title={'My work at ' + active.name}>
          {item('inboxes')}
          {item('macros')}
          {member && item('calendar')}
        </SettingsGroup>
      )}
      {platform && (
        <SettingsGroup title="Across charities">
          <SettingsLink to="/admin" label="Platform tools" icon={icon('platform')}
            hint="Users, charities, phone lines and reports" />
          {waiting > 0 && <SettingsLink to="/admin/requests" label="Sign-in requests"
            icon={<span className="inline-block min-w-5 rounded-full bg-red-600 px-1 text-center text-xs text-white">{waiting}</span>}
            hint={waiting + (waiting === 1 ? ' request waiting' : ' requests waiting')} />}
        </SettingsGroup>
      )}
      {teams.length > 0 && <ManagedCharities teams={teams} />}
    </>
  );
}

function ManagedCharities({ teams }: { teams: CharitySummary[] }) {
  const counts = useFactsEmptyCounts();
  return (
    <SettingsGroup title="Charity settings">
      {teams.map(c => <SettingsLink key={c.id} to={'/admin/charities/' + c.id} label={c.name}
        icon={icon('team')} hint={teams.length === 1 ? "Team, sender and templates" : undefined}
        badge={<FactsCountBadge empty={counts?.get(c.id)} />} />)}
    </SettingsGroup>
  );
}
