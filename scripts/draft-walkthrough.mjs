// Optional phone exercise. Start a fresh PORT=49533 npm run preview:meetings.
// Use an existing Playwright installation via PLAYWRIGHT_MODULE (absolute
// path to its index.mjs). No package install or credentials required here.
import assert from 'node:assert/strict';
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = 'http://127.0.0.1:' + Number(process.env.PORT || 49533);
const browser = await (process.env.BROWSER === 'webkit' ? webkit : chromium).launch({ headless: true });
const page = await browser.newPage({
  viewport: { width: 360, height: 740 },
  isMobile: true,
  hasTouch: true,
  serviceWorkers: 'block',
});
page.setDefaultTimeout(10000);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const get = (selector) => page.locator(selector);
const button = (name) => page.getByRole('button', { name, exact: true });
const click = (name) => button(name).click();
const dialog = get('[role=dialog]');

try {
  await exercise();
} finally {
  await page.unrouteAll({ behavior: 'wait' });
  await browser.close();
}

async function exercise() {
  const first = '00000000-0000-4000-8000-0000000000c1';
  const second = first.slice(0, -1) + '2';
  const secondSponsor = second.slice(0, -2) + 'b2';
  const colleague = second.slice(0, -2) + 'a2';
  const subject = get('#outgoing-subject');
  const body = get('#outgoing-body');
  const words = get('#text-words');
  const choose = get('#outgoing-to');
  const active = page.getByLabel('Active charity');
  const open = async (channel) => {
    await get('#composer-' + channel).tap();
    if (await active.inputValue() === first) {
      await dialog.getByRole('button', { name: /Alex Rivera/ }).tap();
    }
  };
  const drafts = () =>
    page.evaluate(() =>
      Object.keys(sessionStorage)
        .filter((k) => k.startsWith('ct.outgoing.'))
        .map((k) => JSON.parse(sessionStorage[k])),
    );
  const fits = async () =>
    assert.equal(
      await dialog.evaluate(
        (el) => el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
  const closed = () => dialog.waitFor({ state: 'hidden' });
  const restore = () => click('Restore draft');
  const saved = () => click('Save & close');
  let changedEmail, changedPhone, interrupt;
  const emails = [],
    texts = [],
    meetings = [];
  await page.request.post(url + '/preview/reset');
  // The preview has one charity. Extend the fictional read responses for
  // this browser only. Reuse the same email in both charities and give two
  // people on the original sponsor a shared number.
  const fixtures = async (table) => (await page.request.get(url + '/rest/v1/' + table)).json();
  const [charity] = await fixtures('charities');
  const [membership] = await fixtures('charity_members');
  assert.equal(membership.role, 'rep');
  const sample = (await fixtures('customers')).find((c) => c.display_name === 'Birch Landing Community Fund');
  const person = sample.customer_contacts[0];
  const original = person.id;
  const alternate = {
    ...sample,
    id: secondSponsor,
    charity_id: second,
    display_name: 'Second Sponsor',
    customer_contacts: [{ ...person, customer_id: secondSponsor, id: secondSponsor.slice(0, -2) + 'd2' }],
  };
  await page.route('**/*', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (u.origin !== url) return route.abort();
    const name = u.pathname.split('/').pop();
    if (name === 'send-email') {
      emails.push(req.postDataJSON());
      if (interrupt) {
        interrupt = false;
        return route.abort();
      }
    }
    if (name === 'phone-text') texts.push(req.postDataJSON());
    if (name === 'google-meeting' && req.postDataJSON().action === 'make') meetings.push(req.postDataJSON());
    if (req.method() !== 'GET') return route.continue();
    const id = u.searchParams.get('id');
    if (name === 'charities' && !id)
      return route.fulfill({ json: [charity, { ...charity, id: second, name: 'Second Charity' }] });
    if (name === 'charity_members' && u.searchParams.get('select') === 'charity_id,role')
      return route.fulfill({ json: [membership, { ...membership, charity_id: second }] });
    if (name === 'customers' && id === 'eq.' + secondSponsor) return route.fulfill({ json: alternate });
    if (name === 'customers' && id === 'eq.' + sample.id) {
      const current = { ...person };
      if (changedEmail) current.email = 'changed@birch.example';
      if (changedPhone) current.phone = '(202) 555-0144';
      const lee = { ...person, id: colleague, email: 'lee@birch.example', first_name: 'Lee', is_primary: false };
      return route.fulfill({ json: { ...sample, customer_contacts: [current, lee] } });
    }
    return route.continue();
  });

  // #27's long conversation name. Exercise just the heading in this
  // branch, independent of when the new stand-in fixture lands.
  const longName = 'GreatLakesCommunityPartnershipFoundation for Arts and Literacy';
  const withLongName = (route) => {
    const id = new URL(route.request().url()).searchParams.get('id');
    if (id !== 'eq.' + sample.id) return route.fallback();
    return route.fulfill({ json: { ...sample, display_name: longName } });
  };
  await page.route('**/rest/v1/customers?*', withLongName);
  await page.goto(url + '/preview?sponsor=1');
  const heading = get('header h1').filter({ hasText: longName });
  await heading.waitFor();
  await get('[data-block=history] summary').filter({ hasText: 'Sponsor summary' }).waitFor();
  for (const width of [320, 375, 402]) {
    await page.setViewportSize({ width, height: 740 });
    await heading.scrollIntoViewIfNeeded();
    const overflow = await heading.evaluate((el) => [
      document.documentElement.scrollWidth - document.documentElement.clientWidth,
      el.scrollWidth - el.clientWidth,
      el.getBoundingClientRect().right > el.parentElement.getBoundingClientRect().right + 1,
    ]);
    console.log(width, 'page overflow, heading overflow, outside parent', overflow);
    assert.deepEqual(overflow, [0, 0, false]);
  }

  await page.unroute('**/rest/v1/customers?*', withLongName);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.waitForLoadState('networkidle');
  await page.goto(url + '/preview');
  await subject.fill('Invitation');
  await body.fill('Alex only');
  await fits();
  assert.equal(await active.inputValue(), first);
  await choose.selectOption(colleague);
  assert.equal(await subject.inputValue(), '');
  assert.equal(await body.inputValue(), '');
  await subject.fill('Separate');
  await body.fill('Lee only');
  await choose.selectOption(original);
  await button('Restore draft').waitFor();
  assert.equal(await body.count(), 0);
  await fits();
  await restore();
  assert.equal(await body.inputValue(), 'Alex only');
  await saved();
  assert.equal((await drafts()).length, 2);
  await open('text');
  await words.fill('Separate text');
  await get('#text-words').focus();
  await page.setViewportSize({ width: 360, height: 410 });
  await fits();
  await dialog.getByRole('checkbox').check();
  await saved();
  await page.setViewportSize({ width: 360, height: 740 });
  assert.equal((await drafts()).length, 3);
  console.log('Phone layout, separate people, explicit restore, separate text');
  await page.waitForLoadState('networkidle');
  await Promise.all([page.waitForResponse((r) => r.request().isNavigationRequest()), active.selectOption(second)]);
  await page.waitForFunction((id) => document.querySelector('[aria-label="Active charity"]')?.value === id, second);
  await page.getByText('No sponsors to contact.', { exact: false }).waitFor();
  await page.goto(url + '/#/contact/' + secondSponsor);
  await page.getByRole('heading', { name: 'Second Sponsor', exact: true }).waitFor();
  assert.equal(await active.inputValue(), second);
  await open('email');
  assert.equal(await subject.inputValue(), '');
  await subject.fill('Second charity');
  await saved();
  await page.waitForLoadState('networkidle');
  await Promise.all([page.waitForResponse((r) => r.request().isNavigationRequest()), active.selectOption(first)]);
  await page.waitForFunction((id) => document.querySelector('[aria-label="Active charity"]')?.value === id, first);
  await page.getByRole('heading', { name: 'Birch Landing Community Fund', exact: true }).waitFor();
  await open('email');
  await restore();
  assert.equal(await subject.inputValue(), 'Invitation');
  await choose.selectOption(colleague);
  await click('Discard draft');
  assert.equal(await subject.inputValue(), '');
  await choose.selectOption(original);
  await restore();
  await body.waitFor();
  assert.equal((await drafts()).length, 3);
  console.log('Two rep memberships, same destination, return, discard');

  changedEmail = true;
  await click('Send');
  await page.getByText(/Couldn’t verify/).waitFor();
  assert.equal(emails.length, 0);
  await page.waitForLoadState('networkidle');
  await page.reload();
  await open('email');
  assert.equal(await subject.inputValue(), '');
  await click('Cancel');
  changedEmail = false;
  changedPhone = true;
  await page.waitForLoadState('networkidle');
  await page.reload();
  await open('text');
  assert.equal(await words.inputValue(), '');
  await click('Cancel');
  changedPhone = false;
  await page.waitForLoadState('networkidle');
  await page.reload();
  await open('text');
  await restore();
  assert.equal(await words.inputValue(), 'Separate text');
  assert.equal(await button('Send text').isDisabled(), true);
  await dialog.getByRole('checkbox').check();
  await page.waitForLoadState('networkidle');
  // Hold the first send at the browser boundary, then reload mid-request.
  let release;
  const blocked = new Promise((resolve) => {
    release = resolve;
  });
  const stop = async (route) => {
    await blocked;
    await route.abort().catch(() => {});
  };
  await page.route('**/functions/v1/phone-text', stop);
  const sending = page.waitForRequest('**/functions/v1/phone-text');
  await click('Send text');
  await sending;
  try {
    assert.deepEqual(errors, []);
    assert.equal(
      (await drafts()).some((d) => d.body === 'Separate text' && d.checking),
      true,
    );
    await page.reload();
  } finally {
    release();
  }
  // WebKit cancels the send on unload. The text mutation's three
  // refresh reads then fail in the outgoing document, before navigation.
  // Account for only these loopback reads during this forced interruption.
  if (process.env.BROWSER === 'webkit' && errors.length) {
    for (const message of errors) {
      assert.ok(message.startsWith('/' + new URL(url).host + '/'));
      assert.match(message, /^\/127\.0\.0\.1:\d+\/rest\/v1\/(text_messages|text_numbers|phone_lines)\?.+ due to access control checks\.$/);
    }
    console.log('Canceled text refreshes on forced unload:', errors.length);
    errors.length = 0;
  }
  await page.unroute('**/functions/v1/phone-text', stop);
  await open('text');
  await button('Restore draft').waitFor();
  assert.equal(await button('Restore draft').isDisabled(), true);
  assert.equal(texts.length, 0);
  await dialog.getByRole('checkbox').check();
  await restore();
  await words.waitFor();
  await dialog.getByRole('checkbox').check();
  await click('Send text');
  await closed();
  assert.equal(texts.length, 1);
  assert.equal(texts[0].contact_id, original);
  assert.equal((await drafts()).length, 2);
  console.log('Stale email blocked, changed email and phone isolated, fresh consent, text cleared');

  await open('email');
  await restore();
  await body.waitFor();
  interrupt = true;
  await click('Send');
  await dialog.getByText(/may already have gone/).waitFor();
  assert.equal(await button('Send').isDisabled(), true);
  await page.waitForLoadState('networkidle');
  await page.reload();
  await open('email');
  await button('Restore draft').waitFor();
  assert.equal(await button('Restore draft').isDisabled(), true);
  assert.equal(emails.length, 1);
  await dialog.getByRole('checkbox').check();
  await restore();
  assert.equal(await body.inputValue(), 'Alex only');
  await button('Send').evaluate((el) => {
    el.click();
    el.click();
  });
  await closed();
  assert.equal(emails.length, 2);
  assert.equal(emails[1].contact_id, original);
  assert.equal((await drafts()).length, 1);
  console.log('Lost response, reload, acknowledgement, double click, success cleared');

  await open('email');
  await click('Schedule a Google Meet');
  await click('Schedule and invite guest');
  await page.getByText('Meeting scheduled', { exact: false }).first().waitFor();
  assert.equal(meetings.length, 1);
  assert.equal((await drafts()).length, 1);
  assert.equal(await page.evaluate(() => JSON.stringify(sessionStorage).includes('preview-room')), false);
  await page.waitForLoadState('networkidle');
  await page.reload();
  await open('email');
  await button('Retry this meeting').waitFor();
  assert.equal(await button('Schedule a Google Meet').count(), 0);
  await click('Retry this meeting');
  await page.getByText('Meeting scheduled', { exact: false }).first().waitFor();
  assert.equal(meetings.length, 2);
  assert.equal(meetings[1].meeting_id, meetings[0].meeting_id);
  assert.equal(meetings[1].recover_only, true);
  assert.equal(emails.length, 2);
  await click('Send');
  await closed();
  assert.equal(emails.length, 3);
  assert.equal(await page.evaluate(() => Object.keys(sessionStorage).some((k) => k.startsWith('pendingMeet.'))), false);
  await get('[data-block=history] summary').filter({ hasText: 'Next' }).click();
  await page.getByText('Last response', { exact: false }).waitFor();
  const summary = get('[data-block=history] details').filter({ hasText: 'Last response' });
  assert.match(await summary.innerText(), /Alex Rivera/);
  assert.match(await summary.innerText(), /Me · Google Meet/);
  console.log('Single Meet request ID after reload, no automated send, summary');
  await page.waitForLoadState('networkidle');
  await page.goto(url + '/preview?stop=1');
  await get('#text-unavailable').filter({ hasText: 'replied STOP' }).waitFor();
  assert.ok(await get('#composer-text').isDisabled());
  assert.equal(await words.count(), 0);
  await page.waitForLoadState('networkidle');
  await page.goto(url + '/preview');
  await body.fill('Clear on logout');
  await saved();
  assert.equal((await drafts()).length, 2);
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await page.waitForLoadState('networkidle');
  await page.getByRole('link', { name: 'Profile & sign-in', exact: true }).click();
  await click('Sign out');
  await page.waitForFunction(() => !Object.keys(sessionStorage).some((k) => k.startsWith('ct.outgoing.')));
  assert.deepEqual(errors, []);
  console.log('Sign out cleared both charities. No unexpected browser errors.');
}
