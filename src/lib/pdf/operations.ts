import { degrees, PDFDocument } from 'pdf-lib';

export const PDF_LIMITS = {
  fileBytes: 25 * 1024 * 1024,
  totalBytes: 40 * 1024 * 1024,
  pages: 250,
  files: 20,
  splitParts: 20,
  imagePixels: 40_000_000,
} as const;

export type PdfTask = 'merge' | 'split' | 'rotate' | 'extract' | 'delete' | 'jpg-to-pdf';

export type PdfTaskOptions = {
  ranges?: string;
  pagesPerPart?: number;
  rotation?: 90 | 180 | 270;
};

export class PdfSettingError extends Error {
  readonly field: 'ranges' | 'pagesPerPart';

  constructor(field: 'ranges' | 'pagesPerPart', message: string) {
    super(message);
    this.field = field;
  }
}

export function parsePageRanges(value: string, pageCount: number): number[] {
  if (!Number.isInteger(pageCount) || pageCount < 1) throw new Error('The PDF contains no pages.');
  const trimmed = value.trim();
  if (!trimmed) throw new PdfSettingError('ranges', 'Enter at least one page number or range.');
  const pages = new Set<number>();
  for (const token of trimmed.split(',')) {
    const match = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(token);
    if (!match) throw new PdfSettingError('ranges', `“${token.trim()}” is not a valid page number or range.`);
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (start < 1 || end < start || end > pageCount) {
      throw new PdfSettingError('ranges', `Page range “${token.trim()}” must be between 1 and ${pageCount}.`);
    }
    for (let page = start; page <= end; page += 1) pages.add(page - 1);
  }
  return [...pages].sort((a, b) => a - b);
}

function enforcePdfLimits(inputs: Uint8Array[]) {
  if (inputs.length === 0) throw new Error('Choose at least one file.');
  if (inputs.length > PDF_LIMITS.files) throw new Error(`Choose no more than ${PDF_LIMITS.files} files at a time.`);
  const total = inputs.reduce((sum, input) => sum + input.byteLength, 0);
  if (inputs.some((input) => input.byteLength > PDF_LIMITS.fileBytes)) {
    throw new Error('Each file must be 25 MB or smaller.');
  }
  if (total > PDF_LIMITS.totalBytes) throw new Error('The combined files must be 40 MB or smaller.');
}

async function loadPdf(bytes: Uint8Array) {
  let document: PDFDocument;
  try {
    document = await PDFDocument.load(bytes, { updateMetadata: false });
  } catch {
    throw new Error('A file could not be read as a supported PDF. Password-protected or damaged PDFs are not supported.');
  }
  if (document.getPageCount() < 1) throw new Error('A PDF has no pages.');
  return document;
}

async function save(document: PDFDocument) {
  return document.save({ useObjectStreams: true, addDefaultPage: false, objectsPerTick: 50 });
}

export async function mergePdfs(inputs: Uint8Array[]): Promise<Uint8Array> {
  enforcePdfLimits(inputs);
  const result = await PDFDocument.create();
  let totalPages = 0;
  for (const bytes of inputs) {
    const source = await loadPdf(bytes);
    totalPages += source.getPageCount();
    if (totalPages > PDF_LIMITS.pages) throw new Error(`The combined document must have ${PDF_LIMITS.pages} pages or fewer.`);
    const pages = await result.copyPages(source, source.getPageIndices());
    pages.forEach((page) => result.addPage(page));
  }
  return save(result);
}

export async function selectPdfPages(bytes: Uint8Array, range: string): Promise<Uint8Array> {
  enforcePdfLimits([bytes]);
  const source = await loadPdf(bytes);
  if (source.getPageCount() > PDF_LIMITS.pages) throw new Error(`The PDF must have ${PDF_LIMITS.pages} pages or fewer.`);
  const indices = parsePageRanges(range, source.getPageCount());
  const result = await PDFDocument.create();
  const pages = await result.copyPages(source, indices);
  pages.forEach((page) => result.addPage(page));
  return save(result);
}

export async function deletePdfPages(bytes: Uint8Array, range: string): Promise<Uint8Array> {
  enforcePdfLimits([bytes]);
  const source = await loadPdf(bytes);
  if (source.getPageCount() > PDF_LIMITS.pages) throw new Error(`The PDF must have ${PDF_LIMITS.pages} pages or fewer.`);
  const indices = parsePageRanges(range, source.getPageCount());
  if (indices.length === source.getPageCount()) throw new PdfSettingError('ranges', 'At least one page must remain in the PDF.');
  const removed = new Set(indices);
  const retained = source.getPageIndices().filter((index) => !removed.has(index));
  const result = await PDFDocument.create();
  const pages = await result.copyPages(source, retained);
  pages.forEach((page) => result.addPage(page));
  return save(result);
}

