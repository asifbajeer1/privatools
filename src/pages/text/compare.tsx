import React, { useMemo, useState } from 'react';
import { AlertCircle, GitCompareArrows } from 'lucide-react';
import TextToolPage from '../../components/TextToolPage';
import { compareText, TEXT_TOOL_MAX_CHARACTERS } from '../../lib/text-tools';

export default function TextCompare() {
  const [left, setLeft] = useState('');
  const [right, setRight] = useState('');
  const [limitError, setLimitError] = useState('');
  const result = useMemo(() => {
    if (!left && !right) return { lines: [], error: '' };
    try {
      return { lines: compareText(left, right), error: '' };
    } catch (error) {
      return { lines: [], error: error instanceof Error ? error.message : 'Could not compare these inputs.' };
    }
  }, [left, right]);

  return (
    <TextToolPage
      title="Text Comparison"
      description="Compare two text versions line by line and see additions and removals."
      icon="⇄"
      instructions={[
        'Paste the original and revised text.',
        'Review unchanged, removed and added lines.',
        'Copy either source to keep a version.',
      ]}
      relatedHref="/text/word-counter"
      relatedTitle="Word & Character Counter"
    >
      <p className="mb-3 text-xs text-slate-600">
        Each input is limited to 500,000 characters; comparisons support up to 2,000 combined lines and may require shorter inputs when both sides are long.
      </p>

      <div className="workbench-editors">
        <div>
          <label htmlFor="diff-original" className="block text-sm font-bold text-slate-800">
            Original text
          </label>
          <textarea
            id="diff-original"
            rows={6}
            value={left}
            onChange={(event) => {
              if (event.target.value.length > TEXT_TOOL_MAX_CHARACTERS) {
                setLimitError('Each text is limited to 500,000 characters.');
                return;
              }
              setLeft(event.target.value);
              setLimitError('');
            }}
            className="mt-2 w-full rounded-xl border border-slate-300 p-3.5 font-mono text-sm"
            placeholder="Paste original version..."
          />
        </div>
        <div>
          <label htmlFor="diff-revised" className="block text-sm font-bold text-slate-800">
            Revised text
          </label>
          <textarea
            id="diff-revised"
            rows={6}
            value={right}
            onChange={(event) => {
              if (event.target.value.length > TEXT_TOOL_MAX_CHARACTERS) {
                setLimitError('Each text is limited to 500,000 characters.');
                return;
              }
              setRight(event.target.value);
              setLimitError('');
            }}
            className="mt-2 w-full rounded-xl border border-slate-300 p-3.5 font-mono text-sm"
            placeholder="Paste revised version..."
          />
        </div>
      </div>

      {(result.error || limitError) && (
        <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-300 bg-rose-50 p-3 text-sm font-medium text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
          <span>{limitError || result.error}</span>
        </p>
      )}

      {!result.error && (
        <div className="workbench-result mt-5 space-y-3" role="region" aria-label="Line comparison result">
          <div className="flex items-center gap-2">
            <GitCompareArrows className="w-4 h-4 text-blue-600 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="pilot-section-title">Line comparison</h2>
          </div>

          {result.lines.length === 0 ? (
            <p className="workbench-hint m-0">Enter text to see the line comparison.</p>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden divide-y divide-slate-100">
              {result.lines.map((line, index) => (
                <pre
                  key={`${index}-${line.type}`}
                  className={`m-0 whitespace-pre-wrap [overflow-wrap:anywhere] border-l-4 px-3.5 py-1.5 font-mono text-xs sm:text-sm ${
                    line.type === 'added'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                      : line.type === 'removed'
                        ? 'border-rose-500 bg-rose-50 text-rose-950'
                        : 'border-slate-200 text-slate-800'
                  }`}
                >
                  <span aria-hidden="true">{line.type === 'added' ? '+ ' : line.type === 'removed' ? '− ' : '  '}</span>
                  <span className="sr-only">{line.type}: </span>
                  {line.text || ' '}
                </pre>
              ))}
            </div>
          )}
        </div>
      )}
    </TextToolPage>
  );
}
