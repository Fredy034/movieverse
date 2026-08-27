# MovieVerse Minimal Cinematic Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild every MovieVerse surface around the approved minimal cinematic design while preserving its current static-site routes, TMDb workflows, local favorites, theme persistence, and accessibility guarantees.

**Architecture:** Keep the existing page-controller and Web Component architecture, but extract the shared redesign into focused CSS modules and small DOM factories for filters, movie previews, and cast previews. Page controllers continue to own data loading and URL state; reusable components receive normalized data and callbacks, and lazy preview requests are cached per page so richer pointer/focus previews do not duplicate TMDb calls.

**Tech Stack:** Static HTML, CSS custom properties, ES modules, Web Components, TMDb API, localStorage, Vitest/jsdom, Playwright, ESLint, Prettier, html-validate.

**Spec:** `docs/superpowers/specs/2026-08-25-movieverse-minimal-redesign-design.md`

## Global Constraints

- Keep the application static HTML, CSS, and JavaScript; do not add a production framework.
- TMDb remains the sole remote content source; do not add authentication, server state, analytics, subscriptions, profiles, or third-party data APIs.
- Preserve `index.html`, `movie-list.html`, `detail.html`, `actor-detail.html`, `404.html`, their canonical query parameters, CSP rules, metadata, publication validation, and Neocities behavior.
- Favorites and theme remain localStorage-backed; system preference is used only before the visitor has made a theme choice.
- Use `#08090B` for the dark page background, approximately `#151518` for the secondary surface, and `#E50932` for the MovieVerse crimson accent.
- Body copy is 14–16px with 1.45–1.65 line height; supporting labels are at least 12px; biography and synopsis measures stay near 65 characters.
- Default radii are 6–10px; motion lasts 180–260ms with ease-out and becomes non-transforming under `prefers-reduced-motion`.
- Desktop is 1280px and wider, tablet is 768–1279px, and mobile is below 768px.
- Meet WCAG 2.2 AA, preserve the skip link and one main landmark, provide visible focus, keyboard equivalents for hover behavior, 44px mobile targets, restrained live announcements, and no document-level overflow at 390px, 768px, 1280px, or 1440px.
- Generated mockup text is not production content; all rendered titles and metadata come from normalized TMDb responses.

---

### Task 1: Establish the redesign stylesheet architecture and visual tokens

**Files:**
- Create: `css/tokens.css`
- Create: `css/shell.css`
- Create: `css/components.css`
- Create: `css/pages.css`
- Create: `css/states.css`
- Modify: `css/style.css:1-1794`
- Create: `tests/unit/redesign-contract.test.js`

**Interfaces:**
- Consumes: Existing semantic class names and `html[data-theme="light|dark"]` from `js/theme.js`.
- Produces: CSS variables `--mv-bg`, `--mv-surface`, `--mv-text`, `--mv-muted`, `--mv-accent`, `--mv-focus`, `--mv-header-height`, `--mv-mobile-nav-height`, `--mv-content-max`, and the five imported stylesheet boundaries used by every later task.

- [ ] **Step 1: Write the failing stylesheet contract test**

```js
// tests/unit/redesign-contract.test.js
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

describe('redesign stylesheet contract', () => {
  it('loads focused layers and exposes the approved theme tokens', async () => {
    const entry = await readFile('css/style.css', 'utf8');
    const tokens = await readFile('css/tokens.css', 'utf8');
    for (const layer of ['tokens', 'shell', 'components', 'pages', 'states']) {
      expect(entry).toContain(`@import url('./${layer}.css');`);
    }
    expect(tokens).toContain('--mv-bg: #08090b');
    expect(tokens).toContain('--mv-surface: #151518');
    expect(tokens).toContain('--mv-accent: #e50932');
    expect(tokens).toContain('[data-theme="light"]');
  });
});
```

- [ ] **Step 2: Run the contract test and verify it fails because the layers do not exist**

Run: `pnpm vitest run tests/unit/redesign-contract.test.js`

Expected: FAIL with `ENOENT` for `css/tokens.css`.

- [ ] **Step 3: Add the import entry point and exact theme primitives**

```css
/* First lines of css/style.css */
@import url('./tokens.css');
@import url('./shell.css');
@import url('./components.css');
@import url('./pages.css');
@import url('./states.css');
```

```css
/* css/tokens.css */
:root {
  color-scheme: dark;
  --mv-bg: #08090b;
  --mv-surface: #151518;
  --mv-surface-raised: #202024;
  --mv-text: #f4f1ed;
  --mv-muted: #aaa9b0;
  --mv-accent: #e50932;
  --mv-focus: #ff6b87;
  --mv-line: rgb(255 255 255 / 12%);
  --mv-header-height: 7.2rem;
  --mv-mobile-nav-height: 7.2rem;
  --mv-content-max: 144rem;
  --mv-radius-sm: 0.6rem;
  --mv-radius-md: 1rem;
  --mv-motion: 220ms ease-out;
}

[data-theme='light'] {
  color-scheme: light;
  --mv-bg: #f7f4ef;
  --mv-surface: #eee9e2;
  --mv-surface-raised: #fffdfa;
  --mv-text: #17171a;
  --mv-muted: #5e5d64;
  --mv-line: rgb(20 20 24 / 14%);
}
```

Move shell, reusable component, page, and state selectors from `style.css` into their named files without changing selector meaning in this task. Leave reset and legacy compatibility declarations in `style.css`; later tasks replace their visual rules incrementally.

- [ ] **Step 4: Run the contract and static checks**

Run: `pnpm vitest run tests/unit/redesign-contract.test.js && pnpm lint && pnpm format:check`

Expected: PASS for all three commands.

- [ ] **Step 5: Commit the stylesheet boundary**

```bash
git add css/style.css css/tokens.css css/shell.css css/components.css css/pages.css css/states.css tests/unit/redesign-contract.test.js
git commit -m "refactor: establish redesign style layers"
```

### Task 2: Rebuild the responsive application shell, navigation, search, and filter sheet

**Files:**
- Modify: `js/components/app-header.js`
- Modify: `js/components/app-shell.js`
- Modify: `js/components/app-sidebar.js`
- Modify: `js/components/mobile-nav.js`
- Modify: `css/shell.css`
- Modify: `tests/unit/app-shell.test.js`
- Create: `tests/unit/app-header.test.js`
- Modify: `tests/e2e/accessibility.spec.js`

