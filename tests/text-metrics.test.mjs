import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countCharacters,
  countCharactersWithoutWhitespace,
  countLines,
  countParagraphs,
  countSentences,
  countWords,
} from '../src/lib/text-metrics.ts';

test('counts an empty or whitespace-only string as zero words and paragraphs', () => {
  assert.equal(countWords(' \n\t '), 0);
  assert.equal(countParagraphs(' \n\t '), 0);
});

test('counts words across punctuation and international writing systems', () => {
  assert.equal(countWords('Hello, 世界! नमस्ते.'), 3);
});

test('counts emoji grapheme clusters as single characters', () => {
  assert.equal(countCharacters('A👩‍🔬🇺🇳é'), 4);
  assert.equal(countCharactersWithoutWhitespace('A 👩‍🔬\n🇺🇳 é'), 4);
});

test('counts sentences and blank-line-separated paragraphs', () => {
  assert.equal(countSentences('First! 第二。 Third?'), 3);
  assert.equal(countParagraphs('First line\ncontinued.\n\nSecond paragraph.'), 2);
});

test('counts lines across newline formats and preserves trailing blank lines', () => {
  assert.equal(countLines(''), 0);
  assert.equal(countLines('one'), 1);
  assert.equal(countLines('one\ntwo\r\nthree\rfour\u2028five\u2029six'), 6);
  assert.equal(countLines('one\n'), 2);
  assert.equal(countLines('\n'), 2);
  assert.equal(countLines('  '), 1);
});

test('handles CR and CRLF paragraphs, abbreviations, and decimals', () => {
  assert.equal(countParagraphs('One\r\rTwo'), 2);
  assert.equal(countParagraphs('One\r\nTwo'), 1);
  assert.equal(countParagraphs('One\r\n \r\nTwo'), 2);
  assert.equal(countSentences('Dr. Rao paid 3.50 dollars.'), 1);
  assert.equal(countSentences('Dr. Rao paid 3.50 dollars. She left.'), 2);
});
