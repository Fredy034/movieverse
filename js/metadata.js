'use strict';

import { PUBLIC_SITE_ORIGIN } from './site-origin.js';

function setMeta(selector, attribute, value) {
  const meta = document.querySelector(selector);
  if (meta && value) meta.setAttribute(attribute, value);
}

export function updateDocumentMetadata({
  title,
  description,
  path = '/',
  image = './assets/MovieVerse_ThumbNail.png',
  publicOrigin = PUBLIC_SITE_ORIGIN,
}) {
  const fullTitle = `${title} | MovieVerse`;
  document.title = fullTitle;
  setMeta('meta[name="description"]', 'content', description);
  setMeta('meta[property="og:title"]', 'content', fullTitle);
  setMeta('meta[property="og:description"]', 'content', description);
  setMeta('meta[property="og:image"]', 'content', image);
  setMeta('meta[name="twitter:title"]', 'content', fullTitle);
  setMeta('meta[name="twitter:description"]', 'content', description);
  if (publicOrigin) {
    const baseUrl = `${String(publicOrigin).replace(/\/+$/, '')}/`;
    const canonical = new URL(String(path).replace(/^\/+/, ''), baseUrl).href;
    let link = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'canonical';
      document.head.append(link);
    }
    link.href = canonical;
    let openGraphUrl = document.querySelector('meta[property="og:url"]');
    if (!openGraphUrl) {
      openGraphUrl = document.createElement('meta');
      openGraphUrl.setAttribute('property', 'og:url');
      document.head.append(openGraphUrl);
    }
    openGraphUrl.content = canonical;
  }
}