**Interfaces:**
- Consumes: `initializeTheme(): 'light'|'dark'`, `toggleTheme(): 'light'|'dark'`, `genreUrl(id, name)`, `languageUrl(code, name)`, and the existing `movieverse:search`/`movieverse:menu-toggle` events.
- Produces: `AppHeader.openSearch()`, `AppHeader.closeSearch()`, `AppHeader.updateTheme(theme)`, `AppShell.setMenu(expanded)`, four labeled desktop/mobile routes, and a modal mobile filter sheet with focus restoration.

- [ ] **Step 1: Add failing component tests for approved shell semantics**

```js
// tests/unit/app-header.test.js
import { beforeEach, describe, expect, it } from 'vitest';
import '../../js/components/register.js';

describe('app header', () => {
  beforeEach(() => localStorage.clear());

  it('renders four routes, centered search, and an action-named persistent theme toggle', () => {
    const header = document.createElement('app-header');
    document.body.append(header);
    expect([...header.querySelectorAll('[data-desktop-nav] a')].map((link) => link.textContent.trim())).toEqual([
      'Home', 'Movies', 'Genres', 'Saved',
    ]);
    expect(header.querySelector('input').placeholder).toBe('Search movies, actors, genres…');
    expect(header.querySelector('[data-theme-button]').getAttribute('aria-label')).toMatch(/^Switch to (light|dark) theme$/);
  });

  it('expands mobile search below the top row and restores focus on Escape', () => {
    const header = document.createElement('app-header');
    document.body.append(header);
    const trigger = header.querySelector('[data-search-open]');
    trigger.click();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(header.querySelector('[data-search-box]')).toHaveAttribute('data-open', 'true');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(trigger).toHaveFocus();
  });
});
```

Extend `tests/unit/app-shell.test.js` to assert `role="dialog"`, `aria-modal="true"`, a visible close button, focus cycling from the last focusable control to the first, Escape close, and focus restoration to `[data-menu-button]`. Extend the Playwright accessibility test to assert the mobile bottom nav labels are exactly Home, Movies, Genres, and Saved.

- [ ] **Step 2: Run the shell tests and verify the new expectations fail**

Run: `pnpm vitest run tests/unit/app-header.test.js tests/unit/app-shell.test.js`

Expected: FAIL because the desktop route list, `data-open`, four mobile items, and dialog semantics are absent.

- [ ] **Step 3: Implement the approved header and navigation structure**

Use this exact route model in both header and mobile navigation:

```js
const ROUTES = [
  { label: 'Home', href: './index.html', icon: 'home' },
  { label: 'Movies', href: './movie-list.html?genre=28&name=Action', icon: 'movie' },
  { label: 'Genres', href: '#movie-filters', icon: 'category', opensFilters: true },
  { label: 'Saved', href: './movie-list.html?view=favorites', icon: 'bookmark' },
];
```

Render the header in this order: wordmark, desktop routes, centered search form, theme toggle, mobile search trigger, mobile filter trigger. Set the search placeholder to `Search movies, actors, genres…`; use `data-open="true|false"`, and change the trigger label between `Open search` and `Close search`. Set the theme label to `Switch to light theme` while dark and `Switch to dark theme` while light.

- [ ] **Step 4: Add focus containment to the mobile filter sheet**

```js
// app-shell.js helper and keydown branch
function focusableWithin(node) {
  return [...node.querySelectorAll('a[href], button:not([disabled]), select:not([disabled]), input:not([disabled])')];
}

if (event.key === 'Tab' && this.openMenu) {
  const items = focusableWithin(this.querySelector('[data-sidebar]'));
  const first = items[0];
  const last = items.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}
```

On widths below 768px, render the sidebar as `role="dialog" aria-modal="true" aria-labelledby="filter-sheet-title"`; include `Apply filters`, `Clear filters`, and `Close filters` controls. On larger widths keep it as labeled navigation. The shell must restore focus to the menu trigger after close.

- [ ] **Step 5: Style the fixed shell and active routes**

```css
.header { position: sticky; inset-block-start: 0; z-index: 50; min-height: var(--mv-header-height); background: rgb(8 9 11 / 92%); backdrop-filter: blur(18px); }
.desktop-nav { display: flex; align-items: stretch; }
.desktop-nav a[aria-current='page'] { box-shadow: inset 0 -0.2rem var(--mv-accent); }
.site-search { inline-size: min(42rem, 36vw); margin-inline: auto; }
.mobile-nav { position: fixed; inset: auto 0 0; z-index: 60; min-height: var(--mv-mobile-nav-height); }
.mobile-nav a { min-block-size: 4.4rem; }
@media (min-width: 768px) { .mobile-nav, [data-search-open], [data-menu-button] { display: none; } }
@media (max-width: 767px) { .desktop-nav { display: none; } .search-box[data-open='true'] { display: block; grid-column: 1 / -1; } }
```

- [ ] **Step 6: Run component and accessibility tests**

Run: `pnpm vitest run tests/unit/app-header.test.js tests/unit/app-shell.test.js && pnpm playwright test tests/e2e/accessibility.spec.js`

Expected: PASS on desktop Chromium and mobile Chromium.

- [ ] **Step 7: Commit the shell redesign**

```bash
git add js/components/app-header.js js/components/app-shell.js js/components/app-sidebar.js js/components/mobile-nav.js css/shell.css tests/unit/app-header.test.js tests/unit/app-shell.test.js tests/e2e/accessibility.spec.js
git commit -m "feat: rebuild responsive application shell"
```

### Task 3: Add an accessible, lazy-loaded movie preview primitive

**Files:**
- Create: `js/components/movie-preview.js`
- Modify: `js/components/movie-card.js`
- Modify: `js/pages/page-runtime.js`
- Modify: `css/components.css`
- Create: `tests/unit/movie-preview.test.js`
- Modify: `tests/unit/movie-card.test.js`

**Interfaces:**
- Consumes: `normalizeMovie(raw)`, `movieUrl(id)`, `isFavorite(storage, id)`, `toggleFavorite(storage, id)`, and `runtime.client.getMovie(id)`.
- Produces: `createMoviePreview(movie, { favorite, onToggleFavorite, onClose }): HTMLElement`, `createPreviewLoader(client): (id: number) => Promise<NormalizedMovie>`, and `createMovieCard(movie, { favorite, onToggleFavorite, loadPreview, variant }): HTMLElement` where `variant` is `'poster'` or `'landscape'`.

- [ ] **Step 1: Write failing preview behavior tests**

