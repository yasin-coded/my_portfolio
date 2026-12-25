export function appendProjectScreenshotFormData(formData, screenshotsState) {
  const items = screenshotsState?.items ?? [];
  const removeIds = screenshotsState?.removeIds ?? [];
  const orderIds = [];

  items.forEach((item) => {
    if (item.kind === 'existing' && item.id) {
      orderIds.push(String(item.id));
    }
  });

  if (removeIds.length) {
    formData.append('remove_screenshot_ids', removeIds.join(','));
  }
  if (orderIds.length) {
    formData.append('screenshot_order', orderIds.join(','));
  }

  items.forEach((item) => {
    if (item.kind === 'new' && item.file instanceof File) {
      formData.append('screenshot_files', item.file);
    }
  });
}