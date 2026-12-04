import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanText,
  compareText,
  convertTextCase,
  decodeBase64Utf8,
  decodeUrlComponent,
  encodeBase64Utf8,
  encodeUrlComponent,
  formatJson,
  generateLorem,
  generateUuid,
} from '../src/lib/text-tools.ts';

test('case converter preserves non-letter symbols and handles multilingual letters', () => {
  assert.equal(convertTextCase('hello, 世界! café', 'upper'), 'HELLO, 世界! CAFÉ');
  assert.equal(convertTextCase('a sample. second line', 'sentence'), 'A sample. Second line');
  assert.equal(convertTextCase('hello-world 2nd word', 'title'), 'Hello-World 2nd Word');
});

test('text cleaner applies only selected line transformations', () => {
  assert.equal(cleanText(' a  b \n\n a  b ', { trimLines: true, collapseSpaces: true, removeBlankLines: true, uniqueLines: true }), 'a b');
  assert.equal(cleanText(' a\r\nb ', {}), ' a\nb ');
});

test('line diff identifies same, added and removed lines', () => {
  assert.deepEqual(compareText('alpha\nold\nomega', 'alpha\nnew\nomega'), [
    { type: 'same', text: 'alpha' }, { type: 'removed', text: 'old' },
    { type: 'added', text: 'new' }, { type: 'same', text: 'omega' },
  ]);
  assert.throws(() => compareText('a\nb', 'x\ny', 1), /too large/);
});

test('JSON formatter validates and serializes structures', () => {
  assert.equal(formatJson('{"a":1}'), '{\n  "a": 1\n}');
  assert.equal(formatJson('{"a":1}', true), '{"a":1}');
  assert.throws(() => formatJson('{broken'), SyntaxError);
});

test('Lorem generator emits exact requested word totals and guards limits', () => {
  const result = generateLorem(11, 3);
  assert.equal(result.split(/\s+/).length, 11);
  assert.equal(result.split('\n\n').length, 3);
  assert.throws(() => generateLorem(1, 2), /cannot exceed/);
  assert.throws(() => generateLorem(1001, 1), /1,000/);
});

test('URL component encoding round-trips Unicode and literal plus signs', () => {
  const input = 'café + tea/世界';
  assert.equal(decodeUrlComponent(encodeUrlComponent(input)), input);
  assert.equal(decodeUrlComponent('a+b'), 'a+b');
  assert.throws(() => decodeUrlComponent('%E0%A4%A'), /invalid percent/);
});

test('Base64 UTF-8 encoding round-trips emoji and rejects invalid data', () => {
  const input = 'PrivaTools 👩‍🔬 café';
  assert.equal(decodeBase64Utf8(encodeBase64Utf8(input)), input);
  assert.throws(() => decodeBase64Utf8('@@@'), /valid standard Base64/);
  assert.throws(() => decodeBase64Utf8('/w=='), /not valid UTF-8/);
});

test('UUID generator emits version 4 and RFC variant bits using secure randomness', () => {
  const id = generateUuid();
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.throws(() => generateUuid(null), /Secure random/);
});

test('JSON formatter blocks lossy numbers and escaped duplicate keys while allowing nested reuse', () => {
  for (const input of ['{"id":9007199254740993}', '{"n":1e400}', '{"n":1e-400}']) {
    assert.throws(() => formatJson(input), /without changing its value/);
  }
  assert.throws(() => formatJson('{"key":1,"k\\u0065y":2}'), /Repeated object key at character 10/);
  assert.equal(formatJson('{"key":1,"nested":{"key":1.25e2}}', true), '{"key":1,"nested":{"key":125}}');
  assert.equal(formatJson('{"id":"9007199254740993","literal":"[1e400]"}', true),
    '{"id":"9007199254740993","literal":"[1e400]"}');
});

test('rejects asymmetric comparisons that would produce too many rows', () => {
  assert.throws(() => compareText('Line\n'.repeat(2_000), 'Line'), /combined lines/);
});