```js
// tests/unit/movie-preview.test.js
import { describe, expect, it, vi } from 'vitest';
import { createPreviewLoader } from '../../js/components/movie-preview.js';
import { createMovieCard } from '../../js/components/movie-card.js';

describe('movie preview', () => {
  it('loads once after keyboard focus, remains open inside the preview, and closes to its origin on Escape', async () => {
    vi.useFakeTimers();
    const loadPreview = vi.fn(async () => ({
      id: 1, title: 'Beyond Horizon', overview: 'A voyage beyond known space.', releaseYear: '2026',
      runtime: 121, ratingLabel: '8.4', genres: [{ id: 878, name: 'Science Fiction' }], backdropUrl: '/backdrop.jpg',
    }));
    const card = createMovieCard({ id: 1, title: 'Beyond Horizon', releaseYear: '2026', ratingLabel: '8.4' }, { loadPreview });
    document.body.append(card);
    card.querySelector('.movie-card__link').focus();
    await vi.runAllTimersAsync();
    expect(loadPreview).toHaveBeenCalledTimes(1);
    expect(card.querySelector('[data-movie-preview]')).not.toBeNull();
    card.querySelector('[data-movie-preview] a').focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(card.querySelector('[data-movie-preview]')).toBeNull();
    expect(card.querySelector('.movie-card__link')).toHaveFocus();
  });

  it('caches normalized details by movie id', async () => {
    const client = { getMovie: vi.fn(async () => ({ id: 7, title: 'Movie' })) };
    const load = createPreviewLoader(client);
    await load(7);
    await load(7);
    expect(client.getMovie).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run the preview tests and verify module resolution fails**

Run: `pnpm vitest run tests/unit/movie-preview.test.js tests/unit/movie-card.test.js`

Expected: FAIL because `js/components/movie-preview.js` and the `loadPreview` option do not exist.

- [ ] **Step 3: Implement the cache and semantic preview**

```js
// movie-preview.js
import { element, setImageSource } from '../dom.js';
import { normalizeMovie } from '../normalizers.js';
import { movieUrl } from '../url-state.js';

export function createPreviewLoader(client) {
  const cache = new Map();
  return (id) => {
    if (!cache.has(id)) cache.set(id, client.getMovie(id).then(normalizeMovie));
    return cache.get(id);
  };
}

