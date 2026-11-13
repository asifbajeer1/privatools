import React, { useState } from 'react';
import TextToolPage from '../../components/TextToolPage';
import { decodeUrlComponent, encodeUrlComponent, TEXT_TOOL_MAX_CHARACTERS } from '../../lib/text-tools';

export default function UrlEncoder() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const run = (decode: boolean) => { try { setOutput(decode ? decodeUrlComponent(input) : encodeUrlComponent(input)); setError(''); } catch (problem) { setOutput(''); setError(problem instanceof Error ? problem.message : 'Could not transform this text.'); } };
  return <TextToolPage title="URL Encoder / Decoder" category="Developer tools" description="Encode or decode a URL component using standard percent encoding." icon="%" instructions={['Enter a URL component or percent-encoded text.', 'Choose Encode or Decode.', 'Review and copy the result.']} relatedHref="/developer/base64" relatedTitle="Base64 Encoder / Decoder">
    <label htmlFor="url-input" className="block text-sm font-semibold">Input</label><textarea id="url-input" aria-describedby="url-limit" rows={6} value={input} onChange={(event) => { if (event.target.value.length > TEXT_TOOL_MAX_CHARACTERS) { setError('Input is limited to 500,000 characters.'); return; } setInput(event.target.value); setError(''); }} className="mt-2 w-full rounded-xl border border-slate-300 p-3" /><p id="url-limit" className="text-xs text-slate-600">Maximum input: 500,000 characters.</p>
    <div className="mt-3 flex flex-wrap gap-3"><button className="button-primary" type="button" disabled={!input} onClick={() => run(false)}>Encode component</button><button className="button-primary" type="button" disabled={!input} onClick={() => run(true)}>Decode component</button></div>
    {error && <p role="alert" className="mt-3 text-rose-700">{error}</p>}<label htmlFor="url-output" className="mt-4 block text-sm font-semibold">Result</label><textarea id="url-output" rows={6} readOnly value={output} className="mt-2 w-full rounded-xl border border-slate-300 bg-slate-50 p-3" /><button type="button" className="button-primary mt-3" disabled={!output} onClick={async () => { try { await navigator.clipboard.writeText(output); setStatus('Result copied.'); } catch { setStatus('Clipboard unavailable; select the result and copy it manually.'); } }}>Copy result</button><span role="status" className="ml-3">{status}</span>
  </TextToolPage>;
}
