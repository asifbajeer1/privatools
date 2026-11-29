import React, { useCallback, useEffect, useRef, useState } from 'react';
import Head from 'next/head';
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

      <ToolPageFrame title="CSV Data Cleaner" category="Excel & data" icon="▤" description="For spreadsheet users: tidy CSV text or a selected CSV file by trimming cells, removing blank rows and deduplicating records." instructions={["Paste CSV text or choose a local .csv file and select cleanup options.", "Keep the header option enabled when the first row contains column names.", "Clean the data, review the output and download the CSV."]} relatedHref="/text/word-counter" relatedTitle="Word & Character Counter" faqs={[{ question: 'Can I upload a spreadsheet file?', answer: 'You can select a local CSV text file. XLS/XLSX workbook files are not supported.' }, { question: 'What happens to formula-like cells?', answer: 'By default, downloaded values that begin with spreadsheet formula markers are prefixed with an apostrophe. The advanced original-values option disables that protection and warns that spreadsheet software may run formulas from the data.' }]}>
        <LocalProcessingNote>CSV is cleaned in this browser tab.</LocalProcessingNote>

        <div className="tool-interface workbench-editors">
          <div className="workbench-stack">
            <h2 className="pilot-section-title">Input CSV</h2>
            <p className="workbench-hint">Choose a CSV file or paste CSV text.</p>
            <label htmlFor="csv-file" className="block text-sm font-medium text-slate-700 mb-2">Choose a local CSV file (up to 2.5 million characters):</label>
              <input
                id="csv-file"
                type="file"
                accept=".csv,text/csv"
                className="mb-4 block w-full rounded-lg border border-slate-300 p-3 text-sm"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  const revision = ++inputRevisionRef.current;
                  invalidateResult();
                  readingRef.current = false;
                  setIsReading(false);
                  const validName = file.name.toLowerCase().endsWith('.csv');
                  if (!validName || file.size > MAX_INPUT_CHARACTERS * 4) {
                    setError(!validName ? 'Choose a .csv text file. XLS/XLSX workbooks are not supported.' : 'This file exceeds the supported size. Choose a CSV under 10 MB.');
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
              <label htmlFor="raw-csv" className="block text-sm font-medium text-slate-700 mb-2">Or paste CSV content:</label>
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
                placeholder="Name, Email, City&#10;John, john@example.com, Karachi &#10;John, john@example.com, Karachi "
                className="w-full px-4 py-3 border border-slate-300 rounded-xl font-mono text-xs text-slate-800 focus:ring-2 focus:ring-blue-600 outline-none resize-y"
              />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-xl">
              <p className="col-span-full text-sm font-semibold text-slate-800">Cleanup options</p>
              <label className="flex items-start gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={removeDuplicates}
                  onChange={(e) => { setRemoveDuplicates(e.target.checked); invalidateResult(); }}
                  className="w-4 h-4 shrink-0 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                />
                <span>Remove Duplicate Rows</span>
              </label>
              <label className="flex items-start gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={trimSpaces}
                  onChange={(e) => { setTrimSpaces(e.target.checked); invalidateResult(); }}
                  className="w-4 h-4 shrink-0 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                />
                <span>Trim Cell Whitespace</span>
              </label>
              <label className="flex items-start gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={removeEmptyRows}
                  onChange={(e) => { setRemoveEmptyRows(e.target.checked); invalidateResult(); }}
                  className="w-4 h-4 shrink-0 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                />
                <span>Remove Empty Lines</span>
              </label>
              <label className="flex items-start gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasHeaders}
                  onChange={(e) => { setHasHeaders(e.target.checked); invalidateResult(); }}
                  className="w-4 h-4 shrink-0 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                />
                <span>First row is a header</span>
              </label>
            </div>

            <fieldset className="space-y-2 rounded-xl border border-slate-200 p-4">
              <legend className="px-1 text-sm font-semibold text-slate-800">Download safety</legend>
              <label htmlFor="export-original-values" className="flex items-start gap-3 text-sm text-slate-700">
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
                <p role="alert" className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">
                  Warning: values beginning with spreadsheet formula markers will not be protected. Opening this file in spreadsheet software may run formulas from the data. Use this only when you trust the source and need the original values.
                </p>
              ) : (
                <p className="text-xs text-slate-600">Default: downloaded cells beginning with formula markers are prefixed with an apostrophe to reduce spreadsheet formula injection risk. This changes those cell values.</p>
              )}
            </fieldset>

              <button
                onClick={processCSV}
                type="button"
                disabled={!rawCsv.trim() || isProcessing || isReading}
                className="button-primary"
              >
                Clean Data
              </button>
            {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
            {isReading && <p role="status">Reading CSV locally…</p>}
            {isProcessing && (
              <>
                <p role="status">Cleaning CSV locally…</p>
                <button type="button" className="pilot-secondary" onClick={invalidateResult}>Cancel cleaning</button>
              </>
            )}
          </div>
          <div className="workbench-stack">
            <h2 className="pilot-section-title">Result</h2>
            <label htmlFor="cleaned-csv" className="block text-sm font-medium text-slate-700 mb-2">Cleaned CSV Result ({exportOriginalValues ? 'original values' : 'spreadsheet formulas protected'}):</label>
              <textarea
                id="cleaned-csv"
                rows={10}
                readOnly
                value={cleanedCsv}
                placeholder="Cleaned CSV output will appear here..."
                className="w-full px-4 py-3 border border-slate-200 bg-slate-50 rounded-xl font-mono text-xs text-slate-800 outline-none resize-y"
              />
            {stats ? (
              <div className="text-xs text-slate-600 flex flex-wrap gap-3">
                <span>Original Rows: <strong>{stats.original}</strong></span>
                <span>Cleaned Rows: <strong>{stats.cleaned}</strong></span>
                <span className="text-emerald-700">Removed: <strong>{stats.removed}</strong></span>
              </div>
            ) : null}

              <button
                onClick={handleDownload}
                type="button"
                disabled={!cleanedCsv}
                className="pilot-secondary workbench-download"
              >
                {exportOriginalValues ? 'Download CSV (original values — advanced)' : 'Download CSV'}
              </button>
          </div>
        </div>
      </ToolPageFrame>
    </SiteLayout>
  );
}
