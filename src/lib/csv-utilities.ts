import { parseDelimited, parseCsv, serializeCsv, protectSpreadsheetFormula, type CsvRow } from './csv.ts';

const delimiterMap: Record<string, string> = { comma: ',', semicolon: ';', tab: '\t', pipe: '|' };

export function csvToJson(input: string, delimiter = ','): string {
  const rows = parseDelimited(input, delimiter);
  if (rows.length === 0) throw new Error('Add CSV data to convert.');
  const [headers, ...records] = rows;
  if (headers.length === 0 || headers.every((header) => !header.trim())) throw new Error('The first row must contain column headers.');
  const seen = new Set<string>();
  headers.forEach((header, index) => {
    const name = header.trim();
    if (!name) throw new Error(`Column ${index + 1} has an empty header.`);
    if (seen.has(name)) throw new Error(`The header “${name}” is repeated. Rename duplicate headers before converting.`);
    seen.add(name);
  });
  return JSON.stringify(records.map((row, rowIndex) => {
    if (row.length > headers.length) throw new Error(`Row ${rowIndex + 2} has more fields than the header.`);
    return Object.fromEntries(headers.map((header, index) => [header.trim(), row[index] ?? '']));
  }), null, 2);
}

export function jsonToCsv(input: string): string {
  let parsed: unknown;
  try { parsed = JSON.parse(input); } catch { throw new Error('Enter valid JSON before converting.'); }
  if (!Array.isArray(parsed) || parsed.some((row) => row === null || typeof row !== 'object' || Array.isArray(row))) {
    throw new Error('JSON to CSV expects an array of objects, for example [{"name":"A"}].');
  }
  const headers = Array.from(new Set(parsed.flatMap((row) => Object.keys(row as Record<string, unknown>))));
  if (!headers.length) throw new Error('Add at least one object with a property to create CSV columns.');
  const rows: CsvRow[] = [headers, ...parsed.map((row) => headers.map((key) => {
    const value = (row as Record<string, unknown>)[key];
    if (value === null || value === undefined) return '';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }))];
  return serializeCsv(rows, true);
}

export function formatCsv(input: string, inputDelimiter: keyof typeof delimiterMap, outputDelimiter: keyof typeof delimiterMap): string {
  const rows = parseDelimited(input, delimiterMap[inputDelimiter]);
  if (!rows.length) throw new Error('Add CSV data to format.');
  return rows.map((row) => row.map((value) => {
    const escaped = protectSpreadsheetFormula(value).replace(/"/g, '""');
    return /["\r\n]/.test(value) || value.includes(delimiterMap[outputDelimiter]) ? `"${escaped}"` : escaped;
  }).join(delimiterMap[outputDelimiter])).join('\r\n');
}

export function removeDuplicateCsvRows(input: string, hasHeaders: boolean): { csv: string; removed: number } {
  const rows = parseCsv(input);
  if (!rows.length) throw new Error('Add CSV data first.');
  const header = hasHeaders ? rows[0] : null;
  const data = header ? rows.slice(1) : rows;
  const seen = new Set<string>();
  const unique = data.filter((row) => {
    const key = JSON.stringify(row);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const output = header ? [header, ...unique] : unique;
  return { csv: serializeCsv(output), removed: data.length - unique.length };
}
