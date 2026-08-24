# MovieVerse Foundation Modernization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Modernize MovieVerse into a reliable, safe, shareable, accessible, publication-ready static site without adding a production framework or runtime dependency.

**Architecture:** Keep four independently addressable HTML entry pages and introduce focused ES modules for URL state, TMDb access, normalization, safe DOM rendering, and page controllers. Native Web Components own repeated page chrome; Vitest/jsdom and Playwright verify behavior without calling the live TMDb API.

**Tech Stack:** HTML5, CSS, Vanilla JavaScript ES modules, Web Components, Node.js development tooling, Vitest, jsdom, ESLint, Prettier, html-validate, Playwright.

**Spec:** `docs/superpowers/specs/2026-08-23-movieverse-foundation-modernization-design.md`

## Global Constraints

- Published files remain static HTML, CSS, and Vanilla JavaScript with no framework or runtime package dependency.
- Node.js is development-only.
- Target current modern browsers and native Web Components.
- All interface copy is English and the canonical name is `MovieVerse`.
- TMDb is the content provider and Neocities is the host.
- Do not invent a public Neocities origin; publication URL artifacts are generated only after `SITE_ORIGIN` is supplied.
- Do not add automated Neocities deployment in this plan.
- Never put a real TMDb credential in tests, fixtures, logs, documentation, or tracked configuration.
- For each behavior change: write one focused failing test, observe the expected failure, add the minimum implementation, then refactor while green.

## Target File Map

```text
package.json                         development commands only
eslint.config.js                    JavaScript lint policy
.prettierrc.json                    formatting policy
.htmlvalidate.json                  document validation policy
vitest.config.js                    jsdom/unit test configuration
playwright.config.js                browser test/static server configuration
site.config.json                    product metadata; publicOrigin is null until supplied
scripts/validate-publication.mjs    validates/generates origin-dependent metadata
tests/unit/                         pure modules and jsdom component tests
tests/e2e/                          critical browser journeys
tests/fixtures/                     credential-free TMDb JSON fixtures
js/config.js                        runtime constants and public-site configuration
js/api.js                           Promise-based TMDb transport and errors
js/url-state.js                     parsing, building, and legacy URL migration
js/normalizers.js                   pure TMDb-to-view-model conversion
js/dom.js                           safe node, link, image, and state helpers
js/favorites.js                     favorite persistence only
js/components/                      native shared components and movie presentation
js/pages/                           one controller per entry page
index.html                          home shell and fallback metadata
movie-list.html                     list shell and fallback metadata
detail.html                         movie shell and fallback metadata
actor-detail.html                   actor shell and fallback metadata
404.html                            accessible not-found page
manifest.webmanifest                static app identity
robots.txt                          crawler policy
sitemap.xml                         generated only with the real public origin
css/style.css                       retained application styling and accessibility states
```

---

### Task 1: Development Quality Baseline

**Files:**
- Create: `package.json`
- Create: `eslint.config.js`
- Create: `.prettierrc.json`
- Create: `.htmlvalidate.json`
- Create: `vitest.config.js`
- Create: `playwright.config.js`
- Create: `tests/unit/smoke.test.js`
- Modify: `.gitignore`

**Interfaces:**
- Produces commands: `npm run format:check`, `npm run lint`, `npm run test:unit`, `npm run validate:html`, `npm run test:e2e`, `npm run verify`.
- Produces a local server at `http://127.0.0.1:4173` for Playwright.

- [ ] **Step 1: Create the manifest and intentionally failing smoke test**

  Add a module package with scripts that call Prettier, ESLint, Vitest, html-validate, Playwright, and `http-server`. Add `tests/unit/smoke.test.js` importing `describe`, `expect`, and `it` from `vitest`, with `expect(globalThis.__MOVIEVERSE_TEST_READY__).toBe(true)` so the first run fails for the intended missing test setup.

