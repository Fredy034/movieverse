import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  assertRemotePath,
  createLocalManifest,
  planSynchronization,
  publishRootFiles,
  ROOT_FILES,
  synchronizeNeocities,
} from '../../scripts/neocities-sync-lib.mjs';

describe('Neocities synchronization planning', () => {
  it('normalizes local paths beneath the exact remote prefix', async () => {
    const rootDir = await mkdtemp(resolve(tmpdir(), 'movieverse-sync-'));
    await mkdir(resolve(rootDir, 'js', 'pages'), { recursive: true });
    await writeFile(resolve(rootDir, 'index.html'), 'home', 'utf8');
    await writeFile(resolve(rootDir, 'js', 'pages', 'home.js'), 'export {};', 'utf8');

    const manifest = await createLocalManifest(rootDir, 'MovieVerse/');

    expect([...manifest.keys()]).toEqual(['MovieVerse/index.html', 'MovieVerse/js/pages/home.js']);
    expect(manifest.get('MovieVerse/index.html')).toMatchObject({
      path: 'MovieVerse/index.html',
      localPath: resolve(rootDir, 'index.html'),
    });
    expect(manifest.get('MovieVerse/index.html').sha1).toMatch(/^[a-f0-9]{40}$/);
  });

  it('uploads changed files and deletes stale files only within MovieVerse', () => {
    const localManifest = new Map([
      ['MovieVerse/index.html', { path: 'MovieVerse/index.html', sha1: 'same' }],
      ['MovieVerse/new.js', { path: 'MovieVerse/new.js', sha1: 'new' }],
    ]);
    const plan = planSynchronization(
      localManifest,
      [
        { path: 'MovieVerse/index.html', is_directory: false, sha1_hash: 'same' },
        { path: 'MovieVerse/old.js', is_directory: false, sha1_hash: 'old' },
        { path: 'MovieVerse/assets', is_directory: true },
        { path: 'MovieVerse/../index.html', is_directory: false, sha1_hash: 'malformed' },
        { path: 'index.html', is_directory: false, sha1_hash: 'root' },
        { path: 'MovieVerseBackup/file.js', is_directory: false, sha1_hash: 'other' },
      ],
      'MovieVerse/',
    );

    expect(plan.uploads.map(({ path }) => path)).toEqual(['MovieVerse/new.js']);
    expect(plan.deletions).toEqual(['MovieVerse/old.js']);
    expect(plan.ignoredRemotePaths).toEqual(['MovieVerse/../index.html']);
  });

  it.each([
    '',
    'index.html',
    'MovieVerse',
    '/MovieVerse/index.html',
    'MovieVerse/../index.html',
    'MovieVerse/./index.html',
    'MovieVerse\\index.html',
    'MovieVerse//index.html',
    'MovieVerseBackup/index.html',
  ])('rejects an unsafe remote path: %s', (path) => {
    expect(() => assertRemotePath(path, 'MovieVerse/')).toThrow('Unsafe remote path');
  });
});

function apiResponse(payload, { ok = true, status = 200 } = {}) {
  return { ok, status, json: async () => payload };
}

async function createSyncFixture() {
  const rootDir = await mkdtemp(resolve(tmpdir(), 'movieverse-sync-api-'));
  await writeFile(resolve(rootDir, 'index.html'), 'new home', 'utf8');
  return rootDir;
}

