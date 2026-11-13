import React, { useState } from 'react';
import Head from 'next/head';
import SiteLayout from '../../components/SiteLayout';
import ToolPageFrame, { LocalProcessingNote } from '../../components/ToolPageFrame';
import { calculateBmi } from '../../lib/calculator-tools';

export default function BmiCalculator() {
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  let bmi: number | null = null;
  let error = '';
  if (weight && height) { try { bmi = calculateBmi(Number(weight), Number(height)); } catch (cause) { error = cause instanceof Error ? cause.message : 'Check the values.'; } }
  return <SiteLayout footerNote="This calculation runs in your browser tab."><Head><title>BMI Calculator | PrivaTools</title><meta name="description" content="Calculate body mass index from weight and height. For general information only, not a health assessment." /></Head>
    <ToolPageFrame title="BMI Calculator" category="Calculators" icon="↕" description="Calculate BMI from weight and height. BMI is a screening measure and cannot describe an individual’s overall health." instructions={['Enter weight in kilograms.', 'Enter height in centimeters.', 'Review the calculated BMI and discuss health questions with a qualified clinician.']} relatedHref="/calculators/age" relatedTitle="Age Calculator" faqs={[{ question: 'Does BMI diagnose a health condition?', answer: 'No. BMI is a simple population-level screening measure and is not a diagnosis or individualized medical advice.' }]}>
      <LocalProcessingNote>Weight and height are calculated in this browser tab and are not retained.</LocalProcessingNote>
      <section className="tool-interface grid gap-5 sm:grid-cols-2" aria-label="BMI calculation">
        <label className="block text-sm font-semibold">Weight (kg)<input className="mt-2 block w-full rounded-lg border border-slate-300 p-3" type="number" min="0" step="any" inputMode="decimal" value={weight} onChange={(event) => setWeight(event.target.value)} /></label>
        <label className="block text-sm font-semibold">Height (cm)<input className="mt-2 block w-full rounded-lg border border-slate-300 p-3" type="number" min="0" step="any" inputMode="decimal" value={height} onChange={(event) => setHeight(event.target.value)} /></label>
        <div className="sm:col-span-2 rounded-xl bg-slate-50 p-5" aria-live="polite">{error ? <p role="alert" className="text-rose-700">{error}</p> : bmi !== null ? <><p>Your BMI: <strong className="text-2xl">{bmi.toFixed(1)}</strong></p><p className="mt-2 text-sm text-slate-600">This number alone does not assess health and may not be useful for every person or context.</p></> : <p className="text-slate-600">Enter both values to calculate BMI.</p>}</div>
      </section>
    </ToolPageFrame>
  </SiteLayout>;
}