- [ ] **Step 2: Install development dependencies and verify RED**

  Run `npm install --save-dev @eslint/js eslint globals prettier vitest jsdom html-validate @playwright/test http-server` and then `npm run test:unit -- tests/unit/smoke.test.js`.

  Expected: one failed assertion because `__MOVIEVERSE_TEST_READY__` is undefined; no live network request occurs.

- [ ] **Step 3: Add minimal test and quality configuration**

  Configure Vitest with `environment: "jsdom"` and a setup file that sets `globalThis.__MOVIEVERSE_TEST_READY__ = true`. Configure ESLint for browser ES modules plus Node configuration files, Prettier for tracked source formats, html-validate for HTML5, and Playwright to start `http-server . -p 4173 -c-1`. Ignore `node_modules/`, Playwright output, coverage, and local environment files.

- [ ] **Step 4: Verify GREEN and record the baseline**

  Run `npm run test:unit -- tests/unit/smoke.test.js`, `npm run lint`, and `npm run format:check`.

  Expected: smoke test passes. Fix only configuration-level findings needed to establish the baseline; do not reformat or refactor production files in this task.

- [ ] **Step 5: Commit**

  Run `git add package.json package-lock.json eslint.config.js .prettierrc.json .htmlvalidate.json vitest.config.js playwright.config.js tests/unit/smoke.test.js tests/unit/setup.js .gitignore` and commit with `chore: add development quality tooling`.

### Task 2: URL State and Favorite Persistence

**Files:**
- Create: `js/url-state.js`
- Create: `js/favorites.js`
- Create: `tests/unit/url-state.test.js`
- Create: `tests/unit/favorites.test.js`
- Modify: `js/global.js`

**Interfaces:**
- Produces `readMovieId(url)`, `readActorId(url)`, `readListState(url)`, `movieUrl(id)`, `actorUrl(id)`, `searchUrl(query)`, `genreUrl(id, name)`, `languageUrl(code, name)`, `favoritesUrl()`.
- Produces `migrateLegacyState({ url, storage }) -> URL | null`.
- Produces `getFavorites(storage)`, `toggleFavorite(storage, movieId)`, and `isFavorite(storage, movieId)` using the `movieverse:favorites` key.

- [ ] **Step 1: Write URL-state failing tests**

  Cover positive integer IDs, rejected missing/zero/non-numeric IDs, trimmed and encoded searches, genre/language URLs, favorites view, and parsing precedence. Assert that `searchUrl('<img src=x onerror=1>')` contains an encoded query and round-trips to inert text.

- [ ] **Step 2: Verify URL-state RED**

  Run `npm run test:unit -- tests/unit/url-state.test.js`.

  Expected: failure because `js/url-state.js` does not exist.

- [ ] **Step 3: Implement and verify URL state**

  Implement the named pure helpers with `URL` and `URLSearchParams`; accept a base of `window.location.href` only at the browser boundary. Run the URL-state test until green.

- [ ] **Step 4: Write legacy migration and favorites failing tests**

  Cover legacy `movieId`, `actorId`, `Keyword`, `urlParam`, `genreName`, and `SavedMovies`; assert canonical URL output, removal of migrated navigation keys, deduplicated string IDs, invalid JSON recovery, and storage limited to favorites.

- [ ] **Step 5: Verify RED, implement minimal storage modules, and verify GREEN**

  Run the two unit test files, implement `migrateLegacyState` and favorites helpers, then rerun both files. Replace functions in `global.js` with temporary compatibility wrappers that navigate to the new URLs and delegate favorite operations; wrappers must not write legacy navigation state.

- [ ] **Step 6: Commit**

  Commit with `refactor: move navigation state into URLs`.

### Task 3: TMDb Transport and Data Normalization

**Files:**
- Create: `js/config.js`
- Rewrite: `js/api.js`
- Create: `js/normalizers.js`
- Create: `tests/unit/api.test.js`
- Create: `tests/unit/normalizers.test.js`
- Create: `tests/fixtures/movie-nullable.json`
- Create: `tests/fixtures/actor-nullable.json`

