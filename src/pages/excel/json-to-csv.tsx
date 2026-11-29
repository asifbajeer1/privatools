import React from 'react';
import Head from 'next/head';
import CsvTextWorkbench from '../../components/CsvTextWorkbench';
import { jsonToCsv } from '../../lib/csv-utilities';

export default function JsonToCsv() {
  return <><Head><title>JSON to CSV | PrivaTools</title><meta name="description" content="Convert an array of JSON objects to spreadsheet-safe CSV in your browser." /></Head><CsvTextWorkbench title="JSON to CSV" description="Convert an array of JSON objects into CSV. The union of object keys becomes the header row." instructions={['Paste a JSON array of objects.', 'Convert and inspect the CSV output. Repeated keys and numbers that would change during conversion are rejected.', 'Download the protected CSV file.']} relatedHref="/excel/csv-to-json" relatedTitle="CSV to JSON" outputName="converted.csv" process={jsonToCsv} /></>;
}
