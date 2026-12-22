"""Cloudinary delivery URL helpers (mirrors frontend optimizeCloudinaryUrl)."""


def optimize_cloudinary_url(url, *, width=960, quality='auto'):
    if not url or not isinstance(url, str):
        return url
    if 'res.cloudinary.com' not in url:
        return url

    upload_segment = '/upload/'
    idx = url.index(upload_segment)
    prefix = url[: idx + len(upload_segment)]
    suffix = url[idx + len(upload_segment) :]
    if suffix.startswith('w_') or suffix.startswith('c_'):
        return url

    return f'{prefix}w_{width},q_{quality},f_auto/{suffix}'


def hero_avatar_lcp_url(absolute_avatar_url):
    """LCP-sized hero portrait URL (matches Hero.jsx width=640)."""
    return optimize_cloudinary_url(absolute_avatar_url, width=640)