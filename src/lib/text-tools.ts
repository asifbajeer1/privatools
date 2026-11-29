import { parseValidatedJson } from './validated-json.ts';

export type TextCase = 'upper' | 'lower' | 'title' | 'sentence' | 'alternating';
export const TEXT_TOOL_MAX_CHARACTERS = 500_000;
function checkTextSize(input: string) {
  if (input.length > TEXT_TOOL_MAX_CHARACTERS) throw new Error('This tool supports up to 500,000 characters per operation. Shorten the input and try again.');
}

export function convertTextCase(input: string, mode: TextCase): string {
  checkTextSize(input);
  if (mode === 'upper') return input.toLocaleUpperCase();
  if (mode === 'lower') return input.toLocaleLowerCase();
  if (mode === 'sentence') {
    const lower = input.toLocaleLowerCase();
    return lower.replace(/(^|[.!?。！？]\s+)(\p{L})/gu, (_match, boundary: string, letter: string) => boundary + letter.toLocaleUpperCase());
  }
  if (mode === 'title') {
    return input.toLocaleLowerCase().replace(/(^|[\s\p{P}])([\p{L}\p{N}])/gu, (_match, boundary: string, character: string) => boundary + character.toLocaleUpperCase());
  }
  let upper = false;
  return Array.from(input, (character) => {
    if (!/\p{L}/u.test(character)) return character;
    const result = upper ? character.toLocaleUpperCase() : character.toLocaleLowerCase();
    upper = !upper;
    return result;
  }).join('');
}

export type TextCleaningOptions = { trimLines?: boolean; collapseSpaces?: boolean; removeBlankLines?: boolean; uniqueLines?: boolean; trimDocument?: boolean };

export function cleanText(input: string, options: TextCleaningOptions): string {
  checkTextSize(input);
  let lines = input.split(/\r\n|\n|\r/);
  if (options.trimLines) lines = lines.map((line) => line.trim());
  if (options.collapseSpaces) lines = lines.map((line) => line.replace(/[\t ]{2,}/g, ' '));
  if (options.removeBlankLines) lines = lines.filter((line) => line.trim() !== '');
  if (options.uniqueLines) {
    const seen = new Set<string>();
    lines = lines.filter((line) => seen.has(line) ? false : (seen.add(line), true));
  }
  const output = lines.join('\n');
  return options.trimDocument ? output.trim() : output;
}

export type DiffLine = { type: 'same' | 'added' | 'removed'; text: string };

export function compareText(left: string, right: string, maxCells = 250_000): DiffLine[] {
  checkTextSize(left);
  checkTextSize(right);
  const a = left.split(/\r\n|\n|\r/);
  const b = right.split(/\r\n|\n|\r/);
  if ((a.length + 1) * (b.length + 1) > maxCells) throw new Error('This comparison is too large for the local line-by-line diff. Try shorter inputs.');
  if (a.length + b.length > 2_000) {
    throw new Error('This comparison supports up to 2,000 combined lines. Try comparing smaller sections.');
  }
  const width = b.length + 1;
  const table = new Uint32Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i * width + j] = a[i] === b[j]
        ? table[(i + 1) * width + j + 1] + 1
        : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }
  const output: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { output.push({ type: 'same', text: a[i] }); i += 1; j += 1; }
    else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) { output.push({ type: 'removed', text: a[i] }); i += 1; }
    else { output.push({ type: 'added', text: b[j] }); j += 1; }
  }
  while (i < a.length) { output.push({ type: 'removed', text: a[i] }); i += 1; }
  while (j < b.length) { output.push({ type: 'added', text: b[j] }); j += 1; }
  return output;
}

export function formatJson(input: string, compact = false): string {
  checkTextSize(input);
  const value = parseValidatedJson(input);
  return JSON.stringify(value, null, compact ? undefined : 2);
}

const LOREM = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.';
export function generateLorem(words = 100, paragraphs = 1): string {
  if (!Number.isInteger(words) || words < 1 || words > 1000) throw new Error('Choose between 1 and 1,000 words.');
  if (!Number.isInteger(paragraphs) || paragraphs < 1 || paragraphs > 50) throw new Error('Choose between 1 and 50 paragraphs.');
  if (paragraphs > words) throw new Error('Paragraph count cannot exceed the word count.');
  const source = LOREM.split(' ');
  const total = words * paragraphs;
  const generated = Array.from({ length: total }, (_, index) => source[index % source.length]);
  const output: string[] = [];
  const base = Math.floor(words / paragraphs);
  const extra = words % paragraphs;
  let cursor = 0;
  for (let p = 0; p < paragraphs; p += 1) {
    const length = base + (p < extra ? 1 : 0);
    const paragraph = generated.slice(cursor, cursor + length).join(' ');
    output.push(paragraph.charAt(0).toLocaleUpperCase() + paragraph.slice(1).replace(/[,.]$/, '.') );
    cursor += length;
  }
  return output.join('\n\n');
}

export function encodeBase64Utf8(input: string): string {
  checkTextSize(input);
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export function decodeBase64Utf8(input: string): string {
  checkTextSize(input);
  const normalized = input.replace(/\s+/g, '');
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(normalized)) throw new Error('Enter valid standard Base64 text.');
  const binary = atob(normalized);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { throw new Error('The Base64 data is not valid UTF-8 text.'); }
}

export function encodeUrlComponent(input: string): string { checkTextSize(input); return encodeURIComponent(input); }
export function decodeUrlComponent(input: string): string {
  checkTextSize(input);
  try { return decodeURIComponent(input); }
  catch { throw new Error('The text contains an invalid percent-encoded sequence.'); }
}

export function generateUuid(cryptoObject: Pick<Crypto, 'getRandomValues'> & Partial<Pick<Crypto, 'randomUUID'>> = globalThis.crypto): string {
  if (!cryptoObject?.getRandomValues) throw new Error('Secure random generation is unavailable in this browser.');
  if (cryptoObject.randomUUID) return cryptoObject.randomUUID();
  const bytes = cryptoObject.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
