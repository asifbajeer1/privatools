import { parseValidatedJson } from './validated-json.ts';
import { parseDelimited, parseCsv, serializeCsv, protectSpreadsheetFormula, type CsvRow } from './csv.ts';

const delimiterMap: Record<string, string> = { comma: ',', semicolon: ';', tab: '\t', pipe: '|' };
const MAX_CONVERSION_CELLS = 500_000;
const MAX_JSON_OUTPUT_CHARACTERS = 8_000_000;

export function csvToJson(input: string, delimiter = ','): string {
  const rows = parseDelimited(input, delimiter);
  if (rows.length === 0) throw new Error('Add CSV data to convert.');
  const [headers, ...records] = rows;
  if (headers.length === 0 || headers.every((header) => !header.trim())) throw new Error('The first row must contain column headers.');
  const seen = new Set<string>();
  const names = headers.map((header, index) => {
    const name = header.trim();
    if (!name) throw new Error(`Column ${index + 1} has an empty header.`);
    if (seen.has(name)) throw new Error(`The header “${name}” is repeated. Rename duplicate headers before converting.`);
    seen.add(name);
    return name;
  });
  const keyCharactersPerRow = names.reduce((length, name) => length + JSON.stringify(name).length + 10, 0);
  if (records.length * headers.length > MAX_CONVERSION_CELLS
    || records.length * keyCharactersPerRow > MAX_JSON_OUTPUT_CHARACTERS) {
    throw new Error('The JSON output would be too large. Convert fewer rows or columns at a time.');
  }
  const output = JSON.stringify(records.map((row, rowIndex) => {
    if (row.length > headers.length) throw new Error(`Row ${rowIndex + 2} has more fields than the header.`);
    return Object.fromEntries(names.map((header, index) => [header, row[index] ?? '']));
  }), null, 2);
  if (output.length > MAX_JSON_OUTPUT_CHARACTERS) {
    throw new Error('The JSON output would be too large. Convert fewer rows or columns at a time.');
  }
  return output;
}

export function jsonToCsv(input: string): string {
  let parsed: unknown;
  try { parsed = parseValidatedJson(input); } catch (error) {
    if (error instanceof SyntaxError) throw new Error('Enter valid JSON before converting.');
    throw error;
  }
  if (!Array.isArray(parsed) || parsed.some((row) => row === null || typeof row !== 'object' || Array.isArray(row))) {
    throw new Error('JSON to CSV expects an array of objects, for example [{"name":"A"}].');
  }
  const headers = Array.from(new Set(parsed.flatMap((row) => Object.keys(row as Record<string, unknown>))));
  if (!headers.length) throw new Error('Add at least one object with a property to create CSV columns.');
  if ((parsed.length + 1) * headers.length > MAX_CONVERSION_CELLS) {
    throw new Error('The CSV would exceed 500,000 cells. Convert fewer rows or columns at a time.');
  }
  const rows: CsvRow[] = [headers, ...parsed.map((row) => headers.map((key) => {
    if (!Object.hasOwn(row, key)) return '';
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
