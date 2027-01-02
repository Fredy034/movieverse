import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { relative, resolve, sep } from 'node:path';

function assertPrefix(prefix) {
  if (!/^[A-Za-z0-9_-]+\/$/.test(prefix)) throw new Error(`Unsafe remote prefix: ${prefix}`);
  return prefix;
}

export function assertRemotePath(path, prefix) {
  const safePrefix = assertPrefix(prefix);
  if (typeof path !== 'string' || !path.startsWith(safePrefix) || path === safePrefix || path.includes('\\')) {
    throw new Error(`Unsafe remote path: ${path}`);
  }
  const segments = path.split('/');
  if (segments.some((segment) => !segment)) throw new Error(`Unsafe remote path: ${path}`);
  for (const segment of segments) {
    let decoded;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      throw new Error(`Unsafe remote path: ${path}`);
    }
    if (decoded === '.' || decoded === '..' || decoded.includes('/') || decoded.includes('\\')) {
      throw new Error(`Unsafe remote path: ${path}`);
    }
  }
  return path;
}

async function listLocalFiles(rootDir, currentDir = rootDir) {
  const files = [];
  const entries = await readdir(currentDir, { withFileTypes: true });
  for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
    const path = resolve(currentDir, entry.name);
    if (entry.isDirectory()) files.push(...(await listLocalFiles(rootDir, path)));
    else if (entry.isFile()) files.push(path);
  }
  return files;
}

export async function createLocalManifest(rootDir, prefix) {
  const safePrefix = assertPrefix(prefix);
  const absoluteRoot = resolve(rootDir);
  const manifest = new Map();
  for (const localPath of await listLocalFiles(absoluteRoot)) {
    const relativePath = relative(absoluteRoot, localPath).split(sep).join('/');
    const path = assertRemotePath(`${safePrefix}${relativePath}`, safePrefix);
    const sha1 = createHash('sha1')
      .update(await readFile(localPath))
      .digest('hex');
    manifest.set(path, { path, localPath, sha1 });
  }
  return manifest;
}

export function planSynchronization(localManifest, remoteFiles, prefix) {
  const safePrefix = assertPrefix(prefix);
  const remoteByPath = new Map();
  const ignoredRemotePaths = [];
  for (const remote of remoteFiles) {
    if (remote?.is_directory || typeof remote?.path !== 'string' || !remote.path.startsWith(safePrefix)) continue;
    try {
      remoteByPath.set(assertRemotePath(remote.path, safePrefix), remote);
    } catch {
      ignoredRemotePaths.push(remote.path);
    }
  }

  const uploads = [...localManifest.values()]
    .filter((file) => remoteByPath.get(file.path)?.sha1_hash !== file.sha1)
    .sort((left, right) => left.path.localeCompare(right.path));
  const deletions = [...remoteByPath.keys()]
    .filter((path) => !localManifest.has(path))
    .sort((left, right) => left.localeCompare(right));
  return { uploads, deletions, ignoredRemotePaths: ignoredRemotePaths.sort() };
}

function chunks(items, size = 50) {
  const batches = [];
  for (let index = 0; index < items.length; index += size) batches.push(items.slice(index, index + size));
  return batches;
}

