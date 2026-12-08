import { Outlet } from 'react-router-dom';
import { BottomNav } from './BottomNav';
import { TopBar } from './TopBar';
import { InstallPrompt } from './InstallPrompt';
import { Tutorial } from './Tutorial';
import { ActiveCallBar } from './ActiveCallBar';
import { VisitTimerProvider } from '@/state/visitTimerProvider';
import { SessionTracker } from '@/state/sessionTracker';
import { useTutorialStep } from '@/state/tutorial';

export function Layout() {
  // Every member passes this shell whichever way they came in (approval, an
  // invite, a code, the "You're in" email), so the tutorial is shown from here.
  const touring = useTutorialStep() !== null;
  return (
    <VisitTimerProvider>
      <SessionTracker />
      <div className="min-h-screen flex flex-col bg-ink-50 dark:bg-ink-950">
        <TopBar />
        <main data-shell="main" data-walk-hold className="flex-1 overflow-y-auto pb-24 safe-top">
          <Outlet />
        </main>
        {!touring && <InstallPrompt />}
        <Tutorial />
        <ActiveCallBar />
        <BottomNav />
      </div>
    </VisitTimerProvider>
  );
}
