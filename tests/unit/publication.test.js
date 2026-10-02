import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { updateDocumentMetadata } from '../../js/metadata.js';
import { buildSitemap, validatePublicBaseUrl } from '../../scripts/publication-lib.mjs';

const root = resolve(import.meta.dirname, '../..');
const pages = ['index.html', 'movie-list.html', 'detail.html', 'actor-detail.html', '404.html'];

async function readDocument(filename) {
  return new DOMParser().parseFromString(await readFile(resolve(root, filename), 'utf8'), 'text/html');
}

describe('publication documents', () => {
  it('allows only the required YouTube frame origins on movie details', async () => {
    const page = await readDocument('detail.html');
    const csp = page.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content') ?? '';
    expect(csp).toContain('frame-src https://www.youtube.com https://www.youtube-nocookie.com');
    expect(csp).toContain('https://cdn.jsdelivr.net');
  });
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

  it('publishes the approved cinematic 404 recovery choices', async () => {
    const html = await readFile(resolve(root, '404.html'), 'utf8');
    expect(html).toContain('Scene not found');
    expect(html).toContain('This page didn’t make the final cut');
    expect(html).toContain('The link may be outdated or the page may have moved.');
    expect(html).toContain('href="./index.html">Back to home');
    expect(html).toContain('href="./movie-list.html?genre=28&amp;name=Action">Browse movies');
  });

  it('keeps the standalone 404 inside the approved desktop shell with working Genres catalogue navigation', async () => {
    const page = await readDocument('404.html');
    const header = page.querySelector('.header');
    const navLinks = [...page.querySelectorAll('.desktop-nav a')].map((link) => ({
      text: link.textContent?.trim(),
      href: link.getAttribute('href'),
      ariaCurrent: link.getAttribute('aria-current'),
    }));
    const searchInput = page.querySelector('.site-search input[type="search"]');
    const hero = page.querySelector('.not-found-hero');
    const artwork = hero?.querySelector('.not-found-hero__art');

    expect(header).not.toBeNull();
    expect(header.querySelector('.logo').textContent?.trim()).toBe('MOVIEVERSE');
    expect(header.querySelector('.logo img')).toBeNull();
    expect(navLinks).toEqual([
      { text: 'Home', href: './index.html', ariaCurrent: null },
      { text: 'Movies', href: './movie-list.html?genre=28&name=Action', ariaCurrent: null },
      { text: 'Saved', href: './movie-list.html?view=favorites', ariaCurrent: null },
    ]);
    expect(searchInput?.getAttribute('placeholder')).toBe('Search movies, actors, genres…');
    expect(hero).not.toBeNull();
    expect(hero?.classList.contains('not-found-state')).toBe(true);
    expect(hero?.classList.contains('view-state--action')).toBe(false);
    expect(artwork).not.toBeNull();
    expect(artwork?.getAttribute('aria-hidden')).toBe('true');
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
  it('accepts and normalizes a nested public HTTPS base URL', () => {
    expect(validatePublicBaseUrl('https://fredy034.neocities.org/MovieVerse')).toBe(
      'https://fredy034.neocities.org/MovieVerse/',
    );
    expect(() => validatePublicBaseUrl('http://fredy.neocities.org/MovieVerse')).toThrow('HTTPS');
    expect(() => validatePublicBaseUrl('https://localhost:4173/MovieVerse')).toThrow('public host');
    expect(() => validatePublicBaseUrl('https://user:pass@example.com/MovieVerse')).toThrow('credentials');
    expect(() => validatePublicBaseUrl('https://fredy.neocities.org/MovieVerse/../admin')).toThrow('path traversal');
  });

  it('builds a sitemap beneath the nested base path', () => {
    const sitemap = buildSitemap('https://fredy034.neocities.org/MovieVerse/');
    expect(sitemap).toContain('<loc>https://fredy034.neocities.org/MovieVerse/</loc>');
    expect(sitemap).toContain('<loc>https://fredy034.neocities.org/MovieVerse/movie-list.html</loc>');
    expect(sitemap).toContain('<loc>https://fredy034.neocities.org/MovieVerse/detail.html</loc>');
    expect(sitemap).toContain('<loc>https://fredy034.neocities.org/MovieVerse/actor-detail.html</loc>');
  });

  it('keeps dynamic canonical URLs beneath the nested base path', () => {
    document.head.innerHTML = '';
    updateDocumentMetadata({
      title: 'Example',
      description: 'Example movie',
      path: '/detail.html?id=1',
      publicOrigin: 'https://fredy034.neocities.org/MovieVerse/',
    });
    expect(document.querySelector('link[rel="canonical"]').href).toBe(
      'https://fredy034.neocities.org/MovieVerse/detail.html?id=1',
    );
  });
});

describe('Neocities deployment workflow', () => {
  it('deploys verified main builds with least privilege and serialized production access', async () => {
    const workflow = await readFile(resolve(root, '.github/workflows/deploy-neocities.yml'), 'utf8');

    expect(workflow).toContain('branches: [main]');
    expect(workflow).toContain('workflow_dispatch:');
    expect(workflow).toContain('contents: read');
    expect(workflow).toContain('movieverse-neocities-production');
    expect(workflow.indexOf('pnpm verify')).toBeLessThan(workflow.indexOf('pnpm build:release'));
    expect(workflow.indexOf('pnpm build:release')).toBeLessThan(workflow.indexOf('pnpm deploy:neocities'));
    expect(workflow).toContain('secrets.NEOCITIES_API_TOKEN');
    expect(workflow).toContain('secrets.TMDB_API_KEY');
    expect(workflow).toContain('REMOTE_PREFIX: MovieVerse/');
    expect(workflow).toContain('cp secret.example.js secret.js');
    expect(workflow.indexOf('cp secret.example.js secret.js')).toBeLessThan(workflow.indexOf('pnpm verify'));
  });
});
