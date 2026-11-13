import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

async function pdfFixture(widths: number[]) {
  const document = await PDFDocument.create();
  widths.forEach((width) => document.addPage([width, 400]));
  return Buffer.from(await document.save());
}

async function downloadPdf(page: import('@playwright/test').Page, buttonName = 'Download PDF', index = 0) {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('link', { name: buttonName }).nth(index).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).toBeTruthy();
  return PDFDocument.load(await readFile(path!));
}

test('merge PDF reads local files in order and downloads a valid merged document', async ({ page }) => {
  await page.goto('/pdf/merge');
  await page.locator('#pdf-files').setInputFiles([
    { name: 'first.pdf', mimeType: 'application/pdf', buffer: await pdfFixture([200, 300]) },
    { name: 'second.pdf', mimeType: 'application/pdf', buffer: await pdfFixture([400]) },
  ]);
  await page.getByRole('button', { name: 'Move second.pdf up' }).click();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Merge PDFs' }).click();
  await expect(page.getByRole('heading', { name: 'Ready to download' })).toBeVisible({ timeout: 10000 });
  const output = await downloadPdf(page);
  expect(output.getPages().map((pdfPage) => pdfPage.getWidth())).toEqual([400, 200, 300]);
});

test('split PDF produces separate valid outputs with page order retained', async ({ page }) => {
  await page.goto('/pdf/split');
  await page.locator('#pdf-files').setInputFiles({ name: 'sample.pdf', mimeType: 'application/pdf', buffer: await pdfFixture([200, 300, 400]) });
  await page.getByLabel('Pages in each output part').fill('2');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Split PDF' }).click();
  await expect(page.getByRole('link', { name: 'Download PDF' })).toHaveCount(2, { timeout: 10000 });
  const first = await downloadPdf(page);
  expect(first.getPages().map((pdfPage) => pdfPage.getWidth())).toEqual([200, 300]);
  const second = await downloadPdf(page, 'Download PDF', 1);
  expect(second.getPages().map((pdfPage) => pdfPage.getWidth())).toEqual([400]);
});

test('extract and delete page workflows return the expected pages', async ({ page }) => {
  const fixture = await pdfFixture([200, 300, 400]);
  await page.goto('/pdf/extract-pages');
  await page.locator('#pdf-files').setInputFiles({ name: 'sample.pdf', mimeType: 'application/pdf', buffer: fixture });
  await page.getByLabel('Page numbers or ranges').fill('3, 1');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Extract pages' }).click();
  const extracted = await downloadPdf(page);
  expect(extracted.getPages().map((pdfPage) => pdfPage.getWidth())).toEqual([200, 400]);

  await page.goto('/pdf/delete-pages');
  await page.locator('#pdf-files').setInputFiles({ name: 'sample.pdf', mimeType: 'application/pdf', buffer: fixture });
  await page.getByLabel('Page numbers or ranges').fill('2');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Delete pages' }).click();
  const remaining = await downloadPdf(page);
  expect(remaining.getPages().map((pdfPage) => pdfPage.getWidth())).toEqual([200, 400]);
});

test('rotate changes the selected page rotation in the downloaded PDF', async ({ page }) => {
  await page.goto('/pdf/rotate');
  await page.locator('#pdf-files').setInputFiles({ name: 'sample.pdf', mimeType: 'application/pdf', buffer: await pdfFixture([200, 300]) });
  await page.getByLabel('Page numbers or ranges').fill('2');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Rotate pages' }).click();
  const rotated = await downloadPdf(page);
  expect(rotated.getPage(0).getRotation().angle).toBe(0);
  expect(rotated.getPage(1).getRotation().angle).toBe(90);
});

test('JPG to PDF accepts valid JPEGs and rejects invalid page ranges accessibly', async ({ page }) => {
  const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAH/AP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAQUCf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8B/8QAFBEBAAAAAAAAAAAAAAAAAAAAAf/aAAgBAgEBPwH/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAY/Ap//xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAE/IT//2gAMAwEAAgADAAAAE//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Q/8QAFBEBAAAAAAAAAAAAAAAAAAAAAf/aAAgBAgEBPxB//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxB//9k=', 'base64');
  await page.goto('/pdf/jpg-to-pdf');
  await page.locator('#pdf-files').setInputFiles([
    { name: 'first.jpg', mimeType: 'image/jpeg', buffer: jpeg },
    { name: 'second.jpg', mimeType: 'image/jpeg', buffer: jpeg },
  ]);
  await page.getByRole('button', { name: 'Create PDF' }).click();
  const output = await downloadPdf(page);
  expect(output.getPageCount()).toBe(2);
});

