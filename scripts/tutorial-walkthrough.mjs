// The mobile runner owns a disposable local server. Each page is a fresh
// browser context for the same fictional account unless we reuse the page.
import assert from 'node:assert/strict';
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'http://127.0.0.1:' + Number(process.env.PORT);
const browser = await (process.env.BROWSER === 'webkit' ? webkit : chromium).launch();
const errors = [];
const tour = page => page.getByRole('dialog', { name: 'Tutorial' });
const button = (page, name) => page.getByRole('button', { name, exact: true });
const settings = origin + '/standin?tutorial=1&to=/settings';
async function device(fail = false) {
  const page = await browser.newPage({ viewport: { width: 375, height: 760 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  page.setDefaultTimeout(7000);
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const r = route.request();
    const url = new URL(r.url());
    if (url.origin !== origin) return route.abort();
    if (r.method() === 'GET' && url.pathname === '/rest/v1/app_sessions') {
      assert.match(url.searchParams.get('user_id'), /^eq\./);
      if (fail) return route.fulfill({ status: 503, json: { message: 'Unavailable' } });
    }
    return route.continue();
  });
  return page;
}
async function quietLogin(page) {
  await page.goto(settings);
  await page.getByRole('link', { name: /App preferences/ }).waitFor();
  await page.waitForLoadState('networkidle');
  assert.equal(await tour(page).count(), 0);
}

try {
  const first = await device();
  await first.request.post(origin + '/preview/reset');
  await first.goto(settings);
  await tour(first).waitFor();
  for (let i = 0; i < 8 && await button(first, 'Next').count(); i++) await button(first, 'Next').tap();
  await button(first, 'Done').tap();
  await tour(first).waitFor({ state: 'hidden' });
  await first.getByRole('link', { name: /Profile & sign-in/ }).tap();
  await button(first, 'Sign out').tap();
  await first.waitForURL(/sign-in/);
  await first.waitForLoadState('networkidle');
  await quietLogin(first);
  await first.close();

  const second = await device();
  await quietLogin(second);
  await second.getByRole('link', { name: /App preferences/ }).tap();
  await button(second, 'Show the tutorial').tap();
  await tour(second).waitFor();
  await second.keyboard.press('Escape');
  await tour(second).waitFor({ state: 'hidden' });
  await second.close();

  const skip = await device();
  await skip.request.post(origin + '/preview/reset');
  await skip.goto(settings);
  await button(skip, 'Skip').tap();
  await tour(skip).waitFor({ state: 'hidden' });
  await skip.close();
  const fresh = await device();
  await quietLogin(fresh);
  await fresh.close();

  const failed = await device(true);
  await failed.request.post(origin + '/preview/reset');
  await quietLogin(failed);
  await failed.close();
  assert.deepEqual(errors, []);
  console.log('First visit, Done, sign-out, new device, Settings replay, Escape, Skip and failed lookup passed');
} finally {
  await browser.close();
}
