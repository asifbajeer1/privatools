import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateResizedDimensions,
  extensionForType,
  IMAGE_MAX_BYTES,
  IMAGE_MAX_PIXELS,
  isSupportedRasterType,
  validateImageDimensions,
  validateImageFile,
} from '../src/lib/image-tools.ts';

test('accepts only the documented static raster formats', () => {
  assert.equal(isSupportedRasterType('image/jpeg'), true);
  assert.equal(isSupportedRasterType('image/png'), true);
  assert.equal(isSupportedRasterType('image/webp'), true);
  assert.equal(isSupportedRasterType('image/svg+xml'), false);
  assert.equal(isSupportedRasterType('image/gif'), false);
});

test('validates image type, empty content, and file size', () => {
  assert.match(validateImageFile({ type: 'image/gif', size: 20 }) ?? '', /JPEG, PNG or WebP/);
  assert.match(validateImageFile({ type: 'image/png', size: 0 }) ?? '', /empty/);
  assert.match(validateImageFile({ type: 'image/png', size: IMAGE_MAX_BYTES + 1 }) ?? '', /20 MB/);
  assert.equal(validateImageFile({ type: 'image/jpeg', size: IMAGE_MAX_BYTES }), null);
});

test('rejects invalid or excessive dimensions before canvas allocation', () => {
  assert.match(validateImageDimensions(0, 400) ?? '', /dimensions/);
  assert.match(validateImageDimensions(12001, 1) ?? '', /too large/);
  assert.match(validateImageDimensions(5000, 5000) ?? '', /too large/);
  assert.equal(validateImageDimensions(4000, 5000), null);
  assert.equal(IMAGE_MAX_PIXELS, 20_000_000);
});

test('fits resize dimensions within the requested box while preserving aspect ratio', () => {
  assert.deepEqual(calculateResizedDimensions(1600, 900, 800, 800, true), { width: 800, height: 450 });
  assert.deepEqual(calculateResizedDimensions(900, 1600, 800, 800, true), { width: 450, height: 800 });
  assert.deepEqual(calculateResizedDimensions(100, 50, 200, 200, false), { width: 200, height: 200 });
  assert.throws(() => calculateResizedDimensions(100, 50, 0, 200, true), /greater than zero/);
});

test('uses accurate output extensions', () => {
  assert.equal(extensionForType('image/jpeg'), 'jpg');
  assert.equal(extensionForType('image/png'), 'png');
  assert.equal(extensionForType('image/webp'), 'webp');
});
