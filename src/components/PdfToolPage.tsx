import React, { useEffect, useMemo, useRef, useState } from 'react';
import Head from 'next/head';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Play,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import SiteLayout from './SiteLayout';
import ToolPageFrame, { LocalProcessingNote } from './ToolPageFrame';
import type { PdfTask, PdfTaskOptions } from '../lib/pdf/operations';

type ToolDefinition = {
  task: PdfTask;
  title: string;
  href: string;
  description: string;
  icon: string;
  accept: string;
  multiple: boolean;
  button: string;
  fileHelp: string;
  notes: string[];
};

const definitions: Record<PdfTask, ToolDefinition> = {
  merge: {
    task: 'merge',
    title: 'Merge PDF',
    href: '/pdf/merge',
    description: 'Combine PDF files in the order you choose into one document.',
    icon: '▤',
    accept: '.pdf,application/pdf',
    multiple: true,
    button: 'Merge PDFs',
    fileHelp: 'Choose 2–20 PDF files',
    notes: [
      'The edited copy may lose document-level features. For confidential documents, use a dedicated sanitization workflow. Retained pages can still contain hidden content or references to other pages.',
    ],
  },
  split: {
    task: 'split',
    title: 'Split PDF',
    href: '/pdf/split',
    description: 'Divide a PDF into separate downloaded parts with a chosen number of consecutive pages in each part.',
    icon: '⫶',
    accept: '.pdf,application/pdf',
    multiple: false,
    button: 'Split PDF',
    fileHelp: 'Choose one PDF. Each output part will contain the selected number of consecutive pages.',
    notes: ['Each part is downloaded separately; the page content is copied.'],
  },
  rotate: {
    task: 'rotate',
    title: 'Rotate PDF Pages',
    href: '/pdf/rotate',
    description: 'Rotate selected pages clockwise by 90, 180 or 270 degrees.',
    icon: '↻',
    accept: '.pdf,application/pdf',
    multiple: false,
    button: 'Rotate pages',
    fileHelp: 'Choose one PDF, then enter page numbers such as 1, 3-5.',
    notes: ['Rotation changes page orientation metadata; it does not rasterize page contents.'],
  },
  extract: {
    task: 'extract',
    title: 'Extract PDF Pages',
    href: '/pdf/extract-pages',
    description: 'Keep selected 1-based pages and create one new PDF containing only those pages.',
    icon: '⇱',
    accept: '.pdf,application/pdf',
    multiple: false,
    button: 'Extract pages',
    fileHelp: 'Choose one PDF, then enter page numbers such as 1, 3-5.',
    notes: ['Page content is copied; document-level features may not be retained.'],
  },
  delete: {
    task: 'delete',
    title: 'Delete PDF Pages',
    href: '/pdf/delete-pages',
    description: 'Remove selected 1-based pages and keep the remaining pages in one downloaded PDF.',
    icon: '−',
    accept: '.pdf,application/pdf',
    multiple: false,
    button: 'Delete pages',
    fileHelp: 'Choose one PDF, then enter page numbers to remove, such as 2, 4-6.',
    notes: [],
  },
  'jpg-to-pdf': {
    task: 'jpg-to-pdf',
    title: 'JPG to PDF',
    href: '/pdf/jpg-to-pdf',
    description: 'Place JPEG images in one PDF, with one image per page in the chosen order.',
    icon: '▧',
    accept: '.jpg,.jpeg,image/jpeg',
    multiple: true,
    button: 'Create PDF',
    fileHelp: 'Choose 1–20 JPEG images. Each image becomes one page, in the order below.',
    notes: [
      'Only JPEG images are supported. PNG, HEIC and animated images are not converted.',
      'Page dimensions match each image’s pixel dimensions.',
    ],
  },
};

type OutputFile = { name: string; bytes: Uint8Array };
type DownloadableOutput = OutputFile & { url: string };

