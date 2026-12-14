import { useSyncExternalStore } from 'react';
import { toYmd } from '@/lib/relationships';
import { charityDay } from '@/lib/today';
import { useMyCharities } from './charities';

// Subscribe to the date string, so a sleeping tab catches up on focus
// without redrawing the calendar every time the clock ticks.
function subscribe(refresh: () => void) {
  const timer = window.setInterval(refresh, 30000);
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('focus', refresh);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', refresh);
    window.removeEventListener('focus', refresh);
  };
}

// A missing or invalid zone should block actions that require a charity date.
export function useCharityDate(zone?: string | null) {
  const read = () => zone ? charityDay(new Date(), zone) : null;
  return useSyncExternalStore(subscribe, read, read);
}

export function workDate(now: Date, zone?: string | null) {
  return (zone && charityDay(now, zone)) || toYmd(now);
}

export function useFollowUpDay(charityId?: string | null) {
  const zone = useMyCharities().data?.find((c) => c.id === charityId)?.default_tz;
  const read = () => workDate(new Date(), zone);
  const todayYmd = useSyncExternalStore(subscribe, read, read);
  return { todayYmd, zone: zone && charityDay(new Date(), zone) ? zone : null };
}
