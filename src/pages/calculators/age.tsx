import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import { AlertCircle, Calendar } from 'lucide-react';
import SiteLayout from '../../components/SiteLayout';
import ToolPageFrame, { LocalProcessingNote } from '../../components/ToolPageFrame';
import { calculateAge } from '../../lib/calculator-tools';

export default function AgeCalculator() {
  const [birth, setBirth] = useState('');
  const [comparison, setComparison] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const now = new Date();
      const localDate = [
        String(now.getFullYear()).padStart(4, '0'),
        String(now.getMonth() + 1).padStart(2, '0'),
        String(now.getDate()).padStart(2, '0'),
      ].join('-');
      setComparison((current) => current || localDate);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  let result: ReturnType<typeof calculateAge> | null = null;
  let error = '';
  if (birth && comparison) {
    try {
      result = calculateAge(birth, comparison);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Check the dates.';
    }
  }

  return (
    <SiteLayout prototype footerNote="Dates are compared in this browser tab.">
      <Head>
        <title>Age Calculator | PrivaTools</title>
        <meta name="description" content="Calculate elapsed years, months and days between two dates." />
      </Head>
      <ToolPageFrame
        title="Age Calculator"
        category="Calculators"
        toolHref="/calculators/age"
        icon="◷"
        description="Calculate calendar age as of a selected date. This is date arithmetic, not identity verification."
        instructions={[
          'Choose the birth date.',
          'Choose the date to compare against, which defaults to today in your local time zone.',
          'Read the elapsed years, months and days.',
        ]}
        relatedHref="/calculators/percentage"
        relatedTitle="Percentage Calculator"
        faqs={[
          {
            question: 'How are leap days handled?',
            answer:
              'Calculations use UTC calendar dates. When adding years to February 29 in a non-leap year, this tool uses February 28 as the anniversary date.',
          },
        ]}
      >
        <LocalProcessingNote>Dates are compared in this tab.</LocalProcessingNote>
        <section
          className="tool-interface workbench-split rounded-2xl border shadow-[0_1px_3px_rgba(15,30,54,0.05)]"
          aria-label="Age calculation"
        >
          <div className="workbench-stack">
            <label className="workbench-field">
              Date of birth
              <input
                type="date"
                value={birth}
                max={comparison || undefined}
                onChange={(event) => setBirth(event.target.value)}
              />
            </label>
            <label className="workbench-field">
              Age on
              <input
                type="date"
                value={comparison}
                onChange={(event) => setComparison(event.target.value)}
              />
            </label>
          </div>

          <div className="workbench-result flex flex-col justify-center" aria-live="polite">
            {error ? (
              <p role="alert" className="flex items-start gap-2 text-sm font-medium text-rose-700 m-0">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
                <span>{error}</span>
              </p>
            ) : result ? (
              <>
                <div className="flex items-center gap-2 mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <Calendar className="w-4 h-4 text-blue-600 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <h2 className="pilot-section-title text-sm uppercase tracking-wider">Elapsed age</h2>
                </div>
                <p className="mt-1 text-xl sm:text-2xl font-bold tabular-nums m-0">
                  <span className="inline-block text-blue-600">
                    <strong>{result.years}</strong> {result.years === 1 ? 'year' : 'years'}
                  </span>
                  ,{' '}
                  <span className="inline-block">
                    <strong>{result.months}</strong> {result.months === 1 ? 'month' : 'months'}
                  </span>{' '}
                  and{' '}
                  <span className="inline-block">
                    <strong>{result.days}</strong> {result.days === 1 ? 'day' : 'days'}
                  </span>
                </p>
              </>
            ) : (
              <p className="text-slate-600 text-sm m-0">Choose a birth date to see elapsed age.</p>
            )}
          </div>
        </section>
      </ToolPageFrame>
    </SiteLayout>
  );
}
