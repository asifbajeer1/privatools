import React, { useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Download, Play, Trash2 } from 'lucide-react';
import ToolPageFrame, { LocalProcessingNote } from './ToolPageFrame';
import SiteLayout from './SiteLayout';

type Props = {
  title: string;
  description: string;
  instructions: string[];
  relatedHref: string;
  relatedTitle: string;
  process: (input: string) => string | { output: string; status: string };
  outputName: string;
  controls?: ReactNode;
};
const MAX_CSV_TEXT_CHARACTERS = 250_000;

export default function CsvTextWorkbench({
  title,
  description,
  instructions,
  relatedHref,
  relatedTitle,
  process,
  outputName,
  controls,
}: Props) {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const invalidateOutput = () => {
    setOutput('');
    setError('');
    setStatus('');
  };

  const run = () => {
    setStatus('');
    setError('');
    setOutput('');
    if (!input.trim()) {
      setError('Add input data first.');
      return;
    }
    if (input.length > MAX_CSV_TEXT_CHARACTERS) {
      setError('This text conversion is limited to 250,000 characters to keep processing responsive.');
      return;
    }
    try {
      const result = process(input);
      setOutput(typeof result === 'string' ? result : result.output);
      setStatus(typeof result === 'string' ? 'Conversion complete. Review the result before using it.' : result.status);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The input could not be processed.');
    }
  };

  const download = () => {
    const blob = new Blob([output], {
      type: outputName.endsWith('.json') ? 'application/json;charset=utf-8' : 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = outputName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <SiteLayout prototype footerNote="CSV and JSON data are processed in this browser tab.">
      <ToolPageFrame
        title={title}
        category="Excel & data"
        icon="⇄"
        description={description}
        instructions={instructions}
        relatedHref={relatedHref}
        relatedTitle={relatedTitle}
        faqs={[
          {
            question: 'Are my data sent to a server?',
            answer:
              'This tool processes the entered text in this browser tab. Hosting and browser network behavior have not been independently verified.',
          },
          {
            question: 'Does conversion modify my original?',
            answer: 'Your input remains in the text field. Review the generated output before downloading or using it.',
          },
        ]}
      >
        <LocalProcessingNote>Data is processed in this tab.</LocalProcessingNote>

        <section
          className="tool-interface workbench-editors rounded-2xl border shadow-[0_1px_3px_rgba(15,30,54,0.05)]"
          aria-label={`${title} interface`}
        >
          <div className="workbench-stack">
            <label htmlFor="data-input" className="block text-sm font-bold text-slate-800">
              Input data
            </label>
            <textarea
              id="data-input"
              aria-describedby="data-input-limit"
              className="min-h-56 w-full rounded-xl border border-slate-300 p-3.5 font-mono text-sm"
              value={input}
              onChange={(event) => {
                const next = event.target.value;
                setOutput('');
                setStatus('');
                if (next.length > MAX_CSV_TEXT_CHARACTERS) {
                  setError('This text conversion is limited to 250,000 characters to keep processing responsive.');
                  return;
                }
                setInput(next);
                setError('');
              }}
              placeholder="Paste CSV or JSON here"
            />
            <p id="data-input-limit" className="text-xs text-slate-600 m-0">
              Maximum input: 250,000 characters. For larger CSV cleaning jobs, use the CSV Cleaner.
            </p>

            {controls && (
              <div
                className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                onChange={invalidateOutput}
              >
                {controls}
              </div>
            )}

            <div className="pilot-actions pt-1">
              <button type="button" onClick={run} className="button-primary inline-flex items-center gap-2">
                <Play className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>{title}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setInput('');
                  setOutput('');
                  setError('');
                  setStatus('');
                }}
                className="pilot-secondary inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>

            {error && (
              <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-300 bg-rose-50 p-3 text-sm font-medium text-rose-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
                <span>{error}</span>
              </p>
            )}
            {status && (
              <p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
                <span>{status}</span>
              </p>
            )}
          </div>

          <div className="workbench-stack">
            <div className="pilot-editor-heading">
              <label htmlFor="data-output" className="text-sm font-bold text-slate-800">
                Output
              </label>
              {output && (
                <button type="button" onClick={download} className="pilot-secondary inline-flex items-center gap-1.5">
                  <Download className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Download {outputName}</span>
                </button>
              )}
            </div>
            <textarea
              id="data-output"
              className="min-h-56 w-full rounded-xl border border-slate-300 p-3.5 font-mono text-sm"
              readOnly
              value={output}
              placeholder="Converted output will appear here..."
            />
          </div>
        </section>
      </ToolPageFrame>
    </SiteLayout>
  );
}
