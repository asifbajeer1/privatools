import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { join } from 'node:path';

const pilots = [
  ['homepage', '/'],
  ['bmi', '/calculators/bmi'],
  ['pdf-merge', '/pdf/merge'],
  ['word-counter', '/text/word-counter'],
  ['json-formatter', '/text/json-formatter'],
] as const;

const sizes = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
] as const;

async function fillDemo(page: Page, name: string) {
  if (name === 'bmi') {
    await page.getByRole('button', { name: 'Load example' }).click();
    await page.getByText('Use the adult reference for ages 20 and older').click();
    await page.getByText('Show approximate reference weight interval').click();
  } else if (name === 'pdf-merge') {
    const pdf = await PDFDocument.create();
    pdf.addPage();
    const buffer = Buffer.from(await pdf.save());
    await page.locator('#pdf-files').setInputFiles(['project-brief.pdf', 'supporting-notes.pdf'].map((name) => ({ name, mimeType: 'application/pdf', buffer })));
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Merge PDFs' }).click();
    await expect(page.getByRole('heading', { name: 'Ready to download' })).toBeVisible({ timeout: 15000 });
  } else if (name === 'word-counter') {
    await page.getByLabel('Paste or type your text below:').fill('A good first draft gives you something to edit.\n\nRead it aloud, cut repeated ideas, and give each paragraph one clear job.');
    await expect(page.locator('.pilot-word-stats')).toContainText('Words');
  } else if (name === 'json-formatter') {
    await page.getByRole('button', { name: 'Load example' }).click();
    await page.getByRole('button', { name: 'Format and validate' }).click();
    await expect(page.getByLabel('Formatted output')).toHaveValue(/PrivaTools/);
  }
}

for (const [name, path] of pilots) {
  test(`pilot ${name} is responsive and passes light and dark accessibility checks`, async ({ page, browserName }) => {
    test.setTimeout(120_000);
    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.setViewportSize(sizes[0]);
      const response = await page.goto(path);
      expect([200, 304]).toContain(response?.status());
      await expect(page.locator('.pilot-shell')).toBeVisible();
      await fillDemo(page, name);
      const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(scan.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })) }))).toEqual([]);
      for (const size of sizes) {
        await page.setViewportSize(size);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(size.width);
        if (browserName === 'chromium' && process.env.PHASE2_CAPTURE_DIR) {
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.screenshot({ path: join(process.env.PHASE2_CAPTURE_DIR, `${name}-${size.name}-${theme}.png`), fullPage: true });
        }
      }
      await page.setViewportSize({ width: 320, height: 750 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    }
  });
}

test('pilot BMI preserves measurements across unit switches and applies limits and adult reference boundaries', async ({ page, browserName }) => {
  await page.goto('/calculators/bmi');
  await page.getByRole('button', { name: 'Load example' }).click();
  const result = page.locator('.bmi-result');
  const errors = page.getByRole('region', { name: 'BMI calculation' }).getByRole('alert');
  await expect(result).toContainText('22.9');
  await expect(result).not.toContainText('Healthy weight range');
  const adult = page.getByRole('checkbox', { name: 'Use the adult reference for ages 20 and older' });
  await adult.focus();
  await page.keyboard.press('Space');
  await expect(adult).toBeChecked();
  await expect(result).toContainText('Healthy weight range');
  await page.getByRole('checkbox', { name: /Show approximate/ }).check();
  await expect(page.locator('.bmi-interval')).toContainText('56.7–76.6 kg');

  const heightUnit = page.getByLabel('Height unit');
  await expect(heightUnit.locator('option:checked')).toHaveText('cm');
  await expect(heightUnit).toHaveCSS('background-image', /linear-gradient/);
  for (const unit of ['m', 'in', 'ft']) {
    await heightUnit.selectOption(unit);
    await expect(result).toContainText('22.9');
  }
  const weightUnit = page.getByLabel('Weight unit');
  await weightUnit.selectOption('lb');
  await expect(result).toContainText('22.9');
  await expect(page.locator('.bmi-interval')).toContainText('124.9–168.8 lb');
  if (browserName === 'chromium' && process.env.PHASE2_CAPTURE_DIR) {
    await page.screenshot({ path: join(process.env.PHASE2_CAPTURE_DIR, 'bmi-imperial-configuration.png'), fullPage: true });
  }
  await page.getByLabel('Inches', { exact: true }).fill('12');
  await expect(errors).toContainText('under 12');
  await expect(result).toContainText('—');

  await heightUnit.selectOption('m');
  await weightUnit.selectOption('kg');
  await page.getByLabel('Height (m)').fill('1');
  const weight = page.getByLabel('Weight (kg)');
  for (const [value, category] of [['18.49', 'Underweight'], ['18.5', 'Healthy weight'], ['24.99', 'Healthy weight'], ['25', 'Overweight'], ['29.99', 'Overweight'], ['30', 'Obesity']]) {
    await weight.fill(value);
    await expect(result).toContainText(`${category} range`);
    await expect(page.locator('.bmi-legend [data-current="true"]')).toContainText(category);
  }
  const height = page.getByLabel('Height (m)');
  for (const [meters, kilograms] of [['0.5', '700'], ['3', '10']]) {
    await height.fill(meters);
    await weight.fill(kilograms);
    await expect(errors).toHaveCount(0);
    await expect(result).not.toContainText('—');
  }
  await height.fill('3.01');
  await weight.fill('701');
  await expect(errors).toHaveCount(2);
  await page.getByRole('button', { name: 'Clear measurements' }).click();
  await expect(weight).toHaveValue('');
  await expect(height).toHaveValue('');
  await expect(adult).not.toBeChecked();
});

