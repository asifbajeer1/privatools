import React, { useMemo, useState } from 'react';
import TextToolPage from '../../components/TextToolPage';
import { compareText, TEXT_TOOL_MAX_CHARACTERS } from '../../lib/text-tools';

export default function TextCompare() {
  const [left, setLeft] = useState('');
  const [right, setRight] = useState('');
  const [limitError, setLimitError] = useState('');
  const result = useMemo(() => {
    if (!left && !right) return { lines: [], error: '' };
    try { return { lines: compareText(left, right), error: '' }; }
    catch (error) { return { lines: [], error: error instanceof Error ? error.message : 'Could not compare these inputs.' }; }
  }, [left, right]);
  return <TextToolPage title="Text Comparison" description="Compare two text versions line by line and see additions and removals." icon="⇄" instructions={['Paste the original and revised text.', 'Review unchanged, removed and added lines.', 'Copy either source to keep a version.']} relatedHref="/text/word-counter" relatedTitle="Word & Character Counter">
    <p className="mb-2 text-xs text-slate-600">Each input is limited to 500,000 characters; comparisons support up to 2,000 combined lines and may require shorter inputs when both sides are long.</p><div className="workbench-editors"><div><label htmlFor="diff-original" className="block text-sm font-semibold">Original text</label><textarea id="diff-original" rows={5} value={left} onChange={(event) => { if (event.target.value.length > TEXT_TOOL_MAX_CHARACTERS) { setLimitError('Each text is limited to 500,000 characters.'); return; } setLeft(event.target.value); setLimitError(''); }} className="mt-2 w-full rounded-xl border border-slate-300 p-3" /></div><div><label htmlFor="diff-revised" className="block text-sm font-semibold">Revised text</label><textarea id="diff-revised" rows={5} value={right} onChange={(event) => { if (event.target.value.length > TEXT_TOOL_MAX_CHARACTERS) { setLimitError('Each text is limited to 500,000 characters.'); return; } setRight(event.target.value); setLimitError(''); }} className="mt-2 w-full rounded-xl border border-slate-300 p-3" /></div></div>
    {(result.error || limitError) && <p role="alert" className="mt-3 text-rose-700">{limitError || result.error}</p>}
    {!result.error && <div className="workbench-result mt-5" role="region" aria-label="Line comparison result"><h2 className="pilot-section-title">Line comparison</h2>{result.lines.length === 0 && <p className="workbench-hint">Enter text to see the line comparison.</p>}{result.lines.map((line, index) => <pre key={`${index}-${line.type}`} className={`whitespace-pre-wrap [overflow-wrap:anywhere] border-l-4 px-3 py-1 ${line.type === 'added' ? 'border-emerald-500 bg-emerald-50' : line.type === 'removed' ? 'border-rose-500 bg-rose-50' : 'border-slate-200'}`}><span aria-hidden="true">{line.type === 'added' ? '+ ' : line.type === 'removed' ? '− ' : '  '}</span><span className="sr-only">{line.type}: </span>{line.text || ' '}</pre>)}</div>}
  </TextToolPage>;
}
