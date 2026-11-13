import { deflateSync } from 'node:zlib';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

function crc32(input: Buffer) {
  let crc = 0xffffffff;
  for (const byte of input) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer) {
  const typeBytes = Buffer.from(type);
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length, 0);
  typeBytes.copy(chunk, 4);
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])), 8 + data.length);
  return chunk;
}

function blankPng(width: number, height: number) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  const scanlines = Buffer.alloc((width * 4 + 1) * height);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(scanlines)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function median(samples: number[]) {
  return [...samples].sort((left, right) => left - right)[Math.floor(samples.length / 2)];
}

test('repeat local Worker processing at small, medium, and maximum CSV sizes', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'performance throttling uses Chromium DevTools; functional journeys run in every browser project');
  test.setTimeout(180_000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const samples: Record<string, number[]> = {};

  await page.goto('/text/word-counter');
  const textInput = page.getByLabel('Paste or type your text below:');
  for (const [label, count] of [['small-100k', 20_000], ['medium-500k', 100_000]] as const) {
    samples[`word-${label}`] = [];
    for (let run = 0; run < 3; run += 1) {
      const text = `${'word '.repeat(count - 1)}word${run}`;
      const started = performance.now();
      await textInput.fill(text);
      await expect(page.locator('main .grid').first().locator('div').first()).toContainText(String(count));
      samples[`word-${label}`].push(performance.now() - started);
    }
  }

  const memoryApi = await page.evaluate(() => typeof (performance as Performance & { measureUserAgentSpecificMemory?: () => Promise<unknown> }).measureUserAgentSpecificMemory === 'function');
  console.log(`Worker memory API available: ${memoryApi}; no API result is interpreted as a peak-memory measurement.`);

  await page.goto('/excel/csv-cleaner');
  const csvInput = page.getByLabel(/paste CSV content/i);
  const cleanButton = page.getByRole('button', { name: 'Clean Data' });
  for (const [label, size] of [['small-100k', 100_000], ['medium-1m', 1_000_000], ['maximum-2_5m', 2_500_000]] as const) {
    samples[`csv-${label}`] = [];
    for (let run = 0; run < 3; run += 1) {
      const csv = `value\n${'x'.repeat(size - 7)}${run}`;
      const started = performance.now();
      await csvInput.fill(csv);
      await cleanButton.click();
      await expect.poll(() => page.getByLabel(/Cleaned CSV Result/).evaluate((node) => (node as HTMLTextAreaElement).value.length), { timeout: 60_000 }).toBe(size + 4);
      samples[`csv-${label}`].push(performance.now() - started);
    }
  }

  console.log(`Three-run Chromium medians (ms), 4x CPU throttle: ${JSON.stringify(Object.fromEntries(Object.entries(samples).map(([label, values]) => [label, { runs: values.map(Math.round), median: Math.round(median(values)) }])))}`);
  await cdp.detach();
  expect(Object.values(samples).every((values) => values.length === 3 && values.every(Number.isFinite))).toBe(true);
});

test('maximum accepted image dimensions load, process, and download locally', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'maximum-dimension resource probe is run in Chromium; ordinary image workflows run in every browser project');
  test.setTimeout(120_000);
  const width = 4472;
  const height = 4472;
  const fixture = blankPng(width, height);
  await page.goto('/image/compress');
  await page.locator('#image-file-compress').setInputFiles({ name: 'maximum-20mp.png', mimeType: 'image/png', buffer: fixture });
  await expect(page.getByText(/^Loaded /)).toContainText(`${width} × ${height} pixels`, { timeout: 30_000 });
  const preview = page.getByAltText('Processed image preview');
  const samples: number[] = [];
  for (let run = 0; run < 3; run += 1) {
    const started = performance.now();
    await page.getByRole('button', { name: 'Compress image' }).click();
    await expect(page.getByText('Processing this image locally. Keep this tab open until it finishes.')).toBeVisible();
    await expect(page.getByText('Processing this image locally. Keep this tab open until it finishes.')).toHaveCount(0, { timeout: 60_000 });
    await expect(preview).toBeVisible({ timeout: 60_000 });
    await expect.poll(() => preview.evaluate((image) => [(image as HTMLImageElement).naturalWidth, (image as HTMLImageElement).naturalHeight])).toEqual([width, height]);
    samples.push(performance.now() - started);
  }
  console.log(`20MP image at ${width}x${height}, three Chromium runs (ms): ${JSON.stringify(samples.map(Math.round))}; JS heap sample ${await page.evaluate(() => (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 'unavailable')} (Canvas/native memory excluded).`);

  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: /Download maximum-20mp-compress.webp/ }).click();
  expect((await download).suggestedFilename()).toBe('maximum-20mp-compress.webp');
});

test('maximum supported PDF page count remains processable and produces a valid download', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'maximum-page resource probe is run in Chromium; PDF workflows run in every browser project');
  test.setTimeout(120_000);
  const document = await PDFDocument.create();
  for (let pageIndex = 0; pageIndex < 250; pageIndex += 1) document.addPage([400 + (pageIndex % 3), 600]);
  const fixture = Buffer.from(await document.save());
  await page.goto('/pdf/delete-pages');
  await page.locator('#pdf-files').setInputFiles({ name: '250-page.pdf', mimeType: 'application/pdf', buffer: fixture });
  await page.getByLabel('Page numbers or ranges').fill('1');
  await page.getByRole('checkbox').check();
  const started = performance.now();
  await page.getByRole('button', { name: 'Delete pages' }).click();
  await expect(page.getByRole('heading', { name: 'Ready to download' })).toBeVisible({ timeout: 60_000 });
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download PDF' }).click();
  const download = await downloadPromise;
  const path = await download.path();
  const output = await PDFDocument.load(await readFile(path!));
  console.log(`250-page PDF delete/download: ${Math.round(performance.now() - started)} ms; input ${fixture.byteLength} bytes; output ${output.getPageCount()} pages.`);
  expect(output.getPageCount()).toBe(249);
});
