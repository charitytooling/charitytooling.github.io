// Run against a disposable preview:meetings server. Two fictional charities,
// with a rep in the active one and an admin in the other. Stub every save.
import assert from 'node:assert/strict';

const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 49754);
const browser = await (process.env.BROWSER === 'webkit' ? webkit : chromium).launch();
try {
  const page = await browser.newPage({
    viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true, serviceWorkers: 'block',
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(6500);
  await page.request.post(origin + '/preview/reset');
  await page.request.get(origin + '/preview?case=mailbox-pair');
  const [active, managed] = await (await page.request.get(origin + '/rest/v1/charities')).json();
  assert.equal(active.name, 'Preview Charity');
  assert.equal(managed.name, 'Westside Pantry');
  managed.receipt_tax_exempt_line = null;
  const line = { id: '00000000-0000-4000-8000-0000000000f8', charity_id: managed.id, active: true };
  const patches = [];
  const notices = [];

  await page.route('**/*', async route => {
    const req = route.request();
    const { origin: host, pathname, searchParams } = new URL(req.url());
    if (host !== origin) return route.abort();
    const id = searchParams.get('id');
    if (pathname === '/rest/v1/charity_members' && searchParams.has('user_id') && req.method() === 'GET') {
      const response = await route.fetch();
      const rows = await response.json();
      return route.fulfill({ response, json: rows.map(m => m.charity_id === managed.id ? { ...m, role: 'admin' } : m) });
    }
    if (pathname === '/rest/v1/charities' && req.method() === 'PATCH') {
      const patch = req.postDataJSON();
      patches.push([id, patch]);
      Object.assign(managed, patch);
      return route.fulfill({ status: 204 });
    }
    if (pathname === '/rest/v1/charities' && req.method() === 'GET' && id === 'eq.' + managed.id)
      return route.fulfill({ json: managed });
    if (pathname === '/rest/v1/phone_lines' && req.method() === 'GET') {
      if (searchParams.get('charity_id') === 'eq.' + managed.id) return route.fulfill({ json: [line] });
      if (id === 'eq.' + line.id) return route.fulfill({ json: [{ notice_enabled: true }] });
    }
    if (pathname === '/rest/v1/rpc/set_recording_notice') {
      notices.push(req.postDataJSON());
      return route.fulfill({ json: false });
    }
    return route.continue();
  });

  const main = page.getByRole('main');
  const selector = page.getByLabel('Active charity', { exact: true });
  const link = name => main.getByRole('link', { name });
  const back = () => link(/^Westside Pantry$/).tap();
  const fits = async () => assert.ok(await main.evaluate(el =>
    el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth), page.url());
  const save = async () => {
    await main.getByRole('button', { name: /^Save (receipts|sender)$/ }).tap();
    await main.getByText('Saved for Westside Pantry.').filter({ visible: true }).waitFor();
  };
  const base = '/admin/charities/' + managed.id;
  await page.goto(origin + '/standin?role=rep&super=0&to=' + encodeURIComponent(base + '?section=sender'));
  const sender = main.getByLabel('From name');
  await sender.fill('Westside volunteers');
  await fits();
  assert.equal(await selector.inputValue(), active.id);
  await back();

  // Save a different section. Its refetch must leave the sender draft intact.
  await link(/^Receipts & donations/).tap();
  await main.getByLabel('Reply-to for receipts').fill('receipts@pantry.example');
  await save();
  await fits();
  await page.goBack();
  await link(/^Sending name & address/).tap();
  assert.equal(await sender.inputValue(), 'Westside volunteers');
  await save();
  assert.deepEqual(patches, [
    ['eq.' + managed.id, { receipt_reply_to_email: 'receipts@pantry.example' }],
    ['eq.' + managed.id, { resend_from_name: 'Westside volunteers' }],
  ]);
  await back();
  await link(/^Call recording notice/).tap();
  await main.getByRole('checkbox', { name: /Tell the other person/ }).tap();
  await main.getByText(/Nothing is said/).waitFor();
  assert.deepEqual(notices, [{ p_line_id: line.id, p_on: false }]);
  assert.equal(await selector.inputValue(), active.id);
  await fits();
  await back();
  assert.equal(await link(/^Phone line & mail domains/).count(), 0);

  for (const name of [/^Team & invitations/, /^Charity details & facts/, /^Email templates & materials/]) {
    await link(name).tap();
    await main.getByRole('heading', { name, level: 1 }).waitFor();
    await page.waitForLoadState('networkidle');
    await fits();
    await back();
  }

  // The same user has no admin controls for the charity selected for outreach.
  await page.goto(origin + '/#/admin/charities/' + active.id + '?section=sender');
  await main.getByText(/View only\./).waitFor();
  assert.equal(await sender.count(), 0);
  await link(/^Settings$/).tap();
  await main.getByRole('heading', { name: 'My settings', exact: true }).waitFor();
  // Phone routing and verification are separate platform-only tasks.
  await page.waitForLoadState('networkidle');
  await page.goto(origin + '/standin?role=rep&super=1&to=' + base);
  for (const name of [/^Phone line & mail domains/, /^Charity verification/]) {
    await link(name).tap();
    await main.getByRole('heading', { name, level: 1 }).waitFor();
    await page.waitForLoadState('networkidle');
    await fits();
    await back();
  }
  // Use the actual mixed-role fixture and its in-memory member list. A
  // change to our own role should close the editor without a page reload.
  await page.waitForLoadState('networkidle');
  await page.goto('about:blank');
  await page.unrouteAll({ behavior: 'wait' });
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await page.request.post(origin + '/preview/reset');
  await page.goto(origin + '/preview?case=mixed-settings');
  await link(/^Preview Charity/).waitFor();
  // Switching triggers a full reload. Let the inbox lookups finish first.
  await page.waitForLoadState('networkidle');
  await selector.selectOption({ label: 'Westside Pantry' });
  await main.getByRole('heading', { name: 'My work at Westside Pantry' }).waitFor();
  await link(/^Preview Charity/).tap();
  await link(/^Email templates & materials/).tap();
  await main.getByRole('button', { name: 'Materials', exact: true }).tap();
  await main.locator('#charity-materials').waitFor();
  await link(/^Preview Charity$/).tap();
  await link(/^Team & invitations/).tap();
  const myRole = main.getByLabel('Role of Jordan Taylor');
  await main.getByLabel('Role of Casey Brooks').waitFor();
  assert.equal(await myRole.count(), 1);
  assert.equal(await myRole.inputValue(), 'admin');
  await myRole.selectOption('rep');
  await main.getByText('Only charity admins can manage shared settings.').waitFor();
  assert.equal(await myRole.count(), 0);
  await link(/^Settings$/).tap();
  await main.getByRole('heading', { name: 'My work at Westside Pantry' }).waitFor();
  assert.equal(await main.locator('a[href^="#/admin"]').count(), 0);
  assert.deepEqual(errors, []);
  console.log('Charity settings kept the active charity, drafts, access and writes separate.');
} finally {
  await browser.close();
}
