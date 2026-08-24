import { resolve } from 'node:path';

import { buildRelease } from './build-release-lib.mjs';

const rootDir = resolve(import.meta.dirname, '..');
const outputDir = resolve(rootDir, 'dist', 'MovieVerse');
const files = await buildRelease({
  rootDir,
  outputDir,
  siteBaseUrl: process.env.SITE_BASE_URL,
  tmdbApiKey: process.env.TMDB_API_KEY,
});

console.log(`Built ${files.length} public files in dist/MovieVerse.`);
