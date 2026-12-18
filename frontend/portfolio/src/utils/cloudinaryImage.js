/**
 * Request lighter Cloudinary delivery URLs when possible (public images only).
 */
export function optimizeCloudinaryUrl(url, { width = 960, quality = 'auto' } = {}) {
  if (!url || typeof url !== 'string') return url;
  if (!url.includes('res.cloudinary.com')) return url;

  const uploadSegment = '/upload/';
  const idx = url.indexOf(uploadSegment);
  if (idx === -1) return url;

  const prefix = url.slice(0, idx + uploadSegment.length);
  const suffix = url.slice(idx + uploadSegment.length);
  if (suffix.startsWith('w_') || suffix.startsWith('c_')) {
    return url;
  }

  return `${prefix}w_${width},q_${quality},f_auto/${suffix}`;
}