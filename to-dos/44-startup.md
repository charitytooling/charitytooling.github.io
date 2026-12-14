---
name: "Smaller startup for reps"
title: Smaller startup for reps
number: 44
phase: 3
group: building
stage: Tested locally
status: Tested offline on codex/ct-44-startup. Owner review pending.
summary: >
  A rep opening the Ledger should be able to start work before the browser runs the code for Admin and other secondary pages.
next: Review the phone walkthrough and time a first visit on an uncached phone.
size: M
blocker: none
---

# Smaller startup for reps (#44)

A rep at a sample charity can still go straight to Ledger, Contact, Search or
Update. [App](../src/App.tsx) keeps those tabs and the sign-in flows in the main
bundle. Admin, Settings, Metrics, import, both activity pages, Calendar, Inbox
and the public policy and text pages load separately. Today already loaded
separately and now shares the [retry control](../src/deferredPage.tsx).

## Offline measurements on December 13, 2026

Compared `06b970f` with this change using the same local dependencies and
`node node_modules/vite/bin/vite.js build --manifest --outDir dist/ct44-after`
(with `ct44-before` for the baseline). Both builds have one initial app script
and no static JavaScript dependencies. Sizes use decimal kB.

| JavaScript | Before | After |
| --- | ---: | ---: |
| Main script, Vite minified report | 1,512.71 kB | 1,131.89 kB |
| Main script, emitted file bytes | 1,513,440 | 1,132,245 |
| Main script, gzip | 428.30 kB | 327.85 kB |
| All app scripts, emitted file bytes | 1,720,709 | 1,730,199 |

The initial script shrank by 100.45 kB gzip (23.5%). A rep starting on Today
also loads its 4.09 kB gzip script. The PWA still fetches all scripts during
installation, including shared dependencies. This adds about 9.5 kB to the
uncompressed scripts in the cache. No phone speed or total transfer saving
has been measured.

## One-minute review

Run `PORT=49580 npm run preview:meetings` and open the
[fictional rep’s Today](http://127.0.0.1:49580/preview?case=today).
Choose Calendar, then Back. Expect Today again. Open Inbox and follow a
sponsor link. Try the [direct charity admin link](http://127.0.0.1:49580/preview?case=admin)
and check that it opens the named charity. The preview normally skips worker registration.

## Local evidence and limits

- `node scripts/startup-check.mjs` passed. It renders the real route table with
  fictional page bodies and session data, checks deep links, access denial,
  sign-in returns, charity and session changes, and a failed import followed by
  a new visit. Its disposable production build checked all 16 app scripts in
  the generated service worker and verified the deferred modules stay out of startup.
- `npm --offline run lint` and the Today, Inbox, sponsor mail cache and test
  sign-in scripts passed. Vite still warns about the main chunk size and old browser data.
- In a disposable headless Chrome profile at 390 × 844, a delayed Calendar
  request showed loading. After a simulated disconnect, **Try again** made a
  second request and opened Calendar with the same navigation element, URL,
  history length and history state. Back returned to Today. After explicitly
  registering the preview worker, Chrome opened Privacy for the first time
  offline using the cached script. Live records still require connectivity.
- An old tab can point to a removed file after a release. Retry cannot recover
  a missing version. The page advises saving work before reopening and never
  forces a reload. Physical phone timing, installed iOS behavior across an update,
  real provider returns and owner acceptance remain open.

## December 14 local browser check

Five fresh contexts per engine opened the fictional Today preview at 390 × 844
with touch enabled, caching disabled by request interception and no service
worker. A document-start observer timed the first animation frame after Maya’s
follow-up appeared. Median time from document navigation was 1,063 ms in
Chromium and 1,090 ms in WebKit. Only the main script and Today loaded before
that point. Calendar and browser Back returned to the same list in both engines.

The local sample server and Playwright routing affect these times. They do not
predict performance over a phone network. An installed app update and a cold
visit on a real device still need review.
