import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { PUBLIC_DIRECTORIES, PUBLIC_ROOT_FILES, buildRelease } from '../../scripts/build-release-lib.mjs';

const siteBaseUrl = 'https://fredy034.neocities.org/MovieVerse/';

async function createFixture({ omit } = {}) {
  const rootDir = await mkdtemp(resolve(tmpdir(), 'movieverse-release-source-'));
  const outputDir = await mkdtemp(resolve(tmpdir(), 'movieverse-release-output-'));

  for (const filename of PUBLIC_ROOT_FILES) {
    if (filename !== omit) await writeFile(resolve(rootDir, filename), `<p>${filename}</p>`, 'utf8');
  }
  for (const dirname of PUBLIC_DIRECTORIES) {
    await mkdir(resolve(rootDir, dirname), { recursive: true });
    await writeFile(resolve(rootDir, dirname, `${dirname}.txt`), dirname, 'utf8');
  }
  await writeFile(resolve(rootDir, 'js', 'site-origin.js'), 'source must not leak', 'utf8');
  await mkdir(resolve(rootDir, 'tests', 'unit'), { recursive: true });
  await writeFile(resolve(rootDir, 'tests', 'unit', 'example.test.js'), 'not public', 'utf8');
  await writeFile(resolve(rootDir, 'secret.js'), 'local secret', 'utf8');

  return { rootDir, outputDir };
}

describe('release builder', () => {
  it('copies only the public allowlist and generates release-specific files', async () => {
    const { rootDir, outputDir } = await createFixture();

    const files = await buildRelease({ rootDir, outputDir, siteBaseUrl, tmdbApiKey: 'test-key' });

    expect(files).toContain('index.html');
    expect(files).toContain('assets/assets.txt');
    expect(files).toContain('js/site-origin.js');
    expect(files).toContain('secret.js');
    expect(files).toContain('sitemap.xml');
    expect(files).not.toContain('tests/unit/example.test.js');
    expect(await readFile(resolve(outputDir, 'secret.js'), 'utf8')).toBe('export const API_KEY_SECRET = "test-key";\n');
    expect(await readFile(resolve(outputDir, 'js', 'site-origin.js'), 'utf8')).toBe(
      `export const PUBLIC_SITE_ORIGIN = '${siteBaseUrl}';\n`,
    );
    expect(await readFile(resolve(outputDir, 'sitemap.xml'), 'utf8')).toContain(
      'https://fredy034.neocities.org/MovieVerse/detail.html',
    );
  });

  it('serializes the browser key as valid JavaScript data', async () => {
    const { rootDir, outputDir } = await createFixture();
    await buildRelease({ rootDir, outputDir, siteBaseUrl, tmdbApiKey: "quoted'\nkey" });
    expect(await readFile(resolve(outputDir, 'secret.js'), 'utf8')).toBe(
      'export const API_KEY_SECRET = "quoted\'\\nkey";\n',
    );
  });

  it('does not publish the visual QA fixture client', async () => {
    const rootDir = resolve(import.meta.dirname, '../..');
    const outputDir = await mkdtemp(resolve(tmpdir(), 'movieverse-release-output-'));

    const files = await buildRelease({ rootDir, outputDir, siteBaseUrl, tmdbApiKey: 'test-key' });

    expect(files).not.toContain('js/qa-fixtures.js');
  });

  it('fails when a required runtime value or source file is missing', async () => {
    const complete = await createFixture();
    await expect(buildRelease({ ...complete, siteBaseUrl, tmdbApiKey: '' })).rejects.toThrow('TMDB_API_KEY');

    const incomplete = await createFixture({ omit: 'index.html' });
    await expect(buildRelease({ ...incomplete, siteBaseUrl, tmdbApiKey: 'test-key' })).rejects.toThrow('index.html');
  });
});
