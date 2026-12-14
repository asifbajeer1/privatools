import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { categoryLandingPages, productTools } from '../../src/lib/product-tools';

const toolRoutes = productTools.map(({ title, href }) => [title, href] as const);
const htmlRoutes = [['Homepage', '/'] as const, ...toolRoutes, ...categoryLandingPages.map(({ title, href }) => [title, href] as const), ['About', '/about'] as const, ['Contact', '/contact'] as const, ['Privacy policy', '/privacy'] as const, ['Terms of use', '/terms'] as const];
const routes = [...htmlRoutes, ['robots.txt', '/robots.txt'] as const, ['sitemap.xml', '/sitemap.xml'] as const];
const canonicalOrigin = new URL(process.env.SITE_URL || 'https://preview.example.net').origin;
const previewBuild = process.env.PRIVATOOLS_PREVIEW === '1';

function expectedCanonical(route: string) {
  const pathname = route.split(/[?#]/, 1)[0] || '/';
  return new URL(pathname, canonicalOrigin).href;
}

function recordRequests(page: import('@playwright/test').Page) {
  const requests: Array<{ url: string; method: string; postData: string | null }> = [];
  page.on('request', (request) => requests.push({ url: request.url(), method: request.method(), postData: request.postData() }));
  return requests;
}

function processingRequests(requests: ReturnType<typeof recordRequests>, baseURL: string) {
  const origin = new URL(baseURL).origin;
  return requests.filter(({ url, method, postData }) => {
    const target = new URL(url);
    const isAsset = target.pathname === '/favicon.svg' || target.pathname.startsWith('/_next/static/chunks/');
    return target.origin !== origin || !isAsset || target.search !== '' || method !== 'GET' || postData !== null;
  });
}

function externalRequests(requests: Array<{ url: string; postData: string | null }>, baseURL: string) {
  const origin = new URL(baseURL).origin;
  return requests.filter(({ url: requestUrl }) => {
    if (!requestUrl.startsWith('http://') && !requestUrl.startsWith('https://')) return false;
    return new URL(requestUrl).origin !== origin;
  });
}

test('all application routes render and client navigation has no browser errors', async ({ page, baseURL }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  for (const [name, route] of htmlRoutes) {
    if (route === '/privacy' || route === '/terms') continue;
    const response = await page.goto(route);
    expect(response?.status(), `${name} should return 200`).toBe(200);
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute('href', expectedCanonical(route));
    await expect(page.locator('main h1')).toBeVisible({ timeout: 10_000 });
    const headers = response!.headers();
    expect(headers['x-robots-tag']).toBe(previewBuild ? 'noindex' : undefined);
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['permissions-policy']).toContain('camera=()');
    expect(headers['content-security-policy']).toContain("default-src 'self'");
    await expect(page.locator('main h1')).toBeVisible();
  }

  for (const [name, route] of [['Privacy policy', '/privacy'], ['Terms of use', '/terms']] as const) {
    const response = await page.goto(route);
    expect(response?.status(), `${name} should return 200`).toBe(200);
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute('href', expectedCanonical(route));
    await expect(page.locator('main h1')).toBeVisible();
  }

  for (const [name, route] of routes.slice(-2)) {
    if (previewBuild && name === 'sitemap.xml') {
      const response = await page.request.get(route);
      expect(response.status()).toBe(404);
      expect(response.headers()['cache-control']?.split(',').map((directive) => directive.trim())).toContain('no-store');
      expect(await response.text()).toBe('Sitemap unavailable on preview.');
      continue;
    }
    const response = await page.goto(route);
    expect(response?.status(), `${name} should return 200`).toBe(200);
    expect(response?.headers()['content-type']).toMatch(name === 'robots.txt' ? /text\/plain/ : /application\/xml/);
    expect(response?.headers()['x-content-type-options']).toBe('nosniff');
    if (name === 'robots.txt') {
      const robots = await response!.text();
      expect(robots).toBe(previewBuild
        ? 'User-agent: *\nAllow: /\n'
        : `User-agent: *\nAllow: /\nSitemap: ${canonicalOrigin}/sitemap.xml\n`);
    }
    if (name === 'sitemap.xml') {
      const sitemap = await response!.text();
      expect(sitemap).toContain(`<loc>${canonicalOrigin}/</loc>`);
      expect(sitemap).not.toContain('127.0.0.1');
      expect(sitemap.match(/<url>/g)).toHaveLength(productTools.length + categoryLandingPages.length + 5);
    }
  }

  await page.goto('/');
  await expect(page.getByText(/^© \d{4} PrivaTools · Created by Asif Bajeer$/)).toBeVisible();
  await expect(page.getByText('Useful tools. Less friction. More control.')).toBeVisible();
  const assets = await page.locator('link[rel="stylesheet"], link[rel="icon"], script[src]').evaluateAll((elements) =>
    elements.map((element) => element instanceof HTMLLinkElement ? element.href : (element as HTMLScriptElement).src),
  );
  expect(assets.length).toBeGreaterThan(0);
  for (const asset of assets) {
    expect(new URL(asset).origin).toBe(new URL(baseURL!).origin);
    expect((await page.request.get(asset)).status(), `${asset} should load`).toBe(200);
  }

  expect(errors).toEqual([]);
});

test('unknown routes return the normal not-found response', async ({ page }) => {
  const response = await page.goto('/route-that-does-not-exist');
  expect(response?.status()).toBe(404);
  await expect(page.locator('body')).toContainText('404');
});

test('homepage search and tool links work by keyboard', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.tool-row')).toHaveCount(productTools.length);
  await expect(page.locator('.category-panel')).toHaveCount(6);
  expect((await page.locator('.tool-row').evaluateAll((rows) => rows.map((row) => row.getAttribute('href')))).sort())
    .toEqual(productTools.map((tool) => tool.href).sort());
  await page.goto('/?category=Calculators');
  await expect(page.getByRole('group', { name: 'Filter tools by category' }).getByRole('button', { name: 'Calculators' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.tool-row')).toHaveCount(5);

  await page.goto('/');
  const search = page.getByRole('searchbox', { name: 'Search tools' });
  await search.fill('merge PDFs');
  await expect(page.locator('.tool-row')).toHaveCount(1);
  await expect(page.locator('.tool-row[href="/pdf/merge"]')).toBeVisible();
  await search.fill('clean a CSV');
  await expect(page.locator('.tool-row')).toHaveCount(1);
  await expect(page.locator('.tool-row[href="/excel/csv-cleaner"]')).toBeVisible();
  await expect(page.locator('#tools').getByRole('status')).toContainText(/tool(s)? found/);

  await search.fill('no matching utility');
  await expect(page.locator('.empty-state')).toContainText('No matching tools yet');
  await page.getByRole('button', { name: 'Clear search', exact: true }).click();
  await expect(search).toBeFocused();
  await search.fill('validate JSON');
  await expect(page.locator('.category-panel')).toContainText('Text tools');
  await expect(page.locator('.tool-row[href="/text/json-formatter"]')).toBeVisible();
  await search.fill('');
  await page.getByRole('group', { name: 'Filter tools by category' }).getByRole('button', { name: 'Calculators' }).click();
  await expect(page.locator('.tool-row')).toHaveCount(5);
  await expect(page.locator('.tool-row[href="/calculators/percentage"]')).toBeVisible();
  await expect(page.locator('.tool-row[href="/excel/csv-cleaner"]')).toHaveCount(0);
  await page.getByRole('group', { name: 'Filter tools by category' }).getByRole('button', { name: 'All tools', exact: true }).click();
  await expect(page.locator('.tool-row')).toHaveCount(productTools.length);
  await page.locator('.tool-row').first().hover();
  await expect(page.locator('.tool-row').first().locator('.tool-name')).toHaveCSS('text-decoration-line', 'underline');
  await page.locator('.tool-row[href="/text/word-counter"]').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/text\/word-counter$/);
});

test('homepage category query URLs, search ranking and history stay coherent', async ({ page }) => {
  const categories = productTools.map((tool) => tool.category).filter((value, index, all) => all.indexOf(value) === index);
  for (const category of categories) {
    await page.goto(`/?category=${encodeURIComponent(category)}`);
    await expect(page.getByRole('group', { name: 'Filter tools by category' }).getByRole('button', { name: category, exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.tool-row')).toHaveCount(productTools.filter((tool) => tool.category === category).length);
    await expect(page.locator('.category-panel')).toContainText(category);
  }

  await page.goto('/?category=PDF%20tools');
  await page.goto('/?category=Image%20tools');
  await page.goBack();
  await expect(page.getByRole('group', { name: 'Filter tools by category' }).getByRole('button', { name: 'PDF tools', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.goForward();
  await expect(page.getByRole('group', { name: 'Filter tools by category' }).getByRole('button', { name: 'Image tools', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await page.goto('/');
  const search = page.getByRole('searchbox', { name: 'Search tools' });
  await search.fill('  pDf   extract  ');
  await expect(page.locator('.tool-row')).toHaveCount(1);
  await expect(page.locator('.tool-row').first()).toHaveAttribute('href', '/pdf/extract-pages');
  await expect(page.locator('#tools').getByRole('status')).toContainText('1 tool found');
  await search.fill('   ');
  await expect(page.locator('.tool-row')).toHaveCount(productTools.length);
  await search.fill('not a real tool');
  await expect(page.locator('.empty-state')).toContainText('No matching tools yet');
  await expect(page.locator('#tools').getByRole('status')).toContainText('0 tools found');
  await page.getByRole('button', { name: 'Clear search and filters' }).click();
  await expect(search).toBeFocused();
  await expect(page.locator('.tool-row')).toHaveCount(productTools.length);
  await page.getByRole('group', { name: 'Filter tools by category' }).getByRole('button', { name: 'PDF tools', exact: true }).click();
  await page.getByRole('group', { name: 'Filter tools by category' }).getByRole('button', { name: 'Image tools', exact: true }).click();
  await page.goBack();
  await expect(page.getByRole('group', { name: 'Filter tools by category' }).getByRole('button', { name: 'PDF tools', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.goForward();
  await expect(page.getByRole('group', { name: 'Filter tools by category' }).getByRole('button', { name: 'Image tools', exact: true })).toHaveAttribute('aria-pressed', 'true');

  const browse = page.locator('.refresh-browse-link');
  await browse.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/#tools$/);
  await expect(page.locator('#tools')).toBeFocused();
  await expect(page.locator('.tool-row')).toHaveCount(productTools.length);

  await page.getByRole('group', { name: 'Filter tools by category' }).getByRole('button', { name: 'Image tools', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Filter tools by category' }).getByRole('button', { name: 'Image tools', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await search.fill('resize');
  await page.getByRole('link', { name: 'Browse all tools', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/#tools$/);
  await expect(page.locator('#tools')).toBeFocused();
  await expect(search).toHaveValue('');
  await expect(page.locator('.tool-row')).toHaveCount(productTools.length);
});

test('category landing pages list their tools and are linked from navigation', async ({ page }) => {
  await page.goto('/');
  for (const category of categoryLandingPages) {
    await page.getByRole('contentinfo').getByRole('link', { name: category.title, exact: true }).click();
    await expect(page).toHaveURL(category.href);
    const links = page.getByRole('list', { name: category.title }).getByRole('link');
    const expectedLinks = productTools.filter((tool) => tool.category === category.title).map((tool) => tool.href);
    await expect.poll(() => links.evaluateAll((elements) => elements.map((link) => link.getAttribute('href'))))
      .toEqual(expectedLinks);
  }
});

test('homepage feedback follows the FAQ and delivery is disabled', async ({ page }) => {
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  await expect(footer.getByText(/^© \d{4} PrivaTools · Created by Asif Bajeer$/)).toBeVisible();
  await expect(footer.getByText('Useful tools. Less friction. More control.', { exact: true })).toBeVisible();
  const feedback = page.getByRole('form', { name: 'Send feedback' });
  await expect(feedback).toHaveCount(1);
  await expect(footer.getByRole('form')).toHaveCount(0);
  await expect(page.locator('.faq-section + form')).toHaveAttribute('aria-labelledby', 'feedback-title');
  const feedbackType = feedback.getByLabel('Feedback type (optional)');
  await expect(feedbackType.getByRole('option')).toHaveText(['Select a type', 'Suggestion', 'Report a problem', 'Other']);
  const comment = feedback.getByLabel('What would you like us to improve?');
  await expect(comment).toHaveAttribute('required', '');
  const email = feedback.getByLabel('Email (optional)');
  await expect(feedbackType).toBeDisabled();
  await expect(comment).toBeDisabled();
  await expect(email).toBeDisabled();
  await expect(feedback.getByRole('button', { name: 'Send feedback' })).toBeDisabled();
  await expect(feedback.getByRole('status')).toHaveText('Feedback submission is currently unavailable.');
  await expect(feedback.getByText('Thank you! Your feedback has been sent.', { exact: true })).toHaveCount(0);
  await page.goto('/privacy');
  await expect(feedback).toHaveCount(0);
});

test('homepage About and FAQ sections remain directly reachable and keyboard operable', async ({ page }) => {
  await page.goto('/');
  await page.locator('footer').getByRole('link', { name: 'About', exact: true }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole('heading', { name: 'About PrivaTools' })).toBeVisible();
  await page.goto('/#about');
  await expect(page.getByRole('heading', { name: 'About PrivaTools' })).toBeVisible();

  await page.goto('/#faq-heading');
  await expect(page.getByRole('heading', { name: 'Good to know' })).toBeVisible();
  const faq = page.locator('.faq-section details').first();
  await faq.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(faq).toHaveAttribute('open', '');
});

test('responsive navigation opens, labels links, and dismisses on selection', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open navigation menu' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close navigation menu' })).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Home', exact: true })).toBeFocused();
  await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('button', { name: 'About', exact: true }).click();
  await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Privacy', exact: true }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toHaveCount(0);
});

test('skip link and visible keyboard focus work', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skipLink = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeInViewport();
  expect(await skipLink.evaluate((element) => getComputedStyle(element).outlineStyle)).toBe('solid');
  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
});

test('keyboard Tab reaches every enabled workspace control on each tool route', async ({ page }) => {
  for (const route of ['/text/word-counter', '/calculators/percentage', '/excel/csv-cleaner']) {
    await page.goto(route);
    const controls = page.locator('main :is(input, textarea, button):not([disabled]):visible');
    const expected = await controls.evaluateAll((elements) => elements.map((element) => {
      if (element instanceof HTMLButtonElement) return element.getAttribute('aria-label') ?? element.innerText.trim();
      const labeled = element as HTMLInputElement | HTMLTextAreaElement;
      return labeled.getAttribute('aria-label') ?? labeled.labels?.[0]?.innerText.trim() ?? labeled.id;
    }));
    const visited = new Set<string>();

    await page.locator('#main-content').focus();
    for (let index = 0; index < expected.length + 20; index += 1) {
      await page.keyboard.press('Tab');
      const active = await page.evaluate(() => {
        const element = document.activeElement as HTMLElement;
        let name = '';
        if (element instanceof HTMLButtonElement) name = element.getAttribute('aria-label') ?? element.innerText.trim();
        if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
          name = element.getAttribute('aria-label') ?? element.labels?.[0]?.innerText.trim() ?? element.id;
        }
        return { name, outline: getComputedStyle(element).outlineStyle };
      });
      if (active.name) {
        visited.add(active.name);
        if (expected.includes(active.name)) expect(active.outline).toBe('solid');
      }
      if (expected.every((name) => visited.has(name))) break;
    }

    expect([...visited], `${route} controls should be keyboard reachable`).toEqual(expect.arrayContaining(expected));
  }
});

test('word counter calculates and clears text locally without sending the text externally', async ({ page, baseURL }) => {
  await page.goto('/text/word-counter');
  await page.waitForLoadState('networkidle');
  const requests = recordRequests(page);
  const secretText = 'PRIVATOOLSPROTECTEDTOKEN alpha beta.\n\nGamma!';
  await page.getByLabel('Paste or type your text below:').fill(secretText);

  const stats = page.locator('main .grid').first();
  await expect(stats.locator('div').nth(0)).toContainText('4');
  await expect(stats.locator('div').nth(2)).toContainText('2');
  await expect(stats.getByText('Lines')).toBeVisible();
  await expect(stats.locator('div').filter({ hasText: /^3Lines$/ })).toBeVisible();
  expect(processingRequests(requests, baseURL!)).toEqual([]);
  expect(externalRequests(requests, baseURL!)).toEqual([]);
  expect(JSON.stringify(requests)).not.toContain('PRIVATOOLSPROTECTEDTOKEN');
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page.getByLabel('Paste or type your text below:')).toHaveValue('');
  await expect(stats.locator('div').filter({ hasText: /^0Lines$/ })).toBeVisible();
});

test('word counter handles clipboard success, denial, unsupported API, and fallback failure', async ({ page }) => {
  await page.addInitScript(() => {
    const clipboardTest = { mode: 'success', writes: [] as string[] };
    Object.assign(window, { __clipboardTest: clipboardTest });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (value: string) => {
          clipboardTest.writes.push(value);
          if (clipboardTest.mode === 'denied') throw new DOMException('Denied', 'NotAllowedError');
        },
      },
    });
    document.execCommand = () => clipboardTest.mode === 'fallback-success';
  });
  await page.goto('/text/word-counter');
  const source = page.getByLabel('Paste or type your text below:');
  const copy = page.getByRole('button', { name: 'Copy Text' });
  await expect(copy).toBeDisabled();
  await source.fill('clipboard test text');
  const state = () => page.evaluate(() => (window as unknown as Window & { __clipboardTest: { mode: string; writes: string[] } }).__clipboardTest);

  await copy.click();
  await expect(page.locator('#copy-feedback')).toContainText('Text copied');
  expect((await state()).writes).toEqual(['clipboard test text']);

  await page.evaluate(() => { (window as unknown as Window & { __clipboardTest: { mode: string } }).__clipboardTest.mode = 'denied'; });
  await copy.click();
  await expect(page.locator('main [role="alert"]')).toContainText('access was denied or failed');

  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
    (window as unknown as Window & { __clipboardTest: { mode: string } }).__clipboardTest.mode = 'fallback-success';
  });
  await copy.click();
  await expect(page.locator('#copy-feedback')).toContainText('Text copied');

  await page.evaluate(() => { (window as unknown as Window & { __clipboardTest: { mode: string } }).__clipboardTest.mode = 'fallback-failure'; });
  await copy.click();
  await expect(page.locator('main [role="alert"]')).toContainText('Clipboard is unavailable');
});

test('word counter keeps large text available and explains when background workers are unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'Worker', { configurable: true, value: class { constructor() { throw new Error('Worker unavailable'); } } });
  });
  await page.goto('/text/word-counter');
  const source = page.getByLabel('Paste or type your text below:');
  await source.fill('one two');
  await expect(page.locator('main .grid').first().locator('div').first()).toContainText('2');

  const largeText = 'word '.repeat(20_001);
  await source.fill(largeText);
  await expect(page.getByRole('status')).toContainText('try a browser that supports local Web Workers');
  await expect(source).toHaveValue(largeText);
});

test('CSV Cleaner falls back for small inputs and explains large-input worker unavailability', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'Worker', { configurable: true, value: class { constructor() { throw new Error('Worker unavailable'); } } });
  });
  await page.goto('/excel/csv-cleaner');
  const source = page.getByLabel(/paste CSV content/i);
  await source.fill('name,value\nAda,1');
  await page.getByRole('button', { name: 'Clean Data' }).click();
  await expect(page.getByLabel(/Cleaned CSV Result/)).toHaveValue('"name","value"\n"Ada","1"');

  const largeCsv = `value\n${'x'.repeat(250_001)}`;
  await source.fill(largeCsv);
  await page.getByRole('button', { name: 'Clean Data' }).click();
  await expect(page.locator('main [role="alert"]')).toContainText('Background processing is not ready or available');
  await expect(source).toHaveValue(largeCsv);
});

