# MovieVerse Neocities Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deploy the verified static MovieVerse release to the exact Neocities prefix `MovieVerse/` after pushes to `main` and manual workflow runs.

**Architecture:** Node.js release tooling builds a deterministic `dist/MovieVerse/` allowlisted payload and a separate Neocities client plans hash-based uploads and prefix-scoped deletions against the official REST API. A GitHub Actions workflow supplies credentials, verifies the repository before any write, and invokes those two tools with read-only repository permissions and serialized production concurrency.

**Tech Stack:** HTML, CSS, Vanilla JavaScript, Node.js 22, pnpm 11.19.0, Vitest, Playwright, GitHub Actions, Neocities REST API.

**Spec:** `docs/superpowers/specs/2026-08-23-neocities-deployment-design.md`

## Global Constraints

- The public base URL is exactly `https://fredy034.neocities.org/MovieVerse/`.
- Remote writes and deletions are restricted to paths beginning with the exact prefix `MovieVerse/`.
- The Neocities API token is read only from `NEOCITIES_API_TOKEN`; it is never written to disk or logs.
- The browser-visible TMDb key is read from `TMDB_API_KEY` and written only into the generated release tree.
- Deployment must run `pnpm verify` successfully before contacting a Neocities write endpoint.
- Only allowlisted static runtime files enter `dist/MovieVerse/`.
- No production dependency or frontend framework is added.

---

### Task 1: Support a nested public base URL

**Files:**

- Modify: `scripts/publication-lib.mjs`
- Modify: `scripts/validate-publication.mjs`
- Modify: `js/metadata.js`
- Modify: `tests/unit/publication.test.js`

**Interfaces:**

- Produces: `validatePublicBaseUrl(value: string): string`, returning a normalized HTTPS base URL with exactly one trailing slash.
- Produces: `buildSitemap(baseUrl: string): string`, resolving stable entry pages beneath the base pathname.
- Consumes: `SITE_BASE_URL` during publication generation.
- Preserves: `PUBLIC_SITE_ORIGIN` export name to avoid changing page consumers; its value becomes the complete public base URL.

- [ ] **Step 1: Write failing nested-base tests**

  Replace the publication-origin assertions with tests that require:

  ```js
  expect(validatePublicBaseUrl('https://fredy034.neocities.org/MovieVerse')).toBe(
    'https://fredy034.neocities.org/MovieVerse/',
  );
  expect(() => validatePublicBaseUrl('https://fredy034.neocities.org/MovieVerse/../admin')).toThrow(
    'path traversal',
  );

  const sitemap = buildSitemap('https://fredy034.neocities.org/MovieVerse/');
  expect(sitemap).toContain('<loc>https://fredy034.neocities.org/MovieVerse/</loc>');
  expect(sitemap).toContain('<loc>https://fredy034.neocities.org/MovieVerse/detail.html</loc>');
  ```

  Add a metadata assertion:

  ```js
  updateDocumentMetadata({
    title: 'Example',
    description: 'Example movie',
    path: 'detail.html?id=1',
    publicOrigin: 'https://fredy034.neocities.org/MovieVerse/',
  });
  expect(document.querySelector('link[rel="canonical"]').href).toBe(
    'https://fredy034.neocities.org/MovieVerse/detail.html?id=1',
  );
  ```

- [ ] **Step 2: Run the focused tests and verify RED**

  Run: `pnpm vitest run tests/unit/publication.test.js`

  Expected: FAIL because `validatePublicBaseUrl` does not exist and current URL resolution resets paths to the host root.

- [ ] **Step 3: Implement nested base validation and generation**

  In `publication-lib.mjs`, rename the validator, reject non-HTTPS/local/credential/query/fragment URLs, reject literal `.` and `..` input path segments before URL normalization, normalize repeated trailing slashes, and return a URL ending in `/`. Build sitemap entries from relative paths `''`, `movie-list.html`, `detail.html`, and `actor-detail.html`.

  In `validate-publication.mjs`, read `SITE_BASE_URL`, generate `sitemap.xml`, and write the normalized complete base into `js/site-origin.js`.

  In `metadata.js`, strip a leading `/` from application-relative page paths before resolving against the configured base so existing callers cannot escape `/MovieVerse/`.

- [ ] **Step 4: Run focused and full unit tests and verify GREEN**

  Run: `pnpm vitest run tests/unit/publication.test.js && pnpm test:unit`

  Expected: all publication and unit tests PASS.

- [ ] **Step 5: Commit the nested URL support**

  ```bash
  git add scripts/publication-lib.mjs scripts/validate-publication.mjs js/metadata.js tests/unit/publication.test.js
  git commit -m "fix: support nested publication base URL"
  ```

### Task 2: Build a deterministic public release tree

**Files:**

