import React, { useEffect, useMemo, useRef, useState } from 'react';
import Head from 'next/head';
import SiteLayout from './SiteLayout';
import ToolPageFrame, { LocalProcessingNote } from './ToolPageFrame';
import type { PdfTask, PdfTaskOptions } from '../lib/pdf/operations';

type ToolDefinition = {
  task: PdfTask;
  title: string;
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
    task: 'merge', title: 'Merge PDF', description: 'Combine PDF files in the order you choose into one document.', icon: '▤',
    accept: '.pdf,application/pdf', multiple: true, button: 'Merge PDFs', fileHelp: 'Choose 2–20 PDF files. The order below is the merge order.',
    notes: ['Each PDF can be up to 25 MB; combined input is capped at 40 MB and 250 pages.', 'Password-protected files are not supported.', 'Page content is copied. Document-level forms, attachments, outlines, scripts and metadata may not be retained.'],
  },
  split: {
    task: 'split', title: 'Split PDF', description: 'Divide a PDF into smaller documents by choosing how many pages belong in each part.', icon: '⫶',
    accept: '.pdf,application/pdf', multiple: false, button: 'Split PDF', fileHelp: 'Choose one PDF. Each output part will contain the selected number of consecutive pages.',
    notes: ['The PDF can be up to 25 MB and 250 pages.', 'Password-protected files are not supported.', 'Each part is downloaded separately; the page content is copied.'],
  },
  rotate: {
    task: 'rotate', title: 'Rotate PDF Pages', description: 'Rotate selected pages clockwise by 90, 180 or 270 degrees.', icon: '↻',
    accept: '.pdf,application/pdf', multiple: false, button: 'Rotate pages', fileHelp: 'Choose one PDF, then enter page numbers such as 1, 3-5.',
    notes: ['The PDF can be up to 25 MB and 250 pages.', 'Password-protected files are not supported.', 'Rotation changes page orientation metadata; it does not rasterize page contents.'],
  },
  extract: {
    task: 'extract', title: 'Extract PDF Pages', description: 'Create a new PDF containing only the pages you select.', icon: '⇱',
    accept: '.pdf,application/pdf', multiple: false, button: 'Extract pages', fileHelp: 'Choose one PDF, then enter page numbers such as 1, 3-5.',
    notes: ['The PDF can be up to 25 MB and 250 pages.', 'Password-protected files are not supported.', 'Page content is copied; document-level features may not be retained.'],
  },
  delete: {
    task: 'delete', title: 'Delete PDF Pages', description: 'Remove selected pages and download the remaining document.', icon: '−',
    accept: '.pdf,application/pdf', multiple: false, button: 'Delete pages', fileHelp: 'Choose one PDF, then enter page numbers to remove, such as 2, 4-6.',
    notes: ['The PDF can be up to 25 MB and 250 pages.', 'At least one page must remain.', 'Password-protected files are not supported; document-level features may not be retained.'],
  },
  'jpg-to-pdf': {
    task: 'jpg-to-pdf', title: 'JPG to PDF', description: 'Place JPEG images in one PDF, with one image per page in the chosen order.', icon: '▧',
    accept: '.jpg,.jpeg,image/jpeg', multiple: true, button: 'Create PDF', fileHelp: 'Choose up to 20 JPEG images. Each image becomes one page, in the order below.',
    notes: ['Each image can be up to 25 MB; combined input is capped at 40 MB.', 'Only JPEG images are supported. PNG, HEIC and animated images are not converted.', 'Page dimensions match each image’s pixel dimensions.'],
  },
};

type OutputFile = { name: string; bytes: Uint8Array };
type DownloadableOutput = OutputFile & { url: string };

