import React, { useState } from 'react';
import TextToolPage from '../../components/TextToolPage';
import { cleanText, TEXT_TOOL_MAX_CHARACTERS } from '../../lib/text-tools';

const initial = { trimLines: true, collapseSpaces: false, removeBlankLines: false, uniqueLines: false, trimDocument: false };
export default function TextCleaner() {
  const [input, setInput] = useState('');
  const [options, setOptions] = useState(initial);
  const [copyStatus, setCopyStatus] = useState('');
  const [notice, setNotice] = useState('');
  const output = cleanText(input, options);
  return <TextToolPage title="Text Cleaner" description="Trim line whitespace, collapse repeated spaces, remove blank lines or deduplicate lines." icon="✦" instructions={['Paste the text you want to clean.', 'Select only the cleanup actions you need.', 'Review and copy the result.']} relatedHref="/text/case-converter" relatedTitle="Text Case Converter">
    <div className="workbench-editors">
      <div className="workbench-stack">
        <label htmlFor="clean-input" className="block text-sm font-semibold">Text to clean</label><textarea id="clean-input" aria-describedby="clean-limit" rows={8} value={input} onChange={(event) => { if (event.target.value.length > TEXT_TOOL_MAX_CHARACTERS) { setNotice('Input is limited to 500,000 characters.'); return; } setInput(event.target.value); setCopyStatus(''); setNotice(''); }} className="w-full rounded-xl border border-slate-300 p-3" placeholder="Paste text here" /><p id="clean-limit" className="text-xs text-slate-600">Maximum input: 500,000 characters.</p>{notice && <p role="status" className="text-amber-800">{notice}</p>}
        <fieldset><legend className="text-sm font-semibold">Cleanup options</legend><div className="mt-2 grid gap-2 sm:grid-cols-2">{Object.entries({ trimLines: 'Trim whitespace at each line edge', collapseSpaces: 'Collapse repeated spaces and tabs', removeBlankLines: 'Remove blank lines', uniqueLines: 'Keep only the first exact copy of each line', trimDocument: 'Trim whitespace at the start and end of the document' }).map(([key, label]) => <label key={key} className="flex items-start gap-2 rounded-lg border border-slate-200 p-3"><input type="checkbox" checked={options[key as keyof typeof options]} onChange={(event) => { setOptions({ ...options, [key]: event.target.checked }); setCopyStatus(''); }} /><span>{label}</span></label>)}</div></fieldset>
      </div>
      <div className="workbench-stack">
        <div className="pilot-editor-heading">
          <label htmlFor="clean-output" className="block text-sm font-semibold">Cleaned result</label>
          <button type="button" className="pilot-secondary" disabled={!output} onClick={async () => { try { await navigator.clipboard.writeText(output); setCopyStatus('Copied.'); } catch { setCopyStatus('Clipboard unavailable. Select the result and copy it manually.'); } }}>Copy result</button>
        </div>
        <textarea id="clean-output" rows={8} readOnly value={output} className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3" />
        <span className="workbench-hint" role="status">{copyStatus}</span>
      </div>
    </div>
  </TextToolPage>;
}
