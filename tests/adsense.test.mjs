import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAdsTxt } from '../src/lib/adsense.ts';

test('ads.txt omits unset and malformed publisher IDs and formats a test fixture', () => {
  assert.equal(buildAdsTxt(undefined), null);
  assert.equal(buildAdsTxt('pub-1234567890123456'), null);
  assert.equal(buildAdsTxt('ca-pub-1234567890123456\nextra'), null);
  assert.equal(buildAdsTxt('ca-pub-1234567890123456'), 'google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n');
});
