import React, { useState } from 'react';
import Head from 'next/head';
import SiteLayout from '../../components/SiteLayout';
import ToolPageFrame, { LocalProcessingNote } from '../../components/ToolPageFrame';
import { discountPrice } from '../../lib/calculator-tools';

export default function DiscountCalculator() {
  const [price, setPrice] = useState('');
  const [discount, setDiscount] = useState('');
  let result: { finalPrice: number; savings: number } | { error: string } | null = null;
  if (price !== '' && discount !== '') { try { result = discountPrice(Number(price), Number(discount)); } catch (error) { result = { error: error instanceof Error ? error.message : 'Check the values.' }; } }
  return <SiteLayout footerNote="Calculations run in this browser tab."><Head><title>Discount Calculator | PrivaTools</title><meta name="description" content="Calculate discount savings and the sale price locally in your browser." /></Head>
    <ToolPageFrame title="Discount Calculator" category="Calculators" icon="−%" description="See the amount saved and price after a percentage discount." instructions={['Enter the original price.', 'Enter a discount from 0 to 100 percent.', 'Review the savings and final price.']} relatedHref="/calculators/percentage" relatedTitle="Percentage Calculator" faqs={[{ question: 'Does this include tax?', answer: 'No. This calculator applies a simple percentage discount and does not calculate taxes or additional fees.' }]}>
      <LocalProcessingNote>Values stay in this page; the calculator does not save a history.</LocalProcessingNote>
      <section className="tool-interface grid gap-5 sm:grid-cols-2" aria-label="Discount calculation">
        <label className="block text-sm font-semibold">Original price<input className="mt-2 block w-full rounded-lg border border-slate-300 p-3" aria-label="Original price" inputMode="decimal" type="number" min="0" step="any" value={price} onChange={(event) => setPrice(event.target.value)} /></label>
        <label className="block text-sm font-semibold">Discount (%)<input className="mt-2 block w-full rounded-lg border border-slate-300 p-3" aria-label="Discount percentage" inputMode="decimal" type="number" min="0" max="100" step="any" value={discount} onChange={(event) => setDiscount(event.target.value)} /></label>
        <div className="sm:col-span-2 rounded-xl bg-slate-50 p-5" aria-live="polite">{result && 'error' in result ? <p role="alert" className="text-rose-700">{result.error}</p> : result ? <div className="flex flex-wrap gap-8"><p><span className="block text-sm text-slate-600">You save</span><strong className="text-2xl">{result.savings.toFixed(2)}</strong></p><p><span className="block text-sm text-slate-600">Price after discount</span><strong className="text-2xl">{result.finalPrice.toFixed(2)}</strong></p></div> : <p className="text-slate-600">Enter a price and discount to see the result.</p>}</div>
      </section>
    </ToolPageFrame>
  </SiteLayout>;
}
