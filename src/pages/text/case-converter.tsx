import React, { useState } from 'react';
import TextToolPage from '../../components/TextToolPage';
import { convertTextCase, TEXT_TOOL_MAX_CHARACTERS, type TextCase } from '../../lib/text-tools';

const options: Array<{ value: TextCase; label: string }> = [
  { value: 'upper', label: 'UPPERCASE' }, { value: 'lower', label: 'lowercase' },
  { value: 'title', label: 'Title Case' }, { value: 'sentence', label: 'Sentence case' },
  { value: 'alternating', label: 'aLtErNaTiNg' },
];

export default function CaseConverter() {
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<TextCase>('title');
  const [status, setStatus] = useState('');
  const output = input ? convertTextCase(input, mode) : '';
  return <TextToolPage title="Text Case Converter" description="Change text between uppercase, lowercase, title, sentence and alternating case." icon="Aa" instructions={['Enter or paste text.', 'Choose the case style.', 'Copy the transformed result.']} relatedHref="/text/text-cleaner" relatedTitle="Text Cleaner">
    <div className="workbench-editors">
      <div className="workbench-stack">
        <label className="block text-sm font-semibold" htmlFor="case-input">Text to convert</label>
        <textarea id="case-input" rows={7} aria-describedby="case-limit" value={input} onChange={(event) => { if (event.target.value.length > TEXT_TOOL_MAX_CHARACTERS) { setStatus('Input is limited to 500,000 characters.'); return; } setInput(event.target.value); setStatus(''); }} className="w-full rounded-xl border border-slate-300 p-3" placeholder="Paste text here" /><p id="case-limit" className="text-xs text-slate-600">Maximum input: 500,000 characters.</p>
        <fieldset><legend className="text-sm font-semibold">Convert to</legend><div className="mt-2 flex flex-wrap gap-2">{options.map((option) => <label key={option.value} className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><input type="radio" name="case" value={option.value} checked={mode === option.value} onChange={() => { setMode(option.value); setStatus(''); }} className="mr-2" />{option.label}</label>)}</div></fieldset>
      </div>
      <div className="workbench-stack">
        <div className="pilot-editor-heading">
          <label className="block text-sm font-semibold" htmlFor="case-output">Result</label>
          <button type="button" className="pilot-secondary" disabled={!output} onClick={async () => { try { await navigator.clipboard.writeText(output); setStatus('Result copied.'); } catch { setStatus('Clipboard unavailable; select the result and copy it manually.'); } }}>Copy result</button>
        </div>
        <textarea id="case-output" rows={7} readOnly value={output} className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3" />
        <span role="status" className="workbench-hint">{status}</span>
      </div>
    </div>
  </TextToolPage>;
}
