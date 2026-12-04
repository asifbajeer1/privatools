import React, { useState } from 'react';
import { AlertCircle, Binary, Copy } from 'lucide-react';
import TextToolPage from '../../components/TextToolPage';
import { decodeBase64Utf8, encodeBase64Utf8, TEXT_TOOL_MAX_CHARACTERS } from '../../lib/text-tools';

export default function Base64Tool() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const run = (decode: boolean) => {
    setStatus('');
    try {
      setOutput(decode ? decodeBase64Utf8(input) : encodeBase64Utf8(input));
      setError('');
    } catch (problem) {
      setOutput('');
      setError(problem instanceof Error ? problem.message : 'Could not transform this input.');
    }
  };

  return (
    <TextToolPage
      title="Base64 Encoder / Decoder"
      category="Developer tools"
      description="Encode UTF-8 text into standard Base64 or decode Base64 back to UTF-8."
      icon="64"
      instructions={[
        'Paste plain text or standard Base64.',
        'Choose Encode or Decode.',
        'Copy the result; invalid data is reported without partial output.',
      ]}
      relatedHref="/developer/url-encoder"
      relatedTitle="URL Encoder / Decoder"
    >
      <div className="workbench-editors">
        <div className="workbench-stack">
          <label htmlFor="base64-input" className="block text-sm font-bold text-slate-800">
            Input
          </label>
          <textarea
            id="base64-input"
            aria-describedby="base64-limit"
            rows={6}
            value={input}
            onChange={(event) => {
              if (event.target.value.length > TEXT_TOOL_MAX_CHARACTERS) {
                setError('Input is limited to 500,000 characters.');
                setOutput('');
                setStatus('');
                return;
              }
              setInput(event.target.value);
              setOutput('');
              setError('');
              setStatus('');
            }}
            className="w-full rounded-xl border border-slate-300 p-3.5 font-mono text-sm"
            placeholder="Paste plain text or Base64 string..."
          />
          <p id="base64-limit" className="text-xs text-slate-600 m-0">
            Maximum input: 500,000 characters.
          </p>
          <div className="pilot-actions pt-1">
            <button
              className="button-primary inline-flex items-center gap-2"
              type="button"
              disabled={!input}
              onClick={() => run(false)}
            >
              <Binary className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Encode UTF-8</span>
            </button>
            <button
              className="pilot-secondary inline-flex items-center gap-2"
              type="button"
              disabled={!input}
              onClick={() => run(true)}
            >
              <span>Decode UTF-8</span>
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-2 flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-sm font-medium text-rose-700 m-0">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
              <span>{error}</span>
            </p>
          )}
        </div>

        <div className="workbench-stack">
          <div className="pilot-editor-heading">
            <label htmlFor="base64-output" className="block text-sm font-bold text-slate-800">
              Result
            </label>
            <button
              type="button"
              className="pilot-secondary inline-flex items-center gap-1.5"
              disabled={!output}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(output);
                  setStatus('Result copied.');
                } catch {
                  setStatus('Clipboard unavailable; select the result and copy it manually.');
                }
              }}
            >
              <Copy className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Copy result</span>
            </button>
          </div>
          <textarea
            id="base64-output"
            rows={6}
            readOnly
            value={output}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3.5 font-mono text-sm"
            placeholder="Encoded or decoded Base64 appears here..."
          />
          <span role="status" className="workbench-hint">
            {status}
          </span>
        </div>
      </div>
    </TextToolPage>
  );
}
