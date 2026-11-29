import React, { useState } from 'react';
import Head from 'next/head';
import SiteLayout from '../../components/SiteLayout';
import ToolPageFrame, { LocalProcessingNote } from '../../components/ToolPageFrame';
import { discountPrice } from '../../lib/calculator-tools';

export default function DiscountCalculator() {
  const [price, setPrice] = useState('');
  const [discount, setDiscount] = useState('');
  let result: { finalPrice: number; savings: number } | { error: string } | null = null;
  if (price !== '' && discount !== '') { try { result = discountPrice(price, discount); } catch (error) { result = { error: error instanceof Error ? error.message : 'Check the values.' }; } }
  return <SiteLayout prototype footerNote="Calculations run in this browser tab."><Head><title>Discount Calculator | PrivaTools</title><meta name="description" content="Calculate discount savings and the sale price locally in your browser." /></Head>
    <ToolPageFrame title="Discount Calculator" category="Calculators" icon="−%" description="See the amount saved and price after a percentage discount." instructions={['Enter the original price.', 'Enter a discount from 0 to 100 percent.', 'Review the savings and final price. The original price and savings round to the nearest cent, with half cents rounded up.']} relatedHref="/calculators/percentage" relatedTitle="Percentage Calculator" faqs={[{ question: 'Does this include tax?', answer: 'No. This calculator applies a simple percentage discount and does not calculate taxes or additional fees.' }]}>
      <LocalProcessingNote>Values are calculated locally.</LocalProcessingNote>
      <section className="tool-interface workbench-split" aria-label="Discount calculation">
        <div className="workbench-stack">
          <label className="workbench-field">Original price
            <input inputMode="decimal" type="number" min="0" step="any" value={price} onChange={(event) => setPrice(event.target.value)} />
          </label>
          <label className="workbench-field">Discount percentage
            <input inputMode="decimal" type="number" min="0" max="100" step="any" value={discount} onChange={(event) => setDiscount(event.target.value)} />
          </label>
        </div>
        <div className="workbench-result" aria-live="polite">
          <dl className="discount-results">
            <div><dt>Price after discount</dt><dd className="workbench-value" data-state={result && 'finalPrice' in result ? 'ready' : 'empty'}>{result && 'finalPrice' in result ? result.finalPrice.toFixed(2) : '—'}</dd></div>
            <div><dt>You save</dt><dd className="discount-savings">{result && 'savings' in result ? result.savings.toFixed(2) : '—'}</dd></div>
          </dl>
          {result && 'error' in result && <p role="alert" className="workbench-error">{result.error}</p>}
        </div>
      </section>
    </ToolPageFrame>
  </SiteLayout>;
}
