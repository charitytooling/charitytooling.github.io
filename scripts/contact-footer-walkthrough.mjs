// Start PORT=49611 npm run preview:meetings in another terminal, then run
// node scripts/contact-footer-walkthrough.mjs. As in draft-walkthrough.mjs,
// PLAYWRIGHT_MODULE may point to an existing Playwright index.mjs.
// This resets only the fictional preview server. No live calls or messages.
import assert from 'node:assert/strict';

const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 49611);
const browser = await (process.env.BROWSER === 'webkit' ? webkit : chromium).launch({ headless: true });

try {
  for (const width of [320, 390]) await exercise(width);
} finally {
  await browser.close();
}

async function exercise(width) {
  const page = await browser.newPage({ viewport: { width, height: 740 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  page.setDefaultTimeout(6000);
  const errors = [], calls = [], sends = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', async d => { errors.push(d.message()); await d.dismiss(); });
  let hold, rejectEdit = false;
  await page.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/rest/v1/customer_contacts' && req.method() === 'PATCH') {
      await hold;
      if (rejectEdit) return route.fulfill({ status: 503, json: { message: 'Practice interruption' } });
    }
    if (url.pathname === '/functions/v1/phone-call') calls.push(req.postDataJSON());
    if (/\/(send-email|phone-text)$/.test(url.pathname)) {
      sends.push(url.pathname);
      return route.abort();
    }
    return route.continue();
  });
  const get = selector => page.locator(selector);
  const button = name => page.getByRole('button', { name, exact: true });
  const nav = get('[data-shell=nav]');
  const bar = get('[data-call-bar]');
  const conversation = get('[data-region=conversation]');
  const details = get('[data-region=details]');
  const field = get('#field-first_name');
  const note = get('#composer-panel-note textarea');
  const open = async id => {
    const trigger = get('#composer-' + id);
    if (await trigger.getAttribute('aria-expanded') !== 'true') await trigger.tap();
  };
  const visibleValue = async (input, value) => {
    await input.waitFor();
    assert.equal(await input.inputValue(), value);
  };
  const hasRoom = async () => {
    const bounds = await nav.boundingBox();
    assert.ok(bounds && bounds.y + bounds.height <= 741);
    assert.equal(await nav.evaluate(el => el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth), true);
    const call = await bar.boundingBox();
    assert.ok(call && call.y + call.height <= bounds.y + 1, 'The call controls clear the footer');
    assert.equal(await bar.getByRole('button', { name: 'Hang up' }).count(), 0);
    assert.equal(await bar.getByRole('button', { name: 'Unmute' }).isVisible(), true);
  };
  try {
    await page.request.post(origin + '/preview/reset');
    await page.goto(origin + '/preview?case=call');
    await page.getByRole('heading', { name: 'Birch Landing Community Fund', exact: true }).waitFor();
    const sponsor = new URL(page.url()).hash.split('?')[0].split('/').at(-1);
    const routes = { Update: '/update?id=' + sponsor, Messages: '/contact/' + sponsor, Details: '/contact/' + sponsor + '?details=1' };
    const go = async name => {
      await nav.getByRole('link', { name, exact: true }).tap();
      await page.waitForURL(url => url.hash === '#' + routes[name]);
      assert.equal(await nav.locator('[aria-current=page]').count(), 1);
      assert.equal((await nav.locator('[aria-current=page]').innerText()).trim(), name);
      await ({ Update: field, Messages: get('[data-region=conversation]:visible, [role=dialog]:visible').first(), Details: details })[name].waitFor();
      assert.deepEqual(calls.map(c => c.action), ['talk-start']);
      await hasRoom();
    };
    const labels = await nav.getByRole('link').allInnerTexts();
    assert.deepEqual(labels.map(t => t.trim()), ['Update', 'Messages', 'Details', 'Saved', 'Search']);
    const saved = nav.getByRole('link', { name: 'Saved', exact: true });
    assert.equal(await saved.getAttribute('href'), '#/ledger');
    const divider = await saved.locator('span[aria-hidden=true]').first().boundingBox();
    const target = await saved.boundingBox();
    assert.ok(target.width >= 44 && target.height >= 44);
    assert.equal(divider.width, 1);
    assert.equal(divider.height, 32);
    assert.ok(Math.abs(divider.x - target.x) < 1);
    assert.ok(Math.abs(divider.y + divider.height / 2 - target.y - target.height / 2) < 1);
    await open('call');
    await page.getByRole('button', { name: /^Call here/ }).tap();
    await page.getByRole('tab', { name: 'FAQ' }).tap();
    const faq = get('#call-screen-faq input[placeholder="Search FAQs..."]');
    await faq.fill('donations');
    const minimize = button('Minimize call').first();
    await minimize.tap();
    await bar.getByRole('button', { name: 'Mute', exact: true }).tap();
    assert.equal(calls[0].customer_id, sponsor);

    await open('note');
    await note.fill('Discuss spring fundraiser');
    await go('Details');
    await go('Update');
    await visibleValue(field, 'Alex');
    const change = page.waitForResponse(r => r.url().includes('/rest/v1/customer_contacts') && r.request().method() === 'PATCH');
    await field.fill('Alexandra');
    await go('Messages');
    await visibleValue(note, 'Discuss spring fundraiser');
    await go('Update');
    await visibleValue(field, 'Alexandra');
    assert.ok((await change).ok());
    await go('Details');
    await details.getByText(/Alexandra Rivera/).first().waitFor();
    await go('Messages');
    await visibleValue(note, 'Discuss spring fundraiser');
    console.log(width, 'Note, autosaved contact edit and muted call survived round trips');

    for (const [channel, editor] of [['email', get('#outgoing-body')], ['text', get('#text-words')]]) {
      await open(channel);
      if (channel === 'email') await get('#outgoing-subject').fill('Spring fundraiser');
      await editor.fill('Unsent ' + channel);
      await go('Details');
      assert.equal(await editor.isVisible(), false);
      await go('Update');
      await visibleValue(field, 'Alexandra');
      await go('Messages');
      await visibleValue(editor, 'Unsent ' + channel);
      if (channel === 'email') await visibleValue(get('#outgoing-subject'), 'Spring fundraiser');
      const email = channel === 'email';
      if (!email) await page.getByRole('dialog').getByRole('checkbox').check();
      const send = button(email ? 'Send' : 'Send text');
      assert.ok(await send.isEnabled());
      await go('Details');
      const edit = details.getByRole('button', { name: /Edit email and phone for/ });
      if (await edit.isVisible()) await edit.tap();
      const value = email ? 'other@birch.example' : '(202) 555-0121';
      // Make the save explicitly slow so the in-flight send guard is tested
      // even when WebKit needs a little longer to switch screens.
      let release;
      hold = new Promise(resolve => { release = resolve; });
      try {
        await details.getByLabel(email ? 'Email' : 'Phone', { exact: true }).fill(value);
        await go('Update');
        await visibleValue(get(email ? '#field-email' : '#field-phone'), value);
        await go('Messages');
        await page.getByText(email ? /Check the email change/ : /Check the phone change/).waitFor();
        assert.ok(await send.isDisabled(), 'Send stays disabled while the contact edit is saving');
      } finally {
        release();
      }
      await page.getByText(email ? /This email address changed/ : /This phone number changed/).waitFor();
      assert.ok(await send.isDisabled(), 'A draft cannot be sent to a changed address');
      await visibleValue(editor, 'Unsent ' + channel);
      await button('Save & close').tap();
      await visibleValue(note, 'Discuss spring fundraiser');
    }
    console.log(width, 'Drafts retained; changed email and phone blocked');

    // A failed autosave must not clear the edited name, note or call.
    await go('Update');
    rejectEdit = true;
    await field.fill('Lexi');
    await button('Save failed · Retry').waitFor();
    await go('Messages');
    await visibleValue(note, 'Discuss spring fundraiser');
    await nav.getByRole('link', { name: 'Update', exact: true }).press('Enter');
    await visibleValue(field, 'Lexi');
    rejectEdit = false;
    await button('Save failed · Retry').tap();
    await go('Details');
    await details.getByText('Lexi Rivera', { exact: true }).waitFor();
    await go('Messages');
    await visibleValue(note, 'Discuss spring fundraiser');
    await button('New email').press('Enter');
    await get('#outgoing-subject').waitFor();
    await get('#outgoing-subject').press('Escape');
    await get('#outgoing-subject').waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.activeElement?.id === 'composer-email');
    console.log(width, 'Failed autosave, retry, keyboard navigation and editor focus passed');

    await bar.getByRole('button', { name: /^Show call controls/ }).tap();
    await visibleValue(faq, 'donations');
    await button('Unmute').tap();
    const ended = page.waitForResponse(r => r.url().endsWith('/functions/v1/phone-call') && r.request().postDataJSON().action === 'talk-end');
    await button('Hang up').tap();
    assert.ok((await ended).ok());
    assert.deepEqual(calls.map(c => c.action), ['talk-start', 'talk-end']);
    assert.equal(calls[1].reason, 'hung-up');
    assert.deepEqual(sends, []);
    console.log(width, 'FAQ draft retained, call ended only on Hang up');

    await page.setViewportSize({ width: 1280, height: 840 });
    await page.goto(origin + '/preview?case=rounds');
    await page.goto(origin + '/#' + routes.Messages);
    await conversation.waitFor();
    await details.waitFor();
    assert.equal(await nav.locator('[data-side-button=details]:visible').count(), 1);
    await nav.locator('[data-side-button=details]').click();
    await page.waitForURL(url => url.hash === '#' + routes.Details);
    // Wait for React to finish switching sides. The shell holds the page
    // at the top until a user scrolls. WebKit can otherwise undo Playwright's
    // implicit scroll between the mouse down and up on the composer.
    await nav.locator('[data-side-button=details][aria-current=page]').waitFor();
    await conversation.getByText('Thank Alex for the introduction', { exact: false }).first().waitFor();
    await page.keyboard.press('PageDown');
    await conversation.getByRole('button', { name: 'New email' }).click();
    await get('#outgoing-subject').waitFor();
    await page.keyboard.press('Escape');
    await get('#outgoing-subject').waitFor({ state: 'hidden' });
    await nav.locator('[data-side-button=conversation]').click();
    await page.setViewportSize({ width, height: 740 });
    await nav.locator('[data-side-button=details] [data-follow-ups]').waitFor();
    assert.equal(await details.isVisible(), false);
    assert.deepEqual(errors, []);
    console.log(width, 'Both desktop panes visible and mobile follow-up badge present');
  } catch (e) {
    console.error('Failure at', page.url(), errors, calls.map(c => c.action), (await page.locator('body').innerText()).slice(-1300));
    throw e;
  } finally {
    await page.close();
  }
}