test('CSV cleaning and download are local and protect formula-like cells', async ({ page, baseURL }, testInfo) => {
  await page.addInitScript(() => {
    const created: string[] = [];
    const revoked: string[] = [];
    const create = URL.createObjectURL.bind(URL);
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (object) => {
      const url = create(object);
      created.push(url);
      return url;
    };
    URL.revokeObjectURL = (url) => {
      revoked.push(url);
      revoke(url);
    };
    Object.assign(window, { __csvObjectUrls: { created, revoked } });
  });
  await page.goto('/excel/csv-cleaner');
  await page.waitForLoadState('networkidle');
  const requests = recordRequests(page);
  const secretCsv = 'name,value\nPRIVATOOLSPROTECTEDTOKEN,=1+1\nPRIVATOOLSPROTECTEDTOKEN,=1+1';
  await page.getByLabel(/paste CSV content/i).fill(secretCsv);
  await page.getByRole('button', { name: 'Clean Data' }).click();

  await expect(page.getByLabel(/Cleaned CSV Result/)).toHaveValue('"name","value"\n"PRIVATOOLSPROTECTEDTOKEN","\'=1+1"');
  await expect(page.getByText('Removed:').locator('..')).toContainText('1');
  expect(processingRequests(requests, baseURL!)).toEqual([]);
  expect(externalRequests(requests, baseURL!)).toEqual([]);
  expect(JSON.stringify(requests)).not.toContain('PRIVATOOLSPROTECTEDTOKEN');

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download CSV' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('cleaned_data.csv');
  const body = await download.createReadStream();
  let output = '';
  for await (const chunk of body!) output += chunk.toString();
  expect(output).toContain("\"'=1+1\"");
  expect(processingRequests(requests, baseURL!)).toEqual([]);
  expect(externalRequests(requests, baseURL!)).toEqual([]);
  await expect.poll(() => page.evaluate(() => {
    const tracked = (window as unknown as Window & { __csvObjectUrls: { created: string[]; revoked: string[] } }).__csvObjectUrls;
    return tracked.created.length === 1 && tracked.revoked.length === 1 && tracked.created[0] === tracked.revoked[0];
  }), { timeout: 3000 }).toBe(true);

  const originalValuesToggle = page.getByLabel('Advanced: export original formula-like values');
  await originalValuesToggle.check();
  await expect(page.locator('.tool-interface [role="alert"]')).toContainText('will not be protected');
  await page.locator('.tool-interface [role="alert"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath('csv-original-values-warning.png') });
  await expect(page.getByRole('button', { name: 'Download CSV (original values — advanced)' })).toBeDisabled();
  await page.getByRole('button', { name: 'Clean Data' }).click();
  await expect(page.getByLabel(/Cleaned CSV Result/)).toHaveValue('"name","value"\n"PRIVATOOLSPROTECTEDTOKEN","=1+1"');
  const originalDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download CSV (original values — advanced)' }).click();
  const originalDownload = await originalDownloadPromise;
  const originalStream = await originalDownload.createReadStream();
  let originalOutput = '';
  for await (const chunk of originalStream!) originalOutput += chunk.toString();
  expect(originalOutput).toContain('"=1+1"');
  expect(processingRequests(requests, baseURL!)).toEqual([]);
  expect(externalRequests(requests, baseURL!)).toEqual([]);
});

test('large text and CSV inputs complete locally and CSV validation reports errors', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/text/word-counter');
  const supportsCdpThrottling = page.context().browser()?.browserType().name() === 'chromium';
  const largeText = 'word '.repeat(20_000);
  const wordStarted = Date.now();
  await page.getByLabel('Paste or type your text below:').fill(largeText);
  await expect(page.locator('main .grid').first().locator('div').first()).toContainText('20000');
  const wordElapsedMs = Date.now() - wordStarted;
  const wordHeapBytes = await page.evaluate(() => (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null);
  console.log(`Word Counter main-thread heap after 100,000 characters: ${wordHeapBytes === null ? 'unavailable' : `${Math.round(wordHeapBytes / 1024)} KiB`}`);

  await page.setViewportSize({ width: 375, height: 812 });
  const wordCdp = supportsCdpThrottling ? await page.context().newCDPSession(page) : null;
  if (wordCdp) await wordCdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const mobileText = 'word '.repeat(100_000);
  const mobileWordStarted = Date.now();
  await page.getByLabel('Paste or type your text below:').fill(mobileText);
  await expect(page.locator('main .grid').first().locator('div').first()).toContainText('100000', { timeout: 30_000 });
  console.log(`Word Counter 500,000 chars at 375px / ${supportsCdpThrottling ? '4x CPU throttle' : 'default CPU'}: ${Date.now() - mobileWordStarted} ms in ${page.context().browser()?.browserType().name()}`);
  await wordCdp?.detach();

  await page.goto('/excel/csv-cleaner');
  const csvInput = page.getByLabel(/paste CSV content/i);
  await csvInput.fill('"unfinished');
  await page.getByRole('button', { name: 'Clean Data' }).click();
  await expect(page.locator('main [role="alert"]')).toContainText('ends inside a quoted field');

  const largeCsv = `value\n${'x'.repeat(250_000)}`;
  const csvStarted = Date.now();
  await csvInput.fill(largeCsv);
  await page.getByRole('button', { name: 'Clean Data' }).click();
  await expect(page.getByLabel(/Cleaned CSV Result/)).toHaveValue(/x{250000}/);
  const csvElapsedMs = Date.now() - csvStarted;
  console.log(`Large-input browser timings (${page.context().browser()?.browserType().name()}, local production build): text 100,000 chars = ${wordElapsedMs} ms; CSV 250,006 chars = ${csvElapsedMs} ms`);

  const maxCsv = `value\n${'x'.repeat(2_499_994)}`;
  await page.setViewportSize({ width: 375, height: 812 });
  const cdp = supportsCdpThrottling ? await page.context().newCDPSession(page) : null;
  if (cdp) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.evaluate(() => {
    const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
    const probe = { baseline: memory?.usedJSHeapSize ?? null, peak: memory?.usedJSHeapSize ?? null, timer: 0 };
    probe.timer = window.setInterval(() => {
      const current = memory?.usedJSHeapSize;
      if (current !== undefined && (probe.peak === null || current > probe.peak)) probe.peak = current;
    }, 10);
    Object.assign(window, { __heapProbe: probe });
  });
  const maxStarted = Date.now();
  await csvInput.fill(maxCsv);
  await expect(csvInput).toHaveValue(/x{2499994}$/);
  await page.getByRole('button', { name: 'Clean Data' }).click();
  await expect(page.getByRole('status')).toContainText('Cleaning CSV locally');
  await expect.poll(() => page.getByLabel(/Cleaned CSV Result/).evaluate((element) => (element as HTMLTextAreaElement).value.length), { timeout: 60_000 }).toBe(2_500_004);
  const maxElapsedMs = Date.now() - maxStarted;
  const heapPeakDelta = await page.evaluate(() => {
    const probe = (window as unknown as Window & { __heapProbe: { baseline: number | null; peak: number | null; timer: number } }).__heapProbe;
    window.clearInterval(probe.timer);
    return probe.baseline !== null && probe.peak !== null ? probe.peak - probe.baseline : null;
  });
  const heapDelta = heapPeakDelta === null ? 'main-thread heap metric unavailable' : `${Math.round(heapPeakDelta / 1024)} KiB sampled main-thread heap peak delta (worker heap excluded)`;
  console.log(`Maximum accepted CSV: 2,500,000 chars processed in ${maxElapsedMs} ms at 375px / ${supportsCdpThrottling ? '4x CPU throttle' : 'default CPU'} in ${page.context().browser()?.browserType().name()}; ${heapDelta}`);
  await cdp?.detach();

  const tooLargeCsv = 'x'.repeat(2_500_001);
  await csvInput.fill(tooLargeCsv);
  await expect(page.locator('main [role="alert"]')).toContainText('limited to 2.5 million characters');
  await expect.poll(() => csvInput.evaluate((element) => (element as HTMLTextAreaElement).value.length)).toBe(2_500_000);
});

test('percentage calculator supports all calculations and clear-all', async ({ page }) => {
  await page.goto('/calculators/percentage');
  const results = page.locator('.calculation-list output');
  await expect(results).toHaveText(['—', '—', '—']);
  for (const label of await page.locator('.calculation-list label').all()) {
    await expect(label).toBeVisible();
  }
  await page.getByLabel('Percentage to calculate').fill('15');
  await page.getByLabel('Total value for percentage calculation').fill('200');
  await page.getByLabel('Part value').fill('25');
  await page.getByLabel('Total value for percentage proportion').fill('100');
  await page.getByLabel('Original value').fill('50');
  await page.getByLabel('Final value').fill('75');

  await expect(results.nth(0)).toHaveText('30');
  await expect(results.nth(1)).toHaveText('25%');
  await expect(results.nth(2)).toHaveText('+50.00%');
  await page.getByLabel('Original value').fill('0');
  await expect(results.nth(2)).toHaveText('Undefined: original value is zero.');
  await page.getByRole('button', { name: 'Clear all values' }).click();
  await expect(page.getByLabel('Percentage to calculate')).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Clear all values' })).toBeDisabled();
  await expect(results).toHaveText(['—', '—', '—']);
});

test('CSV file import, converters, duplicate removal and formatting work locally', async ({ page }) => {
  await page.goto('/excel/csv-cleaner');
  await page.locator('#csv-file').setInputFiles({ name: 'sample.csv', mimeType: 'text/csv', buffer: Buffer.from('name,value\nAda,1\n') });
  await expect(page.getByLabel(/paste CSV content/i)).toHaveValue('name,value\nAda,1\n');
  await page.getByRole('button', { name: 'Clean Data' }).click();
  await expect(page.getByLabel(/Cleaned CSV Result/)).toContainText('Ada');
  await page.getByRole('checkbox', { name: 'Remove Duplicate Rows' }).uncheck();
  await expect(page.getByLabel(/Cleaned CSV Result/)).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Download CSV' })).toBeDisabled();
  await page.getByRole('button', { name: 'Clean Data' }).click();
  await expect(page.getByLabel(/Cleaned CSV Result/)).toContainText('Ada');

  await page.goto('/excel/csv-to-json');
  await page.getByLabel('Input data').fill('name;value\nAda;1');
  await page.getByLabel('Input delimiter').selectOption(';');
  await page.getByRole('button', { name: 'CSV to JSON' }).click();
  await expect(page.getByLabel('Output')).toContainText('"name": "Ada"');

  await page.goto('/excel/json-to-csv');
  await page.getByLabel('Input data').fill('[{"name":"=1+1"}]');
  await page.getByRole('button', { name: 'JSON to CSV' }).click();
  await expect(page.getByLabel('Output')).toContainText("'=1+1");

  await page.goto('/excel/duplicate-rows');
  await page.getByLabel('Input data').fill('id\n1\n1');
  await page.getByRole('button', { name: 'Duplicate Row Remover' }).click();
  await expect(page.getByText('Removed 1 duplicate row.', { exact: true })).toBeVisible();

  await page.goto('/excel/formatter');
  await page.getByLabel('Input data').fill('a;b\n"x;y";z');
  await page.getByLabel('Input delimiter').selectOption('semicolon');
  await page.getByLabel('Output delimiter').selectOption('tab');
  await page.getByRole('button', { name: 'CSV Formatter' }).click();
  await expect(page.locator('#data-output')).toContainText('x;y');
});

test('CSV to JSON downloads literal tab input and bounds oversized output', async ({ page }) => {
  await page.goto('/excel/csv-to-json');
  await page.getByLabel('Input delimiter').selectOption({ label: 'Tab' });
  await page.getByLabel('Input data').fill('name\tvalue\nAda\t1');
  await page.getByRole('button', { name: 'CSV to JSON' }).click();
  const downloadLink = page.getByRole('button', { name: 'Download converted.json' });
  const [download] = await Promise.all([page.waitForEvent('download'), downloadLink.click()]);
  expect(JSON.parse(await readFile(await download.path(), 'utf8'))).toEqual([{ name: 'Ada', value: '1' }]);

  await page.getByLabel('Input data').fill(`${'k'.repeat(100_000)}\n${'x\n'.repeat(100)}`);
  await page.getByRole('button', { name: 'CSV to JSON' }).click();
  await expect(page.getByRole('region', { name: 'CSV to JSON interface' }).getByRole('alert')).toHaveText(/output would be too large/);
  await expect(downloadLink).toHaveCount(0);
});

test('CSV Cleaner rejects late worker results after a file change and recovers after failure', async ({ page }) => {
  await page.addInitScript(() => {
    type CsvJob = { id: number; onmessage: ((event: MessageEvent) => void) | null };
    const jobs: CsvJob[] = [];
    class ControlledWorker {
      onmessage: ((event: MessageEvent) => void) | null = null;
      onerror: ((event: ErrorEvent) => void) | null = null;
      id = 0;
      postMessage(message: { id: number }) {
        this.id = message.id;
        jobs.push(this);
      }
      terminate() {}
    }
    Object.defineProperty(window, 'Worker', { configurable: true, value: ControlledWorker });
    Object.defineProperty(window, '__csvWorkerHarness', {
      value: {
        jobs,
        deliver(index: number, csv: string, error?: string) {
          const job = jobs[index] as ControlledWorker;
          job.onmessage?.({ data: { id: job.id, result: error ? undefined : { csv, stats: { original: 2, cleaned: 1, removed: 1 } }, error } } as MessageEvent);
        },
      },
    });
  });

  await page.goto('/excel/csv-cleaner');
  const input = page.getByLabel(/paste CSV content/i);
  await input.fill('id,value\nA,1');
  await page.getByRole('button', { name: 'Clean Data' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __csvWorkerHarness: { jobs: unknown[] } }).__csvWorkerHarness.jobs.length)).toBe(1);

  await page.locator('#csv-file').setInputFiles({ name: 'new.csv', mimeType: 'text/csv', buffer: Buffer.from('id,value\nB,2') });
  await expect(input).toHaveValue('id,value\nB,2');
  await expect(page.getByLabel(/Cleaned CSV Result/)).toHaveValue('');
  await page.getByRole('button', { name: 'Clean Data' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __csvWorkerHarness: { jobs: unknown[] } }).__csvWorkerHarness.jobs.length)).toBe(2);
  await page.evaluate(() => (window as unknown as { __csvWorkerHarness: { deliver: (index: number, csv: string) => void } }).__csvWorkerHarness.deliver(1, '"id","value"\n"B","2"'));
  await expect(page.getByLabel(/Cleaned CSV Result/)).toHaveValue('"id","value"\n"B","2"');
  await page.evaluate(() => (window as unknown as { __csvWorkerHarness: { deliver: (index: number, csv: string) => void } }).__csvWorkerHarness.deliver(0, '"id","value"\n"A","1"'));
  await expect(page.getByLabel(/Cleaned CSV Result/)).toHaveValue('"id","value"\n"B","2"');
  await expect(page.getByText('Original Rows:').locator('..')).toContainText('2');

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download CSV' }).click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  let downloaded = '';
  for await (const chunk of stream!) downloaded += chunk.toString();
  expect(downloaded).toContain('"B","2"');
  expect(downloaded).not.toContain('"A","1"');

  await page.getByRole('checkbox', { name: 'Remove Duplicate Rows' }).uncheck();
  await expect(page.getByLabel(/Cleaned CSV Result/)).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Download CSV' })).toBeDisabled();
  await page.getByRole('button', { name: 'Clean Data' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __csvWorkerHarness: { jobs: unknown[] } }).__csvWorkerHarness.jobs.length)).toBe(3);
  await page.evaluate(() => (window as unknown as { __csvWorkerHarness: { deliver: (index: number, csv: string, error?: string) => void } }).__csvWorkerHarness.deliver(2, '', 'Controlled worker failure'));
  await expect(page.getByText('Controlled worker failure', { exact: true })).toBeVisible();
  await expect(input).toHaveValue('id,value\nB,2');
  await input.fill('id,value\nC,3');
  await page.getByRole('button', { name: 'Clean Data' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __csvWorkerHarness: { jobs: unknown[] } }).__csvWorkerHarness.jobs.length)).toBe(4);
  await page.evaluate(() => (window as unknown as { __csvWorkerHarness: { deliver: (index: number, csv: string) => void } }).__csvWorkerHarness.deliver(3, '"id","value"\n"C","3"'));
  await expect(page.getByLabel(/Cleaned CSV Result/)).toHaveValue('"id","value"\n"C","3"');
  await page.getByRole('button', { name: 'Clean Data' }).click();
  await page.getByRole('button', { name: 'Cancel cleaning' }).click();
  await page.evaluate(() => (window as unknown as { __csvWorkerHarness: { deliver: (index: number, csv: string) => void } }).__csvWorkerHarness.deliver(4, 'Cancelled result'));
  await expect(page.getByLabel(/Cleaned CSV Result/)).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Download CSV' })).toBeDisabled();
  await expect(input).toHaveValue('id,value\nC,3');
});

