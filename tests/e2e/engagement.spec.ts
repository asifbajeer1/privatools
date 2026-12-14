import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('homepage visitor counting is opt-in, deduplicates requests and can be stopped', async ({ page }) => {
  let writes = 0;
  await page.route('**/api/visitors', async (route) => {
    if (route.request().method() === 'POST') {
      writes += 1;
      expect(route.request().postDataJSON().visitorId).toMatch(/^[0-9a-f-]{36}$/);
    }
    await route.fulfill({
      json: writes
        ? { state: 'ready', total: 1, today: 1, since: '2026-11-22', canRecord: true, recorded: true }
        : { state: 'collecting', canRecord: true },
    });
  });
  await page.goto('/');
  await expect(page.getByText('Collecting the first measurements.')).toBeVisible();
  expect(writes).toBe(0);
  await page.getByRole('button', { name: 'Count my visits' }).click();
  await expect(page.getByText('Counted since')).toBeVisible();
  expect(writes).toBe(1);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Stop counting this browser' })).toBeVisible();
  expect(writes).toBe(1);
  await page.getByRole('button', { name: 'Stop counting this browser' }).click();
  await expect(page.getByRole('button', { name: 'Count my visits' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Count my visits' })).toBeVisible();
  expect(writes).toBe(1);
});

test('disabled visitor recording does not send an existing browser identifier', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('privatools-visitor-count', JSON.stringify({
      id: 'f7dcd622-c203-450e-9c41-51238f317364',
      recordedOn: '2000-01-01',
    }));
  });
  const methods: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/visitors') methods.push(request.method());
  });
  for (const path of ['/', '/privacy']) {
    const availability = page.waitForResponse((response) =>
      new URL(response.url()).pathname === '/api/visitors' && response.request().method() === 'GET', { timeout: 10_000 });
    await page.goto(path);
    expect(await (await availability).json()).toEqual({ state: 'unavailable', canRecord: false });
    await page.waitForLoadState('networkidle');
  }
  expect(methods).toEqual(['GET', 'GET']);
});

for (const category of ['Suggestion', 'Report a problem', 'Other']) {
  test(`feedback retains ${category} after failure and clears it only after acceptance`, async ({ page }) => {
    const requestIds: string[] = [];
    await page.route('**/api/feedback', async (route) => {
      const request = route.request();
      if (request.method() === 'GET') {
        await route.fulfill({ json: { available: true } });
        return;
      }
      const body = request.postDataJSON();
      expect(body.pagePath).toBe('/text/word-counter');
      expect(body.category).toBe(category);
      expect(body.message).toBe('Add a second example.');
      expect(body.email).toBe('visitor@example.test');
      requestIds.push(body.requestId);
      if (requestIds.length === 2) {
        await route.abort();
        return;
      }
      await route.fulfill(requestIds.length === 1
        ? { status: 502, json: { status: 'failed' } }
        : { json: { status: 'accepted', reference: body.requestId } });
    });

    await page.goto('/contact?page=/text/word-counter');
    const form = page.getByRole('form', { name: 'Send feedback' });
    const comment = form.getByLabel('What would you like us to improve?');
    const type = form.getByLabel('Feedback type (optional)');
    await type.selectOption(category);
    const email = form.getByLabel('Email (optional)');
    await comment.fill('Add a second example.');
    await email.fill('visitor@example.test');
    const send = form.getByRole('button', { name: 'Send feedback' });
    for (const attempt of [1, 2]) {
      await send.click();
      await expect(form.getByRole('status')).toHaveText('We couldn’t send your feedback. Please try again.');
      await expect(comment).toHaveValue('Add a second example.');
      await expect(email).toHaveValue('visitor@example.test');
      await expect(type).toHaveValue(category);
      expect(requestIds).toHaveLength(attempt);
    }
    await send.click();
    await expect(form.getByRole('status')).toHaveText(`Thank you! Your feedback has been sent. Reference ${requestIds[0]}.`);
    await expect(comment).toHaveValue('');
    await expect(email).toHaveValue('');
    await expect(type).toHaveValue('');
    expect(requestIds).toHaveLength(3);
    expect(new Set(requestIds).size).toBe(1);
  });
}

test('major homepage cards stay aligned and keyboard accessible across themes', async ({ page }) => {
  await page.route('**/api/feedback', (route) => route.fulfill({ json: { available: true } }));
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto('/');
    await expect(page.getByRole('form', { name: 'Send feedback' })).toHaveCount(1);
    for (const width of [320, 375, 390, 768, 1024, 1365, 1920, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const layout = await page.evaluate(() => {
        const directory = document.querySelector('#tools')!.getBoundingClientRect();
        const sidebar = document.querySelector('.home-sidebar')!.getBoundingClientRect();
        return {
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          borderWidths: Array.from(document.querySelectorAll('.home-content .content-card'), (card) => getComputedStyle(card).borderTopWidth),
          sidebarBelow: sidebar.top >= directory.bottom,
          sidebarBeside: sidebar.right <= directory.left || sidebar.left >= directory.right,
        };
      });
      expect(layout.overflow).toBe(0);
      expect(layout.borderWidths).toEqual(Array(10).fill('1px'));
      expect(layout.sidebarBelow).toBe(width <= 960);
      expect(layout.sidebarBeside).toBe(width > 960);
    }
    const feedbackType = page.getByLabel('Feedback type (optional)');
    await expect(feedbackType).toBeEnabled();
    await page.locator('.faq-section summary').last().focus();
    await page.keyboard.press('Tab');
    await expect(feedbackType).toBeFocused();
    await expect(feedbackType).toHaveCSS('outline-style', 'solid');
    await feedbackType.blur();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    const accessibility = await new AxeBuilder({ page }).include('.home-content')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(accessibility.violations).toEqual([]);
  }
});
