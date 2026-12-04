import React, { useState } from 'react';
import Head from 'next/head';
import CsvTextWorkbench from '../../components/CsvTextWorkbench';
import { removeDuplicateCsvRows } from '../../lib/csv-utilities';

export default function DuplicateRows() {
  const [hasHeaders, setHasHeaders] = useState(true);
  const controls = <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={hasHeaders} onChange={(event) => setHasHeaders(event.target.checked)} />First row is a header</label>;
  return <><Head><title>CSV Duplicate Row Remover | PrivaTools</title><meta name="description" content="Remove exact duplicate CSV records locally and download a formula-protected file." /></Head><CsvTextWorkbench title="Duplicate Row Remover" description="Remove exact repeated rows from CSV data while preserving the first instance and, optionally, the header." instructions={['Paste CSV data and set whether it has headers.', 'Remove exact duplicate records.', 'Review and download the cleaned CSV.']} relatedHref="/excel/csv-cleaner" relatedTitle="CSV Data Cleaner" outputName="unique_rows.csv" controls={controls} process={(input) => {
    const { csv, removed } = removeDuplicateCsvRows(input, hasHeaders);
    return { output: csv, status: `Removed ${removed} duplicate ${removed === 1 ? 'row' : 'rows'}.` };
  }} /></>;
}
