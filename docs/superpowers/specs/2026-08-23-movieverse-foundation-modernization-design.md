# MovieVerse Foundation Modernization Design

**Date:** 2026-08-23

**Status:** Approved

## Purpose

Modernize MovieVerse before automating its Neocities deployment. The work improves API reliability, DOM safety, shareable navigation, incomplete-data handling, reuse, English-language consistency, accessibility, publication metadata, and development quality while preserving the project as a static HTML, CSS, and Vanilla JavaScript site.

Automated Neocities deployment is explicitly outside this scope.

## Constraints

- The published site must remain static HTML, CSS, and Vanilla JavaScript.
- The published site must have no framework or runtime package dependency.
- Node.js may be used only for local development, validation, and tests.
- The site may target current modern browsers and use native Web Components and ES modules.
- The initial interface language is English.
- The canonical product name is `MovieVerse`.
- TMDb remains the content provider.
- Neocities remains the hosting platform.
- No public Neocities origin will be invented. One configuration value will hold the public site origin when the owner supplies it.

## Architecture

Each HTML file remains a direct, independently addressable entry point. Shared page chrome is implemented with native Web Components, while page-specific ES modules render each view. Focused modules provide TMDb access, URL-state parsing, data normalization, safe DOM construction, reusable movie presentation, and shared UI states.

The target dependency direction is:

```text
HTML entry point
  -> shared Web Components
  -> page controller
       -> URL state
       -> TMDb client
       -> data normalizers
       -> safe DOM and reusable view components
```

No client-side router or build-generated HTML is introduced.

## Shared Page Components

Native custom elements will own repeated page structure:

- Header, logo, theme control, search control, and skip link.
- Genre and language sidebar.
- Mobile navigation.
- Shared loading, empty, and error states where reuse is beneficial.

Each HTML entry point retains its page metadata, stylesheet links, script entry point, and main content landmark. Shared components must progressively create their markup without requiring a compilation step. Page-specific controllers remain responsible only for their view data and behavior.

Inline event attributes are removed. Components and controllers attach behavior with `addEventListener`.

## URL-Based Navigation State

URLs become the source of truth for shareable page state:

```text
detail.html?id=335977
actor-detail.html?id=3
movie-list.html?query=indiana
movie-list.html?genre=28&name=Action
movie-list.html?language=es&name=Spanish
movie-list.html?view=favorites
```

The URL-state module must:

- Parse values through `URL` and `URLSearchParams`.
- Validate numeric TMDb identifiers as positive integers.
- Validate language codes and reject unsupported or malformed values.
- Trim and validate search terms.
- Produce URLs without string interpolation of unencoded user data.
- Report missing or invalid required state as a renderable user-facing error.

`localStorage` remains the source of truth only for theme preference and favorite movie identifiers.

During migration, legacy keys for selected movies, actors, keywords, genres, and languages may be read once when the equivalent URL parameter is absent. The page then replaces its URL with the canonical query-string form. New navigation must never write these legacy keys.

## TMDb Client and Error Model

The TMDb client exposes Promise-based operations consumed with `await`. Endpoint construction is centralized and uses `URL` and `URLSearchParams`.

Every request must:

- Apply a finite timeout through `AbortController`.
- Check `response.ok` before reading successful data.
- Safely handle non-JSON or malformed responses.
- Distinguish configuration, network, timeout, HTTP, and invalid-response failures.
- Preserve an HTTP status when one exists without exposing secrets or raw server payloads to the UI.
- Avoid automatic retries for definitive failures such as `401`, `403`, and `404`.

Page controllers translate client failures into an explicit state:

```text
loading -> content
        -> empty
        -> error with Retry action
```

Retry repeats the failed page operation without requiring a full reload. Loading and error messages are announced through an accessible live region.

The browser-visible TMDb credential is not treated as a secret boundary. It must not be duplicated in documentation, committed fixtures, logs, errors, or generated publication files. The existing ignored credential notes should be rotated if they have ever been shared.

## Data Normalization and Missing Values

Raw TMDb objects are normalized before rendering. Normalizers return predictable view models and handle nullable or malformed fields.

Required fallback behavior includes:

- Missing poster, backdrop, or profile paths use a local placeholder presentation.
- Missing titles and names use concise English fallback copy.
- Missing or invalid release dates render `Release date unavailable` and never call string methods on null values.
- Missing ratings render `Not rated`; numeric ratings are safely bounded and formatted.
- Missing biographies and overviews render an explicit unavailable message.
- Missing cast, credits, videos, keywords, social accounts, and homepages omit the corresponding control or show an appropriate empty state.
- Invalid external links are discarded.
- Collections that are absent or not arrays normalize to empty arrays.

Normalizers must be pure functions so they can be tested without a browser or network.

## Safe DOM Rendering

Dynamic values from users, URLs, TMDb, and storage are untrusted text.

- Render untrusted text with `textContent`.
- Create nodes and attributes with DOM APIs.
- Do not interpolate untrusted values into `innerHTML`.
- Build internal URLs with the URL-state helpers.
- Permit external navigation only to valid `https:` URLs.
- Add `rel="noopener noreferrer"` to links that open a new browsing context.
- Validate image paths before combining them with the TMDb image origin.
- Attach events with `addEventListener`, never inline `onclick` attributes.

Static component templates may use `innerHTML` only when the string contains no dynamic values.