**Interfaces:**
- Produces `TmdbError` with `kind` in `configuration | network | timeout | http | invalid-response` and optional `status`.
- Produces `createTmdbClient({ apiKey, fetchImpl, timeoutMs })` with `request(path, params)` plus endpoint methods used by pages.
- Produces pure `normalizeMovie`, `normalizeMovieSummary`, `normalizeActor`, and `normalizeMovieCollection` functions.

- [ ] **Step 1: Write failing transport tests**

  Test encoded query construction, successful JSON, HTTP status preservation, invalid JSON, rejected fetch, timeout abort, missing credential, and absence of the credential from error messages.

- [ ] **Step 2: Verify transport RED**

  Run `npm run test:unit -- tests/unit/api.test.js` and confirm failure because the promised API does not exist.

- [ ] **Step 3: Implement the minimal Promise-based client**

  Use injected `fetchImpl`, `AbortController`, `URL`, and `URLSearchParams`. Export endpoint methods for genres, popular/home collections, discover/search, movie detail/similar, and person detail. Do not retain the callback API.

- [ ] **Step 4: Verify transport GREEN**

  Run the API tests and confirm all error kinds and timeout cleanup pass without console noise.

- [ ] **Step 5: Write failing normalization tests using nullable fixtures**

  Assert local image fallback, `Unknown title`, `Release date unavailable`, `Not rated`, bounded numeric ratings, empty arrays for invalid collections, omitted invalid `http:` social/homepage links, and unavailable biography/overview copy.

- [ ] **Step 6: Verify RED, implement pure normalizers, and verify GREEN**

  Run the normalizer tests, implement only the view-model fields consumed by existing pages, and rerun API plus normalizer tests.

- [ ] **Step 7: Commit**

  Commit with `refactor: harden TMDb data access`.

### Task 4: Safe DOM and Reusable Movie Presentation

**Files:**
- Create: `js/dom.js`
- Create: `js/components/movie-card.js`
- Create: `js/components/view-state.js`
- Create: `tests/unit/dom.test.js`
- Create: `tests/unit/movie-card.test.js`
- Retire after migration: `js/movie-card.js`

**Interfaces:**
- Produces `element(tag, options, children)`, `safeExternalLink(value)`, `setImageSource(image, source, fallback)`, and `clear(element)`.
- Produces `createMovieCard(viewModel, { favorite, onToggleFavorite })` returning one DOM element.
- Produces `renderLoading`, `renderEmpty`, and `renderError({ onRetry })` with accessible status behavior.

- [ ] **Step 1: Write DOM safety failing tests**

  Assert that `<img src=x onerror=alert(1)>` remains a text node, only `https:` external links are accepted, `_blank` links gain `noopener noreferrer`, invalid images use the local fallback, and state messages have suitable live-region semantics.

- [ ] **Step 2: Verify RED, implement DOM helpers, and verify GREEN**

  Run `npm run test:unit -- tests/unit/dom.test.js`, implement the minimal helpers without dynamic `innerHTML`, then rerun.

- [ ] **Step 3: Write movie-card failing tests**

  Test nullable title/date/rating/image, encoded detail URL, semantic link/button order, accessible favorite label/state, inert malicious title text, and callback invocation from the favorite button.

- [ ] **Step 4: Verify RED, implement the card, and verify GREEN**

  Build all dynamic card content with DOM APIs and `addEventListener`. Run DOM and card tests together.

- [ ] **Step 5: Commit**

  Commit with `refactor: render movie content with safe DOM APIs`.

### Task 5: Shared Native Web Components

