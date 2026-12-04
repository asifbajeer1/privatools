import React, { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import { AlertCircle, CheckCircle2, Copy, Loader2, Trash2 } from 'lucide-react';
import { calculateTextMetrics, type TextMetrics } from '../../lib/text-metrics';
import SiteLayout from '../../components/SiteLayout';
import ToolPageFrame, { LocalProcessingNote } from '../../components/ToolPageFrame';

const EMPTY_METRICS: TextMetrics = {
  words: 0,
  characters: 0,
  charactersNoSpaces: 0,
  lines: 0,
  paragraphs: 0,
  sentences: 0,
  readingTime: 0,
};
// This fallback bound protects the UI only when workers are unavailable; it never limits accepted text.
const MAIN_THREAD_FALLBACK_LIMIT = 100_000;

export default function WordCounterTool() {
  const [text, setText] = useState('');
  const [metrics, setMetrics] = useState<TextMetrics>(EMPTY_METRICS);
  const [metricsStatus, setMetricsStatus] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);
  const textRef = useRef(text);

  useEffect(() => {
    try {
      const worker = new Worker(new URL('../../workers/text-metrics.worker.ts', import.meta.url), { type: 'module' });
      workerRef.current = worker;
      worker.onmessage = (event: MessageEvent<{ id: number; metrics: TextMetrics }>) => {
        if (event.data.id !== requestIdRef.current) return;
        setMetrics(event.data.metrics);
        setMetricsStatus('');
      };
      worker.onerror = (event) => {
        event.preventDefault();
        worker.terminate();
        workerRef.current = null;
        const currentText = textRef.current;
        if (currentText.length <= MAIN_THREAD_FALLBACK_LIMIT) {
          setMetrics(calculateTextMetrics(currentText));
          setMetricsStatus('');
        } else {
          setMetricsStatus('Statistics could not be calculated in this browser. Your text remains here; try a browser that supports local Web Workers.');
        }
      };
      return () => {
        worker.terminate();
        workerRef.current = null;
      };
    } catch {
      return undefined;
    }
  }, []);

  useEffect(() => {
    textRef.current = text;
    const requestId = ++requestIdRef.current;
    if (!text) return;

    const timer = window.setTimeout(() => {
      setMetricsStatus('Calculating statistics locally…');
      if (workerRef.current) {
        try {
          workerRef.current.postMessage({ id: requestId, text });
          return;
        } catch {
          workerRef.current.terminate();
          workerRef.current = null;
        }
      }

      if (text.length <= MAIN_THREAD_FALLBACK_LIMIT) {
        setMetrics(calculateTextMetrics(text));
        setMetricsStatus('');
      } else {
        setMetricsStatus('Statistics could not be calculated in this browser. Your text remains here; try a browser that supports local Web Workers.');
      }
    }, 100);
    return () => window.clearTimeout(timer);
  }, [text]);

  const handleClear = () => {
    setCopyStatus('');
    setText('');
  };
  const handleCopy = async () => {
    setCopyStatus('');
    if (typeof navigator.clipboard?.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        setCopyStatus('Text copied to clipboard.');
      } catch {
        setCopyStatus('Clipboard access was denied or failed. Select the text and copy it manually.');
      }
      return;
    }

    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const temporaryInput = document.createElement('textarea');
    temporaryInput.value = text;
    temporaryInput.setAttribute('readonly', '');
    temporaryInput.setAttribute('aria-hidden', 'true');
    temporaryInput.tabIndex = -1;
    temporaryInput.style.position = 'fixed';
    temporaryInput.style.left = '-9999px';
    document.body.appendChild(temporaryInput);
    temporaryInput.select();
    try {
      setCopyStatus(
        document.execCommand('copy')
          ? 'Text copied to clipboard.'
          : 'Clipboard is unavailable. Select the text and copy it manually.',
      );
    } catch {
      setCopyStatus('Clipboard is unavailable. Select the text and copy it manually.');
    } finally {
      temporaryInput.remove();
      previousFocus?.focus();
    }
  };

  const visibleMetrics = text ? metrics : EMPTY_METRICS;
  const visibleMetricsStatus = text ? metricsStatus : '';
  const { characters, charactersNoSpaces, lines, paragraphs, readingTime, sentences, words } = visibleMetrics;

  return (
    <SiteLayout prototype footerNote="Text processing runs in your browser tab.">
      <Head>
        <title>Word & Character Counter | PrivaTools</title>
        <meta name="description" content="Count words, characters, lines, sentences, and paragraphs in real time. Processed instantly in your browser." />
      </Head>

      <ToolPageFrame
        title="Word & Character Counter"
        category="Text tools"
        toolHref="/text/word-counter"
        icon="Aa"
        description="For writing, editing and study: count words, grapheme-based characters, lines, sentences and paragraphs as you work."
        instructions={[
          'Type or paste text into the field.',
          'Review live word, character, line, sentence and paragraph counts.',
          'Copy the text or clear it when you are done.',
        ]}
        relatedHref="/calculators/percentage"
        relatedTitle="Percentage Calculator"
        faqs={[
          {
            question: 'How are characters counted?',
            answer:
              'The counter uses Unicode grapheme clusters, so a combined character such as a letter with an accent or many emoji sequences counts as one visible character.',
          },
          {
            question: 'How are lines counted?',
            answer: 'A non-empty text has one line plus each line break (including a trailing line break); empty text has zero lines.',
          },
          {
            question: 'Is there a text length limit?',
            answer:
              'There is no fixed limit when a browser Web Worker is available. If workers are unavailable, very large text remains in the field and the page explains that statistics could not be calculated.',
          },
        ]}
      >
        <LocalProcessingNote>
          Text statistics are calculated in this browser tab. Hosting and browser network behavior have not been independently verified.
        </LocalProcessingNote>

        {/* Main Tool Functional Interface Card */}
        <div className="tool-interface pilot-word space-y-6 rounded-2xl border shadow-[0_1px_3px_rgba(15,30,54,0.05)]">
          {/* Textarea Input */}
          <div className="pilot-word-editor">
            <label htmlFor="source-text" className="block text-sm font-bold text-slate-800 mb-2">
              Paste or type your text below:
            </label>
            <textarea
              id="source-text"
              rows={8}
              value={text}
              onChange={(e) => {
                setCopyStatus('');
                setText(e.target.value);
              }}
              aria-describedby="source-text-help"
              placeholder="Start typing or paste your content here..."
              className="w-full px-4 py-3 border border-slate-300 rounded-xl transition text-sm text-slate-800 resize-y"
            />
            <p id="source-text-help" className="mt-2 text-xs text-slate-600">
              Text stays in this browser tab. Large text is counted in a background worker when available; there is no fixed text-length limit.
            </p>
          </div>

          {/* Statistics Grid */}
          <div className="pilot-word-stats grid" aria-live="polite" aria-atomic="false" aria-busy={Boolean(visibleMetricsStatus)}>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center tabular-nums">
              <span className="block text-2xl sm:text-3xl font-extrabold text-blue-600">{words}</span>
              <span className="text-xs uppercase tracking-wider text-slate-500 font-semibold">Words</span>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center tabular-nums">
              <span className="block text-2xl sm:text-3xl font-extrabold text-slate-800">{characters}</span>
              <span className="text-xs uppercase tracking-wider text-slate-500 font-semibold">Characters (graphemes)</span>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center tabular-nums">
              <span className="block text-2xl sm:text-3xl font-extrabold text-slate-800">{sentences}</span>
              <span className="text-xs uppercase tracking-wider text-slate-500 font-semibold">Sentences</span>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center tabular-nums">
              <span className="block text-2xl sm:text-3xl font-extrabold text-slate-800">{lines}</span>
              <span className="text-xs uppercase tracking-wider text-slate-500 font-semibold">Lines</span>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center tabular-nums">
              <span className="block text-2xl sm:text-3xl font-extrabold text-slate-800">{readingTime} min</span>
              <span className="text-xs uppercase tracking-wider text-slate-500 font-semibold">Read Time</span>
            </div>
          </div>

          {/* Action Buttons & Secondary Stats */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <div className="flex items-center space-x-3 text-xs text-slate-600 tabular-nums">
              <span>
                Characters (no whitespace): <strong className="text-slate-800">{charactersNoSpaces}</strong>
              </span>
              <span>•</span>
              <span>
                Paragraphs: <strong className="text-slate-800">{paragraphs}</strong>
              </span>
            </div>
            <div className="flex items-center space-x-3 w-full sm:w-auto">
              <button
                onClick={handleCopy}
                disabled={!text}
                className="pilot-secondary flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5"
              >
                <Copy className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Copy Text</span>
              </button>
              <button
                onClick={handleClear}
                disabled={!text}
                className="flex-1 sm:flex-none px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold rounded-xl text-sm transition disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          <div className="min-h-5" aria-live="polite">
            {visibleMetricsStatus && (
              <p role="status" className="flex items-center gap-2 text-sm text-slate-600">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>{visibleMetricsStatus}</span>
              </p>
            )}
            {copyStatus && (
              <p
                id="copy-feedback"
                role={copyStatus.startsWith('Text copied') ? 'status' : 'alert'}
                className={`flex items-center gap-2 text-sm font-medium ${
                  copyStatus.startsWith('Text copied') ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {copyStatus.startsWith('Text copied') ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                )}
                <span>{copyStatus}</span>
              </p>
            )}
          </div>

          {/* Social Media Character Limit Indicators */}
          <div className="border-t border-slate-100 pt-6 mt-6">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">Platform Limits Check</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
              <div
                className={`p-3.5 rounded-xl border ${
                  characters <= 280
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                <span className="block font-bold">X / Twitter (280)</span>
                <span>{280 - characters >= 0 ? `${280 - characters} left` : `${Math.abs(280 - characters)} over`}</span>
              </div>
              <div
                className={`p-3.5 rounded-xl border ${
                  characters <= 2200
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                <span className="block font-bold">Instagram Caption (2.2k)</span>
                <span>{2200 - characters >= 0 ? `${2200 - characters} left` : 'Over limit'}</span>
              </div>
              <div
                className={`p-3.5 rounded-xl border ${
                  characters <= 3000
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                <span className="block font-bold">LinkedIn Post (3k)</span>
                <span>{3000 - characters >= 0 ? `${3000 - characters} left` : 'Over limit'}</span>
              </div>
              <div className="p-3.5 rounded-xl border bg-slate-50 border-slate-200 text-slate-700">
                <span className="block font-bold">Standard SMS</span>
                <span>{Math.ceil(characters / 160) || 1} message(s)</span>
              </div>
            </div>
          </div>
        </div>
      </ToolPageFrame>
    </SiteLayout>
  );
}
