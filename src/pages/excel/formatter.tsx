import React, { useState } from 'react';
import Head from 'next/head';
import CsvTextWorkbench from '../../components/CsvTextWorkbench';
import { formatCsv } from '../../lib/csv-utilities';

type Delimiter = 'comma' | 'semicolon' | 'tab' | 'pipe';
const names: Record<Delimiter, string> = { comma: 'Comma', semicolon: 'Semicolon', tab: 'Tab', pipe: 'Pipe' };

export default function CsvFormatter() {
  const [inputDelimiter, setInputDelimiter] = useState<Delimiter>('comma');
  const [outputDelimiter, setOutputDelimiter] = useState<Delimiter>('comma');
  const controls = <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold">Input delimiter<select className="mt-2 block w-full rounded-lg border border-slate-300 p-3" value={inputDelimiter} onChange={(event) => setInputDelimiter(event.target.value as Delimiter)}>{Object.entries(names).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label><label className="block text-sm font-semibold">Output delimiter<select className="mt-2 block w-full rounded-lg border border-slate-300 p-3" value={outputDelimiter} onChange={(event) => setOutputDelimiter(event.target.value as Delimiter)}>{Object.entries(names).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label></div>;
  return <><Head><title>CSV Formatter | PrivaTools</title><meta name="description" content="Parse and reformat CSV using comma, semicolon, tab or pipe delimiters." /></Head><CsvTextWorkbench title="CSV Formatter" description="Parse delimited text while respecting quoted values, then format it with a selected output delimiter." instructions={['Paste valid delimited text.', 'Choose matching input and desired output delimiters.', 'Format, inspect and download the result.']} relatedHref="/excel/csv-cleaner" relatedTitle="CSV Data Cleaner" outputName="formatted.csv" controls={controls} process={(input) => formatCsv(input, inputDelimiter, outputDelimiter)} /></>;
}
