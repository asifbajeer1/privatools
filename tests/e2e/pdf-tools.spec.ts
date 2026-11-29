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
  await expect(page.getByRole('main').getByRole('link', { name: 'Split PDF' })).toHaveAttribute('href', '/pdf/split');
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
  await page.getByRole('checkbox').uncheck();
  await expect(page.getByRole('heading', { name: 'Ready to download' })).toHaveCount(0);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Merge PDFs' }).click();
  await expect(page.getByRole('heading', { name: 'Ready to download' })).toBeVisible({ timeout: 10000 });
});

test('split PDF produces separate valid outputs with page order retained', async ({ page }) => {
  await page.goto('/pdf/split');
  await page.locator('#pdf-files').setInputFiles({ name: 'sample.pdf', mimeType: 'application/pdf', buffer: await pdfFixture([200, 300, 400, 500, 600, 700, 800]) });
  await page.getByLabel('Pages in each output part').fill('3');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Split PDF' }).click();
  await expect(page.getByRole('link', { name: 'Download PDF' })).toHaveCount(3, { timeout: 10000 });
  const first = await downloadPdf(page);
  expect(first.getPages().map((pdfPage) => pdfPage.getWidth())).toEqual([200, 300, 400]);
  const second = await downloadPdf(page, 'Download PDF', 1);
  expect(second.getPages().map((pdfPage) => pdfPage.getWidth())).toEqual([500, 600, 700]);
  const third = await downloadPdf(page, 'Download PDF', 2);
  expect(third.getPages().map((pdfPage) => pdfPage.getWidth())).toEqual([800]);
});

