const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';

function bootstrapUrl() {
  const root = API_BASE_URL.replace(/\/+$/, '');
  return `${root}/profile/bootstrap/`;
}

function preloadLcpImage(url) {
  if (!url || typeof document === 'undefined') return;
  const links = document.querySelectorAll('link[rel="preload"][as="image"]');
  for (const link of links) {
    if (link.getAttribute('href') === url) return;
  }
  const el = document.createElement('link');
  el.rel = 'preload';
  el.as = 'image';
  el.href = url;
  document.head.appendChild(el);
}

let bootstrapPromise;

export function startProfileBootstrap() {
  if (typeof window !== 'undefined' && window.__DEVFOLIO_PROFILE_BOOTSTRAP__) {
    bootstrapPromise = window.__DEVFOLIO_PROFILE_BOOTSTRAP__.then((data) => {
      if (data?.avatar_lcp_url) preloadLcpImage(data.avatar_lcp_url);
      return data;
    });
    return bootstrapPromise;
  }

  if (!bootstrapPromise) {
    bootstrapPromise = fetch(bootstrapUrl(), {
      credentials: 'omit',
      headers: { Accept: 'application/json' },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.avatar_lcp_url) preloadLcpImage(data.avatar_lcp_url);
        return data;
      })
      .catch(() => null);
  }
  return bootstrapPromise;
}

export function getProfileBootstrap() {
  return startProfileBootstrap();
}