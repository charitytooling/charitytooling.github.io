import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { useActiveCharity } from '@/state/activeCharity';
import { useTeammates } from '@/state/relationships';

const pages = [
  ['/today', 'Today'],
  ['/calls', 'Inbox'],
  ['/calendar', 'Calendar'],
] as const;

export function DayNav() {
  const { pathname } = useLocation();
  if (!pages.some(([path]) => path === pathname.replace(/\/$/, ''))) return null;
  return <DayLinks />;
}

function DayLinks() {
  const { user } = useAuth();
  const { activeCharityId } = useActiveCharity();
  const team = useTeammates(activeCharityId);
  const member = user && team.data?.some((m) => m.user_id === user.id);
  if (!activeCharityId || !member) return null;
  return (
    <nav aria-label="Daily work" className="mx-auto max-w-3xl px-4 pt-2">
      <div className="flex rounded-xl bg-ink-100 p-1 dark:bg-ink-800">
        {pages.map(([to, label]) => (
          <NavLink key={to} to={to} end
            className={({ isActive }) => 'flex flex-1 items-center justify-center rounded-lg min-h-11 px-1 text-sm font-medium ' +
              (isActive ? 'bg-white text-accent shadow-sm dark:bg-ink-950 dark:text-blue-300' :
                'text-ink-700 hover:underline dark:text-ink-200')}>
            {label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
