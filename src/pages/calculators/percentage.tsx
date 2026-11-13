import React, { useState } from 'react';
import Head from 'next/head';
import SiteLayout from '../../components/SiteLayout';
import ToolPageFrame, { LocalProcessingNote } from '../../components/ToolPageFrame';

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

  const result1 = n1 !== null && n2 !== null ? (n1 * n2) / 100 : null;
  // Division by zero has no defined result, so a total of 0 still shows "—".
  const result2 = nPart !== null && nTotal !== null && nTotal !== 0 ? (nPart / nTotal) * 100 : null;

  const diffNum = nOrig !== null && nFinal !== null ? nFinal - nOrig : null;
  // Percentage change from an original value of 0 is undefined.
  const pctChange = nOrig !== null && nOrig !== 0 && diffNum !== null ? (diffNum / nOrig) * 100 : null;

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
    <SiteLayout footerNote="Calculations run in your browser tab.">
      <Head>
        <title>Percentage Calculator | PrivaTools</title>
        <meta name="description" content="Calculate percentages instantly. Find proportions, standard percentages, and percentage increases or decreases locally." />
      </Head>

      <ToolPageFrame title="Percentage Calculator" category="Calculators" icon="%" description="For quick everyday comparisons: find a percentage of a value, compare proportions or calculate percentage change." instructions={["Choose the calculation by entering values in its row.", "Read the result beside the equals sign; results update as you type.", "Use Clear all values to start a new calculation."]} relatedHref="/excel/csv-cleaner" relatedTitle="CSV Data Cleaner" faqs={[{ question: 'Can I use negative or decimal values?', answer: 'Yes. Number inputs accept negative and decimal values. Results are rounded for display while calculations use the entered values.' }, { question: 'Why does a result show a dash?', answer: 'A result needs all inputs for its calculation. A percentage proportion with a total of zero, or percentage change from an original value of zero, is undefined and shows a dash.' }]}>
        <LocalProcessingNote>Calculations run in this browser tab. Hosting and browser network behavior have not been independently verified.</LocalProcessingNote>

        <div className="tool-interface space-y-8 divide-y divide-slate-100">
          
          {/* Section 1: What is X% of Y? */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div>
              <h2 className="text-base font-semibold text-slate-900">1. Calculate Part from Percentage</h2>
              <p className="text-xs text-slate-500 mt-1">Calculate what a specific percentage of any number equals.</p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-wrap items-center gap-3">
              <span className="text-sm font-medium text-slate-700">What is</span>
              <label htmlFor="part-percentage" className="sr-only">Percentage to calculate</label>
              <input
                id="part-percentage"
                type="number"
                value={val1}
                onChange={(e) => setVal1(e.target.value)}
                placeholder="15"
                className="w-20 px-3 py-2 border border-slate-300 rounded-lg text-center text-sm focus:ring-2 focus:ring-blue-600 outline-none bg-white"
              />
              <span className="text-sm font-medium text-slate-700">% of</span>
              <label htmlFor="percentage-total" className="sr-only">Total value for percentage calculation</label>
              <input
                id="percentage-total"
                type="number"
                value={val2}
                onChange={(e) => setVal2(e.target.value)}
                placeholder="200"
                className="w-24 px-3 py-2 border border-slate-300 rounded-lg text-center text-sm focus:ring-2 focus:ring-blue-600 outline-none bg-white"
              />
              <span className="text-sm font-bold text-slate-900">=</span>
              <div aria-live="polite" className="px-4 py-2 bg-blue-50 border border-blue-200 rounded-lg text-blue-700 font-bold text-base min-w-[70px] text-center">
                {result1 !== null ? Number(result1.toFixed(2)) : '—'}
              </div>
            </div>
          </div>

          {/* Section 2: X is what % of Y? */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center pt-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">2. Calculate Percentage Proportion</h2>
              <p className="text-xs text-slate-500 mt-1">Determine what percentage one number is of another.</p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-wrap items-center gap-3">
              <label htmlFor="proportion-part" className="sr-only">Part value</label>
              <input
                id="proportion-part"
                type="number"
                value={partVal}
                onChange={(e) => setPartVal(e.target.value)}
                placeholder="25"
                className="w-20 px-3 py-2 border border-slate-300 rounded-lg text-center text-sm focus:ring-2 focus:ring-blue-600 outline-none bg-white"
              />
              <span className="text-sm font-medium text-slate-700">is what % of</span>
              <label htmlFor="proportion-total" className="sr-only">Total value for percentage proportion</label>
              <input
                id="proportion-total"
                type="number"
                value={totalVal}
                onChange={(e) => setTotalVal(e.target.value)}
                placeholder="100"
                className="w-24 px-3 py-2 border border-slate-300 rounded-lg text-center text-sm focus:ring-2 focus:ring-blue-600 outline-none bg-white"
              />
              <span className="text-sm font-bold text-slate-900">=</span>
              <div aria-live="polite" className="px-4 py-2 bg-blue-50 border border-blue-200 rounded-lg text-blue-700 font-bold text-base min-w-[70px] text-center">
                {result2 !== null ? `${Number(result2.toFixed(2))}%` : '—'}
              </div>
            </div>
          </div>

          {/* Section 3: Percentage Increase / Decrease */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center pt-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">3. Percentage Increase / Decrease</h2>
              <p className="text-xs text-slate-500 mt-1">Calculate the percentage change between an initial and final value.</p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-wrap items-center gap-3">
              <span className="text-sm font-medium text-slate-700">From</span>
              <label htmlFor="change-original" className="sr-only">Original value</label>
              <input
                id="change-original"
                type="number"
                value={origVal}
                onChange={(e) => setOrigVal(e.target.value)}
                placeholder="50"
                className="w-20 px-3 py-2 border border-slate-300 rounded-lg text-center text-sm focus:ring-2 focus:ring-blue-600 outline-none bg-white"
              />
              <span className="text-sm font-medium text-slate-700">to</span>
              <label htmlFor="change-final" className="sr-only">Final value</label>
              <input
                id="change-final"
                type="number"
                value={finalVal}
                onChange={(e) => setFinalVal(e.target.value)}
                placeholder="75"
                className="w-20 px-3 py-2 border border-slate-300 rounded-lg text-center text-sm focus:ring-2 focus:ring-blue-600 outline-none bg-white"
              />
              <span className="text-sm font-bold text-slate-900">=</span>
              <div aria-live="polite" className={`px-4 py-2 rounded-lg font-bold text-base min-w-[90px] text-center border ${pctChange !== null && pctChange >= 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
                {pctChange !== null ? `${pctChange > 0 ? '+' : ''}${pctChange.toFixed(2)}%` : '—'}
              </div>
            </div>
          </div>

        </div>
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={clearAll}
            disabled={!hasValues}
            className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 text-sm font-medium hover:bg-slate-200 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Clear all values
          </button>
        </div>
      </ToolPageFrame>
    </SiteLayout>
  );
}
