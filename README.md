# MovieVerse

![MovieVerse preview](./assets/MovieVerse_ThumbNail.png)

MovieVerse is a static movie and TV series discovery site powered by [The Movie Database (TMDb)](https://www.themoviedb.org/). It provides popular and curated movie collections, movie and series search, genre and language filters, movie, series and actor details, and browser-local favorites.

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
all-list.html?query=indiana
all-list.html?view=favorites
movie-list.html?query=indiana
movie-list.html?genre=28&name=Action
movie-list.html?language=es&name=Spanish
movie-list.html?view=favorites
tv-detail.html?id=1396
tv-list.html?query=breaking+bad
tv-list.html?genre=18&name=Drama
tv-list.html?view=favorites
```

Theme preference and the IDs of favorite movies and series, in separate lists, are persisted in `localStorage`; when the browser blocks it, they last as long as the page. TMDB responses are cached for ten minutes in `sessionStorage`, under keys that include the search text, and disappear when the tab closes.

Because the state is in the URL, searches also reach the hosting provider and TMDB.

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

MovieVerse is published at [fredy034.neocities.org/MovieVerse/](https://fredy034.neocities.org/MovieVerse/). The release builder generates a deterministic `dist/MovieVerse/` payload and resolves canonical URLs, Open Graph URLs, and sitemap entries beneath that nested path.

To inspect a local release with a non-production TMDb value:

```powershell
$env:SITE_BASE_URL = 'https://fredy034.neocities.org/MovieVerse/'
$env:TMDB_API_KEY = 'local-release-smoke-test'
pnpm build:release
```

`dist/` is ignored by Git. The builder publishes only the HTML entry pages, manifest, robots file, generated sitemap, runtime assets, CSS, JavaScript, and generated `secret.js`. Tests, documentation, package files, reports, local secrets, and repository metadata are excluded.

The TMDb key is necessarily visible to visitors after publication because MovieVerse runs entirely in the browser. Use a dedicated key and restrict it to the deployed origin if the provider supports that restriction.

## Automated Neocities deployment

The [deployment workflow](./.github/workflows/deploy-neocities.yml) runs after every push to `main` and can also be started from **Actions → Deploy MovieVerse to Neocities → Run workflow**. It runs the complete verification suite, builds the public payload, uploads only new or changed files, and removes stale files only inside the remote `MovieVerse/` directory.

Only `main` can deploy. The workflow runs in the `production-neocities` environment, whose **Deployment branches and tags** rule allows no other branch. Configure two secrets in GitHub:

- `NEOCITIES_API_TOKEN`, an environment secret under **Settings → Environments → production-neocities**: create or retrieve the private key under **Neocities → Settings → API**. It authorizes listing, uploading, and deleting files. Do not store it as a repository secret, because every branch could then read it.
- `TMDB_API_KEY`, a repository secret under **Settings → Secrets and variables → Actions**: the browser-visible TMDb key written into the generated release payload.

Do not paste either value into source files, issues, workflow YAML, or chat. GitHub stores these encrypted and does not reveal their values after creation. If a credential appears in Git history or an Actions log, revoke or rotate it immediately and remove the affected log.

An authenticated local dry-run compares the generated payload with Neocities and prints planned changes without uploading or deleting anything:

```powershell
$env:NEOCITIES_API_TOKEN = Read-Host -MaskInput 'Enter the Neocities API token'
$env:REMOTE_PREFIX = 'MovieVerse/'
pnpm deploy:neocities:dry-run
Remove-Item Env:NEOCITIES_API_TOKEN
```

The synchronizer refuses any production prefix other than `MovieVerse/`, with three exceptions that serve the whole site: [root-not-found.html](./root-not-found.html) is published as `/not_found.html`, the error page that Neocities shows; [robots.txt](./robots.txt) as `/robots.txt`, because crawlers ignore it anywhere else; and [root-sitemap.xml](./root-sitemap.xml) as `/sitemap.xml`, the list of pages outside MovieVerse, which has to be edited by hand when one is added or removed. Nothing else in the root is written and nothing there is ever deleted. If one of them already exists and MovieVerse did not publish it, the deployment leaves it alone and shows a warning. It uploads all changed files before starting deletion, and a failed upload stops the deployment without deleting stale files.

Every pull request to `main` runs the same verification in [Verify pull request](./.github/workflows/verify.yml), without access to any secret. Actions are pinned to a commit, and Dependabot proposes their updates once a month.

Pushing `main` is therefore a production action once both secrets exist. Use the manual workflow run to repeat a failed or cancelled deployment without creating another commit. Select **Only list what would be uploaded and deleted** in that run to preview the changes without writing to Neocities. Manual runs work only from `main` too; on any other branch the job is skipped.

## Structure

```text
index.html                 Home page
movie-list.html            Movie search, filters, and favorites
all-list.html              Movies and series together: search and favorites
tv-list.html               Series search, filters, and favorites
detail.html                Movie details
tv-detail.html             Series details and seasons
actor-detail.html          Actor details and credits
privacy.html               Privacy notice, terms and local data removal
404.html                   Static not-found page
root-not-found.html        Error page for the whole Neocities site
robots.txt                 Crawler rules for the whole Neocities site
root-sitemap.xml           Pages of the Neocities site outside MovieVerse
js/api.js                  Promise-based TMDb client
js/url-state.js            URL parsing and construction
js/normalizers.js          Nullable TMDb data normalization
js/dom.js                  Safe DOM utilities
js/storage.js              Browser storage with an in-memory fallback
js/components/             Shared Web Components and movie UI
js/pages/                  Page-specific controllers
tests/unit/                Vitest and jsdom tests
tests/e2e/                 Playwright browser journeys
scripts/                   Publication validation and generation
```

## Attribution

Fonts, icons and trademarks are listed in the [third-party notices](./assets/licenses/THIRD-PARTY-NOTICES.txt).

This product uses the TMDB API but is not endorsed or certified by TMDB. The notice and the TMDB logo are displayed in the footer of every page, as the [TMDB API FAQ](https://developer.themoviedb.org/docs/faq) requires.

## License

The code is available under the [PolyForm Noncommercial License 1.0.0](./LICENSE.md): you may use, change and share it for any noncommercial purpose, keeping its notice. Commercial use needs permission from the author.

The license does not cover material that belongs to others: movie data and images from TMDB, the TMDB logo, brand icons, the [Poppins font](./assets/fonts/OFL.txt) and the Material Symbols icons, which keep their own terms.
