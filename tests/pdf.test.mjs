import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PDFDict, PDFDocument, PDFName } from 'pdf-lib';
import { deletePdfPages, jpgsToPdf, mergePdfs, parsePageRanges, rotatePdfPages, selectPdfPages, splitPdf } from '../src/lib/pdf/operations.ts';

async function makePdf(widths) {
  const document = await PDFDocument.create();
  widths.forEach((width) => document.addPage([width, 400]));
  return document.save();
}

test('PDF page range parser accepts lists and ranges with 1-based input', () => {
  assert.deepEqual(parsePageRanges('1, 3-5, 4', 6), [0, 2, 3, 4]);
  assert.throws(() => parsePageRanges('', 6), /Enter at least one/);
  assert.throws(() => parsePageRanges('0', 6), /between 1 and 6/);
  assert.throws(() => parsePageRanges('4-2', 6), /must be between 1 and 6/);
  assert.throws(() => parsePageRanges('1,seven', 6), /not a valid page/);
});

test('merge preserves file and page order in generated output', async () => {
  const merged = await PDFDocument.load(await mergePdfs([await makePdf([200, 300]), await makePdf([400])]));
  assert.equal(merged.getPageCount(), 3);
  assert.deepEqual(merged.getPages().map((page) => page.getWidth()), [200, 300, 400]);
});

test('extract selects the requested pages in ascending order', async () => {
  const result = await PDFDocument.load(await selectPdfPages(await makePdf([200, 300, 400, 500]), '4, 1-2'));
  assert.deepEqual(result.getPages().map((page) => page.getWidth()), [200, 300, 500]);
});

test('delete removes requested pages and refuses to delete the whole document', async () => {
  const result = await PDFDocument.load(await deletePdfPages(await makePdf([200, 300, 400]), '2'));
  assert.deepEqual(result.getPages().map((page) => page.getWidth()), [200, 400]);
  await assert.rejects(deletePdfPages(await makePdf([200, 300]), '1-2'), /At least one page must remain/);
});

test('delete omits objects belonging only to an ordinary removed page', async () => {
  const source = await PDFDocument.create();
  source.addPage([200, 400]);
  const removed = source.addPage([300, 400]);
  removed.node.set(PDFName.of('RemovedFixture'), PDFName.of('Fixture'));
  source.addPage([400, 400]);
  const result = await PDFDocument.load(await deletePdfPages(await source.save(), '2'));
  assert.deepEqual(result.getPages().map((page) => page.getWidth()), [200, 400]);
  assert.ok(!result.context.enumerateIndirectObjects().some(([, object]) =>
    object instanceof PDFDict && object.has(PDFName.of('RemovedFixture'))));
});

test('rotation applies a clockwise page rotation without changing page count', async () => {
  const result = await PDFDocument.load(await rotatePdfPages(await makePdf([200, 300]), '2', 90));
  assert.equal(result.getPageCount(), 2);
  assert.equal(result.getPage(0).getRotation().angle, 0);
  assert.equal(result.getPage(1).getRotation().angle, 90);
});

test('split emits valid ordered parts with the requested page count', async () => {
  const parts = await splitPdf(await makePdf([200, 300, 400, 500, 600]), 2);
  assert.equal(parts.length, 3);
  const widths = await Promise.all(parts.map(async (part) => (await PDFDocument.load(part.bytes)).getPages().map((page) => page.getWidth())));
  assert.deepEqual(widths, [[200, 300], [400, 500], [600]]);
  await assert.rejects(splitPdf(await makePdf([200]), 0), /from 1 to 100/);
  await assert.rejects(splitPdf(await makePdf(Array.from({ length: 21 }, () => 100)), 1), /no more than 20 files/);
});

test('rejects malformed PDFs and page-count limit violations with useful errors', async () => {
  await assert.rejects(mergePdfs([new Uint8Array([1, 2, 3])]), /supported PDF/);
  const tooManyPages = await makePdf(Array.from({ length: 251 }, () => 100));
  await assert.rejects(selectPdfPages(tooManyPages, '1'), /250 pages or fewer/);
});

test('rejects AES-256 and AES-128 encrypted PDFs with a generic safe error', async () => {
  for (const name of ['encrypted-aes256.pdf', 'encrypted-aes128.pdf']) {
    const encrypted = new Uint8Array(await readFile(new URL(`./fixtures/${name}`, import.meta.url)));
    await assert.rejects(mergePdfs([encrypted]), {
      message: 'A file could not be read as a supported PDF. Password-protected or damaged PDFs are not supported.',
    });
  }
});

test('JPEG conversion creates one correctly sized PDF page per JPEG', async () => {
  const jpeg = Uint8Array.from(Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAH/AP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAQUCf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8B/8QAFBEBAAAAAAAAAAAAAAAAAAAAAf/aAAgBAgEBPwH/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAY/Ap//xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAE/IT//2gAMAwEAAgADAAAAE//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Q/8QAFBEBAAAAAAAAAAAAAAAAAAAAAf/aAAgBAgEBPxB//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxB//9k=', 'base64'));
  const result = await PDFDocument.load(await jpgsToPdf([jpeg, jpeg]));
  assert.equal(result.getPageCount(), 2);
  assert.equal(result.getPage(0).getWidth(), 1);
  await assert.rejects(jpgsToPdf([new Uint8Array([1, 2, 3])]), /supported JPEG/);
});