async function readApiResponse(response, operation) {
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Neocities ${operation} failed with HTTP ${response.status}: invalid JSON response.`);
  }
  if (!response.ok || payload?.result !== 'success') {
    const message = typeof payload?.message === 'string' ? `: ${payload.message}` : '';
    throw new Error(`Neocities ${operation} failed with HTTP ${response.status}${message}`);
  }
  return payload;
}

// Neocities lists one directory per call, so every directory has to be visited.
async function listRemoteFiles({ baseUrl, headers, prefix, fetchImpl }) {
  const root = prefix.slice(0, -1);
  const pending = [root];
  const visited = new Set(pending);
  const files = [];
  while (pending.length) {
    const directory = pending.shift();
    const url = new URL(`${baseUrl}/list`);
    url.searchParams.set('path', directory);
    const response = await fetchImpl(url, { headers });
    let entries;
    try {
      entries = (await readApiResponse(response, 'list')).files ?? [];
    } catch (error) {
      // Before the first deployment the root does not exist. Any other failure would hide files.
      if (directory === root && (response.status === 404 || /not found|does not exist/i.test(error.message))) return [];
      throw error;
    }
    for (const entry of entries) {
      if (!entry?.is_directory) {
        files.push(entry);
        continue;
      }
      const path = String(entry.path).replace(/\/+$/, '');
      if (!path.startsWith(`${directory}/`) || visited.has(path)) continue;
      visited.add(path);
      pending.push(assertRemotePath(path, prefix));
    }
  }
  return files;
}

async function listDirectory({ baseUrl, headers, path, fetchImpl }) {
  const url = new URL(`${baseUrl}/list`);
  url.searchParams.set('path', path);
  return (await readApiResponse(await fetchImpl(url, { headers }), 'list')).files ?? [];
}

// Neocities shows not_found.html for the whole site, and crawlers only read robots.txt at the root of a host.
export const ROOT_FILES = Object.freeze([
  { source: 'root-not-found.html', path: 'not_found.html' },
  { source: 'robots.txt', path: 'robots.txt' },
  { source: 'root-sitemap.xml', path: 'sitemap.xml' },
]);

/**
 * Publishes the files that belong to the whole site. They are the only ones written outside the prefix, and nothing is
 * deleted. The copy inside the prefix records what was published last: a root file that differs from it belongs to
 * someone else and is left alone. Run it before the synchronization, which replaces those copies.
 */
export async function publishRootFiles({ rootDir, prefix, apiToken, apiBaseUrl, dryRun = false, fetchImpl = fetch }) {
  if (!apiToken) throw new Error('NEOCITIES_API_TOKEN is required.');
  const safePrefix = assertPrefix(prefix);
  const baseUrl = String(apiBaseUrl).replace(/\/+$/, '');
  const headers = { Authorization: `Bearer ${apiToken}` };
  const find = (files, path) => files.find((file) => !file?.is_directory && file?.path === path);
  const rootFiles = await listDirectory({ baseUrl, headers, path: '', fetchImpl });

  async function publish({ source, path }) {
    const bytes = await readFile(resolve(rootDir, source));
    const sha1 = createHash('sha1').update(bytes).digest('hex');
    const current = find(rootFiles, path);
    if (current?.sha1_hash === sha1) return 'unchanged';
    if (current) {
      const nested = await listDirectory({ baseUrl, headers, path: safePrefix.slice(0, -1), fetchImpl });
      const published = find(nested, `${safePrefix}${source}`);
      if (!current.sha1_hash || published?.sha1_hash !== current.sha1_hash) return 'foreign';
    }
    if (dryRun) return 'planned';

    const body = new FormData();
    body.append(path, new Blob([bytes]), path);
    await readApiResponse(await fetchImpl(`${baseUrl}/upload`, { method: 'POST', headers, body }), 'upload');
    return 'uploaded';
  }

  const results = [];
  for (const file of ROOT_FILES) results.push({ path: file.path, outcome: await publish(file) });
  return results;
}

export async function synchronizeNeocities({
  rootDir,
  prefix,
  apiToken,
  apiBaseUrl,
  dryRun = false,
  fetchImpl = fetch,
}) {
  if (!apiToken) throw new Error('NEOCITIES_API_TOKEN is required.');
  const safePrefix = assertPrefix(prefix);
  const baseUrl = String(apiBaseUrl).replace(/\/+$/, '');
  const headers = { Authorization: `Bearer ${apiToken}` };
  const localManifest = await createLocalManifest(rootDir, safePrefix);
  const remoteFiles = await listRemoteFiles({ baseUrl, headers, prefix: safePrefix, fetchImpl });
  const plan = planSynchronization(localManifest, remoteFiles, safePrefix);
  const result = {
    uploaded: 0,
    deleted: 0,
    unchanged: localManifest.size - plan.uploads.length,
    plannedUploads: plan.uploads.length,
    plannedDeletions: plan.deletions.length,
    uploadPaths: plan.uploads.map(({ path }) => path),
    deletionPaths: plan.deletions,
    ignoredRemotePaths: plan.ignoredRemotePaths,
    dryRun,
  };
  if (dryRun) return result;

  for (const batch of chunks(plan.uploads)) {
    const body = new FormData();
    for (const file of batch) {
      const bytes = await readFile(file.localPath);
      body.append(file.path, new Blob([bytes]), file.path.split('/').at(-1));
    }
    const response = await fetchImpl(`${baseUrl}/upload`, { method: 'POST', headers, body });
    await readApiResponse(response, 'upload');
    result.uploaded += batch.length;
  }

  for (const batch of chunks(plan.deletions)) {
    const body = new FormData();
    for (const path of batch) body.append('filenames[]', assertRemotePath(path, safePrefix));
    const response = await fetchImpl(`${baseUrl}/delete`, { method: 'POST', headers, body });
    await readApiResponse(response, 'delete');
    result.deleted += batch.length;
  }
  return result;
}