export function createMoviePreview(movie, { favorite, onToggleFavorite, onClose }) {
  const preview = element('aside', {
    className: 'movie-preview',
    attrs: { 'data-movie-preview': '', 'aria-label': `${movie.title} preview` },
  });
  const image = element('img', { attrs: { alt: '', loading: 'lazy' } });
  setImageSource(image, movie.backdropUrl, movie.posterUrl);
  const save = element('button', {
    text: favorite ? 'Saved' : 'Save',
    attrs: { type: 'button', 'aria-pressed': String(favorite), 'aria-label': `${favorite ? 'Remove' : 'Add'} ${movie.title} ${favorite ? 'from' : 'to'} favorites` },
  });
  save.addEventListener('click', () => onToggleFavorite(movie.id));
  preview.append(image, element('h4', { text: movie.title }), element('p', { text: movie.overview }),
    element('a', { text: 'Details', attrs: { href: movieUrl(movie.id) } }), save);
  preview.addEventListener('keydown', (event) => { if (event.key === 'Escape') onClose(); });
  return preview;
}
```

In `createMovieCard`, start a 220ms timer on `pointerenter` only when `matchMedia('(hover: hover) and (pointer: fine)').matches`, open immediately on focus, cancel intent on early pointer leave, keep the preview while `:focus-within`, and remove it on Escape while returning focus to `.movie-card__link`. Apply `data-variant="poster|landscape"` to the article.

- [ ] **Step 4: Expose one cached loader per page runtime**

```js
// page-runtime.js, inside createPageRuntime after construction
runtime.loadMoviePreview ??= createPreviewLoader(runtime.client);
```

Pass `loadPreview: runtime.loadMoviePreview` from `renderMovieGrid` and every page-specific `createMovieCard` call.

- [ ] **Step 5: Style the anchored overlay without rail reflow**

```css
.movie-card { position: relative; }
.movie-preview { position: absolute; z-index: 30; inset: 50% auto auto 50%; inline-size: min(42rem, 88vw); background: var(--mv-surface-raised); border-radius: var(--mv-radius-md); box-shadow: 0 2.4rem 6rem rgb(0 0 0 / 55%); transform: translate(-50%, -50%); }
.movie-card[data-edge='start'] .movie-preview { inset-inline-start: 0; transform: translateY(-50%); }
.movie-card[data-edge='end'] .movie-preview { inset-inline: auto 0; transform: translateY(-50%); }
@media (hover: none), (pointer: coarse) { .movie-preview { display: none; } }
@media (prefers-reduced-motion: reduce) { .movie-preview { transition: opacity var(--mv-motion); transform: none; } }
```

Measure the card with `getBoundingClientRect()` when opening and set `data-edge="start|end|center"` so the preview remains inside the viewport.

- [ ] **Step 6: Run preview and card tests**

Run: `pnpm vitest run tests/unit/movie-preview.test.js tests/unit/movie-card.test.js`

Expected: PASS, including one fetch per movie id and Escape focus restoration.

- [ ] **Step 7: Commit the reusable preview**

```bash
git add js/components/movie-preview.js js/components/movie-card.js js/pages/page-runtime.js css/components.css tests/unit/movie-preview.test.js tests/unit/movie-card.test.js
git commit -m "feat: add accessible movie previews"
```

### Task 4: Recompose the home hero, controls, genre links, and discovery rails

**Files:**
- Modify: `js/pages/home.js`
- Modify: `css/pages.css`
- Modify: `tests/unit/home-page.test.js`
- Modify: `tests/e2e/navigation.spec.js`

**Interfaces:**
- Consumes: `runtime.loadMoviePreview`, normalized genre data, `createMovieCard`, `movieUrl`, favorites storage.
- Produces: manual carousel state `setActive(index)`, previous/next buttons, progress dots, `current / total`, first rail `Trending now`, inline desktop genre links, and all existing discovery collections.

- [ ] **Step 1: Replace the home unit expectations with the approved hierarchy**

```js
it('renders the approved manual hero and discovery order', async () => {
  const heroMovies = [
    { ...movie, id: 1, title: 'First' },
    { ...movie, id: 2, title: 'Second' },
    { ...movie, id: 3, title: 'Third' },
  ];
  const page = runtime({
    getPopularMovies: async () => ({ results: heroMovies }),
    getHomeCollection: async () => ({ results: [movie] }),
  });
  page.loadGenres.mockResolvedValue({ genres: [{ id: 28, name: 'Action' }] });
  await renderHome(page);
  expect(page.content.querySelector('.featured-carousel')).toHaveAttribute('aria-roledescription', 'carousel');
  expect(page.content.querySelectorAll('[data-carousel-dot]')).toHaveLength(3);
  expect(page.content.querySelector('[data-carousel-count]').textContent).toBe('1 / 3');
  expect([...page.content.querySelectorAll('.movie-list h2')].map((node) => node.textContent)).toEqual([
    'Trending now', 'Popular movies', 'Upcoming movies', 'Top rated movies',
  ]);
  expect(page.content.querySelector('.genre-links a').textContent).toBe('Action');
});
```

Add a second test that clicks next, previous, and the third dot and checks slide visibility, `aria-pressed`, count, and Save state update together.

- [ ] **Step 2: Run the home tests and verify the hierarchy assertions fail**

Run: `pnpm vitest run tests/unit/home-page.test.js`

Expected: FAIL because the current hero uses poster thumbnails and only three rails in a different order.

- [ ] **Step 3: Implement a manual carousel state function**

```js
function connectCarousel({ slides, dots, count, previous, next }) {
  let active = 0;
  const setActive = (index) => {
    active = (index + slides.length) % slides.length;
    slides.forEach((slide, itemIndex) => {
      slide.hidden = itemIndex !== active;
      slide.setAttribute('aria-hidden', String(itemIndex !== active));
    });
    dots.forEach((dot, itemIndex) => dot.setAttribute('aria-pressed', String(itemIndex === active)));
    count.textContent = `${active + 1} / ${slides.length}`;
  };
  previous.addEventListener('click', () => setActive(active - 1));
  next.addEventListener('click', () => setActive(active + 1));
  dots.forEach((dot, index) => dot.addEventListener('click', () => setActive(index)));
  setActive(0);
  return setActive;
}
```

Use `aria-label="Featured movies" aria-roledescription="carousel"`. Each slide contains eyebrow, title, year, rating, genres, clamped overview, `More info`, and Save/Saved. Do not create an interval or autoplay.

- [ ] **Step 4: Render the approved rail and genre sequence**

Use this endpoint order:

```js
const COLLECTIONS = [
  ['/trending/movie/week', 'Trending now'],
  ['/movie/popular', 'Popular movies'],
  ['/movie/upcoming', 'Upcoming movies'],
  ['/movie/top_rated', 'Top rated movies'],
];
```

Keep `getPopularMovies()` for the hero. Render `.genre-links` immediately after Trending, with each link from `genreUrl(genre.id, genre.name)`. Pass `runtime.loadMoviePreview` into every card.

- [ ] **Step 5: Apply the approved cinematic composition**

```css
.featured-carousel { position: relative; min-block-size: clamp(54rem, 72vh, 82rem); margin-inline: calc(50% - 50vw); }
.featured-slide::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, var(--mv-bg) 0%, rgb(8 9 11 / 72%) 38%, transparent 72%), linear-gradient(0deg, var(--mv-bg), transparent 45%); }
.featured-content { position: relative; z-index: 1; max-inline-size: 62rem; padding: clamp(8rem, 12vw, 18rem) max(2rem, calc((100vw - var(--mv-content-max)) / 2)); }
.featured-controls { position: absolute; z-index: 2; inset: auto max(2rem, calc((100vw - var(--mv-content-max)) / 2)) 3.2rem; display: flex; align-items: center; gap: 1rem; }
.genre-links { display: flex; gap: 1.8rem; overflow-x: auto; border-block: 1px solid var(--mv-line); padding-block: 1.6rem; }
```

- [ ] **Step 6: Run home unit and navigation tests**

Run: `pnpm vitest run tests/unit/home-page.test.js && pnpm playwright test tests/e2e/navigation.spec.js`

Expected: PASS with canonical detail and saved URLs unchanged.

- [ ] **Step 7: Commit the home redesign**

```bash
git add js/pages/home.js css/pages.css tests/unit/home-page.test.js tests/e2e/navigation.spec.js
git commit -m "feat: redesign cinematic home discovery"
```

### Task 5: Build the catalogue filter bar, editorial rows, pagination announcements, and system states

**Files:**
- Create: `js/components/filter-bar.js`
- Modify: `js/components/view-state.js`
- Modify: `js/pages/movie-list.js`
- Modify: `js/url-state.js`
- Modify: `js/api.js`
- Modify: `css/components.css`
- Modify: `css/pages.css`
- Modify: `css/states.css`
- Create: `tests/unit/filter-bar.test.js`
- Modify: `tests/unit/url-state.test.js`
- Modify: `tests/unit/movie-list-page.test.js`
- Modify: `tests/e2e/navigation.spec.js`
- Modify: `tests/e2e/accessibility.spec.js`

**Interfaces:**
- Consumes: canonical `readListState(url)`, `runtime.navigate(href)`, TMDb `searchMovies`/`discoverMovies`, favorites storage, `renderMovieGrid`.
- Produces: `readListState` optional fields `{ year: number|null, minRating: number|null, sort: string }`, `listUrl(state)`, `createFilterBar(state, { genres, onApply, onClear })`, `renderLoadingState()`, `renderConnectionError({ onRetry })`, `renderNoResults({ onClear })`, and `renderEmptyFavorites()`.

- [ ] **Step 1: Write failing URL, filter, list, and state tests**

```js
it('round-trips optional catalogue filters without losing the primary state', () => {
  const state = readListState(new URL('https://movieverse.test/movie-list.html?query=Alien&year=2026&rating=7&sort=rating.desc'));
  expect(state).toEqual({ kind: 'search', query: 'Alien', year: 2026, minRating: 7, sort: 'rating.desc' });
  expect(listUrl(state)).toBe('./movie-list.html?query=Alien&year=2026&rating=7&sort=rating.desc');
});
```

```js
it('announces appended results without replacing the list', async () => {
  const searchMovies = vi
    .fn()
    .mockResolvedValueOnce({ results: [{ ...movie, id: 1 }], total_pages: 2 })
    .mockResolvedValueOnce({ results: [{ ...movie, id: 2, title: 'Alien II' }], total_pages: 2 });
  const page = runtime('https://movieverse.test/movie-list.html?query=Alien', {
    getGenres: async () => ({ genres: [] }),
    searchMovies,
  });
  await renderMovieList(page);
  page.content.querySelector('[data-load-more]').click();
  await vi.waitFor(() => expect(page.content.querySelector('[data-results-announcement]').textContent).toBe('1 more movie loaded.'));
  expect(page.content.querySelectorAll('[data-result-row]')).toHaveLength(2);
});
```

Add exact-copy tests for the loading, connection error, no-results, and empty-saved states from the approved spec. Test `Try again`, `View saved movies`, `Clear filters`, `Browse popular movies`, and `Explore movies` href/callback behavior.

- [ ] **Step 2: Run the targeted tests and verify the new exports and copy fail**

Run: `pnpm vitest run tests/unit/url-state.test.js tests/unit/filter-bar.test.js tests/unit/movie-list-page.test.js`

Expected: FAIL because `listUrl`, `createFilterBar`, editorial rows, and approved state factories are absent.

- [ ] **Step 3: Extend URL state with validated optional filters**

```js
const SORT_VALUES = new Set(['popularity.desc', 'rating.desc', 'release.desc', 'title.asc']);

