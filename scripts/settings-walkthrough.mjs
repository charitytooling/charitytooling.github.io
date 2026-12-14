// Run against a disposable preview:meetings server only. The preview is reset
// between roles. Use PLAYWRIGHT_MODULE for an existing Playwright installation.
import assert from 'node:assert/strict';

const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 49754);
const browser = await (process.env.BROWSER === 'webkit' ? webkit : chromium).launch();
const reads = new Set(['approach_signals', 'charity_access_state', 'can_leave_charity', 'list_charity_members',
  'super_admin_user_overview', 'list_phone_lines']);

try {
  for (const role of ['rep', 'mixed', 'platform']) await exercise(role);
} finally {
  await browser.close();
}

async function exercise(role) {
  const mobile = role !== 'platform';
  const page = await browser.newPage({
    viewport: mobile ? { width: 320, height: 740 } : { width: 1280, height: 840 },
    isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block',
  });
  const errors = [];
  page.setDefaultTimeout(6500);
  page.on('pageerror', e => errors.push(e.message));
  await page.request.post(origin + '/preview/reset');
  await page.request.get(origin + '/preview?case=mailbox-pair');
  const [active, other] = await (await page.request.get(origin + '/rest/v1/charities')).json();
  assert.equal(active.name, 'Preview Charity');
  assert.equal(other.name, 'Westside Pantry');
  await page.route('**/*', async route => {
    const request = route.request();
    const { origin: host, pathname, searchParams } = new URL(request.url());
    if (host !== origin) return route.abort();
    // Keep the active rep membership. Administer only the second charity.
    if (role === 'mixed' && request.method() === 'GET' && pathname === '/rest/v1/charity_members' && searchParams.has('user_id')) {
      const response = await route.fetch();
      const rows = await response.json();
      return route.fulfill({ response, json: rows.map(m => m.charity_id === other.id ? { ...m, role: 'admin' } : m) });
    }
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method())) return route.continue();
    // Session tracking is unrelated to settings. Stub it and allow only read
    // operations through the fictional backend, even when the API uses POST.
    if (pathname === '/rest/v1/app_sessions') return route.fulfill({ json: { id: 'practice' } });
    if (request.method() === 'POST') {
      if (pathname.startsWith('/rest/v1/rpc/') && reads.has(pathname.split('/').pop())) return route.continue();
      if (pathname === '/functions/v1/test-sign-in' && request.postDataJSON().action === 'list') return route.continue();
      if (pathname === '/functions/v1/sponsor-mail') {
        const { action, off } = request.postDataJSON();
        if (['status', 'mailbox_setting', 'inbox_list', 'domains'].includes(action) ||
          (action === 'reading' && off === undefined)) return route.continue();
      }
    }
    errors.push(request.method() + ' ' + pathname);
    return route.abort();
  });

  const main = page.getByRole('main');
  const link = name => main.getByRole('link', { name });
  const fits = async () => assert.ok(await main.evaluate(el =>
    el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth), page.url());
  const settings = main.getByRole('heading', { name: 'My settings', exact: true });
  await page.goto(origin + '/standin?role=rep&super=' + (role === 'platform' ? 1 : 0) + '&to=/settings');
  await settings.waitFor();
  await main.getByRole('heading', { name: 'My work at ' + active.name, exact: true }).waitFor();
  await page.waitForLoadState('networkidle');
  await fits();
  assert.equal(await link(/^Admin$/).count(), 0);
  assert.equal(await link(/^Platform tools/).count(), role === 'platform' ? 1 : 0);
  if (role === 'rep') {
    assert.equal(await main.locator('a[href^="#/admin"]').count(), 0);
    await link(/^Getting started$/).tap();
    await page.waitForURL(url => url.hash === '#/settings?setup=1');
    await main.getByRole('heading', { name: 'Your outreach' }).waitFor();
    await fits();
    await link(/^Settings$/).tap();
    await settings.waitFor();
    const signature = main.getByLabel('Email signature', { exact: true });
    const destinations = [
      [/^Profile & sign-in/, 'profile', main.locator('#your-name')],
      [/^Email signature & privacy/, 'email', signature],
      [/^My phone & meeting link/, 'phone', main.getByRole('heading', { name: 'Meeting link', exact: true })],
      [/^App preferences & help/, 'app', main.getByRole('heading', { name: 'Appearance' })],
      [/^My Google inboxes/, 'inboxes', main.getByText('jordan@preview.example', { exact: true }).first()],
      [/^My follow-up calendar/, 'calendar', main.getByRole('heading', { name: 'Phone calendar' })],
    ];
    for (const [label, section, target] of destinations) {
      await link(label).press('Enter');
      await page.waitForURL(url => url.hash === '#/settings?section=' + section);
      await target.waitFor();
      if (section === 'email') await signature.fill('Unsent practice signature');
      await fits();
      // Let the section's lookups finish before navigating back, including
      // the first load of a previously unvisited settings task.
      await page.waitForLoadState('networkidle');
      await page.goBack();
      await page.waitForURL(url => url.hash === '#/settings');
      await settings.waitFor();
      await main.locator('a[href="#/settings?section=' + section + '"]:focus').waitFor();
      assert.equal(await link(label).evaluate(el => el === document.activeElement), true);
    }
    await link(/^Email signature & privacy/).tap();
    assert.equal(await signature.inputValue(), 'Unsent practice signature');
    await page.goto(origin + '/preview?case=mailbox-together');
    await page.getByRole('button', { name: /My email with this sponsor.*Look/ }).tap();
    await link(/^Manage inboxes/).tap();
    await page.waitForURL(url => url.hash === '#/settings?section=inboxes');
    await link(/^Return to sponsor.*Birch Landing/).tap();
    await page.getByRole('heading', { name: 'Birch Landing Community Fund' }).waitFor();
    // A failed sign-in address lookup on return from Google must not keep
    // sending the user back to Profile each time they open Settings.
    await page.route(origin + '/auth/v1/user', route => route.fulfill({ status: 503, json: {} }));
    await page.evaluate(() => sessionStorage.setItem('ct.mailbox-connect', JSON.stringify({ at: Date.now(), had: [] })));
    await page.getByRole('link', { name: 'Settings', exact: true }).click();
    await page.waitForURL(url => url.hash === '#/settings?section=profile');
    await main.getByText('Couldn’t check Google sign-in addresses.').waitFor();
    await link(/^Settings$/).click();
    await settings.waitFor();
  } else if (role === 'mixed') {
    const selector = page.getByLabel('Active charity', { exact: true });
    assert.equal(await selector.inputValue(), active.id);
    assert.equal(await main.locator('a[href^="#/admin/charities/"]').count(), 1);
    await link(/^Westside Pantry/).tap();
    await page.waitForURL(url => url.hash === '#/admin/charities/' + other.id);
    await main.getByRole('heading', { name: other.name }).waitFor();
    await link(/^Team & invitations/).waitFor();
    assert.equal(await link(/^Phone line & mail domains/).count(), 0);
    await fits();
    await link(/^Team & invitations/).tap();
    await page.waitForURL(url => url.hash === '#/admin/charities/' + other.id + '?section=team');
    await main.getByText('Everyone at ' + other.name).waitFor();
    await fits();
    assert.equal(await selector.inputValue(), active.id);
    await page.goBack();
    await link(/^Team & invitations/).waitFor();
    await page.goBack();
    await settings.waitFor();
    assert.equal(await selector.inputValue(), active.id);
  } else {
    for (const [label, task] of [[/^My Google inboxes/, 'sender'], [/^My phone & meeting link/, 'notice']]) {
      await link(label).click();
      await main.locator('a[href="#/admin/charities/' + active.id + '?section=' + task + '"]').waitFor();
      await link(/^Settings$/).click();
      await settings.waitFor();
    }
    await link(/^Platform tools/).click();
    await main.getByRole('heading', { name: 'Platform tools' }).waitFor();
    await link(/^Sign-in requests/).waitFor();
    await link(/^Phone lines/).waitFor();
    await link(/^Users & access/).click();
    await main.getByRole('heading', { name: 'Users & access' }).waitFor();
    await fits();
    await link(/^Platform tools/).click();
    await link(/^\+ Add a user/).click();
    const add = page.getByRole('dialog', { name: 'Add a user' });
    await add.getByRole('button', { name: 'Close' }).click();
    await link(/^Platform tools/).click();
    await link(/^All charities/).click();
    await link(/^Preview Charity/).getByText(/preview\.example/).waitFor();
    await link(/^Westside Pantry/).getByText(/elsewhere\.example/).waitFor();
    await fits();
    await link(/^Platform tools/).click();
    await fits();
    await link(/^Settings$/).click();
    await settings.waitFor();
  }
  await page.close();
  assert.deepEqual(errors, []);
  console.log(role, 'settings navigation, scope and layout passed without settings writes');
}