describe('Neocities API orchestration', () => {
  it('uploads changed files before deleting stale files', async () => {
    const rootDir = await createSyncFixture();
    const calls = [];
    const fetchImpl = async (url, options = {}) => {
      calls.push({ url: String(url), options });
      if (String(url).includes('/list?')) {
        return apiResponse({
          result: 'success',
          files: [
            { path: 'MovieVerse/index.html', is_directory: false, sha1_hash: 'old-hash' },
            { path: 'MovieVerse/obsolete.js', is_directory: false, sha1_hash: 'old-hash' },
            { path: 'root-file.html', is_directory: false, sha1_hash: 'outside' },
          ],
        });
      }
      return apiResponse({ result: 'success' });
    };

    const result = await synchronizeNeocities({
      rootDir,
      prefix: 'MovieVerse/',
      apiToken: 'sentinel-secret',
      apiBaseUrl: 'https://neocities.test/api',
      fetchImpl,
    });

    expect(calls.map(({ url }) => new URL(url).pathname)).toEqual(['/api/list', '/api/upload', '/api/delete']);
    expect(calls[0].options.headers.Authorization).toBe('Bearer sentinel-secret');
    expect(calls[1].options.body.has('MovieVerse/index.html')).toBe(true);
    expect(calls[2].options.body.getAll('filenames[]')).toEqual(['MovieVerse/obsolete.js']);
    expect(result).toMatchObject({ uploaded: 1, deleted: 1, unchanged: 0, dryRun: false });
  });

  it('does not delete files if an upload fails and does not expose the token', async () => {
    const rootDir = await createSyncFixture();
    const calls = [];
    const fetchImpl = async (url, options = {}) => {
      calls.push({ url: String(url), options });
      if (String(url).includes('/list?')) {
        return apiResponse({
          result: 'success',
          files: [{ path: 'MovieVerse/obsolete.js', is_directory: false, sha1_hash: 'old' }],
        });
      }
      return apiResponse({ result: 'error', message: 'upload failed' }, { ok: false, status: 500 });
    };

    let message = '';
    try {
      await synchronizeNeocities({
        rootDir,
        prefix: 'MovieVerse/',
        apiToken: 'sentinel-secret',
        apiBaseUrl: 'https://neocities.test/api',
        fetchImpl,
      });
    } catch (error) {
      message = error.message;
    }
    expect(message).toContain('upload');
    expect(message).toContain('500');
    expect(message).not.toContain('sentinel-secret');
    expect(calls).toHaveLength(2);
  });

  it('plans but performs no writes in dry-run mode', async () => {
    const rootDir = await createSyncFixture();
    const calls = [];
    const fetchImpl = async (url, options = {}) => {
      calls.push({ url: String(url), options });
      return apiResponse({ result: 'success', files: [] });
    };

    const result = await synchronizeNeocities({
      rootDir,
      prefix: 'MovieVerse/',
      apiToken: 'sentinel-secret',
      apiBaseUrl: 'https://neocities.test/api',
      dryRun: true,
      fetchImpl,
    });

    expect(calls).toHaveLength(1);
    expect(result).toMatchObject({ uploaded: 0, deleted: 0, plannedUploads: 1, dryRun: true });
  });

  const folderListings = {
    MovieVerse: [
      { path: 'MovieVerse/index.html', is_directory: false, sha1_hash: 'old' },
      { path: 'MovieVerse/css', is_directory: true },
      { path: 'OtherProject', is_directory: true },
    ],
    'MovieVerse/css': [
      { path: 'MovieVerse/css', is_directory: true },
      { path: 'MovieVerse/css/style.css', is_directory: false, sha1_hash: 'old' },
      { path: 'MovieVerse/css/old', is_directory: true },
    ],
    'MovieVerse/css/old': [{ path: 'MovieVerse/css/old/theme.css', is_directory: false, sha1_hash: 'old' }],
  };

  it('finds stale files in nested folders without leaving MovieVerse', async () => {
    const listed = [];
    const result = await synchronizeNeocities({
      rootDir: await createSyncFixture(),
      prefix: 'MovieVerse/',
      apiToken: 'sentinel-secret',
      apiBaseUrl: 'https://neocities.test/api',
      dryRun: true,
      fetchImpl: async (url) => {
        const path = new URL(url).searchParams.get('path');
        listed.push(path);
        return apiResponse({ result: 'success', files: folderListings[path] });
      },
    });

    expect(listed).toEqual(['MovieVerse', 'MovieVerse/css', 'MovieVerse/css/old']);
    expect(result.deletionPaths).toEqual(['MovieVerse/css/old/theme.css', 'MovieVerse/css/style.css']);
  });

  it('writes nothing when a nested folder cannot be listed', async () => {
    const calls = [];
    const sync = synchronizeNeocities({
      rootDir: await createSyncFixture(),
      prefix: 'MovieVerse/',
      apiToken: 'sentinel-secret',
      apiBaseUrl: 'https://neocities.test/api',
      fetchImpl: async (url) => {
        calls.push(new URL(url).pathname);
        return new URL(url).searchParams.get('path') === 'MovieVerse'
          ? apiResponse({ result: 'success', files: folderListings.MovieVerse })
          : apiResponse({ result: 'error', message: 'not found' }, { ok: false, status: 404 });
      },
    });

    await expect(sync).rejects.toThrow('list failed');
    expect(calls).toEqual(['/api/list', '/api/list']);
  });
});