function optionalFilters(searchParams) {
  const year = Number(searchParams.get('year'));
  const minRating = Number(searchParams.get('rating'));
  const sort = searchParams.get('sort') ?? 'popularity.desc';
  return {
    year: Number.isInteger(year) && year >= 1874 && year <= 2100 ? year : null,
    minRating: Number.isFinite(minRating) && minRating >= 0 && minRating <= 10 ? minRating : null,
    sort: SORT_VALUES.has(sort) ? sort : 'popularity.desc',
  };
}
```

Merge those fields into every valid list state. `listUrl(state)` must serialize the primary state first, then only non-default optional filters. Search requests pass `year` to TMDb; discovery requests map year to `primary_release_year`, rating to `vote_average.gte`, and sort to TMDb-supported `sort_by`. For search results, apply rating and title/rating/release sorting locally after normalization because TMDb search does not expose `sort_by`.

- [ ] **Step 4: Implement the reusable horizontal filter bar**

```js
export function createFilterBar(state, { genres, onApply, onClear }) {
  const form = element('form', { className: 'filter-bar', attrs: { 'aria-label': 'Movie filters' } });
  const select = (name, label, options, value) => element('label', { className: 'filter-control' }, [
    element('span', { text: label }),
    element('select', { attrs: { name, 'aria-label': label } }, options.map(([optionValue, text]) =>
      element('option', { text, attrs: { value: optionValue, ...(String(optionValue) === String(value ?? '') ? { selected: '' } : {}) } }),
    )),
  ]);
  form.append(
    element('span', { className: 'filter-context', text: state.kind === 'favorites' ? 'Saved' : 'Movies' }),
    select('genre', 'Genre', [['', 'All genres'], ...genres.map((genre) => [genre.id, genre.name])], state.genre),
    select('language', 'Language', [['', 'All languages'], ['en', 'English'], ['es', 'Spanish'], ['fr', 'French']], state.language),
    element('label', { className: 'filter-control' }, [
      element('span', { text: 'Release year' }),
      element('input', { attrs: { name: 'year', type: 'number', min: '1874', max: '2100', value: state.year ?? '' } }),
    ]),
    select('rating', 'Rating', [['', 'Any rating'], ['5', '5+'], ['6', '6+'], ['7', '7+'], ['8', '8+']], state.minRating),
    select('sort', 'Sort', [['popularity.desc', 'Popularity'], ['rating.desc', 'Rating'], ['release.desc', 'Newest'], ['title.asc', 'Title']], state.sort),
    element('button', { text: 'Apply filters', attrs: { type: 'submit' } }),
    element('button', { text: 'Clear', attrs: { type: 'button', 'data-clear-filters': '' } }),
  );
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    onApply({ ...state, year: Number(data.get('year')) || null, minRating: Number(data.get('rating')) || null, sort: String(data.get('sort')) });
  });
  form.querySelector('[data-clear-filters]').addEventListener('click', () => onClear(state));
  return form;
}
```

The concrete controls are visible labels `Movies` or `Saved`, `Genre`, `Language`, `Release year`, `Rating`, `Sort`, and button `Clear`. On mobile, the shell presents the same controls inside the existing bottom sheet; do not create a second filter implementation.

- [ ] **Step 5: Implement the approved state factories and editorial result rows**

```js
export function renderConnectionError({ onRetry }) {
  return actionState({
    modifier: 'error', eyebrow: 'Connection problem', heading: 'We couldn’t load the movies',
    message: 'Check your connection and try again. Your saved movies are still available on this device.',
    primary: { label: 'Try again', onClick: onRetry },
    secondary: { label: 'View saved movies', href: favoritesUrl() },
  });
}
```

Implement the other factories with the exact approved copy. `renderLoadingState()` renders at least six skeleton rows and a `role="status" aria-live="polite"` message `Loading movies…`. Each catalogue movie uses `data-result-row`, a landscape thumbnail, title/year/runtime/rating/genres/overview, Save, and Details; use `runtime.loadMoviePreview` for keyboard/fine-pointer actions. The first result receives `data-featured="true"`.

- [ ] **Step 6: Preserve scroll and announce load-more results**

Before requesting the next page, store `const scrollY = window.scrollY`; append normalized rows; set the polite live region to `${count} more movie${count === 1 ? '' : 's'} loaded.`; restore with `window.scrollTo({ top: scrollY })`; remove the button on the final page. Catch load-more errors, re-enable the button, and announce `More movies could not be loaded. Try again.` without deleting existing results.

- [ ] **Step 7: Run catalogue unit and end-to-end tests**

Run: `pnpm vitest run tests/unit/url-state.test.js tests/unit/filter-bar.test.js tests/unit/movie-list-page.test.js && pnpm playwright test tests/e2e/navigation.spec.js tests/e2e/accessibility.spec.js`

Expected: PASS with reload-safe filtered URLs, explicit saved removal, exact state copy, and polite pagination announcements.

- [ ] **Step 8: Commit catalogue and state behavior**

```bash
git add js/components/filter-bar.js js/components/view-state.js js/pages/movie-list.js js/url-state.js js/api.js css/components.css css/pages.css css/states.css tests/unit/filter-bar.test.js tests/unit/url-state.test.js tests/unit/movie-list-page.test.js tests/e2e/navigation.spec.js tests/e2e/accessibility.spec.js
git commit -m "feat: redesign catalogue filters and states"
```

### Task 6: Rebuild movie detail with separated facts and an accessible cast preview

**Files:**
- Create: `js/components/cast-card.js`
- Modify: `js/pages/movie-detail.js`
- Modify: `js/normalizers.js`
- Modify: `css/components.css`
- Modify: `css/pages.css`
- Create: `tests/unit/cast-card.test.js`
- Modify: `tests/unit/normalizers.test.js`
- Modify: `tests/unit/movie-detail-page.test.js`
- Modify: `tests/e2e/navigation.spec.js`

**Interfaces:**
- Consumes: `runtime.client.getPerson(id)`, `actorUrl(id)`, `normalizeActor`, normalized movie cast/crew/videos/keywords, favorites.
- Produces: normalized `writers` and `productionCompanies`, `createPersonPreviewLoader(client)`, and `createCastCard(person, { loadPerson }): HTMLElement` with pointer/focus preview and touch-through navigation.

- [ ] **Step 1: Add failing normalizer, cast, and page structure tests**

```js
it('normalizes writers and production companies', () => {
  const movie = normalizeMovie({
    casts: { crew: [{ job: 'Director', name: 'Director' }, { department: 'Writing', name: 'Writer' }] },
    production_companies: [{ id: 9, name: 'Studio' }],
  });
  expect(movie.writers).toEqual(['Writer']);
  expect(movie.productionCompanies).toEqual(['Studio']);
});
```

```js
it('keeps cast and facts on a solid surface below the image-backed hero', async () => {
  await renderMovieDetail(page);
  expect(page.content.querySelector('.movie-hero .movie-poster')).not.toBeNull();
  expect(page.content.querySelector('.movie-facts-surface > .cast-section')).not.toBeNull();
  expect(page.content.querySelector('.movie-facts-surface > .facts-list')).not.toBeNull();
  expect(page.content.querySelector('.movie-hero .facts-list')).toBeNull();
  expect(page.content.querySelector('.facts-list').textContent).toContain('Undisclosed');
});
```

In `cast-card.test.js`, verify actor/character labels, one lazy `getPerson` call, biography excerpt, `View profile`, Escape close, and focus restoration.

- [ ] **Step 2: Run targeted tests and verify the approved structure fails**

Run: `pnpm vitest run tests/unit/normalizers.test.js tests/unit/cast-card.test.js tests/unit/movie-detail-page.test.js`

Expected: FAIL for missing normalized fields, cast component, and `.movie-facts-surface`.

- [ ] **Step 3: Normalize credits and production facts**

```js
const crew = array(movie.casts?.crew).filter(Boolean);
const uniqueNames = (values) => [...new Set(values.filter(Boolean))];

