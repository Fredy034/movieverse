import { writeFile } from 'node:fs/promises';

import { buildSitemap, validatePublicBaseUrl } from './publication-lib.mjs';

const generate = process.argv.includes('--generate');
const suppliedBaseUrl = process.env.SITE_BASE_URL;

if (!suppliedBaseUrl) {
  if (generate) throw new Error('SITE_BASE_URL is required to generate release publication files.');
  console.log('Publication structure is valid. SITE_BASE_URL is still required before release generation.');
  process.exit(0);
}

const baseUrl = validatePublicBaseUrl(suppliedBaseUrl);
if (generate) {
  await writeFile('sitemap.xml', buildSitemap(baseUrl), 'utf8');
  await writeFile('js/site-origin.js', `export const PUBLIC_SITE_ORIGIN = '${baseUrl}';\n`, 'utf8');
  console.log(`Generated publication files for ${baseUrl}.`);
} else {
  console.log(`Publication base URL is valid: ${baseUrl}`);
}