test('CSV Cleaner keeps newer pasted or selected input when an older file read completes late', async ({ page }) => {
  await page.addInitScript(() => {
    const nativeArrayBuffer = Blob.prototype.arrayBuffer;
    const pending: Array<{ file: Blob; resolve: (buffer: ArrayBuffer) => void; reject: (reason?: unknown) => void }> = [];
    Blob.prototype.arrayBuffer = function () {
      if (!(this instanceof File)) return nativeArrayBuffer.call(this);
      return new Promise((resolve, reject) => pending.push({ file: this, resolve, reject }));
    };
    Object.defineProperty(window, '__csvReadHarness', {
      value: {
        pending,
        async release(index: number) {
          const item = pending[index];
          item?.resolve(await nativeArrayBuffer.call(item.file));
        },
        reject(index: number) {
          pending[index]?.reject(new Error('Controlled file read failure'));
        },
      },
    });
  });
  await page.goto('/excel/csv-cleaner');
  const fileInput = page.locator('#csv-file');
  const textInput = page.getByLabel(/paste CSV content/i);

  await fileInput.setInputFiles({ name: 'older.csv', mimeType: 'text/csv', buffer: Buffer.from('id,value\nOLDER,1') });
  await expect.poll(() => page.evaluate(() => (window as unknown as { __csvReadHarness: { pending: unknown[] } }).__csvReadHarness.pending.length)).toBe(1);
  await textInput.fill('id,value\nPASTED,2');
  await page.evaluate(() => (window as unknown as { __csvReadHarness: { release: (index: number) => Promise<void> } }).__csvReadHarness.release(0));
  await expect(textInput).toHaveValue('id,value\nPASTED,2');

  const clean = page.getByRole('button', { name: 'Clean Data' });
  const download = page.getByRole('button', { name: 'Download CSV' });
  await clean.click();
  await expect(download).toBeEnabled();

  await fileInput.setInputFiles({ name: 'earlier.csv', mimeType: 'text/csv', buffer: Buffer.from('id,value\nEARLIER,3') });
  await expect.poll(() => page.evaluate(() => (window as unknown as { __csvReadHarness: { pending: unknown[] } }).__csvReadHarness.pending.length)).toBe(2);
  await expect(textInput).toHaveValue('id,value\nPASTED,2');
  await expect(clean).toBeDisabled();
  await expect(download).toBeDisabled();
  await fileInput.setInputFiles({ name: 'newer.csv', mimeType: 'text/csv', buffer: Buffer.from('id,value\nNEWER,4') });
  await expect.poll(() => page.evaluate(() => (window as unknown as { __csvReadHarness: { pending: unknown[] } }).__csvReadHarness.pending.length)).toBe(3);
  await page.evaluate(() => (window as unknown as { __csvReadHarness: { release: (index: number) => Promise<void> } }).__csvReadHarness.release(2));
  await expect(textInput).toHaveValue('id,value\nNEWER,4');
  await expect(download).toBeDisabled();
  await expect(clean).toBeEnabled();
  await clean.click();
  await expect(page.getByLabel(/Cleaned CSV Result/)).toHaveValue(/NEWER/);
  await expect(download).toBeEnabled();
  await expect.poll(() => fileInput.evaluate((element) => (element as HTMLInputElement).files?.[0]?.name)).toBe('newer.csv');
  await page.evaluate(() => (window as unknown as { __csvReadHarness: { reject: (index: number) => void } }).__csvReadHarness.reject(1));
  await expect(textInput).toHaveValue('id,value\nNEWER,4');
  await expect.poll(() => fileInput.evaluate((element) => (element as HTMLInputElement).files?.[0]?.name)).toBe('newer.csv');
});