return {
  ...summary,
  crew,
  directors: uniqueNames(crew.filter((person) => person.job === 'Director').map((person) => person.name)),
  writers: uniqueNames(crew.filter((person) => person.department === 'Writing' || ['Writer', 'Screenplay'].includes(person.job)).map((person) => person.name)),
  productionCompanies: uniqueNames(array(movie.production_companies).map((company) => text(company?.name, '')).filter(Boolean)),
};
```

- [ ] **Step 4: Implement lazy cast previews with the same interaction contract as movie previews**

Cache `client.getPerson(id).then(normalizeActor)` in `createPersonPreviewLoader`. `createCastCard` renders rectangular portrait, actor name, character, and direct actor URL. Fine-pointer hover after 220ms or keyboard focus opens an anchored preview with portrait, name, character, biography clamped to 180 characters, and `View profile`. Escape closes and restores focus; coarse pointers navigate through the base link.

- [ ] **Step 5: Recompose the detail page sections**

Render in this order:

```js
section.append(
  movieHero({ backdrop, poster, title, meta, genres, tagline, overview, trailerAction, saveButton, socialLinks }),
  movieFactsSurface({ cast: movie.cast.slice(0, 10), details: [
    ['Director', movie.directors.join(', ') || 'Unavailable'],
    ['Writers', movie.writers.join(', ') || 'Unavailable'],
    ['Release date', movie.releaseDateLabel],
    ['Original language', languageName(movie.originalLanguage)],
    ['Budget', formatCurrency(movie.budget)],
    ['Revenue', formatCurrency(movie.revenue)],
    ['Production', movie.productionCompanies.join(', ') || 'Unavailable'],
  ] }),
  trailersSection(movie.videos),
  keywordsSection(movie.keywords),
  recommendationsSection(similar),
);
```

The right side of `.movie-hero` remains image-only. Use the first safe YouTube trailer as the hero `Watch trailer` action and keep all safe `youtube-nocookie.com` embeds in `Trailers & clips`. Keep social links and existing CSP unchanged.

- [ ] **Step 6: Style the hero and solid information surface**

```css
.movie-hero { position: relative; display: grid; grid-template-columns: minmax(22rem, 32rem) minmax(0, 62rem) 1fr; min-block-size: 68rem; }
.movie-hero::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, var(--mv-bg) 0 46%, transparent 78%), linear-gradient(0deg, var(--mv-bg), transparent 45%); }
.movie-facts-surface { position: relative; display: grid; grid-template-columns: minmax(0, 2fr) minmax(28rem, 1fr); gap: clamp(3rem, 6vw, 9rem); background: var(--mv-bg); }
.facts-list { border-inline-start: 1px solid var(--mv-line); }
@media (max-width: 767px) { .movie-hero, .movie-facts-surface { grid-template-columns: 1fr; } .facts-list { border-inline-start: 0; border-block-start: 1px solid var(--mv-line); } }
```

- [ ] **Step 7: Run movie detail unit and navigation tests**

Run: `pnpm vitest run tests/unit/normalizers.test.js tests/unit/cast-card.test.js tests/unit/movie-detail-page.test.js && pnpm playwright test tests/e2e/navigation.spec.js`

Expected: PASS with actor links, safe embeds, nullable financial copy, and canonical identifiers preserved.

- [ ] **Step 8: Commit movie detail**

```bash
git add js/components/cast-card.js js/pages/movie-detail.js js/normalizers.js css/components.css css/pages.css tests/unit/cast-card.test.js tests/unit/normalizers.test.js tests/unit/movie-detail-page.test.js tests/e2e/navigation.spec.js
git commit -m "feat: redesign movie detail and cast previews"
```

### Task 7: Rebuild actor detail as an editorial profile with landscape Known For cards

**Files:**
- Modify: `js/pages/actor-detail.js`
- Modify: `js/components/movie-card.js`
- Modify: `css/pages.css`
- Modify: `tests/unit/actor-detail-page.test.js`
- Modify: `tests/unit/movie-card.test.js`

**Interfaces:**
- Consumes: `createMovieCard(movie, { variant: 'landscape', loadPreview })`, `calculateAge`, normalized actor fields, `groupedCredits` ordering, movie URLs.
- Produces: `.actor-profile`, `.personal-details`, `.known-for`, `Read full biography` disclosure on mobile, and chronological `.credits-timeline` groups.

- [ ] **Step 1: Add failing actor-layout and landscape-card assertions**

```js
it('renders the approved editorial profile hierarchy', async () => {
  await renderActorDetail(page);
  expect(page.content.querySelector('.actor-profile > .actor-portrait')).not.toBeNull();
  expect(page.content.querySelector('.actor-profile > .actor-biography')).not.toBeNull();
  expect(page.content.querySelector('.actor-profile > .personal-details')).not.toBeNull();
  expect(page.content.querySelectorAll('.known-for .movie-card[data-variant="landscape"]')).toHaveLength(4);
  expect(page.content.querySelector('.credits-timeline [data-year="2026"]')).not.toBeNull();
});
```

Add a card test verifying that landscape cards use backdrop imagery, include the character, expose Save and `View movie` in the preview, and retain the canonical detail URL.

- [ ] **Step 2: Run actor and card tests and verify they fail**

Run: `pnpm vitest run tests/unit/actor-detail-page.test.js tests/unit/movie-card.test.js`

Expected: FAIL because the current profile is two-column, Known For uses poster cards, and credits use nested tables.

- [ ] **Step 3: Extend the landscape card option with credit metadata**

When `variant === 'landscape'`, use `movie.backdropUrl` as the primary image, render `movie.character` beneath title/year/rating, and expose the same lazy preview and favorite behavior from Task 3. Poster behavior remains unchanged.

- [ ] **Step 4: Render the approved actor profile and personal facts**

```js
const profile = element('section', { className: 'actor-profile' }, [
  portrait,
  element('div', { className: 'actor-biography' }, [eyebrow, title, social, biography, disclosure]),
  element('dl', { className: 'personal-details' }, facts.flatMap(([term, value]) => [
    element('dt', { text: term }), element('dd', { text: value }),
  ])),
]);
```

Facts are Department, Birthday and age, Birthplace, Gender, Known credits, and Alternate names. Only render popularity when labeled as TMDb popularity, never as a user rating. Clamp biography visually on mobile; `Read full biography` toggles `aria-expanded` and the clamp without removing content from the DOM.

- [ ] **Step 5: Render exactly four Known For entries and semantic timeline groups**

Sort valid cast credits by popularity descending, take four, normalize each summary plus `character`, and call `createMovieCard(..., { variant: 'landscape', loadPreview: runtime.loadMoviePreview })`. Replace nested tables with sections headed by year; each credit is a linked title followed by `as {character}`. Preserve `Soon` first and descending numeric years.

- [ ] **Step 6: Style the editorial proportions and mobile disclosure**

```css
.actor-profile { display: grid; grid-template-columns: minmax(24rem, 34rem) minmax(0, 1fr) minmax(24rem, 34rem); gap: clamp(3rem, 5vw, 8rem); }
.actor-biography { max-inline-size: 65ch; }
.personal-details { border-inline-start: 1px solid var(--mv-line); }
.known-for { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1.6rem; }
.credits-timeline [data-year] { display: grid; grid-template-columns: 8rem 1fr; border-block-start: 1px solid var(--mv-line); }
@media (max-width: 767px) { .actor-profile { grid-template-columns: 1fr; } .personal-details { border-inline-start: 0; } .known-for { display: flex; overflow-x: auto; } .biography-copy[data-collapsed='true'] { display: -webkit-box; -webkit-line-clamp: 8; -webkit-box-orient: vertical; overflow: hidden; } }
```

- [ ] **Step 7: Run actor and movie-card tests**

Run: `pnpm vitest run tests/unit/actor-detail-page.test.js tests/unit/movie-card.test.js`

Expected: PASS with four landscape Known For cards, readable biography, correct details, and chronological credits.

- [ ] **Step 8: Commit actor detail**

```bash
git add js/pages/actor-detail.js js/components/movie-card.js css/pages.css tests/unit/actor-detail-page.test.js tests/unit/movie-card.test.js
git commit -m "feat: redesign actor profile and credits"
```

### Task 8: Bring the standalone 404 page into the approved system

**Files:**
- Modify: `404.html`
- Modify: `css/states.css`
- Modify: `tests/unit/publication.test.js`

**Interfaces:**
- Consumes: shared tokens and existing static routes.
- Produces: exact 404 copy, `Back to home`, and `Browse movies` actions without JavaScript or external requests.

- [ ] **Step 1: Add failing publication assertions for the approved 404 copy and links**

```js
it('publishes the approved cinematic 404 recovery choices', async () => {
  const html = await readFile('404.html', 'utf8');
  expect(html).toContain('Scene not found');
  expect(html).toContain('This page didn’t make the final cut');
  expect(html).toContain('The link may be outdated or the page may have moved.');
  expect(html).toContain('href="./index.html">Back to home');
  expect(html).toContain('href="./movie-list.html?genre=28&amp;name=Action">Browse movies');
});
```

- [ ] **Step 2: Run the publication test and verify the copy fails**

Run: `pnpm vitest run tests/unit/publication.test.js`

Expected: FAIL because the old page says `Lost in the MovieVerse?` and has one action.

- [ ] **Step 3: Replace the 404 content and visual composition**

Use an eyebrow `Scene not found`, heading `This page didn’t make the final cut`, message `The link may be outdated or the page may have moved.`, crimson `Back to home`, and quiet `Browse movies`. Retain the local MovieVerse artwork, CSP, metadata, favicon, and manifest. Use the shared theme tokens rather than a page-specific red background.

- [ ] **Step 4: Validate the standalone page**

Run: `pnpm vitest run tests/unit/publication.test.js && pnpm validate:html && pnpm validate:publication`

Expected: PASS.

- [ ] **Step 5: Commit the 404 redesign**

```bash
git add 404.html css/states.css tests/unit/publication.test.js
git commit -m "feat: redesign not-found recovery page"
```

### Task 9: Lock down responsive, theme, reduced-motion, keyboard, and overflow behavior

**Files:**
- Modify: `css/tokens.css`
- Modify: `css/shell.css`
- Modify: `css/components.css`
- Modify: `css/pages.css`
- Modify: `css/states.css`
- Create: `tests/e2e/redesign.spec.js`
- Modify: `tests/e2e/helpers.js`

**Interfaces:**
- Consumes: all redesigned DOM contracts from Tasks 2–8 and Playwright’s mocked TMDb payloads.
- Produces: regression coverage at 390, 768, 1280, and 1440px; dark/light persistence; mobile active search; bottom-sheet focus; keyboard previews; reduced motion; and zero document-level horizontal overflow.

- [ ] **Step 1: Expand the deterministic TMDb fixture**

Add three hero movies, four Known For credits with backdrops/characters, director/writer/production facts, videos, keywords, runtime, language, budget/revenue null cases, and a person biography. Keep all ids deterministic and respond to `/movie/{id}` and `/person/{id}` preview requests.

- [ ] **Step 2: Write the failing cross-viewport Playwright suite**

```js
for (const width of [390, 768, 1280, 1440]) {
  test(`has no document overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/index.html', '/movie-list.html?query=Test', '/detail.html?id=1', '/actor-detail.html?id=3']) {
      await page.goto(path);
      await expect(page.locator('#main-content')).toHaveAttribute('aria-busy', 'false');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    }
  });
}
```

Add tests that: activate and close mobile search while the bottom nav remains visible; open the filter sheet and cycle Tab; open movie and cast previews by focus and close with Escape; toggle theme, reload, and retain it without additional TMDb requests; emulate `reducedMotion: 'reduce'` and assert computed transition duration is `0s` or transform is `none`; remove the final favorite in place and see the approved empty state.

- [ ] **Step 3: Run the suite and capture concrete failures**

Run: `pnpm playwright test tests/e2e/redesign.spec.js`

Expected: FAIL on at least the new overflow, reduced-motion, and fixture-dependent interaction assertions before the final responsive rules are applied.

- [ ] **Step 4: Add final breakpoint and reduced-motion rules**

```css
html, body { max-inline-size: 100%; overflow-x: clip; }
main { min-inline-size: 0; padding-block-end: 0; }
.slider-list, .genre-links, .known-for { overscroll-behavior-inline: contain; scrollbar-width: thin; }
@media (max-width: 767px) { main { padding-block-end: calc(var(--mv-mobile-nav-height) + env(safe-area-inset-bottom)); } }
@media (min-width: 768px) and (max-width: 1279px) { .movie-facts-surface, .actor-profile { grid-template-columns: minmax(22rem, 32rem) 1fr; } .facts-list, .personal-details { grid-column: 1 / -1; } }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { scroll-behavior: auto !important; transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; } }
```

For horizontal rails, ensure only the rail scrolls and each child has a bounded `flex-basis`. Add `scroll-margin-block-start: calc(var(--mv-header-height) + 2rem)` to focus/anchor destinations so sticky controls never cover them.

- [ ] **Step 5: Run all browser interaction tests**

Run: `pnpm playwright test tests/e2e/redesign.spec.js tests/e2e/navigation.spec.js tests/e2e/accessibility.spec.js`

Expected: PASS in desktop Chromium and mobile Chromium.

- [ ] **Step 6: Commit responsive and accessibility coverage**

```bash
git add css/tokens.css css/shell.css css/components.css css/pages.css css/states.css tests/e2e/redesign.spec.js tests/e2e/helpers.js
git commit -m "test: cover responsive redesign behavior"
```

### Task 10: Perform visual QA against every approved reference and run the release gate

**Files:**
- Modify: `design-qa.md`
- Create: `artifacts/design-qa/redesign/home-desktop.png`
- Create: `artifacts/design-qa/redesign/movie-detail-desktop.png`
- Create: `artifacts/design-qa/redesign/actor-detail-desktop.png`
- Create: `artifacts/design-qa/redesign/catalog-search-desktop.png`
- Create: `artifacts/design-qa/redesign/home-mobile-search-active.png`
- Create: `artifacts/design-qa/redesign/state-loading.png`
- Create: `artifacts/design-qa/redesign/state-error.png`
- Create: `artifacts/design-qa/redesign/state-no-results.png`
- Create: `artifacts/design-qa/redesign/state-empty-saved.png`
- Create: `artifacts/design-qa/redesign/state-404.png`

**Interfaces:**
- Consumes: Approved images in `artifacts/redesign-approved/`, deterministic Playwright TMDb fixtures, all implementation tasks, and `pnpm verify`.
- Produces: Ten same-viewport implementation captures, a completed comparison matrix in `design-qa.md`, and a clean full release verification.

- [ ] **Step 1: Start the deterministic local site and capture every approved surface**

Run: `pnpm dev`

Use the in-app browser at 1440×900 for desktop references and 390×844 for mobile. Capture the five main screens and five system states into the exact paths above. Trigger states deterministically with the Playwright route fixture: delayed response for loading, HTTP 503 for error, empty search payload for no results, cleared localStorage for empty saved, and `/404.html` for not found.

- [ ] **Step 2: Compare hierarchy, geometry, interaction, and themes**

Add one row per surface to `design-qa.md` with columns `Surface`, `Viewport`, `Approved reference`, `Implementation capture`, `Hierarchy`, `Spacing/crop`, `Interaction/accessibility`, and `Disposition`. Record concrete observations such as `hero title baseline is 18px too low` or `cast facts boundary matches`; do not use an unqualified `looks good` disposition.

- [ ] **Step 3: Correct every high-impact difference and recapture affected surfaces**

Limit corrections to CSS, semantic DOM order, and deterministic fixture data. Do not replace production data with fictional mockup copy. Re-run the directly affected unit or Playwright file after each correction, then overwrite only the affected implementation capture.

- [ ] **Step 4: Run the complete release gate**

Run: `pnpm verify`

Expected: Prettier, ESLint, Vitest, HTML validation, publication validation, and all Playwright projects PASS with exit code 0.

- [ ] **Step 5: Confirm the final worktree contains no accidental or generated noise**

Run: `git status --short && git diff --check`

Expected: only the intended QA document and ten implementation captures are uncommitted; `git diff --check` prints no errors.

- [ ] **Step 6: Commit the verified visual QA evidence**

```bash
git add design-qa.md artifacts/design-qa/redesign
git commit -m "docs: record redesign visual verification"
```

- [ ] **Step 7: Re-run the post-commit release gate**

Run: `pnpm verify && git status --short`

Expected: all verification stages PASS and `git status --short` prints nothing.
