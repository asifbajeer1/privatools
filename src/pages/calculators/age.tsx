import React, { useState } from 'react';
import Head from 'next/head';
import SiteLayout from '../../components/SiteLayout';
import ToolPageFrame, { LocalProcessingNote } from '../../components/ToolPageFrame';
import { calculateAge } from '../../lib/calculator-tools';

export default function AgeCalculator() {
  const [birth, setBirth] = useState('');
  const [comparison, setComparison] = useState(() => new Date().toISOString().slice(0, 10));
  let result: ReturnType<typeof calculateAge> | null = null;
  let error = '';
  if (birth && comparison) { try { result = calculateAge(birth, comparison); } catch (cause) { error = cause instanceof Error ? cause.message : 'Check the dates.'; } }
  return <SiteLayout footerNote="Dates are compared in this browser tab."><Head><title>Age Calculator | PrivaTools</title><meta name="description" content="Calculate elapsed years, months and days between two dates." /></Head>
    <ToolPageFrame title="Age Calculator" category="Calculators" icon="◷" description="Calculate calendar age as of a selected date. This is date arithmetic, not identity verification." instructions={['Choose the birth date.', 'Choose the date to compare against, which defaults to today.', 'Read the elapsed years, months and days.']} relatedHref="/calculators/percentage" relatedTitle="Percentage Calculator" faqs={[{ question: 'How are leap days handled?', answer: 'Calculations use UTC calendar dates. When adding years to February 29 in a non-leap year, this tool uses February 28 as the anniversary date.' }]}>
      <LocalProcessingNote>The dates are used only for this calculation and are not saved.</LocalProcessingNote>
      <section className="tool-interface grid gap-5 sm:grid-cols-2" aria-label="Age calculation">
        <label className="block text-sm font-semibold">Birth date<input className="mt-2 block w-full rounded-lg border border-slate-300 p-3" type="date" value={birth} max={comparison || undefined} onChange={(event) => setBirth(event.target.value)} /></label>
        <label className="block text-sm font-semibold">Calculate as of<input className="mt-2 block w-full rounded-lg border border-slate-300 p-3" type="date" value={comparison} onChange={(event) => setComparison(event.target.value)} /></label>
        <div className="sm:col-span-2 rounded-xl bg-slate-50 p-5" aria-live="polite">{error ? <p role="alert" className="text-rose-700">{error}</p> : result ? <p className="text-xl"><strong>{result.years}</strong> years, <strong>{result.months}</strong> months and <strong>{result.days}</strong> days</p> : <p className="text-slate-600">Choose a birth date to see elapsed age.</p>}</div>
      </section>
    </ToolPageFrame>
  </SiteLayout>;
}