test('image compressor invalidates stale exports after format or quality changes', async ({ page }) => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/xAAAAAASUVORK5CYII=', 'base64');
  await page.goto('/image/compress');
  await page.locator('#image-file-compress').setInputFiles({ name: 'pilot.png', mimeType: 'image/png', buffer: png });
  await page.getByRole('button', { name: 'Compress image' }).click();
  await expect(page.getByRole('link', { name: /Download pilot-compress/ })).toBeVisible({ timeout: 10000 });
  await expect(page.getByText('Original size', { exact: true })).toBeVisible();
  await expect(page.getByText('Output size', { exact: true })).toBeVisible();

  await page.getByLabel('Output format').selectOption('image/jpeg');
  await expect(page.getByRole('link', { name: /Download pilot-compress/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Compress image' }).click();
  await expect(page.getByRole('link', { name: /Download pilot-compress.jpg/ })).toBeVisible({ timeout: 10000 });
  await page.getByLabel(/Output quality/).fill('50');
  await expect(page.getByRole('link', { name: /Download pilot-compress.jpg/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Compress image' }).click();
  await expect(page.getByRole('link', { name: /Download pilot-compress.jpg/ })).toBeVisible({ timeout: 10000 });
});

test('Image Compressor ignores late canvas results after settings, clear, or navigation', async ({ page }) => {
  await page.addInitScript(() => {
    const nativeToBlob = HTMLCanvasElement.prototype.toBlob;
    const nativeCreateObjectURL = URL.createObjectURL.bind(URL);
    const outputUrls: string[] = [];
    URL.createObjectURL = (blob) => {
      const url = nativeCreateObjectURL(blob);
      if (blob instanceof Blob && !(blob instanceof File)) outputUrls.push(url);
      return url;
    };
    const pending: Array<{ callback: BlobCallback; blob: Blob | null }> = [];
    HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
      nativeToBlob.call(this, (blob) => pending.push({ callback, blob }), type, quality);
    };
    Object.defineProperty(window, '__imageBlobHarness', {
      value: {
        pending,
        outputUrls,
        release(index: number) {
          const item = pending[index];
          item?.callback(item.blob);
        },
      },
    });
  });
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/xAAAAAASUVORK5CYII=', 'base64');
  await page.goto('/image/compress');
  await page.locator('#image-file-compress').setInputFiles({ name: 'first.png', mimeType: 'image/png', buffer: png });
  await page.getByRole('button', { name: 'Compress image' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __imageBlobHarness: { pending: unknown[] } }).__imageBlobHarness.pending.length)).toBe(1);

  await page.getByLabel('Output format').selectOption('image/jpeg');
  await page.getByRole('button', { name: 'Compress image' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __imageBlobHarness: { pending: unknown[] } }).__imageBlobHarness.pending.length)).toBe(2);
  await page.evaluate(() => (window as unknown as { __imageBlobHarness: { release: (index: number) => void } }).__imageBlobHarness.release(1));
  const currentDownload = page.getByRole('link', { name: /Download first-compress\.jpg/ });
  await expect(currentDownload).toBeVisible();
  const outputSize = page.locator('.image-workbench dl div').filter({ hasText: 'Output size' }).locator('dd');
  const sizeBeforeLateResponse = await outputSize.innerText();
  await page.evaluate(() => (window as unknown as { __imageBlobHarness: { release: (index: number) => void } }).__imageBlobHarness.release(0));
  await expect(page.getByRole('link', { name: /Download first-compress\.jpg/ })).toBeVisible();
  await expect(outputSize).toHaveText(sizeBeforeLateResponse);

  const downloadPromise = page.waitForEvent('download');
  await currentDownload.click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('first-compress.jpg');
  const stream = await download.createReadStream();
  const bytes: Buffer[] = [];
  for await (const chunk of stream!) bytes.push(Buffer.from(chunk));
  expect(Buffer.concat(bytes).subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]));

  await page.getByLabel(/Output quality/).fill('50');
  await page.getByRole('button', { name: 'Compress image' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __imageBlobHarness: { pending: unknown[] } }).__imageBlobHarness.pending.length)).toBe(3);
  await page.getByRole('button', { name: 'Clear' }).click();
  await page.evaluate(() => (window as unknown as { __imageBlobHarness: { release: (index: number) => void } }).__imageBlobHarness.release(2));
  await expect(page.getByRole('link', { name: /Download/ })).toHaveCount(0);
  await expect(page.getByText('first.png')).toHaveCount(0);

  await page.locator('#image-file-compress').setInputFiles({ name: 'first.png', mimeType: 'image/png', buffer: png });
  await page.getByRole('button', { name: 'Compress image' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __imageBlobHarness: { pending: unknown[] } }).__imageBlobHarness.pending.length)).toBe(4);
  await page.locator('.refresh-browse-link').click();
  await expect(page.getByRole('searchbox', { name: 'Search tools' })).toBeVisible();
  const createdUrls = await page.evaluate(async () => {
    const harness = (window as unknown as { __imageBlobHarness: { release(index: number): void; outputUrls: string[] } }).__imageBlobHarness;
    harness.release(3);
    await new Promise((resolve) => setTimeout(resolve, 0));
    return harness.outputUrls.length;
  });
  expect(createdUrls).toBe(1);
});

