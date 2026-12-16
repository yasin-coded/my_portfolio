import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  appendPostCoverFields,
  appendProfileAvatarFields,
} from './dashboardMediaFormData.js';

test('appendProfileAvatarFields sends clear_avatar when pending clear', () => {
  const formData = new FormData();
  appendProfileAvatarFields(formData, { avatarFile: null, pendingClearAvatar: true });
  assert.equal(formData.get('clear_avatar'), 'true');
  assert.equal(formData.get('avatar'), null);
});

test('appendProfileAvatarFields prefers new file over pending clear', () => {
  const formData = new FormData();
  const file = new File(['x'], 'a.png', { type: 'image/png' });
  appendProfileAvatarFields(formData, { avatarFile: file, pendingClearAvatar: true });
  assert.equal(formData.get('avatar'), file);
  assert.equal(formData.get('clear_avatar'), null);
});

test('appendPostCoverFields sends clear_cover on edit when pending clear', () => {
  const formData = new FormData();
  appendPostCoverFields(formData, {
    coverFile: null,
    pendingClearCover: true,
    isEditing: true,
  });
  assert.equal(formData.get('clear_cover'), 'true');
});

test('appendPostCoverFields ignores clear_cover on create', () => {
  const formData = new FormData();
  appendPostCoverFields(formData, {
    coverFile: null,
    pendingClearCover: true,
    isEditing: false,
  });
  assert.equal(formData.get('clear_cover'), null);
});

test('appendPostCoverFields prefers replacement file over clear', () => {
  const formData = new FormData();
  const file = new File(['x'], 'cover.png', { type: 'image/png' });
  appendPostCoverFields(formData, {
    coverFile: file,
    pendingClearCover: true,
    isEditing: true,
  });
  assert.equal(formData.get('cover_image'), file);
  assert.equal(formData.get('clear_cover'), null);
});