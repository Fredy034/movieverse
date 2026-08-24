import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { updateDocumentMetadata } from '../../js/metadata.js';
import { buildSitemap, validatePublicOrigin } from '../../scripts/publication-lib.mjs';

const root = resolve(import.meta.dirname, '../..');
const pages = ['index.html', 'movie-list.html', 'detail.html', 'actor-detail.html', '404.html'];

async function readDocument(filename) {
  return new DOMParser().parseFromString(await readFile(resolve(root, filename), 'utf8'), 'text/html');
}

describe('publication documents', () => {
  it.each(pages)('%s has consistent English identity and social metadata', async (filename) => {
    const page = await readDocument(filename);
    expect(page.documentElement.lang).toBe('en');
    expect(page.title).toContain('MovieVerse');
    expect(page.querySelector('meta[name="description"]')?.content).toBeTruthy();
    expect(page.querySelector('meta[property="og:title"]')?.content).toContain('MovieVerse');
    expect(page.querySelector('meta[property="og:description"]')?.content).toBeTruthy();
    expect(page.querySelector('meta[name="twitter:card"]')?.content).toBe('summary_large_image');
    expect(page.querySelector('meta[name="theme-color"]')?.content).toMatch(/^#[0-9a-f]{6}$/i);
    expect(page.documentElement.textContent).not.toContain('CineVerse');
  });

  it('provides an accessible route home from the not-found page', async () => {
    const page = await readDocument('404.html');
    expect(page.querySelector('main h1')?.textContent).toBe('Page not found');
    expect(page.querySelector('main a')?.getAttribute('href')).toBe('./index.html');
  });

  it('updates dynamic metadata as text and omits canonical URLs without a public origin', () => {
    document.head.innerHTML = `
      <title>Fallback | MovieVerse</title>
      <meta name="description" content="Fallback">
      <meta property="og:title" content="Fallback">
      <meta property="og:description" content="Fallback">
      <meta property="og:image" content="./assets/MovieVerse_ThumbNail.png">
      <meta name="twitter:title" content="Fallback">
      <meta name="twitter:description" content="Fallback">`;
    updateDocumentMetadata({
      title: '<Movie>',
      description: 'A movie & more',
      path: '/detail.html?id=1',
      publicOrigin: null,
    });
    expect(document.title).toBe('<Movie> | MovieVerse');
    expect(document.querySelector('meta[property="og:title"]').content).toBe('<Movie> | MovieVerse');
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
  });
});

describe('publication origin', () => {
  it('accepts only public HTTPS origins', () => {
    expect(validatePublicOrigin('https://fredy.neocities.org/')).toBe('https://fredy.neocities.org');
    expect(() => validatePublicOrigin('http://fredy.neocities.org')).toThrow('HTTPS');
    expect(() => validatePublicOrigin('https://localhost:4173')).toThrow('public host');
    expect(() => validatePublicOrigin('https://user:pass@example.com')).toThrow('credentials');
  });

  it('builds a sitemap for stable entry pages', () => {
    const sitemap = buildSitemap('https://fredy.neocities.org');
    expect(sitemap).toContain('<loc>https://fredy.neocities.org/</loc>');
    expect(sitemap).toContain('<loc>https://fredy.neocities.org/movie-list.html</loc>');
    expect(sitemap).toContain('<loc>https://fredy.neocities.org/detail.html</loc>');
    expect(sitemap).toContain('<loc>https://fredy.neocities.org/actor-detail.html</loc>');
  });
});
