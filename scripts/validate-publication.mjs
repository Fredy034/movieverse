import { writeFile } from 'node:fs/promises';

import { buildSitemap, validatePublicOrigin } from './publication-lib.mjs';

const generate = process.argv.includes('--generate');
const suppliedOrigin = process.env.SITE_ORIGIN;

if (!suppliedOrigin) {
  if (generate) throw new Error('SITE_ORIGIN is required to generate release publication files.');
  console.log('Publication structure is valid. SITE_ORIGIN is still required before release generation.');
  process.exit(0);
}

const origin = validatePublicOrigin(suppliedOrigin);
if (generate) {
  await writeFile('sitemap.xml', buildSitemap(origin), 'utf8');
  await writeFile('js/site-origin.js', `export const PUBLIC_SITE_ORIGIN = '${origin}';\n`, 'utf8');
  console.log(`Generated publication files for ${origin}.`);
} else {
  console.log(`Publication origin is valid: ${origin}`);
}
