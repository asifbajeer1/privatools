import React, { useState } from 'react';
import TextToolPage from '../../components/TextToolPage';
import { generateUuid } from '../../lib/text-tools';

export default function UuidGenerator() {
  const [count, setCount] = useState(1);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const generate = () => {
    if (!Number.isInteger(count) || count < 1 || count > 100) { setError('Choose between 1 and 100 UUIDs.'); setOutput(''); return; }
    try { setOutput(Array.from({ length: count }, () => generateUuid()).join('\n')); setError(''); }
    catch (problem) { setOutput(''); setError(problem instanceof Error ? problem.message : 'Secure randomness is unavailable.'); }
  };
  return <TextToolPage title="UUID Generator" category="Developer tools" description="Generate version 4 UUIDs using the browser's cryptographic random-number generator." icon="ID" instructions={['Choose how many IDs to generate.', 'Generate up to 100 UUID v4 values.', 'Copy the results when needed.']} relatedHref="/text/json-formatter" relatedTitle="JSON Formatter & Validator">
    <div className="workbench-editors">
      <div className="workbench-stack">
        <label htmlFor="uuid-count" className="block text-sm font-semibold">Number of UUIDs (1–100)</label><input id="uuid-count" type="number" min="1" max="100" value={count} onChange={(event) => { setCount(Number(event.target.value)); setOutput(''); setError(''); }} className="mt-2 w-full max-w-xs rounded-lg border border-slate-300 p-3" />
        <button type="button" className="button-primary" onClick={generate}>Generate UUIDs</button>
      </div>
      <div className="workbench-stack">
        <div className="pilot-editor-heading">
          <label htmlFor="uuid-output" className="block text-sm font-semibold">Generated values</label>
          <button type="button" className="pilot-secondary" disabled={!output} onClick={async () => { try { await navigator.clipboard.writeText(output); setError('Copied UUIDs.'); } catch { setError('Clipboard access failed; select the values and copy them manually.'); } }}>Copy UUIDs</button>
        </div>
        <textarea id="uuid-output" rows={Math.min(10, Math.max(3, count))} readOnly value={output} wrap="soft" className="w-full break-words rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-sm" />
        {error && <p className="mt-2 text-sm text-slate-700" role={error.startsWith('Copied') ? 'status' : 'alert'}>{error}</p>}
        <p className="workbench-hint">Generated locally with Web Crypto.</p>
      </div>
    </div>
  </TextToolPage>;
}
