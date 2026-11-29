import React, { useRef, useState } from 'react';
import TextToolPage from '../../components/TextToolPage';
import { formatJson } from '../../lib/text-tools';

export default function JsonFormatter() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [error, setError] = useState<{ summary: string; detail: string } | null>(null);
  const [copyStatus, setCopyStatus] = useState('');
  const [compact, setCompact] = useState(false);
  const copyRequest = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const resetResult = () => {
    copyRequest.current += 1;
    setOutput('');
    setError(null);
    setCopyStatus('');
  };
  const format = () => {
    resetResult();
    try {
      setOutput(formatJson(input, compact));
    } catch (problem) {
      setError({
        summary: problem instanceof SyntaxError ? 'Invalid JSON.' : 'JSON could not be formatted.',
        detail: problem instanceof Error ? problem.message : '',
      });
    }
  };
  const copy = async () => {
    const request = ++copyRequest.current;
    let message = 'JSON copied.';
    try {
      await navigator.clipboard.writeText(output);
    } catch {
      message = 'Clipboard unavailable. Select the output and copy it manually.';
    }
    if (request === copyRequest.current) setCopyStatus(message);
  };
  return <TextToolPage prototype title="JSON Formatter & Validator" description="Check JSON syntax and choose readable indentation or compact output." icon="{}" instructions={['Paste JSON into the input field.', 'Choose readable or compact output.', 'Select Format and validate, then copy the result. Repeated keys and numbers that would change during formatting are rejected.']} relatedHref="/excel/json-to-csv" relatedTitle="JSON to CSV">
    <div className="pilot-json">
      <div className="pilot-editor">
        <div className="pilot-editor-heading">
          <label htmlFor="json-input">JSON input</label>
          <div className="pilot-example-action">
            <button type="button" className="pilot-secondary" aria-describedby="json-example-help" onClick={() => { resetResult(); setInput('{"project":"PrivaTools","tools":["PDF Merge","Word Counter"],"local":true}'); }}>Load example</button>
            <span id="json-example-help">Replaces current input</span>
          </div>
        </div>
        <textarea ref={inputRef} id="json-input" rows={10} spellCheck={false} value={input} aria-invalid={Boolean(error)} aria-describedby={error ? 'json-validation-error' : undefined} onChange={(event) => { setInput(event.target.value); resetResult(); }} className="w-full border p-3 font-mono" placeholder={'{\n  "name": "PrivaTools"\n}'} />
        <div className="pilot-actions">
          <button type="button" className="button-primary" onClick={format} disabled={!input.trim()}>Format and validate</button>
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={compact} onChange={(event) => { setCompact(event.target.checked); resetResult(); }} />Compact output</label>
        </div>
        <div className="pilot-json-status">
          <p id="json-validation-error" className="text-rose-700" role="alert">{error?.summary}</p>
          <p className="text-emerald-700" role="status">{output && 'Valid JSON.'}</p>
          {error && <div className="pilot-json-error-actions">
            <button type="button" className="pilot-secondary" onClick={() => {
              inputRef.current?.focus({ preventScroll: true });
              inputRef.current?.scrollIntoView({ block: 'center', behavior: 'instant' });
            }}>Edit JSON input</button>
            {error.detail && <details>
              <summary>Technical details</summary>
              <p>{error.detail}</p>
            </details>}
          </div>}
          <p>Repeated keys and numbers that would lose precision are rejected.</p>
        </div>
      </div>
      <div className="pilot-editor">
        <div className="pilot-editor-heading"><label htmlFor="json-output">Formatted output</label></div>
        <textarea id="json-output" rows={10} readOnly spellCheck={false} value={output} className="w-full border p-3 font-mono" placeholder="Formatted JSON appears here" />
        <div className="pilot-actions"><button type="button" className="pilot-secondary" disabled={!output} onClick={copy}>Copy JSON</button><span role="status">{copyStatus}</span></div>
      </div>
    </div>
  </TextToolPage>;
}
