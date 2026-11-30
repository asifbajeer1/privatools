import { expect, test } from '@playwright/test';
import { categoryLandingPages, productTools } from '../../src/lib/product-tools';

test('tools and categories publish unique titles and descriptions with matching social URLs', async ({ request, page }) => {
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const { href } of [...categoryLandingPages, ...productTools]) {
    const response = await request.get(href);
    expect(response.status(), href).toBe(200);
    const html = await response.text();
    const title = html.match(/<title[^>]*>([^<]+)<\/title>/)?.[1];
    const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
    expect(title, href).toBeTruthy();
    expect(description, href).toBeTruthy();
    expect(titles.has(title!), href).toBe(false);
    expect(descriptions.has(description!), href).toBe(false);
    titles.add(title!);
    descriptions.add(description!);
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    expect(canonical, href).toContain(href);
    expect(html).toContain(`property="og:url" content="${canonical}"`);
    expect(html).toContain(href.startsWith('/categories/') ? 'Which tool should I use?' : '<h3>Example</h3>');
  }

  await page.goto('/');
  const data = await page.locator('script[type="application/ld+json"]').textContent();
  expect(JSON.parse(data!)['@graph'].map((item: Record<string, string>) => item['@type'])).toEqual(['Organization', 'WebSite']);
  await expect(page.locator('meta[name="google-adsense-account"]')).toHaveCount(0);
  expect((await request.get('/ads.txt')).status()).toBe(404);
  expect((await request.get('/missing-production-readiness-test')).status()).toBe(404);
});

test('contact link retains tool context and lays out at desktop, tablet and phone widths', async ({ page }) => {
  await page.goto('/text/word-counter');
  await page.locator('footer').getByRole('link', { name: 'Contact' }).click();
  await expect(page).toHaveURL((url) => url.pathname === '/contact' && url.searchParams.get('page') === '/text/word-counter');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/contact$/);
  for (const width of [1365, 768, 375]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole('heading', { name: 'Contact PrivaTools' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `Contact at ${width}px`).toBeLessThanOrEqual(width);
  }
});
