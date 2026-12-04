import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Copy, Fingerprint } from 'lucide-react';
import TextToolPage from '../../components/TextToolPage';
import { generateUuid } from '../../lib/text-tools';

export default function UuidGenerator() {
  const [count, setCount] = useState(1);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');

  const generate = () => {
    if (!Number.isInteger(count) || count < 1 || count > 100) {
      setError('Choose between 1 and 100 UUIDs.');
      setOutput('');
      return;
    }
    try {
      setOutput(Array.from({ length: count }, () => generateUuid()).join('\n'));
      setError('');
    } catch (problem) {
      setOutput('');
      setError(problem instanceof Error ? problem.message : 'Secure randomness is unavailable.');
    }
  };

  return (
    <TextToolPage
      title="UUID Generator"
      category="Developer tools"
      description="Generate version 4 UUIDs using the browser's cryptographic random-number generator."
      icon="ID"
      instructions={[
        'Choose how many IDs to generate.',
        'Generate up to 100 UUID v4 values.',
        'Copy the results when needed.',
      ]}
      relatedHref="/text/json-formatter"
      relatedTitle="JSON Formatter & Validator"
    >
      <div className="workbench-editors">
        <div className="workbench-stack">
          <label htmlFor="uuid-count" className="block text-sm font-bold text-slate-800">
            Number of UUIDs (1–100)
          </label>
          <input
            id="uuid-count"
            type="number"
            min="1"
            max="100"
            value={count}
            onChange={(event) => {
              setCount(Number(event.target.value));
              setOutput('');
              setError('');
            }}
            className="w-full max-w-xs rounded-xl border border-slate-300 p-3 tabular-nums"
          />
          <button
            type="button"
            className="button-primary inline-flex items-center justify-center gap-2 w-fit"
            onClick={generate}
          >
            <Fingerprint className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Generate UUIDs</span>
          </button>
        </div>

        <div className="workbench-stack">
          <div className="pilot-editor-heading">
            <label htmlFor="uuid-output" className="block text-sm font-bold text-slate-800">
              Generated values
            </label>
            <button
              type="button"
              className="pilot-secondary inline-flex items-center gap-1.5"
              disabled={!output}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(output);
                  setError('Copied UUIDs.');
                } catch {
                  setError('Clipboard access failed; select the values and copy them manually.');
                }
              }}
            >
              <Copy className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Copy UUIDs</span>
            </button>
          </div>
          <textarea
            id="uuid-output"
            rows={Math.min(10, Math.max(3, count))}
            readOnly
            value={output}
            wrap="soft"
            className="w-full break-words rounded-xl border border-slate-300 bg-slate-50 p-3.5 font-mono text-sm tabular-nums"
            placeholder="Generated UUID v4 values will appear here..."
          />
          {error && (
            <p
              className={`mt-1 flex items-center gap-2 text-sm font-medium m-0 ${
                error.startsWith('Copied') ? 'text-emerald-700' : 'text-rose-700'
              }`}
              role={error.startsWith('Copied') ? 'status' : 'alert'}
            >
              {error.startsWith('Copied') ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              )}
              <span>{error}</span>
            </p>
          )}
          <p className="workbench-hint m-0">Generated locally with Web Crypto.</p>
        </div>
      </div>
    </TextToolPage>
  );
}
