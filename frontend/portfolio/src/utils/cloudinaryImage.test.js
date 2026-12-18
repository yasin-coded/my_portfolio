import assert from 'node:assert/strict';
import { test } from 'node:test';

import { optimizeCloudinaryUrl } from './cloudinaryImage.js';

test('optimizeCloudinaryUrl injects width and quality for Cloudinary URLs', () => {
  const raw =
    'https://res.cloudinary.com/demo/image/upload/v1/samples/landscape.jpg';
  const out = optimizeCloudinaryUrl(raw, { width: 640 });
  assert.match(out, /w_640/);
  assert.match(out, /q_auto/);
  assert.match(out, /f_auto/);
});

test('optimizeCloudinaryUrl leaves non-Cloudinary URLs unchanged', () => {
  const url = 'https://example.com/photo.jpg';
  assert.equal(optimizeCloudinaryUrl(url), url);
});

test('optimizeCloudinaryUrl skips already transformed URLs', () => {
  const url =
    'https://res.cloudinary.com/demo/image/upload/w_100,c_fill/v1/x.jpg';
  assert.equal(optimizeCloudinaryUrl(url), url);
});