import React, { useState } from 'react';
import TextToolPage from '../../components/TextToolPage';
import { formatJson } from '../../lib/text-tools';

export default function JsonFormatter() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const [compact, setCompact] = useState(false);
  const format = () => {
    try { setOutput(formatJson(input, compact)); setError('Valid JSON.'); setCopyStatus(''); }
    catch (problem) { setOutput(''); setError(problem instanceof Error ? problem.message : 'Invalid JSON.'); }
  };
  return <TextToolPage title="JSON Formatter & Validator" description="Validate JSON and format it for easier reading, or compact it into one line." icon="{}" instructions={['Paste JSON into the input field.', 'Choose readable or compact output.', 'Select Format and validate, then copy the result.']} relatedHref="/developer/base64" relatedTitle="Base64 Encoder / Decoder">
    <label htmlFor="json-input" className="block text-sm font-semibold">JSON input</label><textarea id="json-input" rows={10} spellCheck={false} value={input} onChange={(event) => { setInput(event.target.value); setError(''); }} className="mt-2 w-full rounded-xl border border-slate-300 p-3 font-mono text-sm" placeholder={'{\n  "name": "PrivaTools"\n}'} />
    <label className="mt-3 inline-flex items-center gap-2"><input type="checkbox" checked={compact} onChange={(event) => setCompact(event.target.checked)} />Compact output</label>
    <button type="button" className="button-primary ml-3 mt-3" onClick={format} disabled={!input.trim()}>Format and validate</button>
    <p className={error === 'Valid JSON.' ? 'mt-3 text-emerald-700' : 'mt-3 text-rose-700'} role={error === 'Valid JSON.' ? 'status' : 'alert'}>{error}</p>
    <label htmlFor="json-output" className="mt-3 block text-sm font-semibold">Formatted output</label><textarea id="json-output" rows={10} readOnly value={output} className="mt-2 w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-sm" />
    <button type="button" className="button-primary mt-3" disabled={!output} onClick={async () => { try { await navigator.clipboard.writeText(output); setCopyStatus('JSON copied.'); } catch { setCopyStatus('Clipboard unavailable; select the output and copy it manually.'); } }}>Copy JSON</button><span role="status" className="ml-3">{copyStatus}</span>
  </TextToolPage>;
}
