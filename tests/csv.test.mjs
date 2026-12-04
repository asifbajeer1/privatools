import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanCsvRows, parseCsv, processCsv, serializeCsv } from '../src/lib/csv.ts';

test('parses quoted commas, escaped quotes, and embedded line breaks', () => {
  assert.deepEqual(parseCsv('name,note\r\nAda,"hello, ""world""\nagain"'), [
    ['name', 'note'],
    ['Ada', 'hello, "world"\nagain'],
  ]);
});

test('handles BOM, Unicode, empty cells, CRLF, and trailing line endings', () => {
  assert.deepEqual(parseCsv('\uFEFF名前,emoji,empty\r\nИрина,🧪,\r\n'), [
    ['名前', 'emoji', 'empty'],
    ['Ирина', '🧪', ''],
  ]);
});

test('rejects unmatched and malformed quoted fields', () => {
  assert.throws(() => parseCsv('name,"unfinished'), /ends inside a quoted field/);
  assert.throws(() => parseCsv('na"me,value'), /Unexpected quote/);
  assert.throws(() => parseCsv('"value"tail,next'), /Unexpected character/);
});

test('trims cells, removes fully empty rows, and deduplicates exact cleaned records', () => {
  const rows = parseCsv('Name, City\nAda, London\nAda, London\n,,\n');
  assert.deepEqual(cleanCsvRows(rows, { trimCells: true, removeEmptyRows: true, removeDuplicates: true, hasHeaders: true }), [
    ['Name', 'City'],
    ['Ada', 'London'],
  ]);
});

test('serializes escaped quotes, protects formula markers, and keeps signed numbers intact', () => {
  const output = serializeCsv([['=1+1', '  @SUM(A1:A2)', '-10', '+10', '-cmd', '+cmd', 'safe', 'say "hi"']]);
  assert.equal(output, '"\'=1+1","\'  @SUM(A1:A2)","-10","+10","\'-cmd","\'+cmd","safe","say ""hi"""');
  assert.deepEqual(parseCsv(output), [["'=1+1", "'  @SUM(A1:A2)", '-10', '+10', "'-cmd", "'+cmd", 'safe', 'say "hi"']]);
});

test('preserves a duplicate header while deduplicating matching data records', () => {
  assert.deepEqual(cleanCsvRows(parseCsv('name,city\nname,city\nAda,London'), {
    trimCells: false, removeEmptyRows: true, removeDuplicates: true, hasHeaders: true,
  }), [['name', 'city'], ['Ada', 'London']]);
});

test('can serialize original values only when explicitly requested by caller', () => {
  assert.equal(serializeCsv([['=1+1']], false), '"=1+1"');
});

test('CSV processing protects formula-like values by default and allows an explicit original-values option', () => {
  const options = { trimCells: false, removeEmptyRows: false, removeDuplicates: false, hasHeaders: true };
  assert.equal(processCsv('value\n=1+1', options).csv, '"value"\r\n"\'=1+1"');
  assert.equal(processCsv('value\n=1+1', { ...options, protectFormulas: false }).csv, '"value"\r\n"=1+1"');
});