- Create: `scripts/build-release-lib.mjs`
- Create: `scripts/build-release.mjs`
- Create: `tests/unit/build-release.test.js`
- Modify: `package.json`
- Modify: `.gitignore`

**Interfaces:**

- Produces: `PUBLIC_ROOT_FILES: readonly string[]` and `PUBLIC_DIRECTORIES: readonly string[]`.
- Produces: `buildRelease({ rootDir, outputDir, siteBaseUrl, tmdbApiKey }): Promise<string[]>`, returning sorted remote-relative file paths.
- Produces: CLI command `pnpm build:release` using `SITE_BASE_URL` and `TMDB_API_KEY`.

- [ ] **Step 1: Write failing release-builder tests**

  Use a temporary fixture tree and assert that `buildRelease`:

  ```js
  const files = await buildRelease({
    rootDir: fixtureRoot,
    outputDir,
    siteBaseUrl: 'https://fredy034.neocities.org/MovieVerse/',
    tmdbApiKey: 'test-key',
  });

  expect(files).toContain('index.html');
  expect(files).toContain('js/site-origin.js');
  expect(files).toContain('secret.js');
  expect(files).not.toContain('tests/unit/example.test.js');
  expect(await readFile(resolve(outputDir, 'secret.js'), 'utf8')).toBe(
    "export const API_KEY_SECRET = 'test-key';\n",
  );
  ```

  Also assert missing `TMDB_API_KEY`, a missing required root file, and an unsafe key containing a quote produce explicit failures. The unsafe-key test ensures generated JavaScript uses `JSON.stringify` rather than string interpolation.

- [ ] **Step 2: Run the focused test and verify RED**

  Run: `pnpm vitest run tests/unit/build-release.test.js`

  Expected: FAIL because the release builder module does not exist.

- [ ] **Step 3: Implement the release builder**

  Create a library that removes only its exact output directory, copies the allowlisted root files and directory trees, generates `sitemap.xml` and `js/site-origin.js` inside the output rather than modifying tracked source files, and writes `secret.js` with `JSON.stringify(tmdbApiKey)`.

  Create a CLI wrapper that fixes the output to `dist/MovieVerse`, validates required environment variables without printing their values, and prints the sorted file count.

  Add these scripts and runtime declarations to `package.json`:

  ```json
  {
    "packageManager": "pnpm@11.19.0",
    "engines": { "node": ">=22" },
    "scripts": {
      "build:release": "node scripts/build-release.mjs"
    }
  }
  ```

  Add `/dist/` to `.gitignore`.

- [ ] **Step 4: Run focused and full unit tests and verify GREEN**

  Run: `pnpm vitest run tests/unit/build-release.test.js && pnpm test:unit`

  Expected: all tests PASS and no tracked publication file changes during the test.

- [ ] **Step 5: Perform a local release smoke test**

  Run with non-production test values:

  ```powershell
  $env:SITE_BASE_URL = 'https://fredy034.neocities.org/MovieVerse/'
  $env:TMDB_API_KEY = 'local-release-smoke-test'
  pnpm build:release
  Get-ChildItem -Recurse dist/MovieVerse | Select-Object FullName
  ```

  Expected: only the allowlisted runtime payload exists under `dist/MovieVerse`; source `js/site-origin.js` remains unchanged.

- [ ] **Step 6: Commit the release builder**

  ```bash
  git add .gitignore package.json pnpm-lock.yaml scripts/build-release-lib.mjs scripts/build-release.mjs tests/unit/build-release.test.js
  git commit -m "feat: build Neocities release payload"
  ```

### Task 3: Implement prefix-safe Neocities synchronization

**Files:**

- Create: `scripts/neocities-sync-lib.mjs`
- Create: `scripts/deploy-neocities.mjs`
- Create: `tests/unit/neocities-sync.test.js`
- Modify: `package.json`

**Interfaces:**

- Produces: `assertRemotePath(path: string, prefix: string): string`.
- Produces: `createLocalManifest(rootDir: string, prefix: string): Promise<Map<string, LocalFile>>`, where `LocalFile` is `{ path: string, localPath: string, sha1: string }`.
- Produces: `planSynchronization(localManifest, remoteFiles, prefix): { uploads: LocalFile[], deletions: string[] }`.
- Produces: `synchronizeNeocities({ rootDir, prefix, apiToken, apiBaseUrl, dryRun, fetchImpl }): Promise<SyncResult>`.
- Produces: CLI commands `pnpm deploy:neocities` and `pnpm deploy:neocities:dry-run`.

