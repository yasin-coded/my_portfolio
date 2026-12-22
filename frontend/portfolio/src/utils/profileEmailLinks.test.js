import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  buildGmailComposeUrl,
  buildMailtoUrl,
  normalizeProfileEmail,
  publicEmailLinkProps,
} from './profileEmailLinks.js';

test('normalizeProfileEmail trims and rejects non-strings', () => {
  assert.equal(normalizeProfileEmail('  me@example.com  '), 'me@example.com');
  assert.equal(normalizeProfileEmail(''), '');
  assert.equal(normalizeProfileEmail(null), '');
  assert.equal(normalizeProfileEmail(undefined), '');
});

test('buildGmailComposeUrl encodes recipient for Gmail compose', () => {
  assert.equal(
    buildGmailComposeUrl('owner@example.com'),
    'https://mail.google.com/mail/?view=cm&fs=1&to=owner%40example.com',
  );
  assert.equal(
    buildGmailComposeUrl('a+b@c.com'),
    'https://mail.google.com/mail/?view=cm&fs=1&to=a%2Bb%40c.com',
  );
  assert.equal(buildGmailComposeUrl(''), '');
});

test('buildMailtoUrl provides default mail app fallback', () => {
  assert.equal(buildMailtoUrl('owner@example.com'), 'mailto:owner@example.com');
  assert.equal(buildMailtoUrl(''), '');
});

test('publicEmailLinkProps opens Gmail in a new tab with mailto fallback', () => {
  const props = publicEmailLinkProps('  yasin@dev.local  ');
  assert.ok(props);
  assert.equal(
    props.gmailHref,
    'https://mail.google.com/mail/?view=cm&fs=1&to=yasin%40dev.local',
  );
  assert.equal(props.mailtoHref, 'mailto:yasin@dev.local');
  assert.equal(props.target, '_blank');
  assert.equal(props.rel, 'noopener noreferrer');
  assert.equal(publicEmailLinkProps(''), null);
});