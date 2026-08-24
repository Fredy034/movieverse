# MovieVerse

![MovieVerse preview](./assets/MovieVerse_ThumbNail.png)

MovieVerse is a static movie discovery site powered by [The Movie Database (TMDb)](https://www.themoviedb.org/). It provides popular and curated movie collections, search, genre and language filters, movie and actor details, and browser-local favorites.

The published application is HTML, CSS, and Vanilla JavaScript. It uses native ES modules and Web Components and has no production framework, package dependency, or build step. Node.js tooling is development-only.

## Requirements

- A current Node.js LTS release.
- [pnpm](https://pnpm.io/) for development commands.
- A TMDb API key.

## Local setup

Install the development dependencies:

```powershell
pnpm install
```

Create an ignored `secret.js` file in the project root:

```js
export const API_KEY_SECRET = 'YOUR_TMDB_API_KEY';
```

Start the local static server:

```powershell
pnpm dev
```

Open `http://127.0.0.1:4173/index.html`. Do not open the pages through `file://`; browser ES modules require an HTTP origin.

The TMDb key is visible to visitors because MovieVerse is a static browser application. Do not treat `secret.js` as a security boundary, duplicate the key in documentation, or commit it. Rotate the key if it has previously been shared.

## Shareable URLs

Navigation state is stored in the URL:

```text
detail.html?id=335977
actor-detail.html?id=3
movie-list.html?query=indiana
movie-list.html?genre=28&name=Action
movie-list.html?language=es&name=Spanish
movie-list.html?view=favorites
```

Only theme preference and favorite movie IDs are persisted in `localStorage`.

## Quality commands

```powershell
pnpm format
pnpm format:check
pnpm lint
pnpm test:unit
pnpm validate:html
pnpm validate:publication
pnpm test:e2e
pnpm verify
```

Unit and browser tests use controlled TMDb responses. They do not require a real API key and do not call the live TMDb API. Install the Playwright Chromium runtime once when needed:

```powershell
pnpm exec playwright install chromium
```

## Publication configuration

The repository does not invent a Neocities domain. Before a release, provide the real public HTTPS origin and generate the origin-dependent files:

```powershell
$env:SITE_ORIGIN = Read-Host 'Enter the public Neocities HTTPS origin'
pnpm generate:publication
```

This validates the origin, writes `sitemap.xml`, and updates `js/site-origin.js` so canonical and Open Graph URLs can be generated. Commit those generated files before deployment.

Automated deployment to Neocities is intentionally not included yet. The future deployment workflow should run `pnpm verify` before uploading only publication files and should keep `secret.js`, tests, tooling, documentation, and development dependencies out of the uploaded payload.

## Structure

```text
index.html                 Home page
movie-list.html            Search, filters, and favorites
detail.html                Movie details
actor-detail.html          Actor details and credits
404.html                   Static not-found page
js/api.js                  Promise-based TMDb client
js/url-state.js            URL parsing and construction
js/normalizers.js          Nullable TMDb data normalization
js/dom.js                  Safe DOM utilities
js/components/             Shared Web Components and movie UI
js/pages/                  Page-specific controllers
tests/unit/                Vitest and jsdom tests
tests/e2e/                 Playwright browser journeys
scripts/                   Publication validation and generation
```

## Attribution

MovieVerse uses the TMDb API but is not endorsed or certified by TMDb. TMDb attribution is displayed in the application sidebar.