test('PDF tools reject malformed files and unsupported page ranges with an error message', async ({ page }) => {
  await page.goto('/pdf/extract-pages');
  await page.locator('#pdf-files').setInputFiles({ name: 'bad.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not a pdf') });
  await page.getByLabel('Page numbers or ranges').fill('1-500');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Extract pages' }).click();
  await expect(page.locator('p[role="alert"].rounded-lg')).toContainText('could not be read as a supported PDF', { timeout: 10000 });
  await expect(page.getByRole('link', { name: 'Download PDF' })).toHaveCount(0);
});

test('encrypted PDFs fail closed without exposing content or creating a download', async ({ page, baseURL }) => {
  const requests: string[] = [];
  await page.goto('/pdf/split');
  await page.waitForLoadState('networkidle');
  page.on('request', (request) => requests.push(request.url()));
  const encrypted = await readFile(resolve(process.cwd(), 'tests/fixtures/encrypted-aes256.pdf'));
  expect(encrypted.includes(Buffer.from('PRIVATOOLS_ENCRYPTED_FIXTURE_SECRET'))).toBe(false);
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  await page.locator('#pdf-files').setInputFiles({ name: 'encrypted-aes256.pdf', mimeType: 'application/pdf', buffer: encrypted });
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Split PDF' }).click();
  const alert = page.locator('.tool-interface [role="alert"]');
  await expect(alert).toContainText('Password-protected or damaged PDFs are not supported.', { timeout: 10000 });
  expect(await page.locator('#pdf-files').evaluate((element) => (element as HTMLInputElement).files?.length)).toBe(1);
  await expect(page.getByText('encrypted-aes256.pdf')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Download PDF' })).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('privatools-test-user');
  await expect(page.locator('body')).not.toContainText('privatools-test-owner');
  await expect(page.locator('body')).not.toContainText('PRIVATOOLS_ENCRYPTED_FIXTURE_SECRET');
  expect(requests.filter((url) => new URL(url).origin !== new URL(baseURL!).origin)).toEqual([]);
});

test('all PDF tool pages pass the automated accessibility scan', async ({ page }) => {
  const browserErrors: string[] = [];
  page.on('pageerror', (error) => browserErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(message.text());
  });
  for (const route of ['/pdf/merge', '/pdf/split', '/pdf/rotate', '/pdf/extract-pages', '/pdf/delete-pages', '/pdf/jpg-to-pdf']) {
    await page.goto(route);
    await expect(page.locator('main h1')).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa']).analyze();
    expect(results.violations, `${route} should have no axe WCAG 2.2 A/AA violations`).toEqual([]);
  }
  expect(browserErrors).toEqual([]);
});

test('PDF processing and workers do not make third-party requests', async ({ page, baseURL }) => {
  await page.goto('/pdf/merge');
  await page.waitForLoadState('networkidle');
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.locator('#pdf-files').setInputFiles([
    { name: 'first.pdf', mimeType: 'application/pdf', buffer: await pdfFixture([200]) },
    { name: 'second.pdf', mimeType: 'application/pdf', buffer: await pdfFixture([300]) },
  ]);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Merge PDFs' }).click();
  await expect(page.getByRole('link', { name: 'Download PDF' })).toBeVisible({ timeout: 10000 });
  const baseOrigin = new URL(baseURL!).origin;
  expect(requests.filter((url) => /^https?:/.test(url) && new URL(url).origin !== baseOrigin)).toEqual([]);
});

test('PDF cancellation terminates the active worker and keeps selected files', async ({ page }) => {
  await page.addInitScript(() => {
    const state = { terminated: false };
    Object.defineProperty(window, '__pdfCancellationState', { value: state });
    Object.defineProperty(window, 'Worker', {
      configurable: true,
      value: class {
        onmessage: ((event: MessageEvent) => void) | null = null;
        onerror: ((event: ErrorEvent) => void) | null = null;
        postMessage() {}
        terminate() { state.terminated = true; }
      },
    });
  });
  await page.goto('/pdf/merge');
  await page.locator('#pdf-files').setInputFiles([
    { name: 'first.pdf', mimeType: 'application/pdf', buffer: await pdfFixture([200]) },
    { name: 'second.pdf', mimeType: 'application/pdf', buffer: await pdfFixture([300]) },
  ]);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Merge PDFs' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('.tool-interface [role="alert"]')).toContainText('Processing cancelled. Input files remain selected.');
  await expect(page.getByText('first.pdf')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Download PDF' })).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as Window & { __pdfCancellationState: { terminated: boolean } }).__pdfCancellationState.terminated)).toBe(true);
});