- [ ] **Step 1: Write failing path and planning tests**

  Assert exact planning behavior:

  ```js
  const plan = planSynchronization(
    new Map([
      ['MovieVerse/index.html', { path: 'MovieVerse/index.html', sha1: 'same' }],
      ['MovieVerse/new.js', { path: 'MovieVerse/new.js', sha1: 'new' }],
    ]),
    [
      { path: 'MovieVerse/index.html', is_directory: false, sha1_hash: 'same' },
      { path: 'MovieVerse/old.js', is_directory: false, sha1_hash: 'old' },
      { path: 'index.html', is_directory: false, sha1_hash: 'root' },
    ],
    'MovieVerse/',
  );
  expect(plan.uploads.map(({ path }) => path)).toEqual(['MovieVerse/new.js']);
  expect(plan.deletions).toEqual(['MovieVerse/old.js']);
  ```

  Assert `assertRemotePath` rejects `index.html`, `MovieVerse`, `MovieVerse/../index.html`, absolute paths, backslashes, empty segments, and paths under `MovieVerseBackup/`.

- [ ] **Step 2: Run planning tests and verify RED**

  Run: `pnpm vitest run tests/unit/neocities-sync.test.js`

  Expected: FAIL because synchronization functions do not exist.

- [ ] **Step 3: Implement manifest and pure synchronization planning**

  Recursively enumerate regular files, map slash-normalized relative paths under the fixed prefix, calculate SHA-1 with Node's `crypto`, validate every mapped path, and return sorted deterministic arrays. Ignore remote directories and all paths outside the exact prefix when calculating deletions.

- [ ] **Step 4: Run planning tests and verify GREEN**

  Run: `pnpm vitest run tests/unit/neocities-sync.test.js`

  Expected: pure path, manifest, and planning tests PASS.

- [ ] **Step 5: Write failing API orchestration tests**

  Inject a recording `fetchImpl` and assert:

  - `GET /list?path=MovieVerse` occurs before writes;
  - changed files are posted to `/upload` before `/delete`;
  - delete form data contains only validated `MovieVerse/` paths;
  - an upload failure prevents the delete request;
  - dry-run issues only the list request;
  - thrown errors contain endpoint/status context but never a sentinel token value.

- [ ] **Step 6: Run orchestration tests and verify RED**

  Run: `pnpm vitest run tests/unit/neocities-sync.test.js`

  Expected: FAIL because API orchestration is not implemented.

- [ ] **Step 7: Implement the API client and CLI**

  Use bearer authorization, `FormData`, and `Blob` available in Node 22. Chunk uploads and deletions into batches of 50. Validate `{ result: 'success' }` responses. Treat a list response indicating a missing `MovieVerse` directory as an empty list and fail on all other API errors.

  The CLI fixes `rootDir` to `dist/MovieVerse` and `apiBaseUrl` to `https://neocities.org/api`; reads the token only from `NEOCITIES_API_TOKEN`; and recognizes `--dry-run`. It reads `REMOTE_PREFIX`, defaults it to `MovieVerse/`, and refuses every other value as an additional production guard. Dry-run still requires the token because it must read the private file listing, but never calls upload or delete.

  Add scripts:

  ```json
  {
    "deploy:neocities": "node scripts/deploy-neocities.mjs",
    "deploy:neocities:dry-run": "node scripts/deploy-neocities.mjs --dry-run"
  }
  ```

- [ ] **Step 8: Run focused and full unit tests and verify GREEN**

  Run: `pnpm vitest run tests/unit/neocities-sync.test.js && pnpm test:unit`

  Expected: all synchronization and unit tests PASS without contacting Neocities.

- [ ] **Step 9: Commit synchronization tooling**

  ```bash
  git add package.json pnpm-lock.yaml scripts/neocities-sync-lib.mjs scripts/deploy-neocities.mjs tests/unit/neocities-sync.test.js
  git commit -m "feat: synchronize nested Neocities site"
  ```

### Task 4: Add the guarded GitHub Actions deployment workflow

**Files:**

- Create: `.github/workflows/deploy-neocities.yml`
- Modify: `tests/unit/publication.test.js`

**Interfaces:**

- Consumes: repository secrets `NEOCITIES_API_TOKEN` and `TMDB_API_KEY`.
- Consumes: `pnpm verify`, `pnpm build:release`, and `pnpm deploy:neocities`.
- Produces: automatic and manual production deployments serialized by concurrency group `movieverse-neocities-production`.

- [ ] **Step 1: Write a failing workflow contract test**

  Read `.github/workflows/deploy-neocities.yml` as text and assert it contains:

  ```js
  expect(workflow).toContain('branches: [main]');
  expect(workflow).toContain('workflow_dispatch:');
  expect(workflow).toContain('contents: read');
  expect(workflow).toContain('movieverse-neocities-production');
  expect(workflow.indexOf('pnpm verify')).toBeLessThan(workflow.indexOf('pnpm build:release'));
  expect(workflow.indexOf('pnpm build:release')).toBeLessThan(
    workflow.indexOf('pnpm deploy:neocities'),
  );
  expect(workflow).toContain('secrets.NEOCITIES_API_TOKEN');
  expect(workflow).toContain('secrets.TMDB_API_KEY');
  expect(workflow).toContain('REMOTE_PREFIX: MovieVerse/');
  ```

