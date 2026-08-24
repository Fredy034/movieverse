# MovieVerse Neocities Deployment Design

## Objective

Automatically publish the static MovieVerse application after every successful push to GitHub's `main` branch, while keeping the deployed application at `https://fredy034.neocities.org/MovieVerse/` and never changing remote content outside the `MovieVerse/` directory.

The workflow must also support an explicit manual run from GitHub Actions.

## Constraints

- MovieVerse remains HTML, CSS, and Vanilla JavaScript. Node.js is deployment tooling only.
- The Neocities API credential is stored only as the GitHub Actions repository secret `NEOCITIES_API_TOKEN`.
- The deployment uses the official Neocities REST API directly. It does not grant a third-party action access to the credential.
- Remote writes and deletions are restricted to paths beginning with the exact prefix `MovieVerse/`.
- The deployed tree mirrors the public release payload. Files removed from that payload are removed from `MovieVerse/` on Neocities.
- Repository internals, tests, documentation, local secrets, dependency directories, reports, and Git metadata are excluded from publication.
- Verification must complete successfully before the workflow contacts the Neocities write API.
- Only one production deployment may run at a time. A newer queued run may replace an older in-progress run.

## Public URL Model

The release base URL is `https://fredy034.neocities.org/MovieVerse/`, not merely the host origin. Publication utilities will validate a public HTTPS base URL that may contain a normalized pathname and must reject credentials, query strings, fragments, localhost, and path traversal.

All generated canonical URLs, Open Graph URLs, and sitemap entries resolve page-relative paths beneath that base:

- `https://fredy034.neocities.org/MovieVerse/`
- `https://fredy034.neocities.org/MovieVerse/movie-list.html`
- `https://fredy034.neocities.org/MovieVerse/detail.html`
- `https://fredy034.neocities.org/MovieVerse/actor-detail.html`

The generated JavaScript publication constant represents the complete base URL. Dynamic metadata must resolve `detail.html?id=...` and other relative routes beneath `/MovieVerse/` rather than resetting to the host root.

## Release Payload

A deterministic release builder creates `dist/MovieVerse/` from an explicit allowlist:

- Root publication files: `index.html`, `movie-list.html`, `detail.html`, `actor-detail.html`, `404.html`, `manifest.webmanifest`, `robots.txt`, and generated `sitemap.xml`.
- Runtime directories: `assets/`, `css/`, and `js/`.
- Runtime secret: generated `secret.js` containing the TMDb browser key supplied through the GitHub Actions secret `TMDB_API_KEY`.

The builder excludes tests, scripts, documentation, package-manager files, `.git`, `.github`, `.pnpm-store`, `node_modules`, reports, local environment files, and development artifacts. It must fail if a required publication file or required runtime credential is absent.

Although the TMDb key is delivered through a GitHub secret to prevent it from being committed, it becomes readable by visitors after publication because this is a static browser application. The deployment documentation must state this limitation and recommend a TMDb key restricted to the deployed origin where the provider supports it.

## Synchronization Algorithm

The synchronization tool accepts a local release directory, the remote prefix `MovieVerse/`, an API token, and the Neocities API base URL. The API base URL is injectable in tests; production fixes it to `https://neocities.org/api`.

Before network access, the tool:

1. Recursively enumerates regular files in the release directory.
2. Converts platform separators to `/` and maps each file to `MovieVerse/<relative-path>`.
3. Rejects empty paths, absolute paths, `.` or `..` segments, backslashes in remote paths, and any mapped path outside `MovieVerse/`.
4. Computes SHA-1 hashes for comparison with Neocities' file listing.

The tool then lists the remote `MovieVerse` directory through `GET /api/list?path=MovieVerse`. A missing directory is treated as an empty remote tree; authentication or other API failures stop the deployment.

It uploads files whose remote SHA-1 hash differs or whose remote path is absent. Uploads use multipart requests to `POST /api/upload`, with each form field named by its complete remote path. Requests are chunked to avoid one unbounded request while still respecting Neocities' instruction not to issue excessive calls.

Only after every upload succeeds does the tool calculate stale remote files. It filters the API listing to regular files whose paths start with `MovieVerse/`, validates every deletion target again, and sends those absent from the local manifest to `POST /api/delete`. Upload-first ordering keeps the previous site intact if an upload fails and prevents deletion from beginning before the new payload is available.

The tool prints counts and paths but never prints authorization headers or the token. Any non-success API result or non-2xx response fails the workflow.

## GitHub Actions Workflow

`.github/workflows/deploy-neocities.yml` runs for:

- pushes to `main`;
- `workflow_dispatch` manual runs.

The job uses an Ubuntu GitHub-hosted runner, checks out the exact commit, installs the Node.js and pnpm versions declared by the repository, restores dependencies with the frozen lockfile, installs Playwright Chromium, and runs `pnpm verify`.

After verification, it builds `dist/MovieVerse/` with:

- `SITE_BASE_URL=https://fredy034.neocities.org/MovieVerse/`;
- `TMDB_API_KEY` from `secrets.TMDB_API_KEY`.

It then synchronizes the release using `secrets.NEOCITIES_API_TOKEN`. The workflow sets `permissions: contents: read`, uses a `production-neocities` environment for traceability, and defines a deployment concurrency group with cancellation enabled.

The workflow does not run with deployment secrets on pull requests.

## Error Handling and Safety

- Missing secrets produce explicit configuration errors without echoing secret values.
- Quality, release-generation, listing, upload, and delete failures terminate with a non-zero status.
- A remote listing that contains malformed or unexpected paths is ignored for deletion and reported; it is never normalized into the allowed prefix.
- No code path can request deletion of `MovieVerse` itself, a directory, the Neocities root `index.html`, or any path outside `MovieVerse/`.
- The public site is not modified during unit tests. Network behavior is verified against a local HTTP test server or injected request implementation.
- Manual reruns are idempotent: unchanged hashes result in no upload or deletion.

## Tests and Verification

Unit tests cover:

- acceptance and normalization of the nested public base URL;
- canonical and sitemap URLs beneath `/MovieVerse/`;
- the public release allowlist and exclusion of repository-only files;
- required-file and required-secret failures;
- Windows and POSIX path normalization;
- unchanged, changed, new, and stale file planning;
- rejection of traversal and all deletion paths outside `MovieVerse/`;
- upload-before-delete ordering;
- API failure propagation and token non-disclosure.

Static workflow tests parse the YAML text and assert the `main` and manual triggers, read-only permissions, concurrency, verification-before-deployment order, exact remote prefix, and secret names.

Final verification runs formatting, linting, all unit tests, HTML validation, publication validation, and Playwright browser tests. A dry-run mode prints the planned remote changes without calling upload or delete and is used for local inspection without credentials.

## Documentation and Initial Setup

The README will explain how to create a Neocities API key and configure these repository secrets in GitHub:

- `NEOCITIES_API_TOKEN`: private Neocities API key used only by the deployment job.
- `TMDB_API_KEY`: browser-visible TMDb key written into the release payload at deploy time.

It will also document manual workflow execution, expected public URL, dry-run usage, rotation guidance, and the fact that merging or pushing to `main` initiates production deployment.

The first live workflow run is intentionally deferred until both repository secrets exist and the implementation changes have been committed and pushed to GitHub.
