// Only against the disposable, fictional meetings preview.
import assert from 'node:assert/strict';
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 49679);
const browser = await (process.env.BROWSER === 'webkit' ? webkit : chromium).launch();
const page = await browser.newPage({
  viewport: { width: process.env.BROWSER === 'webkit' ? 320 : 390, height: 780 },
  isMobile: true, hasTouch: true, serviceWorkers: 'block',
});
const button = name => page.getByRole('button', { name, exact: true });
const tap = name => button(name).tap();
const errors = [];
const shot = async name => {
  if (process.env.MACRO_SHOTS) await page.screenshot({ path: process.env.MACRO_SHOTS + '/' + name + '.png' });
};
page.setDefaultTimeout(6000);
page.on('pageerror', error => errors.push(error.message));
try {
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (/\/(send-email|phone-text)$/.test(url.pathname)) {
      errors.push('Unexpected send');
      return route.abort();
    }
    return route.continue();
  });
  await page.request.post(origin + '/preview/reset');
  await page.goto(origin + '/preview');
  const subject = page.locator('#outgoing-subject');
  const body = page.locator('#outgoing-body');
  await subject.fill('A reading partnership');
  await tap('Macros');
  await tap('Try this example');
  await tap('Save macro');
  await tap('+ New macro');
  await page.getByLabel('Macro name').fill('Our work');
  await page.getByLabel('Insert a field').selectOption('charity.what_we_do');
  await tap('Save macro');
  const intro = 'Hi Alex, I’m Jordan Taylor with Preview Charity.';
  const fact = 'We run free neighborhood reading groups.';
  await page.getByText(intro, { exact: true }).waitFor();
  await page.getByText(fact, { exact: true }).waitFor();
  assert.ok(await button('Insert 2 macros').isEnabled());
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await shot('macro-picker');
  await tap('Insert 2 macros');
  assert.ok((await body.inputValue()).startsWith(intro + '\n\n' + fact));
  assert.equal(await subject.inputValue(), 'A reading partnership');
  await shot('macro-draft');

  await page.waitForLoadState('networkidle');
  await page.goto(origin + '/preview?case=channels');
  await tap('Reply by text');
  const words = page.locator('#text-words');
  await words.fill('Thanks!');
  await tap('Macros');
  // Choosing one must not move the others out from under the next tap.
  const rowTop = async () => (await button('Introduction').boundingBox()).y;
  const before = await rowTop();
  assert.ok(await button('Insert macros').isDisabled());
  await tap('Our work');
  await button('Insert 1 macro').waitFor();
  assert.ok(Math.abs(await rowTop() - before) < 1, 'The macro list moved');
  await tap('Introduction');
  await tap('Insert 2 macros');
  const expected = 'Thanks! ' + fact + ' ' + intro.replace('Alex', 'Lee');
  assert.equal(await words.inputValue(), expected);
  await words.fill('X'.repeat(478));
  await tap('Macros');
  await tap('Our work');
  assert.ok(await button('Insert 1 macro').isDisabled());
  await page.keyboard.press('Escape');
  await words.fill(expected);
  await tap('Macros');
  await tap('Our work');
  assert.ok(await button('Insert 1 macro').isEnabled());
  await tap('Our work');
  await tap('Edit Our work');
  await page.getByLabel('Wording').fill('{{charity.people_helped}}');
  await tap('Save macro');
  await tap('Our work');
  assert.ok(await button('Insert 1 macro').isDisabled());
  await tap('Edit Our work');
  await tap('Delete macro');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete macro' }).press('Enter');
  await button('Edit Our work').waitFor({ state: 'hidden' });
  assert.equal(await words.inputValue(), expected);

  await page.waitForLoadState('networkidle');
  await page.request.get(origin + '/preview?case=mailbox-pair');
  await page.goto(origin + '/standin?role=rep&super=0&to=/settings');
  await page.getByRole('link', { name: 'My macros' }).tap();
  await tap('Manage macros');
  await button('Edit Introduction').waitFor();
  await page.keyboard.press('Escape');
  await page.getByLabel('Active charity', { exact: true }).selectOption({ label: 'Westside Pantry' });
  await page.getByText('Just you at Westside Pantry').waitFor();
  await tap('Manage macros');
  await button('Try this example').waitFor();
  assert.equal(await button('Edit Introduction').count(), 0);
  assert.deepEqual(errors, []);
  console.log('Macro insertion, recipient changes, editing, missing facts, deletion and charity separation passed.');
} catch (error) {
  await shot('macro-error');
  console.error((await page.locator('body').innerText()).slice(-750), errors);
  throw error;
} finally {
  await browser.close();
}
