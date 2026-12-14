// User-facing "I just pushed a new build, get it now" escape hatch.
//
// AppUpdate normally reloads once the worker has a new build and the user is
// idle. This is the manual recovery path for stuck registrations or stale HTML.
//   1. Unregister every service worker (so the next navigation re-fetches
//      sw.js from the network).
//   2. Delete every Cache Storage entry (the Workbox precache).
//   3. `location.replace` with a cache-busting query param so the HTML
//      navigation request itself misses any HTTP cache.
//
// We deliberately do NOT touch localStorage, IndexedDB, or the server-side
// push subscription, so the Supabase auth session, theme, active charity,
// and sticky customer all survive.
export async function hardReloadForUpdate(): Promise<never> {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // Best-effort; we still want to reload even if one step throws.
  }
  const url = new URL(window.location.href);
  url.searchParams.set('_r', String(Date.now()));
  window.location.replace(url.toString());
  // The promise intentionally never resolves; the page is navigating away.
  return new Promise<never>(() => {});
}
