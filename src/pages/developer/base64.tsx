import React, { useState } from 'react';
import TextToolPage from '../../components/TextToolPage';
import { decodeBase64Utf8, encodeBase64Utf8, TEXT_TOOL_MAX_CHARACTERS } from '../../lib/text-tools';

export default function Base64Tool() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const run = (decode: boolean) => { try { setOutput(decode ? decodeBase64Utf8(input) : encodeBase64Utf8(input)); setError(''); } catch (problem) { setOutput(''); setError(problem instanceof Error ? problem.message : 'Could not transform this input.'); } };
  return <TextToolPage title="Base64 Encoder / Decoder" category="Developer tools" description="Encode UTF-8 text into standard Base64 or decode Base64 back to UTF-8." icon="64" instructions={['Paste plain text or standard Base64.', 'Choose Encode or Decode.', 'Copy the result; invalid data is reported without partial output.']} relatedHref="/developer/url-encoder" relatedTitle="URL Encoder / Decoder">
    <label htmlFor="base64-input" className="block text-sm font-semibold">Input</label><textarea id="base64-input" aria-describedby="base64-limit" rows={6} value={input} onChange={(event) => { if (event.target.value.length > TEXT_TOOL_MAX_CHARACTERS) { setError('Input is limited to 500,000 characters.'); return; } setInput(event.target.value); setError(''); }} className="mt-2 w-full rounded-xl border border-slate-300 p-3" /><p id="base64-limit" className="text-xs text-slate-600">Maximum input: 500,000 characters.</p>
    <div className="mt-3 flex flex-wrap gap-3"><button className="button-primary" type="button" disabled={!input} onClick={() => run(false)}>Encode UTF-8</button><button className="button-primary" type="button" disabled={!input} onClick={() => run(true)}>Decode UTF-8</button></div>
    {error && <p role="alert" className="mt-3 text-rose-700">{error}</p>}<label htmlFor="base64-output" className="mt-4 block text-sm font-semibold">Result</label><textarea id="base64-output" rows={6} readOnly value={output} className="mt-2 w-full rounded-xl border border-slate-300 bg-slate-50 p-3" /><button type="button" className="button-primary mt-3" disabled={!output} onClick={async () => { try { await navigator.clipboard.writeText(output); setStatus('Result copied.'); } catch { setStatus('Clipboard unavailable; select the result and copy it manually.'); } }}>Copy result</button><span role="status" className="ml-3">{status}</span>
  </TextToolPage>;
}
