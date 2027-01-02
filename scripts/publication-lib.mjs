const STABLE_PATHS = [
  '',
  'movie-list.html',
  'tv-list.html',
  'detail.html',
  'tv-detail.html',
  'actor-detail.html',
  'privacy.html',
];

export function validatePublicBaseUrl(value) {
  const input = String(value);
  if (input.includes('\\')) throw new Error('SITE_BASE_URL must not contain backslashes.');
  const authorityEnd = input.indexOf('/', input.indexOf('://') + 3);
  const rawPath = authorityEnd === -1 ? '/' : input.slice(authorityEnd).split(/[?#]/, 1)[0];
  let segments;
  try {
    segments = rawPath.split('/').map((segment) => decodeURIComponent(segment));
  } catch {
    throw new Error('SITE_BASE_URL contains an invalid encoded path.');
  }
  if (segments.some((segment) => segment === '.' || segment === '..')) {
    throw new Error('SITE_BASE_URL must not contain path traversal segments.');
  }

  let url;
  try {
    url = new URL(input);
  } catch {
    throw new Error('SITE_BASE_URL must be an absolute URL.');
  }
  if (url.protocol !== 'https:') throw new Error('SITE_BASE_URL must use HTTPS.');
  if (url.username || url.password) throw new Error('SITE_BASE_URL must not contain credentials.');
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '::1') {
    throw new Error('SITE_BASE_URL must use a public host.');
  }
  if (url.search || url.hash) throw new Error('SITE_BASE_URL must not contain a query or fragment.');
  url.pathname = `${url.pathname.replace(/\/+$/, '')}/`;
  return url.href;
}

export function buildSitemap(baseUrl) {
  const normalized = validatePublicBaseUrl(baseUrl);
  const entries = STABLE_PATHS.map((path) => `  <url><loc>${new URL(path, normalized).href}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}
