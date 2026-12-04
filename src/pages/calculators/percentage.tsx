import React, { useState } from 'react';
import Head from 'next/head';
import { Percent, Trash2 } from 'lucide-react';
import SiteLayout from '../../components/SiteLayout';
import ToolPageFrame, { LocalProcessingNote } from '../../components/ToolPageFrame';
import { percentageChange, percentageOf } from '../../lib/calculator-tools';

function displayResult(value: number | null, suffix = '', signed = false) {
  if (value === null) return '—';
  if (!Number.isFinite(value)) return 'Result is outside the supported numeric range.';
  const rounded = signed ? value.toFixed(2) : Number(value.toFixed(2));
  return `${signed && value > 0 ? '+' : ''}${rounded}${suffix}`;
}

export default function PercentageCalculatorTool() {
  // Mode 1: What is X% of Y?
  const [val1, setVal1] = useState('');
  const [val2, setVal2] = useState('');

  // Mode 2: X is what % of Y?
  const [partVal, setPartVal] = useState('');
  const [totalVal, setTotalVal] = useState('');

  // Mode 3: Percentage Increase / Decrease
  const [origVal, setOrigVal] = useState('');
  const [finalVal, setFinalVal] = useState('');

  // Computations: an empty field means "no value yet"; 0 is a valid number.
  const toNum = (v: string): number | null => {
    if (v.trim() === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const n1 = toNum(val1);
  const n2 = toNum(val2);
  const nPart = toNum(partVal);
  const nTotal = toNum(totalVal);
  const nOrig = toNum(origVal);
  const nFinal = toNum(finalVal);

  const result1 = n1 !== null && n2 !== null ? percentageOf(n1, n2) : null;
  const result2 = nPart !== null && nTotal !== null && nTotal !== 0 ? (nPart / nTotal) * 100 : null;
  const pctChange = nOrig !== null && nFinal !== null && nOrig !== 0 ? percentageChange(nOrig, nFinal) : null;

  const clearAll = () => {
    setVal1('');
    setVal2('');
    setPartVal('');
    setTotalVal('');
    setOrigVal('');
    setFinalVal('');
  };
  const hasValues = Boolean(val1 || val2 || partVal || totalVal || origVal || finalVal);

  return (
    <SiteLayout prototype footerNote="Calculations run in your browser tab.">
      <Head>
        <title>Percentage Calculator | PrivaTools</title>
        <meta name="description" content="Calculate percentages instantly. Find proportions, standard percentages, and percentage increases or decreases locally." />
      </Head>

      <ToolPageFrame
        title="Percentage Calculator"
        category="Calculators"
        toolHref="/calculators/percentage"
        icon="%"
        description="For quick everyday comparisons: find a percentage of a value, compare proportions or calculate percentage change."
        instructions={[
          'Choose a calculation and enter both values.',
          'Results update as you type.',
          'Use Clear all values to start a new calculation.',
        ]}
        relatedHref="/excel/csv-cleaner"
        relatedTitle="CSV Data Cleaner"
        faqs={[
          {
            question: 'Can I use negative or decimal values?',
            answer: 'Yes. Number inputs accept negative and decimal values. Results are rounded for display while calculations use the entered values.',
          },
          {
            question: 'Why does a result show a dash?',
            answer: 'A dash appears while inputs are incomplete. A proportion with a total of zero or a percentage change from zero displays an undefined-result explanation.',
          },
        ]}
      >
        <LocalProcessingNote>Values are calculated locally.</LocalProcessingNote>

        <div className="tool-interface calculation-list rounded-2xl border shadow-[0_1px_3px_rgba(15,30,54,0.05)]">
          {[
            {
              title: 'Find a percentage of a value',
              description: 'Find how much of the total the percentage represents.',
              fields: [
                { id: 'part-percentage', label: 'Percentage to calculate', value: val1, setValue: setVal1 },
                { id: 'percentage-total', label: 'Total value for percentage calculation', value: val2, setValue: setVal2 },
              ],
              result: displayResult(result1),
              invalid: result1 !== null && !Number.isFinite(result1),
            },
            {
              title: 'Find what percentage a part represents',
              description: 'Compare a part with its total.',
              fields: [
                { id: 'proportion-part', label: 'Part value', value: partVal, setValue: setPartVal },
                { id: 'proportion-total', label: 'Total value for percentage proportion', value: totalVal, setValue: setTotalVal },
              ],
              result: nPart !== null && nTotal === 0 ? 'Undefined: total is zero.' : displayResult(result2, '%'),
              invalid: (nPart !== null && nTotal === 0) || (result2 !== null && !Number.isFinite(result2)),
            },
            {
              title: 'Find percentage change',
              description: 'Compare the final value with the original value.',
              fields: [
                { id: 'change-original', label: 'Original value', value: origVal, setValue: setOrigVal },
                { id: 'change-final', label: 'Final value', value: finalVal, setValue: setFinalVal },
              ],
              result: nFinal !== null && nOrig === 0 ? 'Undefined: original value is zero.' : displayResult(pctChange, '%', true),
              invalid: (nFinal !== null && nOrig === 0) || (pctChange !== null && !Number.isFinite(pctChange)),
            },
          ].map(({ title, description, fields, result, invalid }) => (
            <section key={title} className="workbench-split calculation-row" aria-labelledby={`${fields[0].id}-title`}>
              <div className="workbench-stack">
                <div>
                  <h2 id={`${fields[0].id}-title`} className="pilot-section-title flex items-center gap-2">
                    <Percent className="w-4 h-4 text-blue-600 shrink-0" strokeWidth={2} aria-hidden="true" />
                    <span>{title}</span>
                  </h2>
                  <p className="workbench-hint mt-1 m-0">{description}</p>
                </div>
                <div className="workbench-fields">
                  {fields.map(({ id, label, value, setValue }) => (
                    <label className="workbench-field" key={id} htmlFor={id}>
                      {label}
                      <input
                        id={id}
                        type="number"
                        step="any"
                        inputMode="decimal"
                        value={value}
                        onChange={(event) => setValue(event.target.value)}
                        className="tabular-nums"
                      />
                    </label>
                  ))}
                </div>
              </div>
              <div className="workbench-result flex flex-col justify-center">
                <span className="text-xs uppercase tracking-wider text-slate-600">Result</span>
                <output
                  className="workbench-value mt-1 tabular-nums"
                  data-state={invalid ? 'invalid' : result === '—' ? 'empty' : 'ready'}
                  aria-live="polite"
                  htmlFor={fields.map(({ id }) => id).join(' ')}
                >
                  {result}
                </output>
              </div>
            </section>
          ))}
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={clearAll}
            disabled={!hasValues}
            className="pilot-secondary inline-flex items-center gap-1.5"
          >
            <Trash2 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Clear all values</span>
          </button>
        </div>
      </ToolPageFrame>
    </SiteLayout>
  );
}
