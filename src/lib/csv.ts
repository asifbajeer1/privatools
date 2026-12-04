export type CsvRow = string[];
export type CsvCleaningOptions = { trimCells: boolean; removeEmptyRows: boolean; removeDuplicates: boolean; hasHeaders: boolean; protectFormulas?: boolean };
export type CsvCleaningResult = {
  csv: string;
  stats: { original: number; cleaned: number; removed: number };
};

/** Parse a comma-delimited file while preserving quoted commas and newlines. */
export function parseDelimited(input: string, delimiter = ','): CsvRow[] {
  if (delimiter.length !== 1 || delimiter === '"' || delimiter === '\r' || delimiter === '\n') throw new Error('Choose a single valid delimiter character.');
  const source = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const rows: CsvRow[] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let closedQuote = false;

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];

    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
          closedQuote = true;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (closedQuote && char !== delimiter && char !== '\r' && char !== '\n') {
      throw new Error(`Unexpected character after a quoted field at position ${i + 1}.`);
    }

    if (char === '"') {
      if (field.length !== 0) {
        throw new Error(`Unexpected quote in an unquoted field at position ${i + 1}.`);
      }
      quoted = true;
    } else if (char === delimiter) {
      row.push(field);
      field = '';
      closedQuote = false;
    } else if (char === '\r' || char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      closedQuote = false;
      if (char === '\r' && source[i + 1] === '\n') i += 1;
    } else {
      field += char;
    }
  }

  if (quoted) throw new Error('The CSV ends inside a quoted field.');

  // A final line ending terminates the preceding record; it does not add one.
  if (field.length > 0 || row.length > 0 || source.length === 0 || !/[\r\n]$/.test(source)) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

export function parseCsv(input: string): CsvRow[] {
  return parseDelimited(input, ',');
}

export function cleanCsvRows(
  rows: CsvRow[],
  options: { trimCells: boolean; removeEmptyRows: boolean; removeDuplicates: boolean; hasHeaders: boolean },
): CsvRow[] {
  const cleaned = rows.map((row) => options.trimCells ? row.map((cell) => cell.trim()) : [...row]);
  const headerIndex = options.hasHeaders && cleaned.length > 0 ? 0 : -1;
  const nonEmpty = options.removeEmptyRows
    ? cleaned.filter((row, index) => index === headerIndex || row.some((cell) => cell !== ''))
    : cleaned;

  if (!options.removeDuplicates) return nonEmpty;

  const seen = new Set<string>();
  return nonEmpty.filter((row, index) => {
    const key = JSON.stringify(row);
    if (index === 0 && headerIndex === 0) {
      seen.add(key);
      return true;
    }
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Add a spreadsheet literal marker to values that could be evaluated as formulas. */
export function protectSpreadsheetFormula(value: string): string {
  const formulaPrefix = /^[\u0000-\u0020\u007f-\u009f\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]*(?:[=@]|[+-](?!\d+(?:\.\d*)?(?:e[+-]?\d+)?$|\.\d+(?:e[+-]?\d+)?$))/i;
  return formulaPrefix.test(value) ? `'${value}` : value;
}

export function serializeCsv(rows: CsvRow[], protectFormulas = true): string {
  return rows.map((row) => row.map((original) => {
    const value = protectFormulas ? protectSpreadsheetFormula(original) : original;
    return `"${value.replace(/"/g, '""')}"`;
  }).join(',')).join('\r\n');
}

export function processCsv(input: string, options: CsvCleaningOptions): CsvCleaningResult {
  const rows = parseCsv(input);
  const cleaned = cleanCsvRows(rows, options);
  return {
    csv: serializeCsv(cleaned, options.protectFormulas ?? true),
    stats: { original: rows.length, cleaned: cleaned.length, removed: rows.length - cleaned.length },
  };
}
