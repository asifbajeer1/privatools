import React, { useState } from 'react';
import TextToolPage from '../../components/TextToolPage';
import { generateLorem } from '../../lib/text-tools';

export default function LoremIpsum() {
  const [words, setWords] = useState(100);
  const [paragraphs, setParagraphs] = useState(2);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const generate = () => { try { setOutput(generateLorem(words, paragraphs)); setError(''); setStatus(''); } catch (problem) { setOutput(''); setError(problem instanceof Error ? problem.message : 'Choose valid limits.'); } };
  return <TextToolPage title="Lorem Ipsum Generator" description="Generate sample placeholder paragraphs with a chosen word count." icon="¶" instructions={['Choose the total word count and number of paragraphs.', 'Generate the placeholder copy.', 'Copy it into a mockup or layout.']} relatedHref="/text/text-cleaner" relatedTitle="Text Cleaner">
    <div className="workbench-editors">
      <div className="workbench-stack">
        <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold">Total words (1–1,000)<input type="number" min="1" max="1000" value={words} onChange={(event) => { setWords(Number(event.target.value)); setOutput(''); setError(''); setStatus(''); }} className="mt-2 block w-full rounded-lg border border-slate-300 p-3" /></label><label className="text-sm font-semibold">Paragraphs (1–50)<input type="number" min="1" max="50" value={paragraphs} onChange={(event) => { setParagraphs(Number(event.target.value)); setOutput(''); setError(''); setStatus(''); }} className="mt-2 block w-full rounded-lg border border-slate-300 p-3" /></label></div>
        <button type="button" className="button-primary" onClick={generate}>Generate placeholder text</button>{error && <p role="alert" className="mt-3 text-rose-700">{error}</p>}
      </div>
      <div className="workbench-stack">
        <div className="pilot-editor-heading">
          <label htmlFor="lorem-output" className="block text-sm font-semibold">Generated text</label>
          <button type="button" className="pilot-secondary" disabled={!output} onClick={async () => { try { await navigator.clipboard.writeText(output); setStatus('Text copied.'); } catch { setStatus('Clipboard unavailable; select the output and copy it manually.'); } }}>Copy text</button>
        </div>
        <textarea id="lorem-output" rows={12} readOnly value={output} className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3" />
        <span role="status" className="workbench-hint">{status}</span>
      </div>
    </div>
  </TextToolPage>;
}
