import { resolve } from 'node:path';

import { publishRootNotFound, ROOT_NOT_FOUND_PATH, synchronizeNeocities } from './neocities-sync-lib.mjs';

const requiredPrefix = 'MovieVerse/';
const prefix = process.env.REMOTE_PREFIX || requiredPrefix;
if (prefix !== requiredPrefix) {
  throw new Error(`REMOTE_PREFIX must be exactly ${requiredPrefix}`);
}

const options = {
  rootDir: resolve(import.meta.dirname, '..', 'dist', 'MovieVerse'),
  prefix,
  apiToken: process.env.NEOCITIES_API_TOKEN,
  apiBaseUrl: 'https://neocities.org/api',
  dryRun: process.argv.includes('--dry-run'),
};

const rootNotFound = await publishRootNotFound(options);
if (rootNotFound === 'foreign') {
  // GitHub shows this line as a warning in the summary of the run.
  console.log(`::warning::/${ROOT_NOT_FOUND_PATH} was not published by MovieVerse, so it was left as it is.`);
} else {
  console.log(`Error page of the site (/${ROOT_NOT_FOUND_PATH}): ${rootNotFound}`);
}

const result = await synchronizeNeocities(options);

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
