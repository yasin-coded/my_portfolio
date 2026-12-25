import assert from 'node:assert/strict';
import test from 'node:test';
import { appendProjectScreenshotFormData } from './projectScreenshotFormData.js';

test('appendProjectScreenshotFormData sends removals order and new files', () => {
  const formData = new FormData();
  const file = new File([Uint8Array.from([1, 2, 3])], 'new.png', { type: 'image/png' });

  appendProjectScreenshotFormData(formData, {
    items: [
      { kind: 'existing', id: 10 },
      { kind: 'existing', id: 11 },
      { kind: 'new', file },
    ],
    removeIds: [9],
  });

  assert.equal(formData.get('remove_screenshot_ids'), '9');
  assert.equal(formData.get('screenshot_order'), '10,11');
  assert.equal(formData.getAll('screenshot_files').length, 1);
});