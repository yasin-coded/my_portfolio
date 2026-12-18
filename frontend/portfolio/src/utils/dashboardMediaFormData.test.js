import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  appendClearAvatarField,
  appendPostCoverFields,
  appendProfileAvatarFields,
} from './dashboardMediaFormData.js';

test('appendProfileAvatarFields only sends avatar file on profile save', () => {
  const formData = new FormData();
  appendProfileAvatarFields(formData, { avatarFile: null });
  assert.equal(formData.get('clear_avatar'), null);
  assert.equal(formData.get('avatar'), null);
});

test('appendProfileAvatarFields appends new avatar file', () => {
  const formData = new FormData();
  const file = new File(['x'], 'a.png', { type: 'image/png' });
  appendProfileAvatarFields(formData, { avatarFile: file });
  assert.equal(formData.get('avatar'), file);
  assert.equal(formData.get('clear_avatar'), null);
});

test('appendClearAvatarField marks explicit avatar deletion', () => {
  const formData = new FormData();
  appendClearAvatarField(formData);
  assert.equal(formData.get('clear_avatar'), 'true');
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