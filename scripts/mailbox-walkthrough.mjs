// Exercise identical thread IDs from different accounts in the fictional preview.
import assert from 'node:assert/strict';
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 49726);
const browser = await (process.env.BROWSER === 'webkit' ? webkit : chromium).launch();
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  page.setDefaultTimeout(6500);
  const errors = [], saves = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname.endsWith('/sponsor-mail') && request.method() === 'POST') {
      const body = request.postDataJSON();
      if (body.action === 'inbox_save') saves.push(body);
    }
    return route.continue();
  });
  await page.request.post(origin + '/preview/reset');
  await page.goto(origin + '/preview?case=mailbox-together');
  const mail = page.getByRole('region', { name: 'My email with this sponsor' });
  const action = name => mail.getByRole('button', { name, exact: true });
  const dialog = page.getByRole('alertdialog');
  const confirm = name => dialog.getByRole('button', { name, exact: true }).press('Enter');
  await mail.getByRole('button', { name: /Look/ }).tap();
  await mail.getByText(/2 inboxes/).waitFor();
  const primary = mail.getByRole('button', { name: /jordan@preview.example.*Spring fundraiser introduction/ });
  const outreach = mail.getByRole('button', { name: /outreach@preview.example.*Volunteer reading schedule/ });
  await primary.waitFor();
  await outreach.waitFor();
  // Read both positions at once, independent of scrolling as the list loads.
  assert.deepEqual(await mail.locator('li > button').evaluateAll(rows =>
    rows.map(row => row.innerText.split('@')[0].trim())), ['jordan', 'outreach']);
  assert.ok(await mail.evaluate(el => el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth));
  await outreach.tap();
  await mail.getByText(/Hi Alex, do you know/).waitFor();
  await action('Save to this sponsor').tap();
  await dialog.getByText(/outreach@preview.example/).waitFor();
  await confirm('Cancel');
  assert.equal(saves.length, 0);
  await action('Save to this sponsor').tap();
  await confirm('Save');
  await outreach.getByText('Saved').waitFor();
  assert.equal(await primary.getByText('Saved').count(), 0);
  await primary.tap();
  await mail.getByText(/Hi Alex, could you introduce/).waitFor();
  assert.equal(await mail.getByText(/Hi Alex, do you know/).count(), 0);
  await action('Save to this sponsor').tap();
  await dialog.getByText(/jordan@preview.example/).waitFor();
  await confirm('Save');
  await primary.getByText('Saved').waitFor();
  assert.equal(saves.length, 2);
  assert.ok(saves[0].inbox_id && saves[1].inbox_id && saves[0].inbox_id !== saves[1].inbox_id);
  assert.equal(saves[0].thread_id, saves[1].thread_id);
  await action('Take off').tap();
  await confirm('Take off');
  await primary.getByText('Saved').waitFor({ state: 'hidden' });
  await outreach.getByText('Saved').waitFor();
  // Check the rendered right edge, including incoming items and short notes.
  const footers = page.locator('[data-part="line-foot"]');
  const reply = footers.getByRole('button', { name: 'Reply to Alex', exact: true });
  const edit = footers.getByRole('button', { name: 'Edit', exact: true });
  const remove = footers.getByRole('button', { name: 'Delete', exact: true });
  await reply.waitFor();
  await edit.waitFor();
  await remove.waitFor();
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 740 });
    for (const action of [reply, remove]) {
      const gap = await action.evaluate(button => {
        const card = button.closest('[data-part="line-foot"]').parentElement;
        const css = getComputedStyle(card);
        return card.getBoundingClientRect().right - parseFloat(css.paddingRight) -
          parseFloat(css.borderRightWidth) - button.getBoundingClientRect().right;
      });
      assert.ok(Math.abs(gap) <= 1, 'History action inset at ' + width + 'px was ' + gap);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await page.setViewportSize({ width: 320, height: 740 });
  console.log('Reply and note actions align right at 320, 390 and 1280px');
  const shared = await (await page.request.get(origin + '/rest/v1/sponsor_mail_threads')).json();
  assert.deepEqual(shared.map(thread => thread.subject), ['Volunteer reading schedule']);
  await page.request.post(origin + '/preview/reset');
  await page.goto(origin + '/preview?case=handoff');
  await page.getByText('Sponsor briefing', { exact: true }).tap();
  await page.getByRole('button', { name: 'Last 7 days' }).tap();
  const date = page.getByLabel('Catch up since');
  assert.ok(await date.inputValue());
  const original = page.getByRole('button', { name: /View original/ }).first();
  const target = await original.getAttribute('aria-controls');
  await original.tap();
  await page.waitForFunction(id => id && document.activeElement?.id === id, target);
  assert.deepEqual(errors, []);
  console.log('320px inbox labels, separate sharing and removal, and briefing jump passed');
} finally {
  await browser.close();
}