test('age calculator defaults to the browser’s calendar date', async ({ browser }) => {
  const context = await browser.newContext({ timezoneId: 'America/Los_Angeles' });
  try {
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date('2026-11-28T02:00:00Z'));
    await page.goto('/calculators/age');
    await expect(page.getByLabel('Age on')).toHaveValue('2026-11-27');
  } finally {
    await context.close();
  }
});

test('new calculator tools produce expected results and validate input', async ({ page }) => {
  await page.goto('/calculators/discount');
  const discountResults = page.locator('.discount-results');
  await expect(discountResults.locator('dt')).toHaveText(['Price after discount', 'You save']);
  await expect(discountResults.locator('dd')).toHaveText(['—', '—']);
  await page.getByLabel('Original price').fill('80');
  await page.getByLabel('Discount percentage').fill('125');
  await expect(page.locator('.tool-interface').getByRole('alert')).toBeVisible();
  await expect(discountResults.locator('dd')).toHaveText(['—', '—']);
  await page.getByLabel('Discount percentage').fill('25');
  await expect(discountResults.locator('dd')).toHaveText(['60.00', '20.00']);

  await page.goto('/calculators/age');
  await page.getByLabel('Date of birth').fill('2000-01-31');
  await page.getByLabel('Age on').fill('2024-03-01');
  await expect(page.locator('[aria-live="polite"]')).toContainText('24 years, 1 month and 1 day');

  await page.goto('/calculators/bmi');
  await page.getByLabel('Weight (kg)').fill('68');
  await page.getByLabel('Height (cm)').fill('170');
  await expect(page.locator('[aria-live="polite"]')).toContainText('23.5');

  await page.goto('/calculators/unit-converter');
  await page.getByLabel('Value').fill('1');
  await page.getByLabel('Starting unit').selectOption('miles');
  await page.getByLabel('Result unit').selectOption('feet');
  await expect(page.locator('[aria-live="polite"]')).toContainText('5,280');
});

