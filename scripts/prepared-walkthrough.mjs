// Run against a disposable preview only. No real organization or delivery.
import assert from 'node:assert/strict';
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 49687);
const safari = process.env.BROWSER === 'webkit';
const browser = await (safari ? webkit : chromium).launch();
const page = await browser.newPage({ viewport: { width: safari ? 320 : 390, height: 815 },
  isMobile: true, hasTouch: true, serviceWorkers: 'block' });
const button = name => page.getByRole('button', { name });
const errors = [], persisted = [];
const shot = async name => {
  if (process.env.PREPARED_SHOTS && !safari) await page.screenshot({ path: process.env.PREPARED_SHOTS + '/prepared-' + name + '.png' });
};
const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
  [...document.querySelectorAll('[role=dialog]')].every(el => el.scrollWidth <= el.clientWidth)));
page.setDefaultTimeout(9000);
page.on('pageerror', e => errors.push(e.message));
try {
  await page.route('**/*', route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== origin) return route.abort();
    if (/\/(send-email|phone-text)$/.test(url.pathname)) {
      errors.push('Unexpected send');
      return route.abort();
    }
    if (url.pathname.endsWith('/prepared_preferences') && req.method() === 'POST') persisted.push(req.postDataJSON());
    return route.continue();
  });
  await page.request.post(origin + '/preview/reset');
  await page.goto(origin + '/preview?case=prepared');
  const queue = page.getByRole('region', { name: 'Prepared for You' });
  const choice = name => queue.getByRole('button', { name });
  const dialog = page.getByRole('dialog');
  const close = () => dialog.getByRole('button', { name: 'Close', exact: true }).tap();
  await choice(/Birch Landing/).waitFor();
  assert.equal(await queue.getByRole('listitem').count(), 5);
  await page.waitForLoadState('networkidle');
  await fits();
  await shot('today');
  await choice(/Birch Landing/).tap();
  await button('Review and edit email').waitFor();
  assert.ok(await page.getByLabel('Confirm recipient').inputValue());
  assert.match(await dialog.innerText(), /480,000/);
  assert.match(await dialog.getByRole('link', { name: /Filings/ }).getAttribute('href'), /000000031/);
  await fits();
  await shot('brief');
  await button('Review and edit email').tap();
  const body = page.locator('#outgoing-body');
  assert.match(await body.inputValue(), /^Hi Alex,[\s\S]+Jordan Taylor[\s\S]+Birch Landing/);
  assert.match(await page.locator('#outgoing-subject').inputValue(), /Birch Landing/);
  await body.fill('An existing draft I want to keep');
  await close();
  await choice(/Birch Landing/).tap();
  await button('Review and edit email').tap();
  await button('Restore draft').tap();
  assert.equal(await body.inputValue(), 'An existing draft I want to keep');
  await close();
  await choice(/Prairie Learning/).tap();
  await button('Add to Saved').waitFor();
  assert.equal(await button('Review and edit email').count(), 0);
  await button('Add to Saved').tap();
  await dialog.getByRole('link', { name: 'Add a contact' }).waitFor();
  await close();
  await choice(/Lakeview/).tap();
  await button(/^Pass$/).tap();
  await queue.getByText(/Passed today/).tap();
  await choice('Undo').tap();
  await choice(/Lakeview/).waitFor();
  await choice(/Oak Park/).tap();
  await dialog.getByText(/Main line · 202-555-0101/).waitFor();
  assert.equal(await button(/Save contact/).count(), 0);
  await fits();
  await close();
  await choice(/South Branch.*Maya Nguyen/).tap();
  await button('Save contact and review email').waitFor();
  assert.match(await dialog.innerText(), /Hi Maya,[\s\S]*grants team/);
  assert.equal(await dialog.getByRole('link', { name: /Organization website/ }).getAttribute('href'), 'https://example.test/team');
  await fits();
  await shot('discovery');
  await button('Save contact and review email').tap();
  await body.waitFor();
  assert.match(await body.inputValue(), /^Hi Maya,[\s\S]*South Branch[\s\S]*grants team/);
  assert.match(await dialog.innerText(), /maya@example.test/);
  await close();
  await choice('Preferences').tap();
  await page.getByLabel('Prioritize a state').selectOption('WA');
  await page.getByLabel('Prioritize a cause').selectOption('B');
  await page.getByLabel('End my email').selectOption('summary');
  await fits();
  await button('Save preferences').tap();
  await dialog.waitFor({ state:'hidden' });
  assert.equal(persisted.length, 1);
  assert.equal(persisted[0].ask, 'summary');
  assert.equal(persisted[0].region, 'WA');
  assert.equal(persisted[0].category, 'B');
  assert.deepEqual(errors, []);
  console.log('Five briefs, personal draft, recovery, missing address, save, pass, undo and preferences passed.');
} catch (e) {
  console.error(errors, (await page.locator('body').innerText()).slice(-650));
  await shot('error');
  throw e;
} finally {
  await browser.close();
}
