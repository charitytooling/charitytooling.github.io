import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/auth/AuthProvider';
import { offerFirstTutorial } from './tutorial';

// SessionTracker records real "time in the app" per user into public.app_sessions,
// feeding the super-admin activity digest. It mirrors the segment/visibility
// bookkeeping of the per-customer visit timer (see visitTimerProvider.tsx) but
// at the app level: one open session row that is extended while the tab is
// visible and flushed on backgrounding/unmount.
//
//   * Only foreground time counts: on visibilitychange -> hidden we accumulate
//     the live segment, flush, and stop; on -> visible we resume.
//   * A heartbeat persists progress every HEARTBEAT_MS so a hard tab kill loses
//     at most that interval (important on iOS, which reaps PWA tabs).
//   * After a long hidden gap or a local-day rollover we close the current row
//     and open a fresh one, so the digest's trailing-window attribution stays
//     clean.
//
// Renders nothing; mount once inside the authenticated Layout.

const HEARTBEAT_MS = 60_000;
const IDLE_GAP_MS = 30 * 60_000;
const MIN_PERSIST_SECONDS = 5;

function todayYmd(): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function SessionTracker() {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId) return;

    // Each account owns its own pending insert, timers and first-visit check.
    let sessionId: string | null = null;
    let starting = false;
    let segmentStart: number | null = null;
    let accumulated = 0;
    let startedDay = todayYmd();
    let hiddenAt: number | null = null;
    let heartbeat: number | null = null;
    let cancelled = false;

    const liveSeconds = () => {
      const total =
        accumulated +
        (segmentStart ? Math.floor((Date.now() - segmentStart) / 1000) : 0);
      return total;
    };

    const startSession = async (initial = false) => {
      if (starting || sessionId) return;
      starting = true;
      accumulated = 0;
      segmentStart = Date.now();
      startedDay = todayYmd();
      const nowIso = new Date().toISOString();
      const { data, error } = await supabase
        .from('app_sessions')
        .insert({
          user_id: userId,
          started_at: nowIso,
          last_seen_at: nowIso,
          duration_seconds: 0,
          user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
        })
        .select('id')
        .single();
      starting = false;
      if (cancelled) return;
      if (error) {
        console.error('[session] start failed', error);
        segmentStart = null;
        return;
      }
      sessionId = data.id;

      // Check only at sign-in, never when renewing an idle session. Read
      // at most two IDs, scoped even for people who can see other users.
      if (initial) {
        void offerFirstTutorial(userId, async () => {
          const result = await supabase.from('app_sessions')
            .select('id').eq('user_id', userId).limit(2);
          return !result.error && result.data?.length === 1 && result.data[0].id === data.id;
        }, () => !cancelled && sessionId === data.id);
      }
    };

    const persist = (ended: boolean) => {
      const id = sessionId;
      if (!id) return;
      const total = liveSeconds();
      if (total < MIN_PERSIST_SECONDS && !ended) return;
      const nowIso = new Date().toISOString();
      supabase
        .from('app_sessions')
        .update({
          duration_seconds: total,
          last_seen_at: nowIso,
          ended_at: ended ? nowIso : null,
        })
        .eq('id', id)
        .then(({ error }) => {
          if (error) console.error('[session] persist failed', error);
        });
    };

    const endSession = () => {
      persist(true);
      sessionId = null;
      segmentStart = null;
      accumulated = 0;
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (segmentStart) {
          accumulated += Math.floor((Date.now() - segmentStart) / 1000);
          segmentStart = null;
        }
        hiddenAt = Date.now();
        persist(false);
      } else {
        // Returning to foreground. Start a fresh session if we were gone a long
        // time or the local day rolled over; otherwise resume the current one.
        const gap = hiddenAt ? Date.now() - hiddenAt : 0;
        hiddenAt = null;
        if (gap > IDLE_GAP_MS || todayYmd() !== startedDay) {
          endSession();
          void startSession();
        } else if (!segmentStart) {
          segmentStart = Date.now();
          if (!sessionId) void startSession();
        }
      }
    };

    const onPageHide = () => persist(true);

    // StrictMode mounts and immediately cleans up its first effect. Don't
    // insert a phantom visit or strand the starting flag on that first pass.
    queueMicrotask(() => { if (!cancelled) void startSession(true); });
    heartbeat = window.setInterval(() => persist(false), HEARTBEAT_MS);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      cancelled = true;
      if (heartbeat != null) window.clearInterval(heartbeat);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      // Roll the live segment into the accumulated total, then flush a final
      // ended row.
      if (segmentStart) {
        accumulated += Math.floor((Date.now() - segmentStart) / 1000);
        segmentStart = null;
      }
      persist(true);
      sessionId = null;
    };
  }, [userId]);

  return null;
}
