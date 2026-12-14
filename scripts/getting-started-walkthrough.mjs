// With PORT=49738 npm run preview:meetings running, run this script with
// PLAYWRIGHT_MODULE pointing to a local Playwright installation if needed.
// Only the isolated fictional preview is reset. All outside requests are blocked.
import assert from 'node:assert/strict';

const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 49738);
const browser = await (process.env.BROWSER === 'webkit' ? webkit : chromium).launch({ headless: true });

try {
  for (const admin of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true, serviceWorkers: 'block',
    });
    const setup = page.locator('#settings-setup');
    const button = name => setup.getByRole('button', { name, exact: true });
    const practice = button('Try a follow-up');
    const compare = button('Compare roles with a sample teammate');
    const errors = [];
    page.setDefaultTimeout(6000);
    page.on('pageerror', e => errors.push(e.message));
    let practicing = false;
    await page.route('**/*', route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin) return route.abort();
      if (practicing && !['GET', 'HEAD', 'OPTIONS'].includes(request.method())) {
        errors.push(request.method() + ' ' + url.pathname);
        return route.abort();
      }
      return route.continue();
    });
    await page.request.post(origin + '/preview/reset');
    await page.goto(origin + '/preview?case=' + (admin ? 'setup' : 'rep-setup'));
    await practice.waitFor();
    // Settings loads a read-only can_leave_charity RPC using POST.
    await page.waitForLoadState('networkidle');
    practicing = true;
    await practice.press('Enter');
    assert.equal(await practice.getAttribute('aria-expanded'), 'true');
    await button('Tomorrow').tap();
    await setup.getByText(/Try a different date/).waitFor();
    await button('3 days').tap();
    await setup.getByText(/No reminder was created/).waitFor();
    await practice.tap();
    await practice.tap();
    assert.equal(await button('3 days').getAttribute('aria-pressed'), 'false');
    assert.equal(await compare.count(), admin ? 1 : 0);
    if (admin) {
      await compare.tap();
      await button('Admin').tap();
      await setup.getByText(/Try Rep for outreach alone/).waitFor();
      await button('Rep').tap();
      await setup.getByText(/Rep gives Sam/).waitFor();
      assert.equal(await button('Admin').getAttribute('aria-pressed'), 'false');
      assert.equal(await button('Rep').getAttribute('aria-pressed'), 'true');
    }
    assert.ok(await setup.evaluate(el => el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth));
    await page.close();
    assert.deepEqual(errors, []);
    console.log((admin ? 'Admin' : 'Rep') + ' practice, keyboard, reset and 320px layout passed without writes');
  }
} finally {
  await browser.close();
}