test('text and developer utility workflows transform valid input', async ({ page, baseURL }) => {
  await page.goto('/text/case-converter');
  await page.waitForLoadState('networkidle');
  const caseRequests = recordRequests(page);
  await page.getByLabel('Text to convert').fill('hello world');
  await page.getByRole('radio', { name: 'UPPERCASE' }).check();
  await expect(page.getByLabel('Result')).toHaveValue('HELLO WORLD');
  expect(externalRequests(caseRequests, baseURL!)).toEqual([]);

  await page.goto('/text/text-cleaner');
  await page.getByLabel('Text to clean').fill(' a  b \n\n a  b ');
  await page.getByLabel('Remove blank lines').check();
  await page.getByLabel('Keep only the first exact copy of each line').check();
  await expect(page.getByLabel('Cleaned result')).toHaveValue('a  b');

  await page.goto('/text/compare');
  await page.getByLabel('Original text').fill('old');
  await page.getByLabel('Revised text').fill('new');
  await expect(page.getByLabel('Line comparison result')).toContainText('removed: old');
  await expect(page.getByLabel('Line comparison result')).toContainText('added: new');

  await page.goto('/text/json-formatter');
  await page.getByLabel('JSON input').fill('{"a":1}');
  await page.getByRole('button', { name: 'Format and validate' }).click();
  await expect(page.getByLabel('Formatted output')).toHaveValue(`{
  "a": 1
}`);

  await page.goto('/text/lorem-ipsum');
  await page.getByRole('button', { name: 'Generate placeholder text' }).click();
  await expect(page.getByLabel('Generated text')).not.toBeEmpty();

  await page.goto('/developer/url-encoder');
  await page.getByLabel('Input').fill('café + tea');
  await page.getByRole('button', { name: 'Encode component' }).click();
  await expect(page.getByLabel('Result')).toHaveValue('caf%C3%A9%20%2B%20tea');

  await page.goto('/developer/base64');
  await page.getByLabel('Input').fill('hello');
  await page.getByRole('button', { name: 'Encode UTF-8' }).click();
  await expect(page.getByLabel('Result')).toHaveValue('aGVsbG8=');

  await page.goto('/developer/uuid');
  await page.getByRole('button', { name: 'Generate UUIDs' }).click();
  await expect(page.getByLabel('Generated values')).toHaveValue(/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/);
});

