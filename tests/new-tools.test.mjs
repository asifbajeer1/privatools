import test from 'node:test';
import assert from 'node:assert/strict';
import { csvToJson, jsonToCsv, formatCsv, removeDuplicateCsvRows } from '../src/lib/csv-utilities.ts';
import { calculateAge, calculateBmi, convertUnit, discountPrice } from '../src/lib/calculator-tools.ts';
import { productTools } from '../src/lib/product-tools.ts';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

test('CSV conversions preserve quoted data and protect spreadsheet formulas', () => {
  assert.equal(csvToJson('name,note\nAda,"hello, world"'), '[\n  {\n    "name": "Ada",\n    "note": "hello, world"\n  }\n]');
  assert.match(jsonToCsv('[{"name":"=SUM(A1:A2)"}]'), /'=SUM/);
  assert.equal(formatCsv('a,b\n"x,y",z', 'comma', 'semicolon'), 'a;b\r\nx,y;z');
  assert.equal(formatCsv('formula\n=1+1', 'comma', 'comma'), 'formula\r\n\'=1+1');
  assert.equal(csvToJson('name;qty\na;1', ';'), '[\n  {\n    "name": "a",\n    "qty": "1"\n  }\n]');
  assert.deepEqual(removeDuplicateCsvRows('id\n1\n1\n2', true), { csv: '"id"\r\n"1"\r\n"2"', removed: 1 });
});

test('CSV conversion rejects ambiguous headers and shapes', () => {
  assert.throws(() => csvToJson('a,a\n1,2'), /repeated/);
  assert.throws(() => jsonToCsv('{"x":1}'), /array of objects/);
  assert.throws(() => formatCsv('"unfinished', 'comma', 'semicolon'), /ends inside/);
});

test('discount calculator validates and computes price and savings', () => {
  assert.deepEqual(discountPrice(80, 25), { finalPrice: 60, savings: 20 });
  assert.throws(() => discountPrice(80, 101), /between 0 and 100/);
});

test('age calculator uses UTC calendar arithmetic and rejects future birth dates', () => {
  assert.deepEqual(calculateAge('2000-01-31', '2024-03-01'), { years: 24, months: 1, days: 1 });
  assert.deepEqual(calculateAge('2000-02-29', '2021-02-28'), { years: 21, months: 0, days: 0 });
  assert.throws(() => calculateAge('2025-01-01', '2024-01-01'), /on or before/);
  assert.throws(() => calculateAge('2023-02-29', '2024-01-01'), /valid calendar date/);
});

test('BMI is a calculation only and rejects invalid dimensions', () => {
  assert.equal(calculateBmi(68, 170).toFixed(2), '23.53');
  assert.throws(() => calculateBmi(0, 170), /greater than zero/);
});

test('unit conversion covers temperature, length and weight', () => {
  assert.equal(convertUnit(100, 'temperature', 'celsius', 'fahrenheit'), 212);
  assert.equal(convertUnit(1, 'length', 'miles', 'feet'), 5280);
  assert.equal(convertUnit(1, 'weight', 'kilograms', 'grams'), 1000);
  assert.throws(() => convertUnit(-300, 'temperature', 'celsius', 'kelvin'), /absolute zero/);
});

test('product catalog contains 25–30 unique tools with an implemented route for each', () => {
  assert.ok(productTools.length >= 25 && productTools.length <= 30, `Expected 25–30 tools, got ${productTools.length}`);
  assert.equal(new Set(productTools.map((tool) => tool.href)).size, productTools.length, 'Tool routes must be unique.');
  for (const tool of productTools) {
    const file = resolve('src/pages', `${tool.href.slice(1)}.tsx`);
    assert.ok(existsSync(file), `${tool.title} route ${tool.href} must resolve to ${file}`);
  }
});