**Files:**
- Create: `js/components/app-header.js`
- Create: `js/components/app-sidebar.js`
- Create: `js/components/mobile-nav.js`
- Create: `js/components/app-shell.js`
- Create: `js/components/register.js`
- Create: `tests/unit/app-shell.test.js`
- Rewrite: `js/theme.js`
- Retire after page migration: `js/sidebar.js`, `js/search.js`

**Interfaces:**
- Registers `<app-shell>` that supplies skip link, header, sidebar, mobile navigation, overlay, and a main-content slot.
- Header dispatches `movieverse:search` with a trimmed query and owns theme/menu/search keyboard behavior.
- Sidebar renders genre/language links from data and uses URL-state builders.

- [ ] **Step 1: Write failing component behavior tests**

  Cover one shared shell, English accessible labels, skip-link target, `aria-expanded`, focus entry/return, `Escape`, search event detail, encoded links, current navigation state, current-year footer, theme initialization, and reduced-motion-compatible classes.

- [ ] **Step 2: Verify component RED**

  Run `npm run test:unit -- tests/unit/app-shell.test.js` and confirm registration/behavior is missing.

- [ ] **Step 3: Implement static templates and behavior**

  Custom elements may use static `innerHTML`; all dynamic labels, genres, languages, dates, and links use DOM APIs. Use light DOM so the existing stylesheet remains applicable. Keep TMDb loading outside the sidebar component by passing normalized genre data through a property or method.

- [ ] **Step 4: Verify GREEN and run accessibility-focused lint checks**

  Run component tests and lint. Confirm no inline event attributes are generated.

- [ ] **Step 5: Commit**

  Commit with `refactor: share page chrome with web components`.

### Task 6: Migrate the Four Page Controllers

**Files:**
- Create: `js/pages/home.js`
- Create: `js/pages/movie-list.js`
- Create: `js/pages/movie-detail.js`
- Create: `js/pages/actor-detail.js`
- Create: `js/pages/page-runtime.js`
- Create: `tests/unit/home-page.test.js`
- Create: `tests/unit/movie-list-page.test.js`
- Create: `tests/unit/movie-detail-page.test.js`
- Create: `tests/unit/actor-detail-page.test.js`
- Rewrite: `index.html`
- Rewrite: `movie-list.html`
- Rewrite: `detail.html`
- Rewrite: `actor-detail.html`
- Remove after replacements are green: `js/index.js`, `js/movie-list.js`, `js/detail.js`, `js/actor-detail.js`, `js/global.js`, `js/movie-card.js`, `js/sidebar.js`, `js/search.js`

**Interfaces:**
- `createPageRuntime({ client, document, location, storage })` provides dependencies without global coupling.
- Each page exports `render<Page>(runtime)` returning a Promise and rendering loading/content/empty/error states.
- Retry invokes the same render operation with the same canonical URL state.

- [ ] **Step 1: Write failing home-page tests**

  Test loading, popular hero content, three home collections, normalized nullable cards, search navigation, recoverable API error, and Retry.

- [ ] **Step 2: Verify RED, migrate home, and verify GREEN**

  Replace home markup with `<app-shell><article id="main-content" ...></article></app-shell>` and the new module entry. Keep static fallback metadata. Run the home tests.

- [ ] **Step 3: Write failing list-page tests**

  Cover `query`, `genre`, `language`, and `view=favorites`; reload-stable headings; no-results copy; pagination; invalid URL state; favorites removal; and safe query text.

- [ ] **Step 4: Verify RED, migrate list page, and verify GREEN**

  Implement controller branches through parsed URL state. Pagination updates only the content and preserves URL filters. Favorite IDs load through the client with recoverable partial failures.

- [ ] **Step 5: Write failing movie-detail tests**

  Cover valid/invalid IDs, nullable detail fixture, actor query links, keyword query links, HTTPS-only social links, safe biography/overview, video absence, similar movies, loading/error/Retry, and dynamic document metadata.

- [ ] **Step 6: Verify RED, migrate movie detail, and verify GREEN**

  Render semantic detail sections and omit unavailable optional sections. Never inject TMDb text through `innerHTML`.

