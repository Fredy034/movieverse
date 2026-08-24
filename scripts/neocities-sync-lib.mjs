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
  const listUrl = new URL(`${baseUrl}/list`);
  listUrl.searchParams.set('path', safePrefix.slice(0, -1));
  const listResponse = await fetchImpl(listUrl, { headers });
  let remoteFiles;
  try {
    remoteFiles = (await readApiResponse(listResponse, 'list')).files ?? [];
  } catch (error) {
    if (listResponse.status === 404 || /not found|does not exist/i.test(error.message)) remoteFiles = [];
    else throw error;
  }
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
