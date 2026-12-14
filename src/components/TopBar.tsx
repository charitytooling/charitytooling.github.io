import { useLayoutEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { useActiveCharity } from '@/state/activeCharity';
import { useNextFollowUpDays } from '@/state/notes';
import { canOwn } from '@/lib/relationships';
import { useRelationshipColumns, useTeammates } from '@/state/relationships';
import { useAuth } from '@/auth/AuthProvider';
import { AppUpdate } from './AppUpdate';
import { BrandMark } from './BrandMark';
import { CharitySwitcher } from './CharitySwitcher';
import { useIsAnyCharityAdmin, useIsSuperAdmin } from '@/state/profile';
import { usePendingAccessCount } from '@/state/accessRequests';
import { goToTutorialCard, nudgeTutorial, useTutorialCard } from '@/state/tutorial';
import { OVER_FOG_ON_FOCUS, TutorialFog } from './TutorialFog';

export function TopBar() {
  // The bar's height, kept where CSS can read it, so a page's own header can
  // stick just under the bar (.sticky-under-top-bar in index.css). Rounded
  // down: the header then tucks a hair under the bar and no row shows between.
  const barRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const root = document.documentElement;
    const keep = () =>
      root.style.setProperty('--top-bar-height', `${Math.floor(el.getBoundingClientRect().height)}px`);
    keep();
    const watch = new ResizeObserver(keep);
    watch.observe(el);
    return () => {
      watch.disconnect();
      root.style.removeProperty('--top-bar-height');
    };
  }, []);
  const { activeCharityId } = useActiveCharity();
  const { user } = useAuth();
  // Once follow-ups have owners the badge is about the rep's own. Someone
  // who is not a member of the charity owns none, so theirs stays the
  // charity's.
  const teammates = useTeammates(activeCharityId).data ?? [];
  const mine = useRelationshipColumns() && canOwn(user?.id ?? null, teammates);
  const { data: next } = useNextFollowUpDays(activeCharityId, mine ? user?.id ?? null : null);
  // While the tutorial is up the bar sits under a grey fog (TutorialFog.tsx).
  // The tutorial's last card names the Calendar and Settings: on that card the
  // fog clears and both are lit, the way the tab bar lights a card's tab.
  // Settings also leads admins to their team. The mark and the charity's name are held
  // (`data-walk-hold`, see Tutorial.tsx), so a tap on them lands on the box
  // around them, and the walk then says how to leave.
  const isAdmin = useIsAnyCharityAdmin();
  const isSuper = useIsSuperAdmin();
  const waiting = usePendingAccessCount();
  const card = useTutorialCard(isAdmin);
  const touring = card !== null;
  const pointedAt = card?.id === 'finish';
  const toLastCard = () => goToTutorialCard('finish', isAdmin);
  const lit = (
    <span aria-hidden="true" className="absolute inset-0 rounded-lg bg-accent/10 ring-2 ring-accent dark:bg-accent/20" />
  );

  const iconLook = 'relative rounded-lg p-2 hover:bg-ink-100 dark:hover:bg-ink-800';
  const iconTone = (on: boolean) => (on ? 'text-accent' : 'text-ink-600 dark:text-ink-300');
  const walkIcon = [iconLook, iconTone(pointedAt), OVER_FOG_ON_FOCUS].join(' ');
  const calendarLabel = next
    ? `Calendar - ${mine ? 'your next' : 'next'} follow-up ${badgeLabel(next.daysUntil)}`
    : 'Calendar';
  const calendar = (
    <>
      {pointedAt && lit}
      <CalendarIcon className="relative h-5 w-5" />
      {next && (
        <span
          aria-hidden="true"
          className={[
            'absolute -top-1 -left-1 min-w-[1.125rem] h-[1.125rem] px-1',
            'rounded-full text-[10px] font-semibold leading-[1.125rem] text-center text-white',
            next.daysUntil < 0
              ? 'bg-red-600'
              : next.daysUntil === 0
                ? 'bg-red-500'
                : next.daysUntil <= 2
                  ? 'bg-amber-500'
                  : 'bg-accent',
          ].join(' ')}
        >
          {badgeText(next.daysUntil)}
        </span>
      )}
    </>
  );
  const settings = (
    <>
      {(pointedAt || card?.id === 'admin') && lit}
      <SettingsIcon className="relative h-5 w-5" />
      {!touring && waiting > 0 && (
        <span aria-hidden="true" className="absolute -right-1 -top-1 min-w-[1.125rem] rounded-full bg-red-600 px-1 text-center text-[10px] font-semibold leading-[1.125rem] text-white">
          {waiting > 9 ? '9+' : waiting}
        </span>
      )}
    </>
  );
  // The charity's Activity page (every call, email and note) was reached by
  // one link on My activity alone. It sits here, with the Calendar and
  // Settings, and not in the tab bar: a sixth tab would narrow the five
  // there, and those are the tutorial's own. Any member may open the page.
  const activity = <ActivityIcon className="relative h-5 w-5" />;

  return (
    <header ref={barRef} data-shell="top" className="sticky top-0 z-20 bg-white/90 dark:bg-ink-900/90 backdrop-blur border-b border-ink-100 dark:border-ink-800">
      <div className="mx-auto max-w-3xl flex items-center justify-between px-4 py-3 safe-top">
        <div className="flex items-center gap-2 min-w-0" onClick={touring ? nudgeTutorial : undefined}>
          <div data-walk-hold className="contents">
            <NavLink
              to="/me"
              aria-label="My activity"
              className={({ isActive }) =>
                [
                  'rounded-lg p-1 shrink-0 hover:bg-ink-100 dark:hover:bg-ink-800',
                  isActive ? 'ring-2 ring-accent/40' : '',
                ].join(' ')
              }
            >
              <BrandMark className="h-7 w-7 text-accent" />
            </NavLink>
            <CharitySwitcher />
          </div>
        </div>
        {touring ? (
          <div className="flex shrink-0 items-center gap-1">
            {/* Not named by the tutorial's last card, so not lit on it; like
                its neighbours it opens nothing while the tutorial is up. */}
            <button
              type="button"
              className={[iconLook, iconTone(false), OVER_FOG_ON_FOCUS].join(' ')}
              aria-label="Activity: show the last part of the tutorial"
              onClick={toLastCard}
            >
              {activity}
            </button>
            <button
              type="button"
              className={walkIcon}
              aria-label="Calendar: show this part of the tutorial"
              onClick={toLastCard}
            >
              {calendar}
            </button>
            <button
              type="button"
              className={card.id === 'admin' ? `${iconLook} z-10 bg-white text-accent dark:bg-ink-900` : walkIcon}
              aria-label="Settings: show this part of the tutorial"
              onClick={() => goToTutorialCard(isAdmin ? 'admin' : 'finish', isAdmin)}
            >
              {settings}
            </button>
          </div>
        ) : (
          <div className="flex shrink-0 items-center gap-1">
            <NavLink
              to="/activity"
              className={({ isActive }) => [iconLook, iconTone(isActive)].join(' ')}
              aria-label="Activity"
              title="Activity"
            >
              {activity}
            </NavLink>
            <NavLink
              to="/calendar"
              className={({ isActive }) => [iconLook, iconTone(isActive)].join(' ')}
              aria-label={calendarLabel}
            >
              {calendar}
            </NavLink>
            <NavLink
              to="/settings"
              className={({ isActive }) => [iconLook, iconTone(isActive)].join(' ')}
              aria-label={waiting ? `Settings, ${waiting} sign-in ${waiting === 1 ? 'request' : 'requests'} waiting` : 'Settings'}
            >
              {settings}
            </NavLink>
          </div>
        )}
      </div>
      <AppUpdate />
      {!activeCharityId && (
        <div className="bg-amber-50 text-amber-900 text-xs px-4 py-2 text-center border-t border-amber-100">
          No charity selected. {isSuper ? 'Create one in Settings → Platform tools.' : 'Ask an admin to invite you.'}
        </div>
      )}
      {touring && <TutorialFog cleared={pointedAt} />}
    </header>
  );
}

function badgeText(d: number): string {
  if (d < 0) return '!';
  if (d > 99) return '99+';
  return `${d}d`;
}

function badgeLabel(d: number): string {
  if (d < 0) return `${Math.abs(d)} day${Math.abs(d) === 1 ? '' : 's'} overdue`;
  if (d === 0) return 'due today';
  if (d === 1) return 'in 1 day';
  return `in ${d} days`;
}

// A pulse line: what has been happening.
function ActivityIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M3 12h4l3-8 4 16 3-8h4" />
    </svg>
  );
}

export function CalendarIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 11h18" />
    </svg>
  );
}

export function SettingsIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.04 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06A2 2 0 1 1 4.13 16.93l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1.04H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1.11 1.7 1.7 0 0 0-.34-1.87l-.06-.06A2 2 0 1 1 7.07 4.13l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06A2 2 0 1 1 19.87 7.07l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1Z" />
    </svg>
  );
}