export default function PdfToolPage({ task }: { task: PdfTask }) {
  const config = definitions[task];
  const [files, setFiles] = useState<File[]>([]);
  const [outputs, setOutputs] = useState<DownloadableOutput[]>([]);
  const [error, setError] = useState('');
  const [errorField, setErrorField] = useState<'ranges' | 'pagesPerPart'>();
  const [isProcessing, setIsProcessing] = useState(false);
  const [ranges, setRanges] = useState('1');
  const [rotation, setRotation] = useState<90 | 180 | 270>(90);
  const [pagesPerPart, setPagesPerPart] = useState(10);
  const [acknowledgeDocumentLimits, setAcknowledgeDocumentLimits] = useState(false);
  const workerRef = useRef<Worker | null>(null);
  const outputUrlsRef = useRef<string[]>([]);
  const requestId = useRef(0);
  const selectedFileList = useRef<HTMLUListElement>(null);
  const reorderedFocus = useRef<number | null>(null);

  useEffect(() => {
    if (reorderedFocus.current === null) return;
    selectedFileList.current?.children[reorderedFocus.current]?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    reorderedFocus.current = null;
  }, [files]);

  const clearOutputs = () => {
    outputUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    outputUrlsRef.current = [];
    setOutputs([]);
  };

  const invalidateCurrentOperation = () => {
    requestId.current += 1;
    workerRef.current?.terminate();
    workerRef.current = null;
    setIsProcessing(false);
    setError('');
    setErrorField(undefined);
    clearOutputs();
  };

  useEffect(() => () => {
    requestId.current += 1;
    workerRef.current?.terminate();
    outputUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const rangeLabel = task === 'extract' ? 'Pages to keep' : task === 'delete' ? 'Pages to remove' : 'Page numbers or ranges';
  const totalBytes = useMemo(() => files.reduce((sum, file) => sum + file.size, 0), [files]);

  const updateFiles = (selected: File[]) => {
    invalidateCurrentOperation();
    setError('');
    setAcknowledgeDocumentLimits(false);
    const limited = selected.slice(0, 20);
    const isJpg = task === 'jpg-to-pdf';
    const invalid = limited.find((file) => {
      const nameOk = isJpg ? /\.jpe?g$/i.test(file.name) : /\.pdf$/i.test(file.name);
      const mimeOk = !file.type || (isJpg ? file.type === 'image/jpeg' : file.type === 'application/pdf');
      return !nameOk || !mimeOk || file.size === 0 || file.size > 25 * 1024 * 1024;
    });
    if (selected.length > 20) {
      setFiles([]);
      setError('Choose no more than 20 files at a time.');
      return;
    }
    if (invalid) {
      setFiles([]);
      setError(`“${invalid.name}” is empty, too large, or not a supported ${isJpg ? 'JPEG image' : 'PDF'}.`);
      return;
    }
    if (!config.multiple && limited.length > 1) {
      setFiles([]);
      setError('Choose one file for this operation.');
      return;
    }
    setFiles(limited);
  };

  const moveFile = (index: number, offset: -1 | 1, button: HTMLButtonElement) => {
    const nextIndex = index + offset;
    if (nextIndex < 0 || nextIndex >= files.length) return;
    if (document.activeElement === button) reorderedFocus.current = nextIndex;
    setFiles((current) => {
      const reordered = [...current];
      [reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]];
      return reordered;
    });
    invalidateCurrentOperation();
    setError('');
  };

  const run = async () => {
    setError('');
    setErrorField(undefined);
    clearOutputs();
    if (files.length === 0) {
      setError('Choose a file to get started.');
      return;
    }
    if (task !== 'jpg-to-pdf' && !acknowledgeDocumentLimits) {
      setError('Review and acknowledge the document feature limitation before processing.');
      return;
    }
    if (task === 'merge' && files.length < 2) {
      setError('Choose at least two PDF files.');
      return;
    }
    if (totalBytes > 40 * 1024 * 1024) {
      setError('The combined input must be 40 MB or smaller.');
      return;
    }
    setIsProcessing(true);
    const id = ++requestId.current;
    try {
      const buffers = await Promise.all(files.map((file) => file.arrayBuffer()));
      if (id !== requestId.current) return;
      const worker = new Worker(new URL('../workers/pdf-tools.worker.ts', import.meta.url), { type: 'module' });
      workerRef.current = worker;
      worker.onmessage = (event: MessageEvent<{ id: number; output?: OutputFile[]; error?: string; field?: 'ranges' | 'pagesPerPart' }>) => {
        if (event.data.id !== requestId.current) return;
        worker.terminate();
        workerRef.current = null;
        setIsProcessing(false);
        if (event.data.error) {
          setErrorField(event.data.field);
          setError(event.data.error);
          return;
        }
        const next = event.data.output ?? [];
        const namedOutputs = next.map((output) => ({
          ...output,
          name: task === 'split' ? `${files[0].name.replace(/\.pdf$/i, '')}-${output.name}` : output.name,
        }));
        const urls = namedOutputs.map((output) => URL.createObjectURL(new Blob([output.bytes as BlobPart], { type: 'application/pdf' })));
        outputUrlsRef.current = urls;
        setOutputs(namedOutputs.map((output, index) => ({ ...output, url: urls[index] })));
      };
      worker.onerror = () => {
        if (id !== requestId.current) return;
        worker.terminate();
        workerRef.current = null;
        setIsProcessing(false);
        setError('Background PDF processing failed. Your files remain in this tab. Try a supported browser or smaller files.');
      };
      const options: PdfTaskOptions = { ranges, rotation, pagesPerPart };
      worker.postMessage({ id, task, files: buffers, options }, buffers);
    } catch {
      if (id !== requestId.current) return;
      workerRef.current?.terminate();
      workerRef.current = null;
      setIsProcessing(false);
      setError('The browser could not start background processing. Your files were not sent to a server.');
    }
  };

  const cancel = () => {
    requestId.current += 1;
    workerRef.current?.terminate();
    workerRef.current = null;
    setIsProcessing(false);
    setError('Processing cancelled. Input files remain selected.');
  };

  return (
    <SiteLayout prototype footerNote="PDF processing runs in a temporary browser worker.">
      <Head>
        <title>{config.title} | PrivaTools</title>
        <meta name="description" content={`${config.description} Files are processed in a browser worker with stated size limits.`} />
      </Head>
      <ToolPageFrame
        title={config.title}
        category="PDF tools"
        toolHref={config.href}
        icon={config.icon}
        description={config.description}
        instructions={
          task === 'merge'
            ? [
                'Select your PDFs and arrange them in the order they should appear.',
                'Review and acknowledge the document feature warning.',
                'Merge the files and download the combined PDF.',
              ]
            : [
                config.fileHelp,
                'Review the file list and available options.',
                'Run the operation and download the generated PDF.',
              ]
        }
        relatedHref={task === 'merge' ? '/pdf/split' : '/pdf/merge'}
        relatedTitle={task === 'merge' ? 'Split PDF' : 'Merge PDF files'}
        faqs={[
          {
            question: 'Are my documents uploaded?',
            answer:
              'The selected files are read in this browser tab and passed to a temporary same-origin browser worker. This source-level implementation does not send document contents to a processing service; deployed hosting/network behavior must be verified separately.',
          },
          {
            question: 'Which PDFs are supported?',
            answer:
              'Unencrypted PDFs with up to 250 pages are supported. These page-copy operations may not preserve document-level forms, attachments, outlines, scripts or metadata.',
          },
        ]}
      >
        <LocalProcessingNote>
          {task === 'merge' ? 'Your files are processed in a temporary browser worker.' : 'Files are processed in a browser worker.'}
        </LocalProcessingNote>

        <section
          className={
            task === 'merge'
              ? 'tool-interface pilot-merge space-y-6 rounded-2xl border shadow-[0_1px_3px_rgba(15,30,54,0.05)]'
              : 'tool-interface pdf-workbench space-y-5 rounded-2xl border shadow-[0_1px_3px_rgba(15,30,54,0.05)]'
          }
          aria-label={`${config.title} controls`}
        >
          {/* File Upload Area */}
          <div className="pilot-pdf-picker rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 sm:p-5 space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0" aria-hidden="true">
                <UploadCloud className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <label htmlFor="pdf-files" className="block text-sm font-bold text-slate-800">
                  {config.fileHelp}
                </label>
                <p id="merge-file-limits" className="text-xs sm:text-sm text-slate-600">
                  {task === 'merge'
                    ? 'Up to 25 MB per file, 40 MB and 250 pages combined. Use PDFs without password protection.'
                    : task === 'jpg-to-pdf'
                      ? 'Up to 25 MB per image and 40 MB combined. Each edge can be up to 10,000 pixels, with 40 megapixels across all images.'
                      : 'Use an unencrypted PDF up to 25 MB and 250 pages.'}
                </p>
              </div>
            </div>

            <input
              id="pdf-files"
              aria-describedby="merge-file-limits"
              type="file"
              accept={config.accept}
              multiple={config.multiple}
              onChange={(event) => updateFiles(Array.from(event.currentTarget.files ?? []))}
              className="block w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-800 file:mr-4 file:rounded-lg file:border-0 file:bg-[#2563EB] file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-white cursor-pointer"
            />

            {files.length === 0 && (
              <p className="text-xs text-slate-500 pt-1">
                No files selected yet. Selected files stay in memory inside this browser tab.
              </p>
            )}

            {files.length > 0 && (
              <div className="pdf-selection rounded-xl border border-slate-200 bg-white p-4 space-y-3" aria-label="Selected files">
                <div className="flex items-center justify-between gap-2">
                  {task === 'merge' ? (
                    <p className="eyebrow m-0">Merge order</p>
                  ) : task === 'jpg-to-pdf' ? (
                    <p className="text-sm font-bold text-slate-800 m-0">Page order</p>
                  ) : (
                    <p className="text-sm font-bold text-slate-800 m-0">Selected document</p>
                  )}
                  <span className="text-xs font-semibold text-slate-600 tabular-nums">
                    {files.length} {files.length === 1 ? 'file' : 'files'} · {(totalBytes / 1024 / 1024).toFixed(2)} MB
                  </span>
                </div>

                <ul ref={selectedFileList} className="space-y-2 text-sm">
                  {files.map((file, index) => (
                    <li
                      key={`${file.name}-${index}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5"
                    >
                      <span className="pdf-file-name inline-flex items-center gap-2 font-medium text-slate-800 break-all min-w-0">
                        <FileText className="w-4 h-4 text-blue-600 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>
                          <span className="tabular-nums font-semibold mr-1">{index + 1}.</span>
                          {file.name}
                        </span>
                      </span>
                      <span className="pdf-file-size text-xs text-slate-500 tabular-nums">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                      </span>
                      {config.multiple && (
                        <span className="pdf-order-actions flex gap-2">
                          <button
                            type="button"
                            className="category-tab inline-flex items-center gap-1.5"
                            aria-label={`Move ${file.name} up (item ${index + 1})`}
                            disabled={isProcessing || index === 0}
                            onClick={(event) => moveFile(index, -1, event.currentTarget)}
                          >
                            <span className="pdf-order-label">Move up</span>
                            <ArrowUp className="pdf-order-arrow w-4 h-4" strokeWidth={2} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="category-tab inline-flex items-center gap-1.5"
                            aria-label={`Move ${file.name} down (item ${index + 1})`}
                            disabled={isProcessing || index === files.length - 1}
                            onClick={(event) => moveFile(index, 1, event.currentTarget)}
                          >
                            <span className="pdf-order-label">Move down</span>
                            <ArrowDown className="pdf-order-arrow w-4 h-4" strokeWidth={2} aria-hidden="true" />
                          </button>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-slate-600 tabular-nums m-0">Total: {(totalBytes / 1024 / 1024).toFixed(2)} MB</p>
              </div>
            )}
          </div>

          {/* Task-specific options */}
          {(task === 'rotate' || task === 'extract' || task === 'delete') && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-slate-800" htmlFor="pdf-page-range">
                  {rangeLabel}
                </label>
                <input
                  id="pdf-page-range"
                  value={ranges}
                  onChange={(event) => {
                    setRanges(event.target.value);
                    invalidateCurrentOperation();
                  }}
                  placeholder="1, 3-5"
                  className="mt-2 block w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-normal"
                  aria-invalid={Boolean(error && errorField === 'ranges')}
                  aria-describedby={error && errorField === 'ranges' ? 'page-range-help pdf-setting-error' : 'page-range-help'}
                />
                <span id="page-range-help" className="mt-1.5 block text-xs font-normal text-slate-600">
                  Use page numbers starting at 1, for example 1, 3-5. {task === 'delete' && 'Leave at least one page in the new PDF.'}
                </span>
                {error && errorField === 'ranges' && (
                  <p id="pdf-setting-error" role="alert" className="workbench-error flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                    <span>{error}</span>
                  </p>
                )}
              </div>
              {task === 'rotate' && (
                <label className="block text-sm font-semibold text-slate-800">
                  Clockwise rotation
                  <select
                    value={rotation}
                    onChange={(event) => {
                      setRotation(Number(event.target.value) as 90 | 180 | 270);
                      invalidateCurrentOperation();
                    }}
                    className="mt-2 block w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-normal"
                  >
                    <option value={90}>90°</option>
                    <option value={180}>180°</option>
                    <option value={270}>270°</option>
                  </select>
                </label>
              )}
            </div>
          )}

          {task === 'split' && (
            <div className="max-w-sm">
              <label htmlFor="pdf-part-size" className="block text-sm font-semibold text-slate-800">
                Pages in each output part
              </label>
              <input
                id="pdf-part-size"
                aria-invalid={Boolean(error && errorField === 'pagesPerPart')}
                aria-describedby={error && errorField === 'pagesPerPart' ? 'pdf-part-help pdf-setting-error' : 'pdf-part-help'}
                type="number"
                min="1"
                max="100"
                value={pagesPerPart}
                onChange={(event) => {
                  setPagesPerPart(Number(event.target.value));
                  invalidateCurrentOperation();
                }}
                className="mt-2 block w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-normal tabular-nums"
              />
              <p id="pdf-part-help" className="mt-1.5 text-xs text-slate-600">
                Choose 1–100 pages per part, up to 20 parts. The last part can have fewer pages.
              </p>
              {error && errorField === 'pagesPerPart' && (
                <p id="pdf-setting-error" role="alert" className="workbench-error flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>{error}</span>
                </p>
              )}
            </div>
          )}

          {config.notes.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-xs sm:text-sm text-slate-600">
              {config.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}

          {task !== 'jpg-to-pdf' && (
            <label className="pdf-acknowledgment flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                checked={acknowledgeDocumentLimits}
                onChange={(event) => {
                  setAcknowledgeDocumentLimits(event.target.checked);
                  invalidateCurrentOperation();
                }}
                className="mt-0.5 h-4 w-4 shrink-0"
              />
              <span className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
                <span>
                  {task === 'merge' ? (
                    <>
                      <strong className="block">Document features</strong>
                      I understand that merging may omit forms, attachments, outlines, scripts, or some metadata.
                    </>
                  ) : (
                    'I understand that document-level features such as forms, attachments, outlines, scripts and some metadata may not be preserved by this operation.'
                  )}
                </span>
              </span>
            </label>
          )}

          <div className="pdf-run-actions flex flex-wrap gap-3">
            <button
              type="button"
              onClick={run}
              disabled={isProcessing || files.length === 0}
              className="button-primary inline-flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isProcessing ? (
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Play className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              )}
              <span>{isProcessing ? 'Processing locally…' : config.button}</span>
            </button>
            {isProcessing && (
              <button type="button" onClick={cancel} className="pilot-secondary inline-flex items-center gap-1.5">
                <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                <span>Cancel</span>
              </button>
            )}
            {files.length > 0 && !isProcessing && (
              <button
                type="button"
                onClick={() => {
                  invalidateCurrentOperation();
                  setFiles([]);
                  setError('');
                }}
                className="pilot-secondary inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Clear files</span>
              </button>
            )}
          </div>

          {isProcessing && (
            <p role="status" aria-live="polite" className="flex items-center gap-2.5 rounded-xl bg-blue-50 p-3.5 text-sm font-medium text-blue-900">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>Working in a browser worker. Large documents may take a little while.</span>
            </p>
          )}

          {error && !errorField && (
            <p role="alert" className="rounded-lg flex items-start gap-2.5 border border-red-300 bg-red-50 p-3.5 text-sm font-medium text-red-900">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
              <span>{error}</span>
            </p>
          )}

          {task === 'merge' && (
            <p role="status" className="sr-only">
              {outputs.length > 0 ? 'Merged PDF ready to download.' : ''}
            </p>
          )}

          {outputs.length > 0 && (
            <section className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 sm:p-5 space-y-3" aria-labelledby="pdf-output-heading">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" strokeWidth={2} aria-hidden="true" />
                <h2 id="pdf-output-heading" className="text-base font-bold text-emerald-950 m-0">
                  Ready to download
                </h2>
              </div>
              {(task === 'extract' || task === 'delete') && (
                <p className="text-sm m-0">
                  {task === 'extract' ? 'New PDF with the pages you kept.' : 'New PDF with the selected pages removed.'}
                </p>
              )}
              <ul className="space-y-2">
                {outputs.map((output, index) => (
                  <li
                    key={output.name}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5"
                  >
                    <span className="break-all text-sm font-medium text-slate-800">
                      {task === 'split' && (
                        <strong className="block text-xs uppercase tracking-wider text-slate-600 mb-0.5 tabular-nums">
                          Part {index + 1} of {outputs.length}
                        </strong>
                      )}
                      {output.name}
                    </span>
                    <a className="button-primary inline-flex items-center gap-2" href={output.url} download={output.name}>
                      <Download className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                      <span>Download PDF</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </section>
      </ToolPageFrame>
    </SiteLayout>
  );
}
