/**
 * Multipart fields for dashboard media PATCH actions (backend clear_* flags).
 */

export function appendProfileAvatarFields(formData, { avatarFile }) {
  if (avatarFile instanceof File) {
    formData.append('avatar', avatarFile);
  }
}

export function appendClearAvatarField(formData) {
  formData.append('clear_avatar', 'true');
}

export function appendPostCoverFields(formData, { coverFile, pendingClearCover, isEditing }) {
  if (coverFile instanceof File) {
    formData.append('cover_image', coverFile);
    return;
  }
  if (isEditing && pendingClearCover) {
    formData.append('clear_cover', 'true');
  }
}