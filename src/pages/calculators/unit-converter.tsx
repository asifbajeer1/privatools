import React, { useMemo, useState, useSyncExternalStore } from 'react';
import Head from 'next/head';
import { AlertCircle, Ruler } from 'lucide-react';
import SiteLayout from '../../components/SiteLayout';
import ToolPageFrame, { LocalProcessingNote } from '../../components/ToolPageFrame';
import { convertUnit, type UnitKind } from '../../lib/calculator-tools';

const units: Record<UnitKind, string[]> = {
  length: ['meters', 'kilometers', 'centimeters', 'millimeters', 'miles', 'feet', 'inches'],
  weight: ['kilograms', 'grams', 'milligrams', 'pounds', 'ounces'],
  temperature: ['celsius', 'fahrenheit', 'kelvin'],
};

const subscribeToLocale = (callback: () => void) => {
  window.addEventListener('languagechange', callback);
  return () => window.removeEventListener('languagechange', callback);
};
const browserLocale = () => navigator.language;
const initialLocale = () => 'en-US';

export default function UnitConverter() {
  const locale = useSyncExternalStore(subscribeToLocale, browserLocale, initialLocale);
  const [kind, setKind] = useState<UnitKind>('length');
  const [value, setValue] = useState('1');
  const [from, setFrom] = useState('meters');
  const [to, setTo] = useState('feet');
  const options = units[kind];
  const result = useMemo<{ value: number } | { error: string } | null>(() => {
    if (value.trim() === '') return null;
    const number = Number(value);
    const [mantissa] = value.split(/[eE]/, 1);
    if (number === 0 && /[1-9]/.test(mantissa)) {
      return { error: 'The entered value is too small to represent.' };
    }
    try {
      return { value: convertUnit(number, kind, from, to) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'Choose valid units.' };
    }
  }, [value, kind, from, to]);
  const formattedResult =
    result && 'value' in result
      ? new Intl.NumberFormat(locale, {
          maximumSignificantDigits: 12,
          notation: Math.abs(result.value) >= 1e15 ? 'scientific' : 'standard',
        }).format(result.value)
      : '';
  const changeKind = (next: UnitKind) => {
    setKind(next);
    setFrom(units[next][0]);
    setTo(units[next][1]);
  };

  return (
    <SiteLayout prototype footerNote="Conversions run in your browser tab.">
      <Head>
        <title>Unit Converter | PrivaTools</title>
        <meta name="description" content="Convert common length, weight and temperature units in your browser." />
      </Head>
      <ToolPageFrame
        title="Unit Converter"
        category="Calculators"
        toolHref="/calculators/unit-converter"
        icon="⇄"
        description="Convert common metric, imperial and temperature units with clearly defined units."
        instructions={[
          'Choose the measurement category.',
          'Enter a value and select its starting and result units.',
          'Read the converted value.',
        ]}
        relatedHref="/calculators/percentage"
        relatedTitle="Percentage Calculator"
        faqs={[
          {
            question: 'Which measurements are included?',
            answer: 'This version supports length, weight and temperature conversions. It does not convert volume, currency or time.',
          },
        ]}
      >
        <LocalProcessingNote>Conversions run in this tab.</LocalProcessingNote>
        <section
          className="tool-interface workbench-split rounded-2xl border shadow-[0_1px_3px_rgba(15,30,54,0.05)]"
          aria-label="Unit conversion"
        >
          <div className="workbench-stack">
            <label className="workbench-field">
              Category
              <select value={kind} onChange={(event) => changeKind(event.target.value as UnitKind)}>
                <option value="length">Length</option>
                <option value="weight">Weight</option>
                <option value="temperature">Temperature</option>
              </select>
            </label>
            <label className="workbench-field">
              Value
              <input
                type="number"
                step="any"
                inputMode="decimal"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                className="tabular-nums"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="workbench-field">
                From
                <select aria-label="Starting unit" value={from} onChange={(event) => setFrom(event.target.value)}>
                  {options.map((unit) => (
                    <option key={unit}>{unit}</option>
                  ))}
                </select>
              </label>
              <label className="workbench-field">
                To
                <select aria-label="Result unit" value={to} onChange={(event) => setTo(event.target.value)}>
                  {options.map((unit) => (
                    <option key={unit}>{unit}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="workbench-result flex flex-col justify-center" aria-live="polite">
            <div className="flex items-center gap-2 mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
              <Ruler className="w-4 h-4 text-blue-600 shrink-0" strokeWidth={2} aria-hidden="true" />
              <h2 className="pilot-section-title text-sm uppercase tracking-wider">Converted value</h2>
            </div>
            <p className="mt-1 m-0">
              {result === null ? (
                <span className="text-sm text-slate-600">Enter a number to convert.</span>
              ) : 'error' in result ? (
                <span role="alert" className="inline-flex items-start gap-2 text-sm font-medium text-rose-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
                  <span>{result.error}</span>
                </span>
              ) : (
                <>
                  <strong className="text-2xl sm:text-3xl font-extrabold text-blue-600 tabular-nums">{formattedResult}</strong>{' '}
                  <span className="inline-block font-semibold text-slate-700">{to}</span>
                </>
              )}
            </p>
          </div>
        </section>
      </ToolPageFrame>
    </SiteLayout>
  );
}