export default function PdfToolPage({ task }: { task: PdfTask }) {
  const config = definitions[task];
  const [files, setFiles] = useState<File[]>([]);
  const [outputs, setOutputs] = useState<DownloadableOutput[]>([]);
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [ranges, setRanges] = useState('1');
  const [rotation, setRotation] = useState<90 | 180 | 270>(90);
  const [pagesPerPart, setPagesPerPart] = useState(10);
  const [acknowledgeDocumentLimits, setAcknowledgeDocumentLimits] = useState(false);
  const workerRef = useRef<Worker | null>(null);
  const outputUrlsRef = useRef<string[]>([]);
  const requestId = useRef(0);

  const clearOutputs = () => {
    outputUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    outputUrlsRef.current = [];
    setOutputs([]);
  };

  useEffect(() => () => {
    requestId.current += 1;
    workerRef.current?.terminate();
    outputUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const totalBytes = useMemo(() => files.reduce((sum, file) => sum + file.size, 0), [files]);

  const updateFiles = (selected: File[]) => {
    setError('');
    clearOutputs();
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

  const moveFile = (index: number, offset: -1 | 1) => {
    const nextIndex = index + offset;
    if (nextIndex < 0 || nextIndex >= files.length) return;
    setFiles((current) => {
      const reordered = [...current];
      [reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]];
      return reordered;
    });
    clearOutputs();
    setError('');
  };

  const run = async () => {
    setError('');
    clearOutputs();
    if (files.length === 0) {
      setError('Choose a file to get started.');
      return;
    }
    if (task !== 'jpg-to-pdf' && !acknowledgeDocumentLimits) {
      setError('Review and acknowledge the document feature limitation before processing.');
      return;
    }
    if ((task === 'merge' || task === 'jpg-to-pdf') && files.length < 2) {
      setError(`Choose at least two ${task === 'merge' ? 'PDF files' : 'JPEG images'}.`);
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
      worker.onmessage = (event: MessageEvent<{ id: number; output?: OutputFile[]; error?: string }>) => {
        if (event.data.id !== requestId.current) return;
        worker.terminate();
        workerRef.current = null;
        setIsProcessing(false);
        if (event.data.error) {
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
        worker.terminate();
        workerRef.current = null;
        setIsProcessing(false);
        setError('Background PDF processing failed. Your files remain in this tab. Try a supported browser or smaller files.');
      };
      const options: PdfTaskOptions = { ranges, rotation, pagesPerPart };
      worker.postMessage({ id, task, files: buffers, options }, buffers);
    } catch {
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
    <SiteLayout footerNote="PDF processing runs in a temporary browser worker.">
      <Head>
        <title>{config.title} | PrivaTools</title>
        <meta name="description" content={`${config.description} Files are processed in a browser worker with stated size limits.`} />
      </Head>
      <ToolPageFrame
        title={config.title}
        category="PDF tools"
        icon={config.icon}
        description={config.description}
        instructions={[config.fileHelp, 'Review the file list and available options.', 'Run the operation and download the generated PDF.']}
        relatedHref="/pdf/merge"
        relatedTitle="Merge PDF files"
        faqs={[
          { question: 'Are my documents uploaded?', answer: 'The selected files are read in this browser tab and passed to a temporary same-origin browser worker. This source-level implementation does not send document contents to a processing service; deployed hosting/network behavior must be verified separately.' },
          { question: 'Which PDFs are supported?', answer: 'Unencrypted PDFs with up to 250 pages are supported. These page-copy operations may not preserve document-level forms, attachments, outlines, scripts or metadata.' },
        ]}
      >
        <LocalProcessingNote>Selected files are processed in a same-origin browser worker. This tool caps each file at 25 MB, total input at 40 MB and PDFs at 250 pages. Hosting/network behavior has not been independently verified.</LocalProcessingNote>

        <section className="tool-interface space-y-6" aria-label={`${config.title} controls`}>
          <div className="space-y-3">
            <label htmlFor="pdf-files" className="block text-sm font-semibold text-slate-800">{config.fileHelp}</label>
            <input id="pdf-files" type="file" accept={config.accept} multiple={config.multiple} onChange={(event) => updateFiles(Array.from(event.currentTarget.files ?? []))} className="block w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-800 file:mr-4 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:font-semibold" />
            {files.length > 0 && <div className="rounded-xl border border-slate-200 bg-slate-50 p-4" aria-label="Selected files">
              <ul className="space-y-2 text-sm">{files.map((file, index) => <li key={`${file.name}-${index}`} className="flex flex-wrap items-center justify-between gap-2"><span className="break-all">{index + 1}. {file.name}</span><span className="text-slate-500">{(file.size / 1024 / 1024).toFixed(2)} MB</span>{config.multiple && <span className="flex gap-2"><button type="button" className="category-tab" aria-label={`Move ${file.name} up (item ${index + 1})`} disabled={isProcessing || index === 0} onClick={() => moveFile(index, -1)}>Move up</button><button type="button" className="category-tab" aria-label={`Move ${file.name} down (item ${index + 1})`} disabled={isProcessing || index === files.length - 1} onClick={() => moveFile(index, 1)}>Move down</button></span>}</li>)}</ul>
              <p className="mt-3 text-xs text-slate-600">Total: {(totalBytes / 1024 / 1024).toFixed(2)} MB</p>
            </div>}
          </div>

          {(task === 'rotate' || task === 'extract' || task === 'delete') && <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-slate-800">Page numbers or ranges
              <input value={ranges} onChange={(event) => setRanges(event.target.value)} placeholder="1, 3-5" className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2 font-normal" aria-describedby="page-range-help" />
              <span id="page-range-help" className="mt-1 block text-xs font-normal text-slate-600">Use 1-based page numbers separated by commas, for example 1, 3-5.</span>
            </label>
            {task === 'rotate' && <label className="block text-sm font-semibold text-slate-800">Clockwise rotation
              <select value={rotation} onChange={(event) => setRotation(Number(event.target.value) as 90 | 180 | 270)} className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2 font-normal"><option value={90}>90°</option><option value={180}>180°</option><option value={270}>270°</option></select>
            </label>}
          </div>}
          {task === 'split' && <label className="block max-w-sm text-sm font-semibold text-slate-800">Pages in each output part
            <input type="number" min="1" max="100" value={pagesPerPart} onChange={(event) => setPagesPerPart(Number(event.target.value))} className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2 font-normal" />
            <span className="mt-1 block text-xs font-normal text-slate-600">Creates up to 20 parts; download each part below.</span>
          </label>}

          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">{config.notes.map((note) => <li key={note}>{note}</li>)}</ul>
          {task !== 'jpg-to-pdf' && <label className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
            <input type="checkbox" checked={acknowledgeDocumentLimits} onChange={(event) => setAcknowledgeDocumentLimits(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0" />
            <span>I understand that document-level features such as forms, attachments, outlines, scripts and some metadata may not be preserved by this operation.</span>
          </label>}
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={run} disabled={isProcessing || files.length === 0} className="button-primary disabled:cursor-not-allowed disabled:opacity-50">{isProcessing ? 'Processing locally…' : config.button}</button>
            {isProcessing && <button type="button" onClick={cancel} className="category-tab">Cancel</button>}
            {files.length > 0 && !isProcessing && <button type="button" onClick={() => { setFiles([]); clearOutputs(); setError(''); }} className="category-tab">Clear files</button>}
          </div>
          {isProcessing && <p role="status" aria-live="polite" className="rounded-lg bg-blue-50 p-3 text-sm text-blue-900">Working in a browser worker. Large documents may take a little while.</p>}
          {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
          {outputs.length > 0 && <section className="rounded-xl border border-emerald-300 bg-emerald-50 p-4" aria-labelledby="pdf-output-heading">
            <h2 id="pdf-output-heading" className="font-semibold text-emerald-950">Ready to download</h2>
            <ul className="mt-3 space-y-2">{outputs.map((output) => <li key={output.name} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white p-3"><span className="break-all text-sm">{output.name}</span><a className="button-primary" href={output.url} download={output.name}>Download PDF</a></li>)}</ul>
          </section>}
        </section>
      </ToolPageFrame>
    </SiteLayout>
  );
}
