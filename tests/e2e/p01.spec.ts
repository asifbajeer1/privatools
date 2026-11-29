import { expect, test, type Page } from '@playwright/test';

test.describe('unit converter', () => {
  test.use({ locale: 'fr-FR' });

  test('hydrates in French and rejects absolute-zero, overflow and underflow inputs', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/calculators/unit-converter');

    const result = page.locator('.tool-interface [aria-live]');
    const localized = await page.evaluate(() => new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 12 }).format(1 / 0.3048));
    await expect(result).toContainText(localized);
    const value = page.getByRole('spinbutton', { name: 'Value' });
    await page.getByLabel('Starting unit').selectOption('kilometers');
    await page.getByLabel('Result unit').selectOption('kilometers');
    await value.fill('1e308');
    const identity = await page.evaluate(() => new Intl.NumberFormat('fr-FR', { notation: 'scientific' }).format(1e308));
    await expect(result).toContainText(identity);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await value.fill('1');
    await page.getByRole('combobox', { name: /Category/ }).selectOption('temperature');
    await expect(result).toContainText('33,8');
    await page.getByLabel('Starting unit').selectOption('kelvin');
    await page.getByLabel('Result unit').selectOption('celsius');
    await value.fill('-1');
    await expect(result.getByRole('alert')).toContainText('below absolute zero');
    await value.fill('0');
    await expect(result).toContainText('-273,15');
    await page.getByLabel('Starting unit').selectOption('celsius');
    await page.getByLabel('Result unit').selectOption('fahrenheit');
    await value.fill('1.7e308');
    await expect(result.getByRole('alert')).toContainText('outside the supported numeric range');
    await value.fill('1e-400');
    await expect(result.getByRole('alert')).toContainText('too small to represent');
    expect(errors).toEqual([]);
  });
});

test('BMI, discount and percentage present valid results and distinguish invalid states', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/calculators/bmi');
  const weight = page.getByLabel('Weight (kg)');
  const height = page.getByLabel('Height (cm)');
  const bmiResult = page.locator('.tool-interface [aria-live]');
  await weight.fill('70');
  await height.fill('175');
  await expect(bmiResult).toContainText('22.9');
  await weight.fill('1');
  await height.fill('1e-300');
  await expect(page.getByRole('alert').filter({ hasText: 'Height is outside' })).toBeVisible();
  await height.fill('175');
  await weight.fill('0.01');
  await expect(page.getByRole('alert').filter({ hasText: 'Weight is outside' })).toBeVisible();
  await expect(bmiResult).not.toContainText('Infinity');

  await page.goto('/calculators/discount');
  await page.getByLabel('Original price').fill('1.01');
  await page.getByLabel('Discount percentage').fill('50');
  await expect(page.getByText('0.51', { exact: true })).toBeVisible();
  await expect(page.getByText('0.50', { exact: true })).toBeVisible();
  await page.getByLabel('Original price').fill('1.00499999999999999');
  await page.getByLabel('Discount percentage').fill('0');
  await expect(page.getByText('1.00', { exact: true })).toBeVisible();

  await page.goto('/calculators/percentage');
  const columns = page.locator('.tool-interface [aria-live]');
  await expect(columns.nth(0)).toHaveText('—');
  await page.getByLabel('Percentage to calculate').fill('15');
  await page.getByLabel('Total value for percentage calculation').fill('200');
  await expect(columns.nth(0)).toHaveText('30');
  await page.getByLabel('Percentage to calculate').fill('100');
  await page.getByLabel('Total value for percentage calculation').fill('1e308');
  await expect(columns.nth(0)).toHaveText('1e+308');
  await page.getByLabel('Part value').fill('10');
  await page.getByLabel('Total value for percentage proportion').fill('0');
  await expect(columns.nth(1)).toHaveText('Undefined: total is zero.');
  await page.getByLabel('Percentage to calculate').fill('1e308');
  await page.getByLabel('Total value for percentage calculation').fill('1e308');
  await expect(columns.nth(0)).toContainText('outside');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('JSON tools block lossy numbers and duplicates before copy or download', async ({ page }) => {
  await page.goto('/text/json-formatter');
  const jsonInput = page.getByLabel('JSON input');
  for (const [value, error] of [
    ['{"id":9007199254740993}', 'without changing its value'],
    ['{"id":1e400}', 'without changing its value'],
    ['{"id":1,"id":2}', 'Repeated object key'],
    ['{"id":}', null],
  ] as const) {
    await jsonInput.fill(value);
    await page.getByRole('button', { name: 'Format and validate' }).click();
    await expect(page.locator('.tool-interface [role=alert]')).toHaveText(error ? 'JSON could not be formatted.' : 'Invalid JSON.');
    const details = page.locator('.pilot-json-error-actions details');
    await expect(details).not.toHaveAttribute('open');
    await details.locator('summary').click();
    if (error) await expect(details.locator('p')).toContainText(error);
    else await expect(details.locator('p')).not.toBeEmpty();
    await expect(page.getByRole('button', { name: 'Copy JSON' })).toBeDisabled();
  }
  await jsonInput.fill('{"id":"9007199254740993"}');
  await page.getByRole('button', { name: 'Format and validate' }).click();
  await expect(page.getByLabel('Formatted output')).toHaveValue(/9007199254740993/);

  await page.goto('/excel/json-to-csv');
  await page.getByLabel('Input data').fill('[{"id":9007199254740993}]');
  await page.getByRole('button', { name: 'JSON to CSV', exact: true }).click();
  await expect(page.locator('.tool-interface [role=alert]')).toContainText('without changing its value');
  await expect(page.getByRole('button', { name: /Download/ })).toHaveCount(0);
  await page.getByLabel('Input data').fill('[{"id":"9007199254740993"}]');
  await page.getByRole('button', { name: 'JSON to CSV', exact: true }).click();
  await expect(page.getByLabel('Output', { exact: true })).toHaveValue(/9007199254740993/);
  await expect(page.getByRole('button', { name: /Download/ })).toBeEnabled();
});

test('each image chooser shows a visible ring when reached by keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    for (const mode of ['compress', 'resize', 'convert', 'crop']) {
      await page.goto(`/image/${mode}`);
      await page.locator('#main-content').focus();
      const breadcrumb = page.getByRole('navigation', { name: 'Breadcrumb' });
      await page.keyboard.press('Tab');
      await expect(breadcrumb.getByRole('link', { name: 'Home', exact: true })).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(breadcrumb.getByRole('link', { name: 'Image tools', exact: true })).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(page.locator(`#image-file-${mode}`)).toBeFocused();
      const chooser = page.locator(`label[for="image-file-${mode}"]`);
      await expect(chooser).toHaveCSS('outline-style', 'solid');
      await expect(chooser).toHaveCSS('outline-width', '3px');
    }
  }
});