test('image tools accept a valid local raster and provide a downloadable result', async ({ page, baseURL }) => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a9sAAAAASUVORK5CYII=', 'base64');
  for (const route of ['/image/compress', '/image/resize', '/image/convert', '/image/crop']) {
    await page.goto(route);
    await page.waitForLoadState('networkidle');
    const requests = recordRequests(page);
    await page.locator('input[type="file"]').setInputFiles({ name: 'tiny.png', mimeType: 'image/png', buffer: png });
    await page.getByLabel('Output format').selectOption('image/png');
    const action = route.endsWith('/compress') ? 'Compress image' : route.endsWith('/resize') ? 'Resize image' : route.endsWith('/crop') ? 'Crop image' : 'Convert image';
    await page.getByRole('button', { name: action }).click();
    const link = page.getByRole('link', { name: /Download/ });
    const [download] = await Promise.all([page.waitForEvent('download'), link.click({ timeout: 10_000 })]);
    expect(download.suggestedFilename()).toMatch(/\.png$/);
    const bytes = await readFile(await download.path());
    expect(bytes.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1, 1]);
    expect(externalRequests(requests, baseURL!)).toEqual([]);
  }
});

test('all application routes have no horizontal overflow at required viewport widths', async ({ page }) => {
  test.setTimeout(180_000);
  const viewports = [[320, 640], [375, 812], [390, 844], [768, 1024], [1024, 768], [1365, 768], [1440, 900], [1920, 1080]] as const;
  for (const [, route] of htmlRoutes) {
    await page.setViewportSize({ width: viewports[0][0], height: viewports[0][1] });
    await page.goto(route);
    for (const [width, height] of viewports) {
      await page.setViewportSize({ width, height });
      const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        content: document.documentElement.scrollWidth,
      }));
      expect(dimensions.content, `${route} should fit at ${width}x${height}`).toBeLessThanOrEqual(dimensions.viewport);
    }
  }
});

