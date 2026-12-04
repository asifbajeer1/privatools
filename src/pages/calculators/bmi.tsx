import React, { useState, type CSSProperties } from 'react';
import Head from 'next/head';
import { Scale, Sparkles, Trash2 } from 'lucide-react';
import SiteLayout from '../../components/SiteLayout';
import ToolPageFrame from '../../components/ToolPageFrame';
import { calculateBmi } from '../../lib/calculator-tools';
import {
  bmiCategories,
  bmiCategory,
  displayBmi,
  displayMeasurement,
  fromKilograms,
  fromMeters,
  heightLimits,
  heightUnits,
  toKilograms,
  toMeters,
  weightLimits,
  weightUnits,
  type HeightUnit,
  type WeightUnit,
} from '../../lib/bmi-reference';

const heightLabels = { cm: 'Height (cm)', m: 'Height (m)', in: 'Height (in)', ft: 'Feet' };
const adultReference = 'https://www.cdc.gov/bmi/adult-calculator/bmi-categories.html';

function BmiReference({ result }: { result: number | null }) {
  const active = result === null ? null : bmiCategory(result);
  const position = result === null ? null : ((Math.min(40, Math.max(10, result)) - 10) / 30) * 100;

  return (
    <section className="bmi-reference" aria-labelledby="bmi-reference-heading">
      <h2 id="bmi-reference-heading">Adult BMI reference</h2>
      <p>CDC categories for adults aged 20 or older.</p>
      <div className="bmi-scale" aria-hidden="true">
        <div className="bmi-scale-bands">
          {bmiCategories.map(({ name }) => (
            <span key={name} />
          ))}
        </div>
        {position !== null && <span className="bmi-scale-marker" style={{ '--bmi-position': `${position}%` } as CSSProperties} />}
        <div className="bmi-scale-ticks">
          <span>≤10</span>
          <span>18.5</span>
          <span>25</span>
          <span>30</span>
          <span>≥40</span>
        </div>
      </div>
      <p className="bmi-scale-help">The scale stops at 10 and 40. The result above shows the calculated BMI.</p>
      <ul className="bmi-legend">
        {bmiCategories.map((category) => (
          <li key={category.name} data-current={active === category}>
            <span className="bmi-swatch" aria-hidden="true" />
            <span>
              <strong>{category.name}</strong>
              {active === category && <span className="bmi-current"> · Your result</span>}
            </span>
            <span className="tabular-nums">{category.range}</span>
          </li>
        ))}
      </ul>
      <a className="pilot-link" href={adultReference}>
        CDC adult BMI categories
      </a>
    </section>
  );
}

