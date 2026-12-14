// Vite already registers /sw.js. Only the worker controlling this tab can
// announce a ready build. An install in progress or a failed download can't.
const CHECK_MS = 15 * 60_000;
const IDLE_MS = 60_000;
const lastAttempt = 'ct.update.attempt';
const fields = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

export type UpdateHold = 'call' | 'saving' | 'editing' | 'dialog' | 'offline' | null;

export function watchUpdates(
  busy: () => 'call' | 'saving' | null,
  notice: (ready: boolean, hold: UpdateHold) => void,
) {
  let workers: ServiceWorkerContainer;
  try {
    workers = navigator.serviceWorker;
  } catch {
    // Site storage can be blocked in private browsing.
    return;
  }
  const script = document.querySelector<HTMLScriptElement>('script[type="module"][src]');
  if (!workers || !script) return;
  const assets = [new URL(script.src).pathname];
  const style = document.querySelector<HTMLLinkElement>('link[rel="stylesheet"][href^="/assets/index-"]');
  if (style) assets.push(new URL(style.href).pathname);
  let stopped = false;
  let checking = false;
  let reloading = false;
  let target = '';
  let lastActivity = Date.now();
  let retry: number | undefined;
  let registration: ServiceWorkerRegistration | undefined;
  const touched = new WeakSet<Element>();

  function activity(event: Event) {
    lastActivity = Date.now();
    if ((event.type === 'input' || event.type === 'change') && event.target instanceof Element) {
      const field = event.target.closest(fields);
      if (field) touched.add(field);
    }
  }

  function hold(): UpdateHold {
    const reason = busy();
    if (reason) return reason;
    if (!navigator.onLine) return 'offline';
    // Include hidden composers in a sponsor's other tab and minimized editors.
    if (document.querySelector('dialog[open], [role="dialog"], [role="alertdialog"]')) return 'dialog';
    if (document.activeElement?.closest(fields) || document.querySelector('[data-update-dirty="true"]')) return 'editing';
    // Controls without an explicit save signal stay protected until unmounted.
    // No field contents are copied, persisted or sent to the worker.
    for (const field of document.querySelectorAll(fields)) {
      if (!touched.has(field) || field.closest('[data-update-dirty]')) continue;
      if (field instanceof HTMLInputElement && field.type === 'search' && !field.value) continue;
      return 'editing';
    }
    return null;
  }

  function apply(manual = false) {
    if (!target || reloading || stopped || document.visibilityState !== 'visible') return;
    const reason = hold();
    notice(true, reason);
    if (reason || (!manual && Date.now() - lastActivity < IDLE_MS)) return;
    try {
      // Stale HTML (e.g. during a rollout) must not cause a refresh loop.
      if (!manual && sessionStorage.getItem(lastAttempt) === target) return;
      sessionStorage.setItem(lastAttempt, target);
    } catch {
      if (!manual) return;
    }
    reloading = true;
    window.location.reload();
  }

  function received(event: MessageEvent) {
    if (!event.source || event.source !== workers.controller || event.data?.type !== 'ct:build') return;
    const build = event.data.target;
    if (build === null) {
      if (target) notice(false, null);
      target = '';
      window.clearInterval(retry);
      retry = undefined;
      return;
    }
    if (typeof build !== 'string' || !build) return;
    target = build;
    apply();
    // Only poll the editing state while there is a downloaded update.
    retry ??= window.setInterval(() => apply(), 1000);
  }

  function identify() {
    try {
      workers.controller?.postMessage({ type: 'ct:check-build', assets });
    } catch {
      // A worker replaced during this check will send controllerchange.
    }
  }

  async function check() {
    if (stopped || document.visibilityState !== 'visible' || !navigator.onLine || !registration || checking) return;
    checking = true;
    try {
      identify();
      await registration.update();
    } catch {
      // Offline, or the new release hasn't finished uploading. Try again later.
    } finally {
      checking = false;
    }
  }

  function resume() {
    lastActivity = Date.now();
    void check();
  }

  const events = ['input', 'change', 'keydown', 'pointerdown', 'pointermove', 'scroll', 'focusin', 'focusout'];
  for (const type of events) document.addEventListener(type, activity, { capture: true, passive: true });
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('pageshow', resume);
  window.addEventListener('focus', resume);
  window.addEventListener('online', resume);
  workers.addEventListener('message', received);
  workers.addEventListener('controllerchange', identify);
  void workers.ready.then(reg => {
    if (stopped) return;
    registration = reg;
    void check();
  }).catch(() => { /* Service workers may be disabled for this site. */ });
  const interval = window.setInterval(check, CHECK_MS);

  return {
    now: () => apply(true),
    stop() {
      stopped = true;
      for (const type of events) document.removeEventListener(type, activity, true);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('pageshow', resume);
      window.removeEventListener('focus', resume);
      window.removeEventListener('online', resume);
      workers.removeEventListener('message', received);
      workers.removeEventListener('controllerchange', identify);
      window.clearInterval(interval);
      window.clearInterval(retry);
    },
  };
}