- [ ] **Step 7: Write failing actor-detail tests**

  Cover valid/invalid IDs, nullable actor fixture, age calculated by full birth date rather than year subtraction, unknown gender, empty aliases/credits, HTTPS-only links, safe biography paragraphs, movie query links, loading/error/Retry, and metadata.

- [ ] **Step 8: Verify RED, migrate actor detail, and verify GREEN**

  Render semantic biography and a credits table with headers. Ensure empty and malformed credits do not throw.

- [ ] **Step 9: Remove superseded modules and run the full unit suite**

  Search with `rg -n "onclick=|innerHTML.*\$\{|getMovieDetail|getActorDetail|getMovieList|getMovieKeyword|fetchDataFromServer|CineVerse" . -g '!node_modules'`. Expected: no production matches. Run `npm run test:unit` and `npm run lint`.

- [ ] **Step 10: Commit**

  Commit with `refactor: migrate MovieVerse pages to shared runtime`.

### Task 7: Accessibility and Responsive Styling

**Files:**
- Modify: `css/style.css`
- Create: `tests/e2e/accessibility.spec.js`
- Create: `tests/e2e/navigation.spec.js`

**Interfaces:**
- Browser flows expose stable roles/names rather than test-only selectors where practical.
- Keyboard flows support skip link, menu, search, theme, cards, Retry, and Escape.

- [ ] **Step 1: Write failing browser tests**

  Intercept `https://api.themoviedb.org/**` with fixture responses. Test skip-link focus, menu/search state and focus restoration, Escape, keyboard theme toggle, card focus order, favorites, live errors and Retry, query-parameter reload, reduced-motion emulation, console errors, and internal broken links.

- [ ] **Step 2: Install Playwright browser and verify RED**

  Run `npx playwright install chromium` followed by `npm run test:e2e -- tests/e2e/accessibility.spec.js tests/e2e/navigation.spec.js`.

  Expected: failures identify missing CSS focus/visibility/responsive behavior rather than live API or credential failures.

- [ ] **Step 3: Add minimal accessible styles and behavior corrections**

  Add visible focus styles, skip-link transitions, live/error state styling, placeholder image styling, non-color saved state indicators, overlay scroll control, and `@media (prefers-reduced-motion: reduce)`. Correct semantic or focus behavior in components when the browser tests expose it.

- [ ] **Step 4: Verify GREEN at mobile and desktop widths**

  Configure Chromium projects for 390x844 and 1280x800, run both E2E files, then run unit tests and lint.

- [ ] **Step 5: Commit**

  Commit with `fix: improve keyboard and responsive accessibility`.

### Task 8: Identity and Publication Metadata

**Files:**
- Create: `site.config.json`
- Create: `scripts/validate-publication.mjs`
- Create: `tests/unit/publication.test.js`
- Create: `404.html`
- Create: `manifest.webmanifest`
- Create: `robots.txt`
- Generate when `SITE_ORIGIN` is provided: `sitemap.xml`
- Modify: `index.html`
- Modify: `movie-list.html`
- Modify: `detail.html`
- Modify: `actor-detail.html`
- Modify: `js/config.js`
- Modify: page controllers for dynamic metadata

**Interfaces:**
- `site.config.json` contains product name, English descriptions, theme colors, image path, and `publicOrigin: null` until the real Neocities origin is supplied.
- `npm run validate:publication` fails clearly when release-mode URL artifacts are requested without `SITE_ORIGIN` and never fabricates a domain.
- `updateDocumentMetadata({ title, description, path, image, type })` updates title, canonical, Open Graph, and Twitter metadata safely.

- [ ] **Step 1: Write failing publication tests**

  Assert consistent `MovieVerse` identity, English descriptions, favicon/theme metadata, manifest fields, accessible 404 navigation, TMDb attribution, no `CineVerse`, no credential-like values, safe dynamic metadata, and explicit failure when sitemap generation lacks `SITE_ORIGIN`.

