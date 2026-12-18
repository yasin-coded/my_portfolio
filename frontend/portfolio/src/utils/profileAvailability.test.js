import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseIsAvailableForHire } from './profileAvailability.js';

test('parseIsAvailableForHire defaults null and undefined to unavailable', () => {
  assert.equal(parseIsAvailableForHire(null), false);
  assert.equal(parseIsAvailableForHire(undefined), false);
});

test('parseIsAvailableForHire accepts booleans and common strings', () => {
  assert.equal(parseIsAvailableForHire(true), true);
  assert.equal(parseIsAvailableForHire(false), false);
  assert.equal(parseIsAvailableForHire('true'), true);
  assert.equal(parseIsAvailableForHire('false'), false);
  assert.equal(parseIsAvailableForHire(''), false);
});