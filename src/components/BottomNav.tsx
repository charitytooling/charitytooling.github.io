import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { useIsAnyCharityAdmin } from '@/state/profile';
import { useStickyCustomer } from '@/state/stickyCustomer';
import { useFollowUps } from '@/state/notes';
import { goToTutorialCard, useTutorialCard, useTutorialClearedTabs, type TutorialTab } from '@/state/tutorial';
import { TAB_OVER_FOG, TabPatch, TutorialFog } from './TutorialFog';

type IconComponent = (props: React.SVGProps<SVGSVGElement>) => JSX.Element;

interface NavItem {
  to: string;
  tab: TutorialTab;
  label: string;
  icon: IconComponent;
  badge?: number;
}

export function BottomNav() {
  const { session } = useAuth();
  const showAdmin = useIsAnyCharityAdmin();
  const sticky = useStickyCustomer();
  const { pathname, search, state } = useLocation();
  const params = new URLSearchParams(search);
  const contact = pathname.match(/^\/contact(?:\/([^/]+))?\/?$/);
  const updating = /^\/update\/?$/.test(pathname);
  // A direct link can arrive before the remembered sponsor catches up.
  const id = contact?.[1] ?? (updating ? params.get('id') : null) ?? sticky;
  const current = contact ? params.get('details') === '1' ? 'details' : 'contact'
    : updating ? 'update' : pathname.split('/')[1];
  const followUps = useFollowUps(contact || updating ? id ?? undefined : undefined);
  const due = followUps.data?.filter(row => row.status !== 'done').length;
  // While the tutorial is up, the bar sits under a grey fog (TutorialFog.tsx).
  // The tab the card is about is lit, and its fog clears and stays clear; the
  // last card clears the whole bar. A tab then opens nothing: a tap turns the
  // walk to that tab's card.
  const card = useTutorialCard(showAdmin);
  const cleared = useTutorialClearedTabs(showAdmin);
  if (!session) return null;

  const sponsor = id ? `/contact/${id}` : '/contact';
  const items: NavItem[] = [
    { to: id ? `/update?id=${id}` : '/update', tab: 'update', label: 'Update', icon: UpdateIcon },
    { to: sponsor, tab: 'contact', label: 'Messages', icon: ContactIcon },
    { to: sponsor + '?details=1', tab: 'details', label: 'Details', icon: DetailsIcon, badge: due },
    { to: '/ledger', tab: 'ledger', label: 'Saved', icon: SavedIcon },
    { to: '/search', tab: 'search', label: 'Search', icon: SearchIcon },
  ];

  return (
    <nav aria-label="Main" data-shell="nav" className="fixed bottom-0 inset-x-0 z-30 bg-white dark:bg-ink-900 border-t border-ink-100 dark:border-ink-800 shadow-nav safe-bottom">
      <ul className="mx-auto max-w-3xl flex">
        {items.map(({ to, tab, label, icon: Icon, badge }) => {
          const active = current === tab;
          const lit = card?.tab === tab;
          const withinSponsor = !!(contact || updating) && ['update', 'contact', 'details'].includes(tab);
          const idle = 'text-ink-500 dark:text-ink-400';
          const tone =
            card === null
              ? active
                ? 'text-accent dark:text-blue-300'
                : `${idle} hover:text-ink-800 dark:hover:text-ink-100`
              : lit
                ? 'text-accent dark:text-blue-300'
                : `${idle} hover:text-accent`;
          const look = 'relative flex flex-col items-center justify-center gap-1 py-2 text-xs font-medium';
          const inside = (
            <>
              {tab === 'ledger' && (
                <span aria-hidden="true" className="pointer-events-none absolute left-0 top-1/2 h-8 w-px -translate-y-1/2 bg-ink-300 dark:bg-ink-600" />
              )}
              {active && !card && <span aria-hidden="true" className="absolute top-0 h-0.5 w-8 rounded-full bg-current" />}
              <span className="relative">
                {lit && (
                  <span
                    aria-hidden="true"
                    className="absolute -inset-x-3 -inset-y-0.5 rounded-full bg-accent/10 ring-2 ring-accent dark:bg-accent/20"
                  />
                )}
                <Icon className="relative h-6 w-6" />
                {!!badge && (
                  <span data-follow-ups="" className="absolute -top-1.5 -right-2.5 inline-flex min-w-[1.125rem] justify-center rounded-full bg-blue-600 px-1 text-[0.625rem] font-semibold leading-[1.125rem] text-white">
                    {badge > 9 ? '9+' : badge}
                  </span>
                )}
              </span>
              <span>{label}</span>
            </>
          );
          return (
            <li key={tab} className={tab === 'contact' ? 'flex-[1.25]' : 'flex-1'}>
              {card === null ? (
                <Link to={to} aria-current={active ? 'page' : undefined}
                  aria-label={badge ? `${label}, ${badge} open ${badge === 1 ? 'follow-up' : 'follow-ups'}` : undefined}
                  data-side-button={tab === 'contact' ? 'conversation' : tab === 'details' ? 'details' : undefined}
                  state={withinSponsor && state?.today ? { today: state.today } : null}
                  replace={withinSponsor && !!state?.today}
                  className={[look, tone].join(' ')}>
                  {inside}
                </Link>
              ) : (
                <button
                  type="button"
                  aria-label={`${label}: show this part of the tutorial`}
                  data-tutorial-tab={tab}
                  aria-current={lit ? 'step' : undefined}
                  className={[look, tone, TAB_OVER_FOG, 'group w-full'].join(' ')}
                  onClick={() => goToTutorialCard(tab, showAdmin)}
                >
                  <TabPatch />
                  {inside}
                  <TutorialFog
                    tab
                    cleared={cleared.has(tab)}
                    className="group-focus-visible:opacity-0"
                  />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {card !== null && <TutorialFog cleared={card.id === 'finish'} />}
    </nav>
  );
}

export function SearchIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

export function UpdateIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M3 12a9 9 0 0 1 15.5-6.3L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-15.5 6.3L3 16" />
      <path d="M3 21v-5h5" />
    </svg>
  );
}

export function ContactIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M20 12a7 7 0 0 1-7 7H8l-5 3 1.6-5A8 8 0 0 1 11 3h1a8 8 0 0 1 8 9Z" />
      <path d="M7 9h8M8.5 13h5" />
    </svg>
  );
}

export function DetailsIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="2" y="4" width="20" height="16" rx="3" />
      <circle cx="8.5" cy="10" r="2" />
      <path d="M5.5 16a3 3 0 0 1 6 0M15 9h4m-4 5h3" />
    </svg>
  );
}

export function SavedIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4-7 4Z" />
    </svg>
  );
}
