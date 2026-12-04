import React, { useState } from 'react';
import Head from 'next/head';
import CsvTextWorkbench from '../../components/CsvTextWorkbench';
import { csvToJson } from '../../lib/csv-utilities';

export default function CsvToJson() {
  const [delimiter, setDelimiter] = useState(',');
  const controls = <label className="block text-sm font-semibold">Input delimiter<select className="mt-2 block w-full rounded-lg border border-slate-300 p-3" value={delimiter} onChange={(event) => setDelimiter(event.target.value)}><option value=",">Comma</option><option value=";">Semicolon</option><option value={'\t'}>Tab</option><option value="|">Pipe</option></select></label>;
  return <><Head><title>CSV to JSON | PrivaTools</title><meta name="description" content="Convert quoted CSV rows to JSON objects locally in your browser." /></Head><CsvTextWorkbench title="CSV to JSON" description="Convert a CSV table into a JSON array. The first row becomes object keys; values remain strings." instructions={['Paste CSV with a header row.', 'Choose the delimiter used by the input.', 'Convert, review the JSON and download it.']} relatedHref="/excel/json-to-csv" relatedTitle="JSON to CSV" outputName="converted.json" process={(input) => csvToJson(input, delimiter)} controls={controls} /></>;
}