- [ ] **Step 2: Run the focused test and verify RED**

  Run: `pnpm vitest run tests/unit/publication.test.js`

  Expected: FAIL because the workflow file does not exist.

- [ ] **Step 3: Implement the workflow**

  Create a workflow using pinned major official actions:

  - `actions/checkout@v4`;
  - `pnpm/action-setup@v4` with `run_install: false`;
  - `actions/setup-node@v4` with Node 22 and pnpm cache;
  - `pnpm install --frozen-lockfile`;
  - `pnpm exec playwright install --with-deps chromium`;
  - `pnpm verify`;
  - `pnpm build:release` with `SITE_BASE_URL` and `TMDB_API_KEY`;
  - `pnpm deploy:neocities` with `NEOCITIES_API_TOKEN` and `REMOTE_PREFIX`.

  Set top-level `permissions: contents: read`, job environment `production-neocities`, and concurrency group `movieverse-neocities-production` with `cancel-in-progress: true`.

- [ ] **Step 4: Run workflow contract and publication tests and verify GREEN**

  Run: `pnpm vitest run tests/unit/publication.test.js`

  Expected: all workflow and publication tests PASS.

- [ ] **Step 5: Commit the workflow**

  ```bash
  git add .github/workflows/deploy-neocities.yml tests/unit/publication.test.js
  git commit -m "ci: deploy main to Neocities"
  ```

### Task 5: Document setup and complete release verification

**Files:**

- Modify: `README.md`
- Modify: `design-qa.md` only if publication URL verification changes a documented browser finding

**Interfaces:**

- Documents: exact secret names, nested public URL, deployment trigger, manual run, local release build, authenticated dry-run, browser-visible TMDb key, and token rotation.

- [ ] **Step 1: Update deployment documentation**

  Replace the “not included yet” publication text with:

  - GitHub navigation: repository **Settings → Secrets and variables → Actions**;
  - `NEOCITIES_API_TOKEN` acquisition from Neocities **Settings → API**;
  - `TMDB_API_KEY` setup and browser-visibility warning;
  - automatic `main` trigger and **Actions → Deploy MovieVerse to Neocities → Run workflow** manual trigger;
  - exact public URL `https://fredy034.neocities.org/MovieVerse/`;
  - local `SITE_BASE_URL`/`TMDB_API_KEY` release build commands;
  - authenticated dry-run command with `NEOCITIES_API_TOKEN` read interactively;
  - rotation steps if a token appears in source or logs.

- [ ] **Step 2: Run all repository verification**

  Run: `pnpm format && pnpm verify`

  Expected: Prettier, ESLint, all Vitest tests, HTML validation, publication validation, and all Playwright tests PASS.

- [ ] **Step 3: Inspect the release payload and Git diff**

  Run:

  ```powershell
  $env:SITE_BASE_URL = 'https://fredy034.neocities.org/MovieVerse/'
  $env:TMDB_API_KEY = 'local-release-smoke-test'
  pnpm build:release
  git diff --check
  git status --short
  ```

  Expected: `dist/` remains ignored, no whitespace errors exist, `.pnpm-store/` remains untouched, and no real credential is present in tracked files.

- [ ] **Step 4: Commit documentation**

  ```bash
  git add README.md design-qa.md
  git commit -m "docs: explain automated Neocities releases"
  ```

- [ ] **Step 5: Configure GitHub without exposing credentials**

  After the user has the two values locally, set them through the GitHub web interface or authenticated GitHub CLI prompts. Never ask the user to paste either token into chat and never place values in command history.

  Confirm only the names exist:

  ```bash
  gh secret list --repo Fredy034/movieverse
  ```

  Expected: the list includes `NEOCITIES_API_TOKEN` and `TMDB_API_KEY`; values are not displayed.

- [ ] **Step 6: Push and validate the first live deployment with explicit approval**

  Ask before pushing because this writes GitHub and triggers production. After approval, push `main`, inspect the GitHub Actions result, and browse:

  - `https://fredy034.neocities.org/MovieVerse/`
  - `https://fredy034.neocities.org/MovieVerse/movie-list.html?genre=28&name=Action`
  - one movie detail URL;
  - one actor detail URL;
  - `https://fredy034.neocities.org/MovieVerse/404.html`.

  Expected: the action succeeds, critical pages load without console errors, assets and API-backed content render, and no remote root content outside `MovieVerse/` was modified.
