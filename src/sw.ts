/// <reference lib="webworker" />
/// <reference types="vite-plugin-pwa/client" />

import { cleanupOutdatedCaches, getCacheKeyForURL, precacheAndRoute } from 'workbox-precaching';
import { cacheNames, clientsClaim } from 'workbox-core';

declare const self: ServiceWorkerGlobalScope;

self.skipWaiting();
clientsClaim();

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST, { ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^_r$/] });

// A tab may miss controllerchange while suspended. Only report a new build
// if this worker has replaced the page's entry script or stylesheet.
const build = getCacheKeyForURL('/index.html');
self.addEventListener('message', event => {
  if (event.data?.type !== 'ct:check-build' || !build) return;
  const { assets } = event.data;
  if (!Array.isArray(assets) || !assets.every(isAsset)) return;
  const current = assets.every(url => getCacheKeyForURL(url));
  event.source?.postMessage({ type: 'ct:build', target: current ? null : build });
});

// Workbox removes old chunks on activation. A rep finishing a call or draft
// still needs lazy routes from the previous bundle. Keep only that generation
// of static code, never HTML, records or API responses.
const prefix = 'ct-previous-assets-';
const previous = prefix + build;
function isAsset(url: string) {
  return typeof url === 'string' && /^\/assets\/[\w.-]+-[\w-]+\.(js|css)$/.test(url);
}
function replaced(url: URL) {
  return url.origin === self.location.origin && !url.search && isAsset(url.pathname) && !getCacheKeyForURL(url.href);
}
async function keepPreviousAssets() {
  const source = await caches.open(cacheNames.precache);
  const backup = await caches.open(previous);
  for (const request of await source.keys()) {
    if (!replaced(new URL(request.url))) continue;
    const response = await source.match(request);
    if (response) await backup.put(request, response);
  }
}
self.addEventListener('install', event => {
  // Storage pressure should not block an otherwise complete update.
  event.waitUntil(keepPreviousAssets().catch(() => undefined));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(prefix) && key !== previous)
    .map(key => caches.delete(key)))));
});
self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !replaced(new URL(request.url))) return;
  event.respondWith(caches.match(request, { cacheName: previous }).then(hit => hit ?? fetch(request)));
});

// Placeholder push handler so the SW shape stays stable across phases.
self.addEventListener('push', (event) => {
  if (!event.data) return;
  try {
    const payload = event.data.json() as { title?: string; body?: string; url?: string };
    event.waitUntil(
      self.registration.showNotification(payload.title ?? 'CharityTooling', {
        body: payload.body ?? '',
        icon: '/icon.svg',
        badge: '/icon.svg',
        data: { url: payload.url ?? '/' },
      }),
    );
  } catch {
    // Ignore non-JSON payloads in Phase 0.
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data?.url as string | undefined) ?? '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          return client.navigate(url);
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