A Content Security Policy will be added after inventorying required origins. It must allow only the minimum resources needed for the site, TMDb images/API access, fonts, and the selected icon delivery method. Where a third-party script prevents a strong policy, replace or self-host that asset rather than weaken the policy broadly.

## Identity and Language

- All visible application copy is initially English.
- `MovieVerse` is used consistently in document titles, metadata, headings, and footer copy.
- Existing `CineVerse` references are removed.
- Repeated copy is centralized when it prevents drift between pages.
- Copyright uses the current year at runtime and retains the appropriate ownership text.
- Grammar and capitalization are consistent across empty, loading, error, favorite, and navigation states.

## Accessibility

The pages must meet practical WCAG 2.2 AA expectations for the affected flows.

- Every document uses `lang="en"` and has a unique descriptive title.
- A skip link targets the main content.
- Main content, navigation, header, headings, lists, and tables use valid semantic structure.
- Menu and search controls expose accessible names, `aria-expanded`, and `aria-controls` where applicable.
- Opening an overlay moves focus to its first meaningful control; closing it restores focus to the trigger.
- `Escape` closes menus and search overlays.
- Loading, empty, search-result, and error updates use suitable live-region behavior without excessive announcements.
- All actions are reachable and operable with a keyboard.
- Movie cards avoid inaccessible overlapping interactive elements and provide a clear focus order.
- Theme state is correct on first render and reflected by the toggle's accessible state.
- Images have meaningful alternative text or are marked decorative.
- Color is not the sole carrier of state and both themes maintain adequate contrast.
- Animation respects `prefers-reduced-motion`.
- Actor credit tables retain understandable headers and associations at all breakpoints.

## Publication Metadata

Each page includes static fallback metadata appropriate to its purpose:

- Descriptive `<title>` and meta description.
- Open Graph title, description, type, image, and URL.
- Twitter card metadata.
- Theme color and consistent favicon declarations.
- Canonical URL generated from a single configured public origin.
- TMDb attribution that satisfies the applicable platform requirements.

Movie and actor detail controllers update document title, description, canonical URL, and social metadata after successful data loading. Static fallback values remain valid before JavaScript runs or when loading fails.

The publication package also includes:

- `robots.txt`.
- `sitemap.xml` for the four stable entry pages.
- `404.html` with English navigation back to the home page.
- A basic web app manifest containing identity, icons, colors, and start URL without claiming offline functionality.

If the public Neocities origin is not configured, canonical and sitemap generation must fail validation rather than publish a fabricated domain. Local development may use an explicit development origin that is never written into publication artifacts.

## Development Quality

Node.js tooling is development-only. The target toolset is:

- Vitest and jsdom for modules, data normalization, URL state, DOM safety, and Web Components.
- ESLint for JavaScript correctness and unsafe patterns.
- Prettier for consistent HTML, CSS, JavaScript, JSON, and Markdown formatting.
- An HTML validator for all five HTML documents, including `404.html`.
- Playwright for critical browser journeys.
- A local static server for manual development and browser tests.

Tests must use controlled TMDb responses and must not require a real API credential or consume the live API.

The quality commands must separately support formatting checks, linting, unit tests, HTML validation, browser tests, and one aggregate verification command. The eventual Neocities workflow will consume that aggregate command but is not part of this implementation.

## Critical Test Journeys

Automated coverage must demonstrate:

1. The home page reaches content or a recoverable error state.
2. Search creates a shareable encoded URL.
3. Selecting a result opens `detail.html?id=<movie-id>`.
4. A movie with nullable fields renders without an uncaught exception.
5. An actor link opens `actor-detail.html?id=<person-id>`.
6. Genre and language filters survive reload because they are encoded in the URL.
7. Favorites persist in `localStorage` and render through `?view=favorites`.
8. Menu, search, and theme controls work by keyboard and expose correct state.
9. Malicious-looking search and API text renders as inert text.
10. All entry pages load without console errors or broken internal links.

## Delivery Sequence

Implementation proceeds in independently verifiable stages:

1. Development tooling and baseline quality commands.
2. URL-state helpers and legacy-state migration.
3. TMDb client, error types, and data normalizers.
4. Safe reusable DOM primitives and movie components.
5. Shared Web Components for repeated page structure.
6. Home, list, movie-detail, and actor-detail controller migrations.
7. Accessibility behavior and visual-state refinements.
8. Identity cleanup, publication metadata, and publication files.
9. Full unit, validation, and browser verification.

Each behavior-changing stage follows test-driven development: add a focused failing test, observe the expected failure, implement the smallest passing change, then refactor with the suite green.

## Acceptance Criteria

The modernization is complete when:

- All navigation described in this document works through query parameters and remains shareable after reload.
- Legacy navigation state redirects to canonical URLs when applicable, while new navigation does not write legacy keys.
- No dynamic untrusted value is interpolated into `innerHTML` or inline event code.
- All API-backed views expose loading, empty, recoverable error, and successful content states as applicable.
- Nullable TMDb fields do not cause uncaught exceptions.
- Shared page chrome exists in reusable native components rather than copied page markup.
- User-facing copy and metadata consistently use English and `MovieVerse`.
- The specified keyboard, focus, live-region, reduced-motion, and semantic behaviors work.
- Metadata and publication files validate once the real public origin is configured.
- Formatting, linting, unit tests, HTML validation, and browser tests pass through the aggregate verification command.
- The production files still run as a static site on Neocities without a framework or runtime dependency.
- No automated Neocities deployment is added in this scope.
