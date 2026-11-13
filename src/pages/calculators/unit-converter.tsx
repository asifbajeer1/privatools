import React, { useMemo, useState } from 'react';
import Head from 'next/head';
import SiteLayout from '../../components/SiteLayout';
import ToolPageFrame, { LocalProcessingNote } from '../../components/ToolPageFrame';
import { convertUnit, type UnitKind } from '../../lib/calculator-tools';

const units: Record<UnitKind, string[]> = {
  length: ['meters', 'kilometers', 'centimeters', 'millimeters', 'miles', 'feet', 'inches'],
  weight: ['kilograms', 'grams', 'milligrams', 'pounds', 'ounces'],
  temperature: ['celsius', 'fahrenheit', 'kelvin'],
};

export default function UnitConverter() {
  const [kind, setKind] = useState<UnitKind>('length');
  const [value, setValue] = useState('1');
  const [from, setFrom] = useState('meters');
  const [to, setTo] = useState('feet');
  const options = units[kind];
  const result = useMemo<{ value: number } | { error: string } | null>(() => { if (value.trim() === '') return null; try { return { value: convertUnit(Number(value), kind, from, to) }; } catch (error) { return { error: error instanceof Error ? error.message : 'Choose valid units.' }; } }, [value, kind, from, to]);
  const changeKind = (next: UnitKind) => { setKind(next); setFrom(units[next][0]); setTo(units[next][1]); };
  return <SiteLayout footerNote="Conversions run in your browser tab."><Head><title>Unit Converter | PrivaTools</title><meta name="description" content="Convert common length, weight and temperature units in your browser." /></Head>
    <ToolPageFrame title="Unit Converter" category="Calculators" icon="⇄" description="Convert common metric, imperial and temperature units with clearly defined units." instructions={['Choose the measurement category.', 'Enter a value and select its starting and result units.', 'Read the converted value.']} relatedHref="/calculators/percentage" relatedTitle="Percentage Calculator" faqs={[{ question: 'Which measurements are included?', answer: 'This version supports length, weight and temperature conversions. It does not convert volume, currency or time.' }]}>
      <LocalProcessingNote>Conversion is performed locally; no measurement history is saved.</LocalProcessingNote>
      <section className="tool-interface grid gap-5 sm:grid-cols-2" aria-label="Unit conversion">
        <label className="block text-sm font-semibold sm:col-span-2">Category<select className="mt-2 block w-full rounded-lg border border-slate-300 p-3" value={kind} onChange={(event) => changeKind(event.target.value as UnitKind)}><option value="length">Length</option><option value="weight">Weight</option><option value="temperature">Temperature</option></select></label>
        <label className="block text-sm font-semibold">Value<input className="mt-2 block w-full rounded-lg border border-slate-300 p-3" type="number" step="any" inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} /></label>
        <div className="grid grid-cols-2 gap-3"><label className="block text-sm font-semibold">From<select aria-label="Starting unit" className="mt-2 block w-full rounded-lg border border-slate-300 p-3" value={from} onChange={(event) => setFrom(event.target.value)}>{options.map((unit) => <option key={unit}>{unit}</option>)}</select></label><label className="block text-sm font-semibold">To<select aria-label="Result unit" className="mt-2 block w-full rounded-lg border border-slate-300 p-3" value={to} onChange={(event) => setTo(event.target.value)}>{options.map((unit) => <option key={unit}>{unit}</option>)}</select></label></div>
        <p className="sm:col-span-2 rounded-xl bg-slate-50 p-5" aria-live="polite">{result === null ? 'Enter a number to convert.' : 'error' in result ? <span role="alert" className="text-rose-700">{result.error}</span> : <><strong className="text-2xl">{new Intl.NumberFormat(undefined, { maximumSignificantDigits: 12 }).format(result.value)}</strong> {to}</>}</p>
      </section>
    </ToolPageFrame>
  </SiteLayout>;
}
