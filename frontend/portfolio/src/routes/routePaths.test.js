import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { OWNER_LOGIN_PATH } from './routePaths.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

test('OWNER_LOGIN_PATH is /admin-logs', () => {
  assert.equal(OWNER_LOGIN_PATH, '/admin-logs');
});

test('AppRoutes registers owner login path', () => {
  const appRoutesSource = readFileSync(join(__dirname, 'AppRoutes.jsx'), 'utf8');
  assert.match(appRoutesSource, /path=\{OWNER_LOGIN_PATH\}/);
  assert.doesNotMatch(appRoutesSource, /path="\/login"/);
});

test('ProtectedRoute redirects to owner login path', () => {
  const protectedSource = readFileSync(join(__dirname, 'ProtectedRoute.jsx'), 'utf8');
  assert.match(protectedSource, /Navigate to=\{OWNER_LOGIN_PATH\}/);
});