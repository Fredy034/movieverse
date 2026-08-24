import { resolve } from 'node:path';

import { synchronizeNeocities } from './neocities-sync-lib.mjs';

const requiredPrefix = 'MovieVerse/';
const prefix = process.env.REMOTE_PREFIX || requiredPrefix;
if (prefix !== requiredPrefix) {
  throw new Error(`REMOTE_PREFIX must be exactly ${requiredPrefix}`);
}

const result = await synchronizeNeocities({
  rootDir: resolve(import.meta.dirname, '..', 'dist', 'MovieVerse'),
  prefix,
  apiToken: process.env.NEOCITIES_API_TOKEN,
  apiBaseUrl: 'https://neocities.org/api',
  dryRun: process.argv.includes('--dry-run'),
});

console.log(`${result.dryRun ? 'Planned' : 'Completed'} Neocities synchronization:`);
console.log(`  uploads: ${result.dryRun ? result.plannedUploads : result.uploaded}`);
for (const path of result.uploadPaths) console.log(`    ${path}`);
console.log(`  deletions: ${result.dryRun ? result.plannedDeletions : result.deleted}`);
for (const path of result.deletionPaths) console.log(`    ${path}`);
console.log(`  unchanged: ${result.unchanged}`);
if (result.ignoredRemotePaths.length) {
  console.warn('  ignored unsafe remote paths:');
  for (const path of result.ignoredRemotePaths) console.warn(`    ${path}`);
}