export default function BmiCalculator() {
  const [heightUnit, setHeightUnit] = useState<HeightUnit>('cm');
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('kg');
  const [heightEntry, setHeightEntry] = useState({ value: '', inches: '', unit: 'cm' as HeightUnit });
  const [weightEntry, setWeightEntry] = useState({ value: '', unit: 'kg' as WeightUnit });
  const [adult, setAdult] = useState(false);
  const [showInterval, setShowInterval] = useState(false);
  const meters = toMeters(heightEntry.value, heightEntry.unit, heightEntry.inches);
  const kilograms = toKilograms(weightEntry.value, weightEntry.unit);

  // Unit changes update the display while the calculation keeps the last entered measurement.
  const [height, inches] =
    heightEntry.unit === heightUnit
      ? [heightEntry.value, heightEntry.inches]
      : meters !== null && Number.isFinite(meters)
        ? fromMeters(meters, heightUnit)
        : ['', ''];
  const weight =
    weightEntry.unit === weightUnit
      ? weightEntry.value
      : kilograms !== null && Number.isFinite(kilograms)
        ? displayMeasurement(fromKilograms(kilograms, weightUnit))
        : '';
  const heightError =
    meters !== null && (!Number.isFinite(meters) || meters < heightLimits.min || meters > heightLimits.max)
      ? `Height is outside the supported calculation range (0.5–3.0 m).${heightUnit === 'ft' ? ' Use whole feet and inches from 0 to under 12.' : ''}`
      : '';
  const weightError =
    kilograms !== null && (!Number.isFinite(kilograms) || kilograms < weightLimits.min || kilograms > weightLimits.max)
      ? 'Weight is outside the supported calculation range (10–700 kg).'
      : '';
  const bmi =
    meters !== null && kilograms !== null && !heightError && !weightError ? calculateBmi(kilograms, meters * 100) : null;
  const category = bmi === null || !adult ? null : bmiCategory(bmi);
  const interval =
    category && meters !== null
      ? [18.5, 25].map((limit) => fromKilograms(limit * meters ** 2, weightUnit).toFixed(1)).join('–')
      : '';

  const loadExample = () => {
    setHeightEntry({ value: '175', inches: '', unit: 'cm' });
    setWeightEntry({ value: '70', unit: 'kg' });
  };
  const clear = () => {
    setHeightEntry({ value: '', inches: '', unit: heightUnit });
    setWeightEntry({ value: '', unit: weightUnit });
    setAdult(false);
    setShowInterval(false);
  };

  return (
    <SiteLayout prototype footerNote="Measurements stay in this browser tab.">
      <Head>
        <title>Adult BMI Calculator | PrivaTools</title>
        <meta
          name="description"
          content="Calculate adult body mass index in metric or imperial units and compare it with the CDC adult BMI reference."
        />
      </Head>
      <ToolPageFrame
        title="Adult BMI Calculator"
        category="Calculators"
        toolHref="/calculators/bmi"
        icon="↕"
        description="Calculate body mass index from height and weight, then compare it with the reference for adults aged 20 or older."
        instructions={[
          'Choose units and enter your height and weight.',
          'Confirm the adult age range to compare your result with the CDC reference.',
          'Discuss questions about your health with a qualified clinician.',
        ]}
        relatedHref="/calculators/unit-converter"
        relatedTitle="Unit Converter"
        faqs={[
          {
            question: 'What does BMI measure?',
            answer:
              'BMI relates weight to height. It is a screening measure to consider alongside other health information, including body composition and medical history.',
          },
        ]}
      >
        <section
          className="tool-interface bmi-workspace rounded-2xl border shadow-[0_1px_3px_rgba(15,30,54,0.05)]"
          aria-label="BMI calculation"
        >
          <div className="bmi-inputs">
            <div className="bmi-measurements">
              <div className="pilot-editor-heading">
                <h2 className="pilot-section-title flex items-center gap-2">
                  <Scale className="w-4 h-4 text-blue-600 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Your measurements</span>
                </h2>
                <button type="button" className="pilot-secondary inline-flex items-center gap-1.5" onClick={loadExample}>
                  <Sparkles className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Load example</span>
                </button>
              </div>

              <div className="bmi-field">
                <div>
                  <label htmlFor="bmi-weight">Weight ({weightUnit})</label>
                  <input
                    id="bmi-weight"
                    type="number"
                    step="any"
                    inputMode="decimal"
                    value={weight}
                    aria-invalid={Boolean(weightError)}
                    aria-describedby="bmi-weight-help"
                    onChange={(event) => setWeightEntry({ value: event.target.value, unit: weightUnit })}
                    className="tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="bmi-weight-unit">Weight unit</label>
                  <select
                    id="bmi-weight-unit"
                    value={weightUnit}
                    onChange={(event) => setWeightUnit(event.target.value as WeightUnit)}
                  >
                    {Object.entries(weightUnits).map(([unit, label]) => (
                      <option key={unit} value={unit}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <p id="bmi-weight-help" className={weightError ? 'bmi-error' : ''} role={weightError ? 'alert' : undefined}>
                  {weightError || 'Supported range: 10–700 kg, or equivalent.'}
                </p>
              </div>

              <div className="bmi-field">
                <div>
                  <label htmlFor="bmi-height">{heightLabels[heightUnit]}</label>
                  <input
                    id="bmi-height"
                    type="number"
                    step={heightUnit === 'ft' ? 1 : 'any'}
                    inputMode={heightUnit === 'ft' ? 'numeric' : 'decimal'}
                    value={height}
                    aria-invalid={Boolean(heightError)}
                    aria-describedby="bmi-height-help"
                    onChange={(event) => setHeightEntry({ value: event.target.value, inches, unit: heightUnit })}
                    className="tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="bmi-height-unit">Height unit</label>
                  <select
                    id="bmi-height-unit"
                    value={heightUnit}
                    onChange={(event) => setHeightUnit(event.target.value as HeightUnit)}
                  >
                    {Object.entries(heightUnits).map(([unit, label]) => (
                      <option key={unit} value={unit}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                {heightUnit === 'ft' && (
                  <div>
                    <label htmlFor="bmi-inches">Inches</label>
                    <input
                      id="bmi-inches"
                      type="number"
                      step="any"
                      inputMode="decimal"
                      value={inches}
                      aria-invalid={Boolean(heightError)}
                      aria-describedby="bmi-height-help"
                      onChange={(event) => setHeightEntry({ value: height, inches: event.target.value, unit: heightUnit })}
                      className="tabular-nums"
                    />
                  </div>
                )}
                <p id="bmi-height-help" className={heightError ? 'bmi-error' : ''} role={heightError ? 'alert' : undefined}>
                  {heightError || 'Supported range: 0.5–3.0 m, or equivalent.'}
                </p>
              </div>
            </div>

            <div className="bmi-input-options">
              <label className="bmi-check">
                <input type="checkbox" checked={adult} onChange={(event) => setAdult(event.target.checked)} />
                Use the adult reference for ages 20 and older
              </label>
              <p className="bmi-scope">
                For ages 2–19, use the{' '}
                <a className="pilot-link" href="https://www.cdc.gov/bmi/child-teen-calculator/index.html">
                  CDC child and teen calculator
                </a>
                .
              </p>
              <button
                type="button"
                className="pilot-secondary inline-flex items-center gap-1.5"
                disabled={!heightEntry.value && !heightEntry.inches && !weightEntry.value && !adult}
                onClick={clear}
              >
                <Trash2 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Clear measurements</span>
              </button>
            </div>
          </div>

          <div className="bmi-results">
            <div className="bmi-result" aria-live="polite" aria-atomic="true">
              <h2>Your BMI</h2>
              <p className="bmi-number tabular-nums">
                {bmi !== null ? (
                  <>
                    {displayBmi(bmi)} <span>kg/m²</span>
                  </>
                ) : (
                  '—'
                )}
              </p>
              {category ? (
                <p className="bmi-category">{category.name} range</p>
              ) : (
                <p>{bmi === null ? 'Enter a valid height and weight to see your BMI.' : 'Select the adult reference to see the category.'}</p>
              )}
            </div>

            <div className="bmi-reference-content">
              <BmiReference result={adult ? bmi : null} />
              <p className="bmi-scope">BMI is a screening measure. A single number cannot assess your overall health.</p>
              {category && (
                <div className="bmi-interval">
                  <label className="bmi-check">
                    <input type="checkbox" checked={showInterval} onChange={(event) => setShowInterval(event.target.checked)} />
                    Show approximate reference weight interval
                  </label>
                  {showInterval && (
                    <p>
                      <strong className="tabular-nums">
                        About {interval} {weightUnit}
                      </strong>{' '}
                      for this height at BMI 18.5 to below 25. This is a reference interval and does not prescribe a weight goal.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </ToolPageFrame>
    </SiteLayout>
  );
}
