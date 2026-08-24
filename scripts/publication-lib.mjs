const STABLE_PATHS = ['/', '/movie-list.html', '/detail.html', '/actor-detail.html'];

export function validatePublicOrigin(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('SITE_ORIGIN must be an absolute URL.');
  }
  if (url.protocol !== 'https:') throw new Error('SITE_ORIGIN must use HTTPS.');
  if (url.username || url.password) throw new Error('SITE_ORIGIN must not contain credentials.');
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '::1') {
    throw new Error('SITE_ORIGIN must use a public host.');
  }
  if (url.pathname !== '/' || url.search || url.hash) throw new Error('SITE_ORIGIN must contain only the site origin.');
  return url.origin;
}

export function buildSitemap(origin) {
  const normalized = validatePublicOrigin(origin);
  const entries = STABLE_PATHS.map((path) => `  <url><loc>${new URL(path, `${normalized}/`).href}</loc></url>`).join(
    '\n',
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}