test('capture final visual QA evidence for every tool and key interaction states', async ({ page }, testInfo) => {
  test.setTimeout(240_000);
  const evidence = testInfo.outputPath('qa-evidence');
  for (const [name, route] of htmlRoutes) {
    for (const [label, width, height] of [['mobile', 375, 812], ['desktop', 1440, 900]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(route);
      await page.screenshot({ path: `${evidence}/${name.toLowerCase().replaceAll(' ', '-')}-${label}.png`, fullPage: true });
    }
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByRole('searchbox', { name: 'Search tools' }).fill('no matching utility');
  await page.screenshot({ path: `${evidence}/homepage-search-empty.png`, fullPage: true });

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open navigation menu' }).click();
  await page.screenshot({ path: `${evidence}/mobile-navigation-open.png`, fullPage: true });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/calculators/percentage');
  await page.getByLabel('Percentage to calculate').fill('15');
  await page.getByLabel('Total value for percentage calculation').fill('200');
  await page.screenshot({ path: `${evidence}/percentage-result.png`, fullPage: true });

  await page.goto('/excel/csv-cleaner');
  await page.getByLabel(/paste CSV content/i).fill('name,value\nAda,=1+1');
  await page.getByRole('button', { name: 'Clean Data' }).click();
  await expect(page.getByLabel(/Cleaned CSV Result/)).toHaveValue('"name","value"\n"Ada","\'=1+1"');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${evidence}/csv-cleaned-result.png`, fullPage: true });
});

test('all HTML routes meet automated WCAG 2.2 AA checks', async ({ page }) => {
  test.setTimeout(240_000);
  for (const [name, route] of htmlRoutes) {
    await page.goto(route);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'])
      .analyze();
    expect(results.violations, `${name}: ${JSON.stringify(results.violations.map(({ id, impact, nodes }) => ({ id, impact, count: nodes.length })))}`).toEqual([]);
  }
});