describe.each([
  ['not_found.html', 'root-not-found.html'],
  ['robots.txt', 'robots.txt'],
  ['sitemap.xml', 'root-sitemap.xml'],
])('/%s of the whole site', (path, source) => {
  const sha1 = (text) => createHash('sha1').update(text).digest('hex');
  const file = (path, text) => ({ path, is_directory: false, sha1_hash: sha1(text) });

  async function publish({ root = [], nested = [], dryRun = false, uploadFails = false } = {}) {
    const rootDir = await mkdtemp(resolve(tmpdir(), 'movieverse-root-files-'));
    for (const { source: name } of ROOT_FILES) await writeFile(resolve(rootDir, name), 'new page', 'utf8');
    // The other files are already current, so every write seen here belongs to this one.
    const others = ROOT_FILES.filter((other) => other.path !== path);
    const rootFiles = [...root, ...others.map((other) => file(other.path, 'new page'))];
    const writes = [];
    const results = await publishRootFiles({
      rootDir,
      prefix: 'MovieVerse/',
      apiToken: 'sentinel-secret',
      apiBaseUrl: 'https://neocities.test/api',
      dryRun,
      fetchImpl: async (url, options) => {
        const { pathname, searchParams } = new URL(url);
        if (pathname === '/api/list') {
          return apiResponse({
            result: 'success',
            files: searchParams.get('path') === 'MovieVerse' ? nested : rootFiles,
          });
        }
        writes.push([pathname, [...options.body.keys()]]);
        return uploadFails
          ? apiResponse({ result: 'error' }, { ok: false, status: 500 })
          : apiResponse({ result: 'success' });
      },
    }).catch((error) => error.message);
    if (typeof results === 'string') return { outcome: results, writes };
    for (const result of results) if (result.path !== path) expect(result.outcome).toBe('unchanged');
    return { outcome: results.find((result) => result.path === path).outcome, writes };
  }

  const upload = [['/api/upload', [path]]];

  it('uploads that single file when the site has none', async () => {
    const root = [file('index.html', 'portfolio'), file(`OtherProject/${path}`, 'other')];
    expect(await publish({ root })).toEqual({ outcome: 'uploaded', writes: upload });
  });

  it('updates the page that MovieVerse published before', async () => {
    const root = [file(path, 'old page')];
    const nested = [file(`MovieVerse/${source}`, 'old page')];
    expect(await publish({ root, nested })).toEqual({ outcome: 'uploaded', writes: upload });
  });

  it('never replaces a page that someone else wrote', async () => {
    const root = [file(path, 'a page by hand')];
    expect(await publish({ root })).toEqual({ outcome: 'foreign', writes: [] });
    const nested = [file(`MovieVerse/${source}`, 'old page')];
    expect(await publish({ root, nested })).toEqual({ outcome: 'foreign', writes: [] });
    const unknown = [{ path, is_directory: false }];
    expect(await publish({ root: unknown })).toEqual({ outcome: 'foreign', writes: [] });
  });

  it('writes nothing when the page is current or the run is a preview', async () => {
    expect(await publish({ root: [file(path, 'new page')] })).toEqual({ outcome: 'unchanged', writes: [] });
    expect(await publish({ dryRun: true })).toEqual({ outcome: 'planned', writes: [] });
  });

  it('stops the deployment when the upload fails', async () => {
    expect((await publish({ uploadFails: true })).outcome).toContain('upload failed with HTTP 500');
  });
});