async function pngFixture(page: Page, width: number, height: number) {
  const encoded = await page.evaluate(([w, h]) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas.toDataURL('image/png').split(',')[1];
  }, [width, height]);
  return Buffer.from(encoded, 'base64');
}

test('crop replacement clears offsets and the stale export before creating a valid new crop', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/image/crop');
  const input = page.locator('#image-file-crop');
  const run = page.getByRole('button', { name: 'Crop image' });
  const output = page.getByRole('link', { name: /Download/ });
  await input.setInputFiles({ name: 'first.png', mimeType: 'image/png', buffer: await pngFixture(page, 20, 16) });
  await page.getByLabel('Left (px)').fill('5');
  await page.getByLabel('Top (px)').fill('5');
  await page.getByLabel('Width (px)').fill('10');
  await page.getByLabel('Height (px)').fill('10');
  await run.click();
  await expect(output).toBeVisible();

  await input.setInputFiles({ name: 'replacement.png', mimeType: 'image/png', buffer: await pngFixture(page, 24, 24) });
  await expect(page.getByLabel('Left (px)')).toHaveValue('0');
  await expect(page.getByLabel('Top (px)')).toHaveValue('0');
  await expect(page.getByLabel('Width (px)')).toHaveValue('24');
  await expect(page.getByLabel('Height (px)')).toHaveValue('24');
  await expect(output).toHaveCount(0);
  await run.click();
  const image = page.getByRole('img', { name: 'Processed image preview' });
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([24, 24]);
  await expect(output).toBeVisible();
});

test('duplicate count stays inside the workspace and clears with the result', async ({ page }) => {
  await page.goto('/excel/duplicate-rows');
  const workspace = page.locator('.tool-interface');
  await workspace.getByLabel('Input data').fill('id\n1\n1\n2');
  await workspace.getByRole('button', { name: 'Duplicate Row Remover' }).click();
  await expect(workspace.getByRole('status')).toHaveText('Removed 1 duplicate row.');
  await workspace.getByLabel('Input data').fill('id\n1\n2');
  await expect(workspace.getByRole('status')).toHaveCount(0);
  await expect(workspace.getByRole('button', { name: /Download/ })).toHaveCount(0);
  await workspace.getByRole('button', { name: 'Duplicate Row Remover' }).click();
  await expect(workspace.getByRole('status')).toHaveText('Removed 0 duplicate rows.');
  await workspace.getByRole('button', { name: 'Clear' }).click();
  await expect(workspace.getByRole('status')).toHaveCount(0);
  await expect(workspace.getByRole('button', { name: /Download/ })).toHaveCount(0);
});