test('pilot first task controls are visible and keyboard reachable on mobile', async ({ page }) => {
  await page.setViewportSize(sizes[2]);
  const selectors = ['#hero-tool-search', '#bmi-weight', '#pdf-files', '#source-text', '#json-input'];
  for (const [index, [name, route]] of pilots.entries()) {
    await page.goto(route);
    const control = page.locator(selectors[index]);
    await expect(control, name).toBeInViewport();
    await page.locator('#main-content').focus();
    for (let tab = 0; tab < 14 && !(await control.evaluate((node) => node === document.activeElement)); tab += 1) {
      await page.keyboard.press('Tab');
    }
    await expect(control, name).toBeFocused();
    await expect(control).toHaveCSS('outline-style', name === 'homepage' ? 'none' : 'solid', { timeout: 2000 });
    if (name === 'homepage') await expect(page.locator('.hero-search-control')).toHaveCSS('outline-style', 'solid');
  }
});

test('pilot mobile refinements keep feedback near the controls', async ({ page }) => {
  await page.setViewportSize(sizes[2]);
  await page.goto('/calculators/bmi');
  await fillDemo(page, 'bmi');
  const result = await page.locator('.bmi-result').boundingBox();
  const scope = await page.locator('.bmi-input-options').boundingBox();
  expect(result!.y + result!.height).toBeLessThanOrEqual(scope!.y);
  await expect(page.locator('.bmi-scale-ticks span')).toHaveText(['≤10', '18.5', '25', '30', '≥40']);

  await page.goto('/pdf/merge');
  await expect(page.getByRole('button', { name: 'Merge PDFs' })).toBeInViewport();
  await expect(page.locator('#pdf-files')).toHaveAccessibleDescription(/25 MB.*40 MB.*250 pages/);

  await page.goto('/text/json-formatter');
  await expect(page.getByRole('button', { name: 'Load example' })).toHaveAccessibleDescription('Replaces current input');
  await page.getByLabel('JSON input').fill('{');
  await page.getByRole('button', { name: 'Format and validate' }).click();
  await expect(page.locator('.pilot-editor').first().getByRole('alert')).toContainText('Invalid JSON');
  await expect(page.getByRole('button', { name: 'Copy JSON' })).toBeDisabled();
});

test('mobile keyboard users can dismiss navigation and recover from JSON validation errors', async ({ page }) => {
  await page.setViewportSize(sizes[2]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const menu = page.getByRole('button', { name: /navigation menu/ });
  for (let i = 0; i < 6 && !await menu.evaluate((element) => element === document.activeElement); i += 1) {
    await page.keyboard.press('Tab');
  }
  await expect(menu).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Home', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');

  await page.goto('/text/json-formatter');
  const input = page.getByLabel('JSON input');
  await input.fill('{');
  await input.focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Format and validate' })).toBeFocused();
  await page.keyboard.press('Enter');
  const alert = page.locator('#json-validation-error');
  await expect(alert).toHaveText('Invalid JSON.');
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect(input).toHaveAccessibleDescription('Invalid JSON.');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Edit JSON input' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(input).toBeFocused();
  await page.keyboard.type('"name":"PrivaTools"}');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Formatted output')).toHaveValue(/PrivaTools/);
});

test('PDF Merge mobile ordering and acknowledgment remain keyboard accessible', async ({ page }) => {
  await page.setViewportSize(sizes[2]);
  await page.goto('/pdf/merge');
  const pdf = await PDFDocument.create();
  pdf.addPage();
  const buffer = Buffer.from(await pdf.save());
  const picker = page.locator('#pdf-files');
  await picker.setInputFiles(['project-brief.pdf', 'supporting-notes.pdf'].map((name) => ({ name, mimeType: 'application/pdf', buffer })));
  const merge = page.getByRole('button', { name: 'Merge PDFs' });
  await picker.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const move = page.getByRole('button', { name: /Move supporting-notes.pdf up/ });
  await expect(move).toBeFocused();
  expect((await move.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /Move supporting-notes.pdf down/ })).toBeFocused();
  await expect(page.locator('[aria-label="Selected files"] li').first()).toContainText('supporting-notes.pdf');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('checkbox')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(merge).toBeFocused();
  await expect(merge).toBeInViewport({ ratio: 0.85 });
  await page.keyboard.press('Enter');
  await expect(page.locator('.pilot-merge [role="alert"]')).toContainText('acknowledge');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.locator('.pilot-merge .sr-only[role="status"]')).toHaveText('Merged PDF ready to download.');
});