- [ ] **Step 2: Verify publication RED**

  Run `npm run test:unit -- tests/unit/publication.test.js` and confirm missing configuration/publication files cause the failures.

- [ ] **Step 3: Implement static metadata and publication assets**

  Add fallback title/description/Open Graph/Twitter metadata to every page, the English 404 page, manifest, robots policy, centralized configuration, and runtime metadata helper. Keep canonical/`og:url` absent when no public origin is configured rather than writing a fake value.

- [ ] **Step 4: Implement origin validation and sitemap generation**

  The script accepts only an absolute `https:` `SITE_ORIGIN`, normalizes its trailing slash, generates URLs for `/`, `/movie-list.html`, `/detail.html`, and `/actor-detail.html`, and rejects localhost or credential-bearing origins in release mode. When the owner supplies the real origin in PowerShell, run `$env:SITE_ORIGIN = Read-Host 'Enter the public Neocities HTTPS origin'` and then `npm run generate:publication`; commit the generated `sitemap.xml` plus canonical metadata.

- [ ] **Step 5: Verify GREEN without fabricating an origin**

  Run publication unit tests and a development-mode publication validation. If the real origin has not been supplied, record sitemap/canonical generation as the sole explicit pre-deployment input; all other publication checks must pass.

- [ ] **Step 6: Commit**

  Commit with `feat: add MovieVerse publication metadata`.

### Task 9: Final Validation and Documentation

**Files:**
- Rewrite: `README.md`
- Modify as findings require: only files introduced or migrated in Tasks 1-8

**Interfaces:**
- Documents exact local setup, credential handling, URL patterns, quality commands, static hosting behavior, and the required `SITE_ORIGIN` publication input.
- `npm run verify` runs format check, lint, unit tests, HTML validation, publication validation, and Playwright tests in a deterministic order.

- [ ] **Step 1: Update README with exact workflows**

  Document `npm install`, local server command, ignored `secret.js` shape using a non-secret example, all canonical URL forms, quality commands, Neocities static constraints, public-origin generation, and TMDb attribution. Remove the inaccurate instruction to open module-based pages directly with `file://`.

- [ ] **Step 2: Run format and static checks**

  Run `npm run format`, `npm run format:check`, `npm run lint`, `npm run validate:html`, and `npm run validate:publication`. Fix each reported issue at its source.

- [ ] **Step 3: Run all automated tests**

  Run `npm run test:unit` and `npm run test:e2e`. Confirm no request reaches live TMDb, no real credential is needed, and browser output contains no unexpected console error.

- [ ] **Step 4: Run security and identity searches**

  Run `rg -n "onclick=|innerHTML.*\$\{|CineVerse|API_KEY\s*=\s*['\"][^'\"]+|api_key=[A-Za-z0-9]" . -g '!node_modules' -g '!package-lock.json'`.

  Expected: no dynamic HTML interpolation, inline event handlers, identity mismatch, or committed credential. Static-template `innerHTML` occurrences are manually verified to contain no dynamic data.

- [ ] **Step 5: Run aggregate verification**

  Run `npm run verify` from a clean working tree and retain the command output for the handoff. If `SITE_ORIGIN` is still unknown, the aggregate development verification must pass while reporting the release publication input separately.

- [ ] **Step 6: Commit**

  Commit with `docs: document MovieVerse development workflow`.

## Final Completion Gate

Before claiming completion:

- Confirm `git status --short` contains no unintended changes.
- Confirm the final `npm run verify` exit code is zero.
- Confirm all four canonical pages and `404.html` render through the local static server.
- Confirm the tracked repository contains no credential or ignored private notes.
- Report whether the real Neocities `SITE_ORIGIN` was supplied and whether `sitemap.xml`/canonical URLs were generated.
- Do not add or trigger Neocities deployment automation.
