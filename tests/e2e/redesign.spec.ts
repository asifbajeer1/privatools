import { test, expect } from '@playwright/test';
import { productTools, categoryLandingPages } from '../../src/lib/product-tools';

test('Quick Access contains precisely the five approved tools', async ({ page }) => {
  await page.goto('/');
  const quick = page.getByRole('navigation', { name: 'Quick access' });
  const hrefs = await quick.locator('.refresh-quick-row').evaluateAll(links => links.map(link => link.getAttribute('href')));
  expect(hrefs).toEqual(['/pdf/merge', '/pdf/jpg-to-pdf', '/text/word-counter', '/image/compress', '/calculators/bmi']);
});

test('desktop category menus cover the entire original registry', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main navigation', exact: true });
  const labels = ['PDF Tools', 'Image Tools', 'Text Tools', 'Excel & Data', 'Calculators', 'Developer Tools'];
  for (const [index, category] of categoryLandingPages.entries()) {
    const button = nav.getByRole('button', { name: labels[index], exact: true });
    await button.click();
    const group = button.locator('..');
    for (const tool of productTools.filter(t => t.category === category.title)) {
      await expect(group.locator('a[href="' + tool.href + '"]')).toBeVisible();
    }
    await expect(group.locator('a[href="' + category.href + '"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
  }
  await nav.getByRole('button', { name: 'About', exact: true }).click();
  await expect(nav.getByRole('link', { name: 'PrivaTools', exact: true })).toHaveAttribute('href', '/about');
  await expect(nav.getByRole('link', { name: 'Privacy', exact: true })).toHaveAttribute('href', '/privacy');
});

test('mobile navigation and persistent theme preference', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Open navigation menu' }).click();
  const nav = page.getByRole('navigation', { name: 'Mobile navigation' });
  await nav.getByRole('button', { name: 'PDF Tools', exact: true }).click();
  await nav.locator('a[href="/pdf/merge"]').click();
  await expect(page).toHaveURL(/\/pdf\/merge$/);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});
