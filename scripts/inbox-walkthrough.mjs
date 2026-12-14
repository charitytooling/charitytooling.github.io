// Run against PORT=49742 npm run preview:meetings. Only the local preview
// receives traffic. Simulate a teammate taking over an open follow-up.
import assert from 'node:assert/strict';

const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 49742);
const browser = await (process.env.BROWSER === 'webkit' ? webkit : chromium).launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true, serviceWorkers: 'block',
  });
  const errors = [];
  page.setDefaultTimeout(5500);
  page.on('pageerror', e => errors.push(e.message));
  let oak, handedOff = false;
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (oak && url.pathname === '/rest/v1/follow_ups' && url.searchParams.has('google_meeting_id')) {
      const response = await route.fetch();
      const tasks = await response.json();
      const original = tasks.find(t => t.customer.display_name === 'Maple Street Partners');
      const assigned_to = handedOff ? original.created_by : original.assigned_to;
      const extra = { ...original, customer_id: oak, contact_id: null, assigned_to };
      return route.fulfill({ response, json: [...tasks, extra] });
    }
    return route.continue();
  });
  await page.goto(origin + '/preview?case=inbox');
  const shared = page.getByRole('link', { name: /Oak Grove Trust.*Incoming text/ });
  const picker = page.getByLabel('Whose conversations');
  await shared.getByText(/Confirm who will take this/).waitFor();
  oak = (await shared.getAttribute('href')).split('/contact/')[1].split('?')[0];
  await page.getByRole('button', { name: 'Refresh', exact: true }).tap();
  await shared.getByText(/Follow-up · You/).waitFor();
  await picker.selectOption('me');
  await page.getByLabel('Review outcome').selectOption('answered');
  handedOff = true;
  await shared.press('Enter');
  const explanation = page.getByText(/no longer matches the selected rep/);
  await explanation.waitFor();
  await explanation.and(page.locator(':focus')).waitFor();
  assert.equal(await shared.count(), 0);
  assert.ok(page.url().includes('#/calls?'));
  await page.getByRole('button', { name: 'Show all conversations for everyone' }).tap();
  await shared.getByText(/Follow-up · Casey Brooks/).waitFor();
  assert.equal(await picker.inputValue(), 'all');
  assert.equal(await picker.evaluate(el => el === document.activeElement), true);
  assert.equal(await picker.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await shared.tap();
  await page.waitForURL(url => url.hash.startsWith('#/contact/' + oak + '?event=text_messages'));
  assert.deepEqual(errors, []);
  console.log('320px handoff, keyboard focus, filter reset and History link passed');
} finally {
  await browser.close();
}
