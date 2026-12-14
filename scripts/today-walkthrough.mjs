// Run with PORT set to a local preview:meetings server and PLAYWRIGHT_MODULE
// pointing at Playwright's index.mjs. This resets the fictional records.
import assert from 'node:assert/strict';
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 49724);

const engine = process.env.BROWSER === 'webkit' ? webkit : chromium;
const browser = await engine.launch();
try {
  for (const width of [320, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 680 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.request.post(origin + '/preview/reset');
    await page.goto(origin + '/preview?case=busy');
    const button = name => page.getByRole('button', { name });
    const section = page.getByRole('region', { name: 'Due today' });
    const rows = section.locator('li > a:first-child');
    const focused = async target => {
      await page.waitForFunction(el => el === document.activeElement, await target.elementHandle());
      assert.ok(await target.evaluate(el => {
        const rect = el.getBoundingClientRect();
        return rect.top >= document.querySelector('[data-shell=top]').getBoundingClientRect().bottom - 1 &&
          rect.bottom <= document.querySelector('[data-shell=nav]').getBoundingClientRect().top + 1;
      }), 'Focused item clears the header and footer');
    };
    await button(/Overdue/).tap();
    await focused(page.locator('#today-overdue'));
    await button(/Due today/).tap();
    await focused(page.locator('#today-schedule'));
    assert.equal(await rows.count(), 5);
    await button(/Show more/).tap();
    await focused(rows.nth(5));
    assert.equal(await rows.count(), 9);
    const destination = await rows.nth(6).getAttribute('href');
    await page.keyboard.press('Enter');
    const next = button(/Next sponsor/);
    await next.waitFor();
    const tab = name => page.locator('[data-shell=nav]').getByRole('link', { name: new RegExp('^' + name) }).tap();
    await tab('Messages');
    await page.locator('#composer-note').tap();
    const note = page.locator('#composer-panel-note textarea');
    await note.fill('Ask about the fundraiser');
    await tab('Update');
    await tab('Details');
    await next.tap();
    await button('Keep editing').waitFor();
    await page.waitForTimeout(450); // ConfirmHost ignores taps for the first 350 ms.
    await button('Keep editing').tap();
    await tab('Messages');
    assert.equal(await note.inputValue(), 'Ask about the fundraiser');
    await note.fill('');
    await next.tap();
    await page.waitForURL(url => url.hash === destination);
    await button(/Back to Today/).tap();
    await focused(rows.nth(6));
    assert.equal(await rows.count(), 9);
    await rows.nth(0).locator('..').getByRole('link', { name: /Read conversation/ }).tap();
    await button(/Back to Today/).waitFor();
    await page.goBack();
    await focused(section.getByRole('link', { name: /Read conversation/ }).first());
    assert.deepEqual(errors, []);
    console.log(engine.name(), width, 'Section jumps, expansion, Keep editing, Next and both returns passed');
    await page.close();
  }
} finally {
  await browser.close();
}
