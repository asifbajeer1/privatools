import test from 'node:test';
import assert from 'node:assert/strict';
import { csvToJson, jsonToCsv, formatCsv, removeDuplicateCsvRows } from '../src/lib/csv-utilities.ts';
import { calculateAge, calculateBmi, convertUnit, discountPrice } from '../src/lib/calculator-tools.ts';
import { bmiCategory, displayBmi, fromMeters, toKilograms, toMeters } from '../src/lib/bmi-reference.ts';
import { categoryLandingPages, productTools } from '../src/lib/product-tools.ts';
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

test('CSV to JSON bounds sparse cells and repeated header text before expansion', () => {
  const wideHeader = Array.from({ length: 1_000 }, (_, index) => `key${index}`).join(',');
  assert.throws(() => csvToJson(`${wideHeader}\n${'x\n'.repeat(501)}`), /output would be too large/);
  assert.throws(() => csvToJson(`${'k'.repeat(100_000)}\n${'x\n'.repeat(100)}`), /output would be too large/);
  assert.deepEqual(JSON.parse(csvToJson('id,name\n1')), [{ id: '1', name: '' }]);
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

test('product catalog preserves 29 tools across six complete categories', () => {
  assert.equal(productTools.length, 29);
  assert.equal(categoryLandingPages.length, 6);
  assert.deepEqual(new Set(categoryLandingPages.map(({ title }) => title)), new Set(productTools.map(({ category }) => category)));
  assert.equal(new Set(productTools.map((tool) => tool.href)).size, productTools.length, 'Tool routes must be unique.');
  for (const tool of productTools) {
    const file = resolve('src/pages', `${tool.href.slice(1)}.tsx`);
    assert.ok(existsSync(file), `${tool.title} route ${tool.href} must resolve to ${file}`);
  }
});

test('JSON to CSV rejects lossy numbers and repeated keys before export', () => {
  assert.throws(() => jsonToCsv('[{"id":9007199254740993}]'), /without changing its value/);
  assert.throws(() => jsonToCsv('[{"amount":1e400}]'), /without changing its value/);
  assert.throws(() => jsonToCsv('[{"item":{"code":1,"co\\u0064e":2}}]'), /Repeated object key/);
  assert.equal(jsonToCsv('[{"id":"9007199254740993"}]'), '"id"\r\n"9007199254740993"');
});

test('JSON to CSV reads only own properties and bounds projected cells', () => {
  assert.equal(
    jsonToCsv('[{"constructor":"own","name":"A"},{"name":"B"}]'),
    '"constructor","name"\r\n"own","A"\r\n"","B"',
  );
  const columns = Object.fromEntries(Array.from({ length: 1000 }, (_, index) => [`c${index}`, '']));
  const exactLimit = JSON.stringify([columns, ...Array.from({ length: 498 }, () => ({}))]);
  assert.equal(jsonToCsv(exactLimit).split('\r\n').length, 500);
  const beyondLimit = JSON.stringify([columns, ...Array.from({ length: 499 }, () => ({}))]);
  assert.throws(() => jsonToCsv(beyondLimit), /500,000 cells/);
});

test('discount amounts reconcile to cents and preserve the entered decimal at a rounding boundary', () => {
  assert.deepEqual(discountPrice('1.01', '50'), { savings: 0.51, finalPrice: 0.50 });
  assert.deepEqual(discountPrice('1.00499999999999999', '0'), { savings: 0, finalPrice: 1 });
  assert.deepEqual(discountPrice('1.005', '0'), { savings: 0, finalPrice: 1.01 });
  assert.deepEqual(discountPrice('1.01', '100'), { savings: 1.01, finalPrice: 0 });
  assert.throws(() => discountPrice('1', '100.00000000000000001'), /between 0 and 100/);
  assert.throws(() => discountPrice('1e900', '20'), /valid price/);
});

test('early four-digit years use the same UTC calendar rules as modern dates', () => {
  assert.deepEqual(calculateAge('0099-01-31', '0099-02-28'), { years: 0, months: 1, days: 0 });
  assert.deepEqual(calculateAge('0099-12-31', '0100-01-01'), { years: 0, months: 0, days: 1 });
  assert.deepEqual(calculateAge('0004-02-29', '0005-02-28'), { years: 1, months: 0, days: 0 });
  assert.throws(() => calculateAge('0000-01-01', '0099-01-01'), /valid date/);
});

test('BMI rejects nonpositive, non-finite, overflow and underflow outcomes', () => {
  assert.equal(calculateBmi(70, 175).toFixed(1), '22.9');
  for (const [weight, height] of [[-1, 175], [70, 0], [Infinity, 175], [70, NaN]]) {
    assert.throws(() => calculateBmi(weight, height), /greater than zero/);
  }
  assert.throws(() => calculateBmi(1, 1e-300), /outside the supported calculation range/);
  assert.throws(() => calculateBmi(1e-300, 1e200), /outside the supported calculation range/);
  assert.ok(Number.isFinite(calculateBmi(1e300, 1e200)));
  assert.equal(calculateBmi(4e-324, 2e-160).toFixed(2), '1.24');
});

test('temperature checks absolute zero in each starting unit and rejects unrepresentable results', () => {
  const endpoints = { celsius: -273.15, fahrenheit: -459.67, kelvin: 0 };
  for (const [from, minimum] of Object.entries(endpoints)) {
    for (const [to, expected] of Object.entries(endpoints)) {
      assert.equal(convertUnit(minimum, 'temperature', from, to), expected);
      assert.throws(() => convertUnit(minimum - 1, 'temperature', from, to), /absolute zero/);
    }
  }
  assert.throws(() => convertUnit(Number.MAX_VALUE, 'temperature', 'celsius', 'fahrenheit'), /outside/);
  assert.throws(() => convertUnit(Number.MAX_VALUE, 'length', 'miles', 'millimeters'), /outside/);
  assert.throws(() => convertUnit(Number.MIN_VALUE, 'length', 'millimeters', 'miles'), /too small/);
});

test('adult BMI reference uses exact category boundaries and preserves the displayed side of each cut point', () => {
  for (const [value, name] of [[18.499, 'Underweight'], [18.5, 'Healthy weight'], [24.999, 'Healthy weight'], [25, 'Overweight'], [29.999, 'Overweight'], [30, 'Obesity']]) {
    assert.equal(bmiCategory(value).name, name);
    assert.equal(bmiCategory(Number(displayBmi(value))).name, name);
  }
});

test('BMI metric and imperial units normalize to the same measurement', () => {
  assert.equal(toMeters('175', 'cm', ''), 1.75);
  assert.equal(toMeters('1.75', 'm', ''), 1.75);
  assert.equal(toMeters('70', 'in', ''), toMeters('5', 'ft', '10'));
  assert.deepEqual(fromMeters(60 * 0.0254, 'ft'), ['5', '0']);
  assert.equal(toKilograms('100', 'lb'), 45.359237);
  assert.equal(toKilograms('', 'kg'), null);
  assert.ok(Number.isNaN(toMeters('5', 'ft', '12')));
  assert.ok(Number.isNaN(toMeters('5.5', 'ft', '0')));
});