test('extract and delete page workflows return the expected pages', async ({ page }) => {
  const fixture = await pdfFixture([200, 300, 400]);
  await page.goto('/pdf/extract-pages');
  await page.locator('#pdf-files').setInputFiles({ name: 'sample.pdf', mimeType: 'application/pdf', buffer: fixture });
  await page.getByLabel('Pages to keep').fill('3, 1');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Extract pages' }).click();
  const extracted = await downloadPdf(page);
  expect(extracted.getPages().map((pdfPage) => pdfPage.getWidth())).toEqual([200, 400]);

  await page.goto('/pdf/delete-pages');
  await page.locator('#pdf-files').setInputFiles({ name: 'sample.pdf', mimeType: 'application/pdf', buffer: fixture });
  await page.getByLabel('Pages to remove').fill('2');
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

test('JPG to PDF accepts one valid JPEG and preserves multi-image output', async ({ page }) => {
  const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAH/AP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAQUCf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8B/8QAFBEBAAAAAAAAAAAAAAAAAAAAAf/aAAgBAgEBPwH/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAY/Ap//xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAE/IT//2gAMAwEAAgADAAAAE//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Q/8QAFBEBAAAAAAAAAAAAAAAAAAAAAf/aAAgBAgEBPxB//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxB//9k=', 'base64');
  await page.goto('/pdf/jpg-to-pdf');
  await page.locator('#pdf-files').setInputFiles({ name: 'single.jpg', mimeType: 'image/jpeg', buffer: jpeg });
  await page.getByRole('button', { name: 'Create PDF' }).click();
  expect((await downloadPdf(page)).getPageCount()).toBe(1);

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
  await page.getByLabel('Pages to keep').fill('1-500');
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

test('PDF Merge ignores late results after file replacement and cancel-then-rerun', async ({ page }) => {
  const fixtureA = await pdfFixture([200]);
  const fixtureB = await pdfFixture([400, 500]);
  const fixtureCFirst = await pdfFixture([900]);
  const fixtureCSecond = await pdfFixture([800]);
  const fixtureCOutput = await pdfFixture([800, 900]);
  await page.addInitScript(() => {
    type DeferredPdfWorker = {
      onmessage: ((event: MessageEvent) => void) | null;
      id: number;
      postMessage: (message: { id: number }) => void;
      terminate: () => void;
    };
    const workers: DeferredPdfWorker[] = [];
    class ControlledWorker {
      onmessage: ((event: MessageEvent) => void) | null = null;
      id = 0;
      postMessage(message: { id: number }) {
        this.id = message.id;
        workers.push(this);
      }
      terminate() {}
    }
    Object.defineProperty(window, 'Worker', { configurable: true, value: ControlledWorker });
    Object.defineProperty(window, '__pdfWorkerHarness', {
      value: {
        workers,
        deliver(index: number, name: string, encodedPdf: string) {
          const worker = workers[index] as ControlledWorker;
          const bytes = Uint8Array.from(atob(encodedPdf), (character) => character.charCodeAt(0));
          worker.onmessage?.({ data: { id: worker.id, output: [{ name, bytes }] } } as MessageEvent);
        },
      },
    });
  });
  const encodedA = fixtureA.toString('base64');
  const encodedB = fixtureB.toString('base64');
  const encodedC = fixtureCOutput.toString('base64');
  await page.goto('/pdf/merge');
  const input = page.locator('#pdf-files');
  await input.setInputFiles([
    { name: 'a-first.pdf', mimeType: 'application/pdf', buffer: fixtureA },
    { name: 'a-second.pdf', mimeType: 'application/pdf', buffer: fixtureA },
  ]);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Merge PDFs' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __pdfWorkerHarness: { workers: unknown[] } }).__pdfWorkerHarness.workers.length)).toBe(1);
  const reorder = page.getByRole('button', { name: 'Move a-second.pdf up' });
  await expect(reorder).toBeDisabled();
  await reorder.evaluate((button) => button.focus());
  await page.keyboard.press('Enter');
  await reorder.click({ force: true });
  await expect(page.locator('[aria-label="Selected files"] li').first()).toContainText('a-first.pdf');

  await input.setInputFiles([
    { name: 'b-first.pdf', mimeType: 'application/pdf', buffer: fixtureB },
    { name: 'b-second.pdf', mimeType: 'application/pdf', buffer: fixtureB },
  ]);
  await expect(page.getByText('b-first.pdf')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ready to download' })).toHaveCount(0);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Merge PDFs' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __pdfWorkerHarness: { workers: unknown[] } }).__pdfWorkerHarness.workers.length)).toBe(2);
  await page.evaluate((encoded) => (window as unknown as { __pdfWorkerHarness: { deliver: (index: number, name: string, pdf: string) => void } }).__pdfWorkerHarness.deliver(1, 'b-result.pdf', encoded), encodedB);
  await expect(page.getByRole('heading', { name: 'Ready to download' })).toBeVisible();
  await page.evaluate((encoded) => (window as unknown as { __pdfWorkerHarness: { deliver: (index: number, name: string, pdf: string) => void } }).__pdfWorkerHarness.deliver(0, 'a-stale.pdf', encoded), encodedA);
  await expect(page.getByText('b-result.pdf')).toBeVisible();
  await expect(page.getByText('a-stale.pdf')).toHaveCount(0);
  const currentOutput = await downloadPdf(page, 'Download PDF');
  expect(currentOutput.getPages().map((pdfPage) => pdfPage.getWidth())).toEqual([400, 500]);

  await page.getByRole('button', { name: 'Merge PDFs' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __pdfWorkerHarness: { workers: unknown[] } }).__pdfWorkerHarness.workers.length)).toBe(3);
  const activeReorder = page.getByRole('button', { name: 'Move b-second.pdf up' });
  await expect(activeReorder).toBeDisabled();
  await activeReorder.evaluate((button) => button.focus());
  await page.keyboard.press('Enter');
  await activeReorder.click({ force: true });
  await expect(page.locator('[aria-label="Selected files"] li').first()).toContainText('b-first.pdf');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('.tool-interface [role="alert"]')).toContainText('Processing cancelled');

  await input.setInputFiles([
    { name: 'c-first.pdf', mimeType: 'application/pdf', buffer: fixtureCFirst },
    { name: 'c-second.pdf', mimeType: 'application/pdf', buffer: fixtureCSecond },
  ]);
  await page.getByRole('button', { name: 'Move c-second.pdf up' }).click();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Merge PDFs' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __pdfWorkerHarness: { workers: unknown[] } }).__pdfWorkerHarness.workers.length)).toBe(4);
  await page.evaluate((encoded) => (window as unknown as { __pdfWorkerHarness: { deliver: (index: number, name: string, pdf: string) => void } }).__pdfWorkerHarness.deliver(3, 'c-result.pdf', encoded), encodedC);
  await expect(page.getByText('c-result.pdf')).toBeVisible();
  const rerunOutput = await downloadPdf(page, 'Download PDF');
  expect(rerunOutput.getPages().map((pdfPage) => pdfPage.getWidth())).toEqual([800, 900]);
});