export async function rotatePdfPages(bytes: Uint8Array, range: string, rotation: 90 | 180 | 270): Promise<Uint8Array> {
  enforcePdfLimits([bytes]);
  const source = await loadPdf(bytes);
  if (source.getPageCount() > PDF_LIMITS.pages) throw new Error(`The PDF must have ${PDF_LIMITS.pages} pages or fewer.`);
  const indices = parsePageRanges(range, source.getPageCount());
  for (const index of indices) {
    const page = source.getPage(index);
    const current = page.getRotation().angle;
    page.setRotation(degrees((current + rotation) % 360));
  }
  return save(source);
}

export async function splitPdf(bytes: Uint8Array, pagesPerPart: number): Promise<Array<{ name: string; bytes: Uint8Array }>> {
  enforcePdfLimits([bytes]);
  if (!Number.isInteger(pagesPerPart) || pagesPerPart < 1 || pagesPerPart > 100) {
    throw new PdfSettingError('pagesPerPart', 'Choose from 1 to 100 pages per part.');
  }
  const source = await loadPdf(bytes);
  if (source.getPageCount() > PDF_LIMITS.pages) throw new Error(`The PDF must have ${PDF_LIMITS.pages} pages or fewer.`);
  const partCount = Math.ceil(source.getPageCount() / pagesPerPart);
  if (partCount > PDF_LIMITS.splitParts) throw new PdfSettingError('pagesPerPart', `Choose more pages per part so the operation creates no more than ${PDF_LIMITS.splitParts} files.`);
  const parts: Array<{ name: string; bytes: Uint8Array }> = [];
  for (let start = 0; start < source.getPageCount(); start += pagesPerPart) {
    const result = await PDFDocument.create();
    const indices = Array.from({ length: Math.min(pagesPerPart, source.getPageCount() - start) }, (_, offset) => start + offset);
    const pages = await result.copyPages(source, indices);
    pages.forEach((page) => result.addPage(page));
    parts.push({ name: `part-${String(parts.length + 1).padStart(2, '0')}.pdf`, bytes: await save(result) });
  }
  return parts;
}

export async function jpgsToPdf(images: Uint8Array[]): Promise<Uint8Array> {
  if (images.length === 0) throw new Error('Choose at least one JPEG image.');
  if (images.length > PDF_LIMITS.files) throw new Error(`Choose no more than ${PDF_LIMITS.files} images.`);
  if (images.some((image) => image.byteLength > PDF_LIMITS.fileBytes)) throw new Error('Each image must be 25 MB or smaller.');
  if (images.reduce((sum, image) => sum + image.byteLength, 0) > PDF_LIMITS.totalBytes) throw new Error('The combined images must be 40 MB or smaller.');
  const result = await PDFDocument.create();
  let totalPixels = 0;
  for (const bytes of images) {
    let image;
    try {
      image = await result.embedJpg(bytes);
    } catch {
      throw new Error('A selected file is not a supported JPEG image. Use .jpg or .jpeg files.');
    }
    const pixels = image.width * image.height;
    totalPixels += pixels;
    if (image.width > 10_000 || image.height > 10_000 || totalPixels > PDF_LIMITS.imagePixels) {
      throw new Error('JPEG images must be no larger than 10,000 pixels on either side and 40 megapixels combined.');
    }
    const page = result.addPage([image.width, image.height]);
    page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
  }
  return save(result);
}

export async function runPdfTask(task: PdfTask, files: Uint8Array[], options: PdfTaskOptions = {}) {
  switch (task) {
    case 'merge':
      return [{ name: 'merged.pdf', bytes: await mergePdfs(files) }];
    case 'split':
      if (files.length !== 1) throw new Error('Choose one PDF to split.');
      return splitPdf(files[0], options.pagesPerPart ?? 1);
    case 'rotate':
      if (files.length !== 1) throw new Error('Choose one PDF to rotate.');
      return [{ name: 'rotated.pdf', bytes: await rotatePdfPages(files[0], options.ranges ?? '', options.rotation ?? 90) }];
    case 'extract':
      if (files.length !== 1) throw new Error('Choose one PDF to extract pages from.');
      return [{ name: 'extracted-pages.pdf', bytes: await selectPdfPages(files[0], options.ranges ?? '') }];
    case 'delete':
      if (files.length !== 1) throw new Error('Choose one PDF to remove pages from.');
      return [{ name: 'pages-removed.pdf', bytes: await deletePdfPages(files[0], options.ranges ?? '') }];
    case 'jpg-to-pdf':
      return [{ name: 'images.pdf', bytes: await jpgsToPdf(files) }];
    default: {
      const unknownTask: never = task;
      throw new Error(`Unsupported PDF operation: ${String(unknownTask)}`);
    }
  }
}
