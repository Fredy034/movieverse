import { cp, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { relative, resolve, sep } from 'node:path';

import { buildSitemap, validatePublicBaseUrl } from './publication-lib.mjs';

export const PUBLIC_ROOT_FILES = Object.freeze([
  'index.html',
  'movie-list.html',
  'tv-list.html',
  'all-list.html',
  'detail.html',
  'tv-detail.html',
  'actor-detail.html',
  'privacy.html',
  '404.html',
  'root-not-found.html',
  'root-sitemap.xml',
  'manifest.webmanifest',
  'robots.txt',
]);
export const PUBLIC_DIRECTORIES = Object.freeze(['assets', 'css', 'js']);

async function requirePath(path, label) {
  try {
    return await stat(path);
  } catch {
    throw new Error(`Required publication path is missing: ${label}`);
  }
}

async function listFiles(rootDir, currentDir = rootDir) {
  const files = [];
  for (const entry of await readdir(currentDir, { withFileTypes: true })) {
    const path = resolve(currentDir, entry.name);
    if (entry.isDirectory()) files.push(...(await listFiles(rootDir, path)));
    else if (entry.isFile()) files.push(relative(rootDir, path).split(sep).join('/'));
  }
  return files.sort();
}

export async function buildRelease({ rootDir, outputDir, siteBaseUrl, tmdbApiKey }) {
  if (!tmdbApiKey) throw new Error('TMDB_API_KEY is required to build the release.');
  const normalizedBaseUrl = validatePublicBaseUrl(siteBaseUrl);
  const sourceRoot = resolve(rootDir);
  const releaseRoot = resolve(outputDir);

  for (const filename of PUBLIC_ROOT_FILES) {
    const source = resolve(sourceRoot, filename);
    const sourceStat = await requirePath(source, filename);
    if (!sourceStat.isFile()) throw new Error(`Required publication file is invalid: ${filename}`);
  }
  for (const dirname of PUBLIC_DIRECTORIES) {
    const source = resolve(sourceRoot, dirname);
    const sourceStat = await requirePath(source, dirname);
    if (!sourceStat.isDirectory()) throw new Error(`Required publication directory is invalid: ${dirname}`);
  }

  await rm(releaseRoot, { recursive: true, force: true });
  await mkdir(releaseRoot, { recursive: true });
  for (const filename of PUBLIC_ROOT_FILES) {
    await cp(resolve(sourceRoot, filename), resolve(releaseRoot, filename));
  }
  for (const dirname of PUBLIC_DIRECTORIES) {
    await cp(resolve(sourceRoot, dirname), resolve(releaseRoot, dirname), { recursive: true });
  }

  await writeFile(resolve(releaseRoot, 'sitemap.xml'), buildSitemap(normalizedBaseUrl), 'utf8');
  await writeFile(
    resolve(releaseRoot, 'js', 'site-origin.js'),
    `export const PUBLIC_SITE_ORIGIN = '${normalizedBaseUrl}';\n`,
    'utf8',
  );
  await writeFile(
    resolve(releaseRoot, 'secret.js'),
    `export const API_KEY_SECRET = ${JSON.stringify(tmdbApiKey)};\n`,
    'utf8',
  );

  return listFiles(releaseRoot);
}
