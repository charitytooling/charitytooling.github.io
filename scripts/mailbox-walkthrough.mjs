// Exercise identical thread IDs from different accounts in the fictional preview.
import assert from 'node:assert/strict';
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 49726);
const browser = await (process.env.BROWSER === 'webkit' ? webkit : chromium).launch();
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  page.setDefaultTimeout(6500);
  const errors = [], saves = [], reads = [], removals = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname.endsWith('/sponsor_mail_messages') && url.searchParams.has('id')) reads.push(url.searchParams.get('id'));
    if (url.pathname.endsWith('/sponsor-mail') && request.method() === 'POST') {
      const body = request.postDataJSON();
      if (body.action === 'inbox_save') saves.push(body);
      if (body.action === 'untag') removals.push(body.saved_id);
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
  const reply = footers.getByRole('button', { name: 'Reply by email', exact: true });
  const edit = footers.getByRole('button', { name: 'Edit', exact: true });
  const remove = footers.getByRole('button', { name: 'Delete', exact: true });
  await reply.waitFor();
  await edit.waitFor();
  await remove.waitFor();
  const incoming = page.locator('li[data-side="them"]').filter({ hasText: 'Volunteer reading schedule' });
  const view = incoming.getByRole('button', { name: 'View email', exact: true });
  const unshare = incoming.getByRole('button', { name: 'Remove from History' });
  await view.waitFor();
  assert.equal(await unshare.count(), 0);
  assert.equal(reads.length, 0, 'a collapsed preview does not fetch the full message');
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 740 });
    const [viewBox, replyBox] = await Promise.all([view.boundingBox(), reply.boundingBox()]);
    assert.ok(Math.abs(viewBox.y - replyBox.y) <= 1, 'one action row at ' + width);
    for (const button of [view, reply, edit, remove]) {
      assert.ok((await button.boundingBox()).height >= 44, 'full touch target at ' + width);
    }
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
  await view.press('Enter');
  await incoming.getByText(/outreach@preview.example/).waitFor();
  assert.equal(reads.length, 1);
  assert.equal(await incoming.getByText(/Six readers can join/).count(), 1, 'the full email replaces its preview');
  assert.ok(await incoming.evaluate(el => el.scrollWidth <= el.clientWidth));
  await unshare.tap();
  await dialog.getByText(/Remove all 2 emails.*everyone.*Gmail/).waitFor();
  await confirm('Cancel');
  assert.ok(!removals.includes(shared[0].id));
  await incoming.getByRole('button', { name: 'Hide email' }).tap();
  assert.equal(await unshare.count(), 0);
  await reply.tap();
  const subject = page.locator('#outgoing-subject');
  assert.equal(await subject.inputValue(), 'Re: Volunteer reading schedule');
  assert.equal(await subject.isEditable(), false);
  const editor = page.getByRole('dialog', { name: 'Reply by email to Alex Rivera' });
  assert.equal(await editor.locator('#outgoing-address').innerText(), 'alex@birch.example');
  await editor.getByText('Preview Charity · receipts@example.test').waitFor();
  assert.equal(await editor.locator('#outgoing-to').count(), 0);
  console.log('Saved email loads on demand, removal can be canceled and Reply preserves the subject');
  await page.request.post(origin + '/preview/reset');
  await page.goto(origin + '/preview?case=channels');
  const sms = page.getByRole('button', { name: 'Reply by text', exact: true });
  const message = page.getByRole('dialog');
  const cancel = () => message.getByRole('button', { name: 'Cancel', exact: true }).click();
  const newMessage = channel => page.getByRole('button', { name: 'New ' + channel, exact: true });
  await sms.waitFor();
  const bubble = page.getByText('Hi, it’s Lee. Can we set up before the readers arrive?', { exact: true });
  assert.ok(await bubble.evaluate(el => el.clientHeight >= el.scrollHeight));
  await footers.getByRole('button', { name: 'Email Alex' }).waitFor();
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const layout = await Promise.all(['email', 'text'].map(channel => newMessage(channel).evaluate(el => {
      const css = getComputedStyle(el);
      return [el.offsetWidth, el.offsetHeight, css.backgroundColor, css.color];
    })));
    assert.deepEqual(layout[0], layout[1]);
    await sms.click();
    await message.getByText('Text Lee Morgan').waitFor();
    assert.equal(await message.locator('#text-recipient').innerText(), '(202) 555-0167');
    await message.getByText('Preview Charity · (202) 555-0100').waitFor();
    assert.equal(await message.locator('#outgoing-subject').count(), 0);
    await cancel();
    await newMessage('text').click();
    await message.getByRole('button', { name: /Alex Rivera.*0180/ }).click();
    await message.getByText('Text Alex Rivera').waitFor();
    assert.equal(await message.locator('#text-recipient').innerText(), '(202) 555-0180');
    await cancel();
    await newMessage('email').click();
    await message.getByRole('button', { name: /Lee Morgan.*lee@birch.example/ }).click();
    await message.getByText('Email Lee Morgan').waitFor();
    assert.equal(await message.locator('#outgoing-address').innerText(), 'lee@birch.example');
    assert.ok(await message.locator('#outgoing-subject').isEditable());
    assert.ok(await message.evaluate(el => el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth));
    await cancel();
  }
  console.log('Replies kept their person and channel. New text and New email selected alternate contacts.');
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
