import { MeetingProvider } from './MeetingActions';
import { Outlet } from 'react-router-dom';
import { DayNav } from './DayNav';
import { BottomNav } from './BottomNav';
import { TopBar } from './TopBar';
import { InstallPrompt } from './InstallPrompt';
import { Tutorial } from './Tutorial';
import { ActiveCallBar } from './ActiveCallBar';
import { VisitTimerProvider } from '@/state/visitTimerProvider';
import { SessionTracker } from '@/state/sessionTracker';
import { useTutorialStep } from '@/state/tutorial';
import { useTopOnNewPage } from '@/lib/scrollToTop';

export function Layout() {
  // Every member passes this shell whichever way they came in (approval, an
  // invite, a code, the "You're in" email), so the tutorial is shown from here.
  const touring = useTutorialStep() !== null;
  // A page opened by a link starts at its top, whatever page was left.
  useTopOnNewPage();
  return (
    <VisitTimerProvider>
      <SessionTracker />
      <div className="min-h-screen flex flex-col bg-ink-50 dark:bg-ink-950">
        <TopBar />
        {/* Before <main>: at computer widths the install card is a row in the
            page's flow, here under the top bar (InstallPrompt.tsx). */}
        {!touring && <InstallPrompt />}
        {/* The top bar keeps clear of the phone's status bar (its own
            safe-top), and the page starts under the bar. So <main> takes a
            plain gap here and not safe-top: with both, the installed app
            showed the status bar's height twice, as a blank band. */}
        <main data-shell="main" data-walk-hold className="flex-1 overflow-y-auto pb-[calc(6rem_+_var(--call-bar-height,0px))] pt-2">
          <DayNav />
          <MeetingProvider><Outlet /></MeetingProvider>
        </main>
        <Tutorial />
        <ActiveCallBar />
        <BottomNav />
      </div>
    </VisitTimerProvider>
  );
}
