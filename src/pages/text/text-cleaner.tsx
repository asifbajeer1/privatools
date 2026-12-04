import React, { useState } from 'react';
import { Copy } from 'lucide-react';
import TextToolPage from '../../components/TextToolPage';
import { cleanText, TEXT_TOOL_MAX_CHARACTERS } from '../../lib/text-tools';

const initial = {
  trimLines: true,
  collapseSpaces: false,
  removeBlankLines: false,
  uniqueLines: false,
  trimDocument: false,
};

export default function TextCleaner() {
  const [input, setInput] = useState('');
  const [options, setOptions] = useState(initial);
  const [copyStatus, setCopyStatus] = useState('');
  const [notice, setNotice] = useState('');
  const output = cleanText(input, options);

  return (
    <TextToolPage
      title="Text Cleaner"
      description="Trim line whitespace, collapse repeated spaces, remove blank lines or deduplicate lines."
      icon="✦"
      instructions={[
        'Paste the text you want to clean.',
        'Select only the cleanup actions you need.',
        'Review and copy the result.',
      ]}
      relatedHref="/text/case-converter"
      relatedTitle="Text Case Converter"
    >
      <div className="workbench-editors">
        <div className="workbench-stack">
          <label htmlFor="clean-input" className="block text-sm font-bold text-slate-800">
            Text to clean
          </label>
          <textarea
            id="clean-input"
            aria-describedby="clean-limit"
            rows={8}
            value={input}
            onChange={(event) => {
              if (event.target.value.length > TEXT_TOOL_MAX_CHARACTERS) {
                setNotice('Input is limited to 500,000 characters.');
                return;
              }
              setInput(event.target.value);
              setCopyStatus('');
              setNotice('');
            }}
            className="w-full rounded-xl border border-slate-300 p-3.5 text-sm"
            placeholder="Paste text here"
          />
          <p id="clean-limit" className="text-xs text-slate-600 m-0">
            Maximum input: 500,000 characters.
          </p>
          {notice && (
            <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm font-medium text-amber-800 m-0">
              {notice}
            </p>
          )}

          <fieldset className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <legend className="px-1 text-sm font-bold text-slate-800">Cleanup options</legend>
            <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
              {Object.entries({
                trimLines: 'Trim whitespace at each line edge',
                collapseSpaces: 'Collapse repeated spaces and tabs',
                removeBlankLines: 'Remove blank lines',
                uniqueLines: 'Keep only the first exact copy of each line',
                trimDocument: 'Trim whitespace at the start and end of the document',
              }).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={options[key as keyof typeof options]}
                    onChange={(event) => {
                      setOptions({ ...options, [key]: event.target.checked });
                      setCopyStatus('');
                    }}
                    className="mt-0.5 h-4 w-4 shrink-0"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="workbench-stack">
          <div className="pilot-editor-heading">
            <label htmlFor="clean-output" className="block text-sm font-bold text-slate-800">
              Cleaned result
            </label>
            <button
              type="button"
              className="pilot-secondary inline-flex items-center gap-1.5"
              disabled={!output}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(output);
                  setCopyStatus('Copied.');
                } catch {
                  setCopyStatus('Clipboard unavailable. Select the result and copy it manually.');
                }
              }}
            >
              <Copy className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Copy result</span>
            </button>
          </div>
          <textarea
            id="clean-output"
            rows={8}
            readOnly
            value={output}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3.5 text-sm"
            placeholder="Cleaned text will appear here..."
          />
          <span className="workbench-hint" role="status">
            {copyStatus}
          </span>
        </div>
      </div>
    </TextToolPage>
  );
}
