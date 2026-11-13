import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { productTools } from '../../src/lib/product-tools';

const toolRoutes = productTools.map(({ title, href }) => [title, href] as const);
const htmlRoutes = [['Homepage', '/'] as const, ...toolRoutes, ['Privacy policy', '/privacy'] as const, ['Terms of use', '/terms'] as const];
const routes = [...htmlRoutes, ['robots.txt', '/robots.txt'] as const, ['sitemap.xml', '/sitemap.xml'] as const];

function recordRequests(page: import('@playwright/test').Page) {
  const requests: Array<{ url: string; postData: string | null }> = [];
  page.on('request', (request) => requests.push({ url: request.url(), postData: request.postData() }));
  return requests;
}

function externalRequests(requests: Array<{ url: string; postData: string | null }>, baseURL: string) {
  const origin = new URL(baseURL).origin;
  return requests.filter(({ url: requestUrl }) => {
    if (!requestUrl.startsWith('http://') && !requestUrl.startsWith('https://')) return false;
    return new URL(requestUrl).origin !== origin;
  });
}

test('all application routes render and client navigation has no browser errors', async ({ page, baseURL }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  for (const [name, route] of htmlRoutes) {
    if (route === '/privacy' || route === '/terms') continue;
    const response = await page.goto(route);
    expect(response?.status(), `${name} should return 200`).toBe(200);
    const headers = response!.headers();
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
    await expect(page.locator('main h1')).toBeVisible();
  }

  for (const [name, route] of routes.slice(-2)) {
    const response = await page.goto(route);
    expect(response?.status(), `${name} should return 200`).toBe(200);
    expect(response?.headers()['content-type']).toMatch(name === 'robots.txt' ? /text\/plain/ : /application\/xml/);
    expect(response?.headers()['x-content-type-options']).toBe('nosniff');
    if (name === 'sitemap.xml') {
      const sitemap = await response!.text();
      expect(sitemap).toContain('<loc>https://preview.example.net/</loc>');
      expect(sitemap.match(/<url>/g)).toHaveLength(productTools.length + 3);
    }
  }

  await page.goto('/');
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
  await page.goto('/?category=Calculators');
  await expect(page.getByRole('button', { name: 'Calculators' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.tool-card')).toHaveCount(5);

  await page.goto('/');
  const search = page.getByRole('searchbox', { name: 'Search available tools' });
  await search.fill('CSV');
  await expect(page.getByRole('heading', { name: 'CSV Data Cleaner' })).toBeVisible();
  await expect(page.getByRole('status')).toHaveCount(0);

  await search.fill('no matching utility');
  await expect(page.getByRole('status')).toContainText('No matching tools yet');
  await search.fill('');
  await page.getByRole('button', { name: 'Calculators' }).click();
  await expect(page.locator('.tool-card')).toHaveCount(5);
  await expect(page.locator('.tool-card[href="/calculators/percentage"]')).toBeVisible();
  await expect(page.locator('.tool-card[href="/excel/csv-cleaner"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'All tools' }).click();
  await page.getByRole('button', { name: `Show all ${productTools.length} tools` }).click();
  await expect(page.locator('.tool-card')).toHaveCount(productTools.length);
  await page.locator('.tool-card').first().hover();
  await expect(page.locator('.tool-card').first()).not.toHaveCSS('transform', 'none');
  await page.getByRole('link', { name: /Word & Character Counter/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/text\/word-counter$/);
});

test('responsive navigation opens, labels links, and dismisses on selection', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open navigation menu' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close navigation menu' })).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Explore tools' })).toBeFocused();
  await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Privacy policy' }).click();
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

test('keyboard Tab reaches every enabled control on each tool route', async ({ page }) => {
  for (const route of ['/text/word-counter', '/calculators/percentage', '/excel/csv-cleaner']) {
    await page.goto(route);
    const controls = page.locator('input:not([disabled]):visible, textarea:not([disabled]):visible, button:not([disabled]):visible');
    const expected = await controls.evaluateAll((elements) => elements.map((element) => {
      if (element instanceof HTMLButtonElement) return element.getAttribute('aria-label') ?? element.innerText.trim();
      const labeled = element as HTMLInputElement | HTMLTextAreaElement;
      return labeled.getAttribute('aria-label') ?? labeled.labels?.[0]?.innerText.trim() ?? labeled.id;
    }));
    const visited = new Set<string>();

    for (let index = 0; index < expected.length + 8; index += 1) {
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
  expect(requests.filter((request) => !request.url.includes('/_next/static/chunks/'))).toEqual([]);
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

test('CSV cleaning and download are local and protect formula-like cells', async ({ page, baseURL }) => {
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
  expect(requests.filter((request) => !request.url.includes('/_next/static/chunks/'))).toEqual([]);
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
  expect(requests.filter((request) => !request.url.includes('/_next/static/chunks/'))).toEqual([]);
  expect(externalRequests(requests, baseURL!)).toEqual([]);
  await expect.poll(() => page.evaluate(() => {
    const tracked = (window as unknown as Window & { __csvObjectUrls: { created: string[]; revoked: string[] } }).__csvObjectUrls;
    return tracked.created.length === 1 && tracked.revoked.length === 1 && tracked.created[0] === tracked.revoked[0];
  }), { timeout: 3000 }).toBe(true);

  const originalValuesToggle = page.getByLabel('Advanced: export original formula-like values');
  await originalValuesToggle.check();
  await expect(page.locator('.tool-interface [role="alert"]')).toContainText('will not be protected');
  await page.locator('.tool-interface [role="alert"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/qa-evidence/csv-original-values-warning.png' });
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
  expect(requests.filter((request) => !request.url.includes('/_next/static/chunks/'))).toEqual([]);
  expect(externalRequests(requests, baseURL!)).toEqual([]);
});

test('large text and CSV inputs complete locally and CSV validation reports errors', async ({ page }) => {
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
  await expect(page.locator('main .grid').first().locator('div').first()).toContainText('100000');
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
  await expect.poll(() => page.getByLabel(/Cleaned CSV Result/).evaluate((element) => (element as HTMLTextAreaElement).value.length), { timeout: 15000 }).toBe(2_500_004);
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
  await page.getByLabel('Percentage to calculate').fill('15');
  await page.getByLabel('Total value for percentage calculation').fill('200');
  await page.getByLabel('Part value').fill('25');
  await page.getByLabel('Total value for percentage proportion').fill('100');
  await page.getByLabel('Original value').fill('50');
  await page.getByLabel('Final value').fill('75');

  const results = page.locator('[aria-live="polite"]');
  await expect(results.nth(0)).toHaveText('30');
  await expect(results.nth(1)).toHaveText('25%');
  await expect(results.nth(2)).toHaveText('+50.00%');
  await page.getByRole('button', { name: 'Clear all values' }).click();
  await expect(page.getByLabel('Percentage to calculate')).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Clear all values' })).toBeDisabled();
});

test('CSV file import, converters, duplicate removal and formatting work locally', async ({ page }) => {
  await page.goto('/excel/csv-cleaner');
  await page.locator('#csv-file').setInputFiles({ name: 'sample.csv', mimeType: 'text/csv', buffer: Buffer.from('name,value\nAda,1\n') });
  await expect(page.getByLabel(/paste CSV content/i)).toHaveValue('name,value\nAda,1\n');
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

test('new calculator tools produce expected results and validate input', async ({ page }) => {
  await page.goto('/calculators/discount');
  await page.getByLabel('Original price').fill('80');
  await page.getByLabel('Discount percentage').fill('25');
  await expect(page.getByText('60.00')).toBeVisible();
  await expect(page.getByText('20.00')).toBeVisible();

  await page.goto('/calculators/age');
  await page.getByLabel('Birth date').fill('2000-01-31');
  await page.getByLabel('Calculate as of').fill('2024-03-01');
  await expect(page.locator('[aria-live="polite"]')).toContainText('24 years, 1 months and 1 days');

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

test('text and developer utility workflows transform valid input', async ({ page }) => {
  await page.goto('/text/case-converter');
  await page.waitForLoadState('networkidle');
  const caseRequests = recordRequests(page);
  await page.getByLabel('Text to convert').fill('hello world');
  await page.getByRole('radio', { name: 'UPPERCASE' }).check();
  await expect(page.getByLabel('Result')).toHaveValue('HELLO WORLD');
  expect(externalRequests(caseRequests, 'http://127.0.0.1:4179')).toEqual([]);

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

test('image tools accept a valid local raster and provide a downloadable result', async ({ page }) => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a9sAAAAASUVORK5CYII=', 'base64');
  for (const route of ['/image/compress', '/image/resize', '/image/convert', '/image/crop']) {
    await page.goto(route);
    await page.waitForLoadState('networkidle');
    const requests = recordRequests(page);
    await page.locator('input[type="file"]').setInputFiles({ name: 'tiny.png', mimeType: 'image/png', buffer: png });
    const action = route.endsWith('/compress') ? 'Compress image' : route.endsWith('/resize') ? 'Resize image' : route.endsWith('/crop') ? 'Crop image' : 'Convert image';
    await page.getByRole('button', { name: action }).click();
    await expect(page.getByRole('link', { name: /Download/ })).toBeVisible({ timeout: 10000 });
    expect(externalRequests(requests, 'http://127.0.0.1:4179')).toEqual([]);
  }
});

test('all application routes have no horizontal overflow at required viewport widths', async ({ page }) => {
  test.setTimeout(120_000);
  const viewports = [[320, 640], [375, 812], [430, 932], [768, 1024], [1024, 768], [1366, 768], [1440, 900], [1920, 1080]] as const;
  for (const [width, height] of viewports) {
    await page.setViewportSize({ width, height });
    for (const [, route] of htmlRoutes) {
      await page.goto(route);
      const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        content: document.documentElement.scrollWidth,
      }));
      expect(dimensions.content, `${route} should fit at ${width}x${height}`).toBeLessThanOrEqual(dimensions.viewport);
    }
  }
});

test('capture final visual QA evidence for every tool and key interaction states', async ({ page }) => {
  test.setTimeout(120_000);
  const evidence = 'test-results/qa-evidence';
  for (const [name, route] of htmlRoutes) {
    for (const [label, width, height] of [['mobile', 375, 812], ['desktop', 1440, 900]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(route);
      await page.screenshot({ path: `${evidence}/${name.toLowerCase().replaceAll(' ', '-')}-${label}.png`, fullPage: true });
    }
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByRole('searchbox', { name: 'Search available tools' }).fill('no matching utility');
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
  test.setTimeout(120_000);
  for (const [name, route] of htmlRoutes) {
    await page.goto(route);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'])
      .analyze();
    expect(results.violations, `${name}: ${JSON.stringify(results.violations.map(({ id, impact, nodes }) => ({ id, impact, count: nodes.length })))}`).toEqual([]);
  }
});
