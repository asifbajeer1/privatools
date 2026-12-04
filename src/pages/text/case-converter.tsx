import React, { useState } from 'react';
import { Copy } from 'lucide-react';
import TextToolPage from '../../components/TextToolPage';
import { convertTextCase, TEXT_TOOL_MAX_CHARACTERS, type TextCase } from '../../lib/text-tools';

const options: Array<{ value: TextCase; label: string }> = [
  { value: 'upper', label: 'UPPERCASE' },
  { value: 'lower', label: 'lowercase' },
  { value: 'title', label: 'Title Case' },
  { value: 'sentence', label: 'Sentence case' },
  { value: 'alternating', label: 'aLtErNaTiNg' },
];

export default function CaseConverter() {
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<TextCase>('title');
  const [status, setStatus] = useState('');
  const output = input ? convertTextCase(input, mode) : '';

  return (
    <TextToolPage
      title="Text Case Converter"
      description="Change text between uppercase, lowercase, title, sentence and alternating case."
      icon="Aa"
      instructions={['Enter or paste text.', 'Choose the case style.', 'Copy the transformed result.']}
      relatedHref="/text/text-cleaner"
      relatedTitle="Text Cleaner"
    >
      <div className="workbench-editors">
        <div className="workbench-stack">
          <label className="block text-sm font-bold text-slate-800" htmlFor="case-input">
            Text to convert
          </label>
          <textarea
            id="case-input"
            rows={7}
            aria-describedby="case-limit"
            value={input}
            onChange={(event) => {
              if (event.target.value.length > TEXT_TOOL_MAX_CHARACTERS) {
                setStatus('Input is limited to 500,000 characters.');
                return;
              }
              setInput(event.target.value);
              setStatus('');
            }}
            className="w-full rounded-xl border border-slate-300 p-3.5 text-sm"
            placeholder="Paste text here"
          />
          <p id="case-limit" className="text-xs text-slate-600 m-0">
            Maximum input: 500,000 characters.
          </p>

          <fieldset className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <legend className="px-1 text-sm font-bold text-slate-800">Convert to</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {options.map((option) => (
                <label
                  key={option.value}
                  className={`inline-flex items-center gap-2 min-h-[40px] rounded-xl border px-3.5 py-2 text-sm font-medium cursor-pointer transition-colors ${
                    mode === option.value
                      ? 'border-blue-600 bg-blue-50 text-blue-900 font-semibold'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="case"
                    value={option.value}
                    checked={mode === option.value}
                    onChange={() => {
                      setMode(option.value);
                      setStatus('');
                    }}
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="workbench-stack">
          <div className="pilot-editor-heading">
            <label className="block text-sm font-bold text-slate-800" htmlFor="case-output">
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
            id="case-output"
            rows={7}
            readOnly
            value={output}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3.5 text-sm"
            placeholder="Converted text will appear here..."
          />
          <span role="status" className="workbench-hint">
            {status}
          </span>
        </div>
      </div>
    </TextToolPage>
  );
}
