# Task 4 report

## Status

Implemented the manual cinematic home carousel, discovery order, inline genre links, preview-enabled rails, and navigation coverage.

## Verification

`pnpm verify` passed: formatting, lint, 113 unit tests, HTML validation, publication validation, and 14 browser tests.

## Self-review

Reviewed the scoped four-file diff and ran `git diff --check`; no whitespace errors or unrelated tracked files are present.

## Concern

The existing repository newline configuration reports informational LF-to-CRLF conversion notices for the two edited source files; it does not affect verification.

## TDD evidence

### RED

Focused command run before the home implementation:

```powershell
$env:Path = 'C:\Users\Fredy\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin;' + $env:Path; .\node_modules\.bin\vitest.cmd run tests/unit/home-page.test.js
```

The first test draft used an unavailable Chai DOM matcher (`toHaveAttribute`), so it failed as a test-configuration error and was corrected before implementation. The subsequent focused RED run failed for the expected missing behavior:

- The hierarchy test received `undefined` instead of `carousel` because the existing home page had no `.featured-carousel` or carousel role description.
- The interaction test could not click `[data-carousel-next]` because the existing hero used poster-thumbnail controls rather than manual previous/next carousel controls.

This matched the task brief: the previous implementation had the legacy banner/thumbnail hero and three rails in a different order.

### GREEN

Focused command run after implementation:

```powershell
$env:Path = 'C:\Users\Fredy\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin;' + $env:Path; .\node_modules\.bin\vitest.cmd run tests/unit/home-page.test.js
```

Result: `tests/unit/home-page.test.js` passed, with 3 of 3 tests passing.

## Files changed

- `js/pages/home.js`
- `css/pages.css`
- `tests/unit/home-page.test.js`
- `tests/e2e/navigation.spec.js`

## Implementation breakdown

- Added a manual `connectCarousel` state function that keeps slide visibility, `aria-hidden`, active dots, the `current / total` count, and previous/next/dot controls synchronized without autoplay.
- Reordered home endpoints and rails to Trending now, Popular movies, Upcoming movies, and Top rated movies; the popular endpoint remains the hero source.
- Added inline `genre-links` immediately after Trending, using canonical `genreUrl` links.
- Passed `runtime.loadMoviePreview` to every discovery card through the shared card helper.
- Replaced the legacy banner styling with the approved full-bleed cinematic carousel composition, controls, clamped overview, and responsive genre-link treatment.

## Fix round 2026-08-29

### Status

Closed both open review findings for Task 4: the home hero now shows a visible runtime fallback when collection payloads omit runtime, and the carousel dots now keep a compact visual dot inside a 44px focusable hit target.

### Verification

- Focused RED: `vitest run tests/unit/home-page.test.js tests/unit/redesign-contract.test.js` failed on the expected missing runtime text and missing dot target-size/focus contract.
- Focused GREEN: the same Vitest command passed with 6 of 6 tests passing.
- Focused Task 4 browser coverage: `playwright test tests/e2e/navigation.spec.js` passed with 8 of 8 tests passing after the desktop hero content and controls were shifted clear of the sticky sidebar.
- Full verification: `pnpm verify` passed with Prettier, ESLint, 18 unit test files / 114 tests, HTML validation, publication validation, and 14 Playwright tests passing.

### Self-review

Checked `git status --short` and `git diff --check` after the fix round. The diff stayed scoped to `js/pages/home.js`, `css/pages.css`, `tests/unit/home-page.test.js`, and `tests/unit/redesign-contract.test.js`. `git diff --check` reported only the repository's existing LF-to-CRLF informational warnings.

### Concern

The full verification and Playwright runs emit existing Node warnings about `NO_COLOR` being ignored when `FORCE_COLOR` is set. They did not affect pass/fail status.

### Implementation details

- Added a local `formatRuntime()` helper in `home.js` and rendered the hero metadata with `Runtime unavailable` when summary payloads lack runtime.
- Reworked `.featured-dot` so the button itself is `4.4rem` square while a `::before` pseudo-element keeps the visible dot at `0.9rem`.
- Added a `:focus-visible` outline contract for the dots and kept the selected state on the inner pseudo-element.
- Adjusted desktop hero layout so the control bar and `More info` action no longer sit under the sticky sidebar during end-to-end interaction.
