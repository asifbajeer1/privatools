import React, { useCallback, useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { processCsv, type CsvCleaningOptions, type CsvCleaningResult } from '../../lib/csv';
import SiteLayout from '../../components/SiteLayout';
import ToolPageFrame, { LocalProcessingNote } from '../../components/ToolPageFrame';

const MAX_INPUT_CHARACTERS = 2_500_000;
const MAIN_THREAD_FALLBACK_LIMIT = 250_000;
type CsvWorkerResponse = { id: number; result?: CsvCleaningResult; error?: string };

export default function CSVCleanerTool() {
  const [rawCsv, setRawCsv] = useState('');
  const [cleanedCsv, setCleanedCsv] = useState('');
  const [removeDuplicates, setRemoveDuplicates] = useState(true);
  const [trimSpaces, setTrimSpaces] = useState(true);
  const [removeEmptyRows, setRemoveEmptyRows] = useState(true);
  const [hasHeaders, setHasHeaders] = useState(true);
  const [exportOriginalValues, setExportOriginalValues] = useState(false);
  const [stats, setStats] = useState<{ original: number; cleaned: number; removed: number } | null>(null);
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const readingRef = useRef(false);
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);
  const inputRevisionRef = useRef(0);

  const ensureWorker = useCallback(() => {
    if (workerRef.current) return workerRef.current;
    try {
      const worker = new Worker(new URL('../../workers/csv-cleaner.worker.ts', import.meta.url), { type: 'module' });
      workerRef.current = worker;
      worker.onmessage = (event: MessageEvent<CsvWorkerResponse>) => {
        if (event.data.id !== requestIdRef.current) return;
        setIsProcessing(false);
        setError(event.data.error ?? '');
        setCleanedCsv(event.data.result?.csv ?? '');
        setStats(event.data.result?.stats ?? null);
      };
      worker.onerror = (event) => {
        event.preventDefault();
        worker.terminate();
        workerRef.current = null;
        setIsProcessing(false);
        setError('Background CSV processing failed. Your CSV remains in this tab; try again or use a supported browser.');
      };
      return worker;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    ensureWorker();
    return () => {
      requestIdRef.current += 1;
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, [ensureWorker]);

  const invalidateResult = () => {
    requestIdRef.current += 1;
    workerRef.current?.terminate();
    workerRef.current = null;
    setIsProcessing(false);
    setCleanedCsv('');
    setStats(null);
    setError('');
  };

  const processCSV = () => {
    if (readingRef.current || !rawCsv.trim()) return;
    setError('');
    const options: CsvCleaningOptions = {
      trimCells: trimSpaces,
      removeEmptyRows,
      removeDuplicates,
      hasHeaders,
      protectFormulas: !exportOriginalValues,
    };
    setCleanedCsv('');
    setStats(null);
    const worker = ensureWorker();
    if (worker) {
      const id = ++requestIdRef.current;
      setIsProcessing(true);
      try {
        worker.postMessage({ id, input: rawCsv, options });
        return;
      } catch {
        worker.terminate();
        workerRef.current = null;
        setIsProcessing(false);
      }
    }

    if (rawCsv.length > MAIN_THREAD_FALLBACK_LIMIT) {
      setError('Background processing is not ready or available for this CSV. Your input is unchanged; try again shortly or use a supported browser.');
      return;
    }
    try {
      const result = processCsv(rawCsv, options);
      setCleanedCsv(result.csv);
      setStats(result.stats);
    } catch (cause) {
      setCleanedCsv('');
      setStats(null);
      setError(cause instanceof Error ? cause.message : 'This CSV could not be parsed.');
    }
  };

  const handleDownload = () => {
    const blob = new Blob([`\uFEFF${cleanedCsv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'cleaned_data.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <SiteLayout prototype footerNote="CSV processing runs in your browser tab.">
      <Head>
        <title>CSV Data Cleaner | PrivaTools</title>
        <meta name="description" content="Clean CSV data in this browser tab. Formula-like cells are protected in the downloaded spreadsheet." />
      </Head>

      <ToolPageFrame
        title="CSV Data Cleaner"
        category="Excel & data"
        toolHref="/excel/csv-cleaner"
        icon="▤"
        description="For spreadsheet users: tidy CSV text or a selected CSV file by trimming cells, removing blank rows and deduplicating records."
        instructions={[
          'Paste CSV text or choose a local .csv file and select cleanup options.',
          'Keep the header option enabled when the first row contains column names.',
          'Clean the data, review the output and download the CSV.',
        ]}
        relatedHref="/text/word-counter"
        relatedTitle="Word & Character Counter"
        faqs={[
          {
            question: 'Can I upload a spreadsheet file?',
            answer: 'You can select a local CSV text file. XLS/XLSX workbook files are not supported.',
          },
          {
            question: 'What happens to formula-like cells?',
            answer:
              'By default, downloaded values that begin with spreadsheet formula markers are prefixed with an apostrophe. The advanced original-values option disables that protection and warns that spreadsheet software may run formulas from the data.',
          },
        ]}
      >
        <LocalProcessingNote>CSV is cleaned in this browser tab.</LocalProcessingNote>

        <div className="tool-interface workbench-editors rounded-2xl border shadow-[0_1px_3px_rgba(15,30,54,0.05)]">
          <div className="workbench-stack">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-blue-600 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <h2 className="pilot-section-title">Input CSV</h2>
            </div>
            <p className="workbench-hint m-0">Choose a CSV file or paste CSV text.</p>

            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 space-y-2">
              <label htmlFor="csv-file" className="block text-sm font-semibold text-slate-800">
                Choose a local CSV file (up to 2.5 million characters):
              </label>
              <input
                id="csv-file"
                type="file"
                accept=".csv,text/csv"
                className="block w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm text-slate-800 file:mr-3 file:rounded-lg file:border-0 file:bg-[#2563EB] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white cursor-pointer"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  const revision = ++inputRevisionRef.current;
                  invalidateResult();
                  readingRef.current = false;
                  setIsReading(false);
                  const validName = file.name.toLowerCase().endsWith('.csv');
                  if (!validName || file.size > MAX_INPUT_CHARACTERS * 4) {
                    setError(
                      !validName
                        ? 'Choose a .csv text file. XLS/XLSX workbooks are not supported.'
                        : 'This file exceeds the supported size. Choose a CSV under 10 MB.',
                    );
                    event.target.value = '';
                    return;
                  }
                  readingRef.current = true;
                  setIsReading(true);
                  try {
                    const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
                    if (revision !== inputRevisionRef.current) return;
                    if (text.length > MAX_INPUT_CHARACTERS) throw new Error('This file contains more than 2.5 million characters.');
                    invalidateResult();
                    setRawCsv(text);
                    setError('');
                  } catch (cause) {
                    if (revision === inputRevisionRef.current) {
                      setError(cause instanceof Error ? cause.message : 'This file is not valid UTF-8 CSV text.');
                      event.target.value = '';
                    }
                  } finally {
                    if (revision === inputRevisionRef.current) {
                      readingRef.current = false;
                      setIsReading(false);
                    }
                  }
                }}
              />
            </div>

            <div>
              <label htmlFor="raw-csv" className="block text-sm font-semibold text-slate-800 mb-2">
                Or paste CSV content:
              </label>
              <textarea
                id="raw-csv"
                rows={10}
                value={rawCsv}
                onChange={(e) => {
                  const value = e.target.value;
                  inputRevisionRef.current += 1;
                  readingRef.current = false;
                  setIsReading(false);
                  invalidateResult();
                  if (value.length > MAX_INPUT_CHARACTERS) {
                    setError('CSV input is limited to 2.5 million characters.');
                    return;
                  }
                  setError('');
                  setRawCsv(value);
                  setCleanedCsv('');
                  setStats(null);
                }}
                placeholder={'Name, Email, City\nJohn, john@example.com, Karachi \nJohn, john@example.com, Karachi '}
                className="w-full px-4 py-3 border border-slate-300 rounded-xl font-mono text-xs text-slate-800 resize-y"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-xl">
              <p className="col-span-full text-sm font-bold text-slate-800 m-0">Cleanup options</p>
              <label className="flex items-start gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={removeDuplicates}
                  onChange={(e) => {
                    setRemoveDuplicates(e.target.checked);
                    invalidateResult();
                  }}
                  className="mt-0.5 w-4 h-4 shrink-0 text-blue-600 rounded border-slate-300"
                />
                <span>Remove Duplicate Rows</span>
              </label>
              <label className="flex items-start gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={trimSpaces}
                  onChange={(e) => {
                    setTrimSpaces(e.target.checked);
                    invalidateResult();
                  }}
                  className="mt-0.5 w-4 h-4 shrink-0 text-blue-600 rounded border-slate-300"
                />
                <span>Trim Cell Whitespace</span>
              </label>
              <label className="flex items-start gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={removeEmptyRows}
                  onChange={(e) => {
                    setRemoveEmptyRows(e.target.checked);
                    invalidateResult();
                  }}
                  className="mt-0.5 w-4 h-4 shrink-0 text-blue-600 rounded border-slate-300"
                />
                <span>Remove Empty Lines</span>
              </label>
              <label className="flex items-start gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasHeaders}
                  onChange={(e) => {
                    setHasHeaders(e.target.checked);
                    invalidateResult();
                  }}
                  className="mt-0.5 w-4 h-4 shrink-0 text-blue-600 rounded border-slate-300"
                />
                <span>First row is a header</span>
              </label>
            </div>

            <fieldset className="space-y-2.5 rounded-xl border border-slate-200 p-4">
              <legend className="px-1.5 text-sm font-bold text-slate-800 inline-flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-blue-600" strokeWidth={1.75} aria-hidden="true" />
                <span>Download safety</span>
              </legend>
              <label htmlFor="export-original-values" className="flex items-start gap-3 text-sm text-slate-700 cursor-pointer">
                <input
                  id="export-original-values"
                  type="checkbox"
                  checked={exportOriginalValues}
                  onChange={(event) => {
                    setExportOriginalValues(event.target.checked);
                    invalidateResult();
                  }}
                  className="mt-0.5 h-4 w-4 shrink-0"
                />
                <span>Advanced: export original formula-like values</span>
              </label>
              {exportOriginalValues ? (
                <p role="alert" className="flex items-start gap-2 rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950 m-0">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
                  <span>
                    Warning: values beginning with spreadsheet formula markers will not be protected. Opening this file in spreadsheet software may run formulas from the data. Use this only when you trust the source and need the original values.
                  </span>
                </p>
              ) : (
                <p className="text-xs text-slate-600 m-0">
                  Default: downloaded cells beginning with formula markers are prefixed with an apostrophe to reduce spreadsheet formula injection risk. This changes those cell values.
                </p>
              )}
            </fieldset>

            <div className="pilot-actions">
              <button
                onClick={processCSV}
                type="button"
                disabled={!rawCsv.trim() || isProcessing || isReading}
                className="button-primary inline-flex items-center gap-2"
              >
                {isProcessing ? (
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Sparkles className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>Clean Data</span>
              </button>

              {isProcessing && (
                <button
                  type="button"
                  className="pilot-secondary inline-flex items-center gap-1.5"
                  onClick={invalidateResult}
                >
                  <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  <span>Cancel cleaning</span>
                </button>
              )}
            </div>

            {error && (
              <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-300 bg-rose-50 p-3 text-sm font-medium text-rose-700 m-0">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
                <span>{error}</span>
              </p>
            )}
            {isReading && (
              <p role="status" className="flex items-center gap-2 text-sm text-slate-600 m-0">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>Reading CSV locally…</span>
              </p>
            )}
            {isProcessing && (
              <p role="status" className="flex items-center gap-2 text-sm text-blue-600 font-medium m-0">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>Cleaning CSV locally…</span>
              </p>
            )}
          </div>

          <div className="workbench-stack">
            <div className="pilot-editor-heading">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <h2 className="pilot-section-title">Result</h2>
              </div>
              <button
                onClick={handleDownload}
                type="button"
                disabled={!cleanedCsv}
                className="pilot-secondary workbench-download inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{exportOriginalValues ? 'Download CSV (original values — advanced)' : 'Download CSV'}</span>
              </button>
            </div>

            <label htmlFor="cleaned-csv" className="block text-sm font-medium text-slate-700">
              Cleaned CSV Result ({exportOriginalValues ? 'original values' : 'spreadsheet formulas protected'}):
            </label>
            <textarea
              id="cleaned-csv"
              rows={10}
              readOnly
              value={cleanedCsv}
              placeholder="Cleaned CSV output will appear here..."
              className="w-full px-4 py-3 border border-slate-200 bg-slate-50 rounded-xl font-mono text-xs text-slate-800 resize-y"
            />

            {stats ? (
              <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                <div>
                  <span>
                    Original Rows: <strong className="block text-sm text-slate-800 tabular-nums">{stats.original}</strong>
                  </span>
                </div>
                <div>
                  <span>
                    Cleaned Rows: <strong className="block text-sm text-slate-800 tabular-nums">{stats.cleaned}</strong>
                  </span>
                </div>
                <div className="text-emerald-700">
                  <span>
                    Removed: <strong className="block text-sm tabular-nums">{stats.removed}</strong>
                  </span>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </ToolPageFrame>
    </SiteLayout>
  );
}
