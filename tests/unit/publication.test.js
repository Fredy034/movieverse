import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { updateDocumentMetadata } from '../../js/metadata.js';
import { buildSitemap, validatePublicBaseUrl } from '../../scripts/publication-lib.mjs';

const root = resolve(import.meta.dirname, '../..');
const pages = [
  'index.html',
  'movie-list.html',
  'tv-list.html',
  'all-list.html',
  'detail.html',
  'tv-detail.html',
  'actor-detail.html',
  'privacy.html',
  '404.html',
];

async function readDocument(filename) {
  return new DOMParser().parseFromString(await readFile(resolve(root, filename), 'utf8'), 'text/html');
}

describe('publication documents', () => {
  it.each(['detail.html', 'tv-detail.html'])('allows only the cookieless YouTube player on %s', async (filename) => {
    const page = await readDocument(filename);
    const csp = page.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content') ?? '';
    expect(csp).toContain('frame-src https://www.youtube-nocookie.com;');
    expect(csp).not.toMatch(/ytimg|www\.youtube\.com/);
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
    expect(page.querySelector('meta[name="referrer"]')?.content).toBe('strict-origin-when-cross-origin');
    expect(page.documentElement.textContent).not.toContain('CineVerse');
  });

  it('publishes the approved cinematic 404 recovery choices', async () => {
    const html = await readFile(resolve(root, '404.html'), 'utf8');
    expect(html).toContain('Scene not found');
    expect(html).toContain('This page didn’t make the final cut');
    expect(html).toContain('The link may be outdated or the page may have moved.');
    expect(html).toContain('href="./index.html">Back to home');
    expect(html).toContain('href="./movie-list.html">Browse movies');
  });

  it('gives the 404 the same shell as every other page', async () => {
    const page = await readDocument('404.html');
    expect(page.querySelector('app-shell > #main-content h1')).not.toBeNull();
    expect(page.querySelector('img')).toBeNull();
  });

  it.each(pages)('%s loads its styles and fonts from the site itself', async (filename) => {
    const page = await readDocument(filename);
    const hrefs = [...page.querySelectorAll('link[rel="stylesheet"], link[rel="preload"]')].map((link) =>
      link.getAttribute('href'),
    );
    expect(hrefs.every((href) => href.startsWith('./'))).toBe(true);
    expect(hrefs.filter((href) => href.endsWith('.css'))).toEqual(
      ['tokens', 'base', 'components', 'shell', 'pages'].map((name) => `./css/${name}.css`),
    );
    const csp = page.querySelector('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
    expect(csp).toContain("style-src 'self';");
    expect(csp).toContain("font-src 'self';");
  });

  it('makes the error page of the site work at any address', async () => {
    const page = await readDocument('root-not-found.html');
    const urls = [...page.querySelectorAll('[href], [src]')].map(
      (node) => node.getAttribute('href') ?? node.getAttribute('src'),
    );
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) {
      expect(url).toMatch(/^\/(MovieVerse\/|$)/);
      const local = url.replace(/^\/(MovieVerse\/)?/, '');
      if (local) await expect(readFile(resolve(root, local)), url).resolves.toBeTruthy();
    }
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

  it('lets crawlers in and points them to both sitemaps', async () => {
    const robots = await readFile(resolve(root, 'robots.txt'), 'utf8');
    const { href } = new URL('sitemap.xml', validatePublicBaseUrl('https://fredy034.neocities.org/MovieVerse/'));
    expect(robots).toContain('User-agent: *\nAllow: /\n');
    expect(robots).not.toContain('Disallow');
    expect(robots).toContain(`Sitemap: ${href}\n`);
    expect(robots).toContain('Sitemap: https://fredy034.neocities.org/sitemap.xml\n');
  });

  it('lists each page outside MovieVerse once, at its final address', async () => {
    const xml = await readFile(resolve(root, 'root-sitemap.xml'), 'utf8');
    const sitemap = new DOMParser().parseFromString(xml, 'application/xml');
    expect(sitemap.querySelector('parsererror')).toBeNull();
    const urls = [...sitemap.querySelectorAll('url > loc')].map((loc) => loc.textContent);
    expect(urls).toContain('https://fredy034.neocities.org/');
    expect(new Set(urls).size).toBe(urls.length);
    for (const url of urls) {
      expect(new URL(url).href).toBe(url);
      expect(url).toMatch(/^https:\/\/fredy034\.neocities\.org\/(?!MovieVerse\/)/);
      // Neocities redirects these addresses to the ones without the extension.
      expect(url).not.toMatch(/\.html$/);
    }
  });

  it('builds a sitemap beneath the nested base path', () => {
    const sitemap = buildSitemap('https://fredy034.neocities.org/MovieVerse/');
    expect(sitemap).toContain('<loc>https://fredy034.neocities.org/MovieVerse/</loc>');
    expect(sitemap).toContain('<loc>https://fredy034.neocities.org/MovieVerse/movie-list.html</loc>');
    expect(sitemap).toContain('<loc>https://fredy034.neocities.org/MovieVerse/detail.html</loc>');
    expect(sitemap).toContain('<loc>https://fredy034.neocities.org/MovieVerse/tv-list.html</loc>');
    expect(sitemap).toContain('<loc>https://fredy034.neocities.org/MovieVerse/tv-detail.html</loc>');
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
    expect(workflow).toContain('environment: production-neocities');
    expect(workflow).toContain("if: github.ref == 'refs/heads/main'");
    expect(workflow).toContain('contents: read');
    expect(workflow).toContain('movieverse-neocities-production');
    expect(workflow.indexOf('pnpm verify')).toBeLessThan(workflow.indexOf('pnpm build:release'));
    expect(workflow.indexOf('pnpm build:release')).toBeLessThan(workflow.indexOf('name: Deploy nested site'));
    expect(workflow).toContain("inputs.dry_run && 'deploy:neocities:dry-run' || 'deploy:neocities'");
    expect(workflow).toContain('secrets.NEOCITIES_API_TOKEN');
    expect(workflow).toContain('secrets.TMDB_API_KEY');
    expect(workflow).toContain('REMOTE_PREFIX: MovieVerse/');
    expect(workflow).toContain('cp secret.example.js secret.js');
    expect(workflow.indexOf('cp secret.example.js secret.js')).toBeLessThan(workflow.indexOf('pnpm verify'));
  });
});
