# MovieVerse Redesign Restoration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore every MovieVerse surface to the approved minimal cinematic redesign, eliminate nested vertical scrolling, and make movie/cast previews render completely on hover and keyboard focus.

**Architecture:** Keep the existing static HTML, page controllers, Web Components, TMDb client, URL state, favorites, and theme behavior. Replace the conflicting legacy cascade with one ordered modular CSS entrypoint, let the document own vertical scrolling, and render interactive previews through one fixed overlay layer outside horizontal rails so they cannot be clipped by overflow ancestors.

**Tech Stack:** Static HTML, modular CSS, native JavaScript ES modules, Web Components, Vitest/JSDOM, Playwright.

**Spec:** `docs/superpowers/specs/2026-08-25-movieverse-minimal-redesign-design.md`

## Global Constraints

- The approved images in `artifacts/redesign-approved/` define composition and visual intent.
- The application remains static HTML, CSS, and JavaScript; do not introduce a production framework.
- TMDb remains the sole remote content source.
- Favorites and theme remain localStorage-backed; URL parameters remain authoritative.
- Preserve all routes, metadata, CSP, publication, and Neocities behavior.
- Desktop targets 1280 px and wider; tablet is 768–1279 px; mobile is below 768 px.
- No document-level horizontal overflow at 390, 768, 1280, or 1440 px.
- Hover previews require keyboard equivalents and touch devices must navigate directly.
- Respect `prefers-reduced-motion` and retain WCAG 2.2 AA targets.
- Do not accept a screenshot solely because tests pass; compare reference and implementation at the same viewport and state.

---

## File Structure

- `css/style.css`: imports only, in explicit cascade order; no competing legacy component/page rules.
- `css/tokens.css`: theme variables and compatibility aliases used by existing components.
- `css/base.css`: reset, document typography, global focus, selection, and scrollbar defaults extracted from the legacy entrypoint.
- `css/shell.css`: header, navigation, main layout, sidebar/filter-sheet behavior, and document scrolling ownership.
- `css/components.css`: cards, horizontal rails, controls, preview surfaces, and reusable components.
- `css/pages.css`: home, catalogue, movie detail, and actor detail composition only.
- `css/states.css`: loading, error, empty, and 404 states.
- `js/components/floating-preview.js`: shared fixed preview-layer lifecycle and viewport positioning.
- `js/components/movie-card.js`: movie trigger behavior and movie preview content wiring.
- `js/components/cast-card.js`: cast trigger behavior and cast preview content wiring.
- `tests/unit/floating-preview.test.js`: lifecycle and positioning unit coverage.
- `tests/unit/movie-preview.test.js`, `tests/unit/cast-card.test.js`: focus, pointer, Escape, and favorite-state coverage using the shared layer.
- `tests/unit/redesign-contract.test.js`: cascade/source-of-truth contract.
- `tests/e2e/redesign.spec.js`: rendered layout, scroll ownership, clipping, pointer hover, focus, and responsive assertions.
- `tests/e2e/visual.spec.js`: deterministic screenshot generation for every approved surface/state.
- `design-qa.md`: fresh evidence table; remove conclusions contradicted by captures.

---

### Task 1: Lock the regression into executable layout contracts

**Files:**
- Modify: `tests/unit/redesign-contract.test.js`
- Modify: `tests/e2e/redesign.spec.js`

**Interfaces:**
- Consumes: existing routes and `mockTmdb(page)`.
- Produces: failing checks for one CSS source of truth, document-owned vertical scrolling, approved desktop shell, and fully visible previews.

- [ ] **Step 1: Add a failing cascade contract**

Add assertions that `css/style.css` contains only imports/comments and imports `base.css` between `tokens.css` and `shell.css`:

```js
const imports = [...style.matchAll(/@import url\(['\"](.+?)['\"]\);/g)].map((match) => match[1]);
expect(imports).toEqual([
  './tokens.css',
  './base.css',
  './shell.css',
  './components.css',
  './pages.css',
  './states.css',
]);
expect(style.replace(/@import[^;]+;|\/\*[\s\S]*?\*\//g, '').trim()).toBe('');
```

- [ ] **Step 2: Run the contract and verify the legacy cascade fails it**

Run: `pnpm vitest run tests/unit/redesign-contract.test.js`

Expected: FAIL because `style.css` still contains legacy declarations after the imports and `base.css` does not exist.

- [ ] **Step 3: Add rendered scroll-ownership assertions**

For home, catalogue, movie detail, and actor detail at 390, 768, 1280, and 1440 px, collect all visible elements whose `scrollHeight > clientHeight + 1` and whose computed `overflowY` is `auto`, `scroll`, or `overlay`. Assert that no `.container`, `.slider-list`, `.movie-preview`, `.cast-preview`, or desktop `.sidebar` appears in the result. Allow the mobile filter dialog only while it is open.

```js
const verticalScrollers = await page.locator('body *').evaluateAll((nodes) =>
  nodes
    .filter((node) => {
      const overflow = getComputedStyle(node).overflowY;
      return ['auto', 'scroll', 'overlay'].includes(overflow) && node.scrollHeight > node.clientHeight + 1;
    })
    .map((node) => node.className),
);
expect(verticalScrollers).not.toEqual(
  expect.arrayContaining([expect.stringMatching(/container|slider-list|movie-preview|cast-preview/)]),
);
```

- [ ] **Step 4: Add desktop-shell and preview-geometry assertions**

At 1440×900 assert that the desktop sidebar is hidden, `main` is one column, the hero reaches both content edges, and the first rail begins below the hero. Trigger a real pointer hover over the first home card, then assert the preview rectangle stays within a 16 px viewport gutter and intersects outside the originating card without changing the rail or document `scrollHeight`.

- [ ] **Step 5: Run the focused browser tests and verify they fail for the diagnosed reasons**

Run: `pnpm playwright test tests/e2e/redesign.spec.js --project=chromium`

Expected: FAIL on the desktop sidebar, nested scroll containers, and clipped/contained preview geometry.

- [ ] **Step 6: Commit the regression tests**

```bash
git add tests/unit/redesign-contract.test.js tests/e2e/redesign.spec.js
git commit -m "test: capture redesign layout regressions"
```

---

### Task 2: Establish one CSS cascade and one vertical page scroller

**Files:**
- Create: `css/base.css`
- Modify: `css/style.css`
- Modify: `css/tokens.css`
- Modify: `css/shell.css`
- Modify: `css/pages.css`
- Test: `tests/unit/redesign-contract.test.js`
- Test: `tests/e2e/redesign.spec.js`

**Interfaces:**
- Consumes: existing semantic class names and theme attributes.
- Produces: ordered CSS imports, compatibility tokens, normal document flow, hidden desktop sidebar, and a mobile-only filter sheet.

- [ ] **Step 1: Move only global foundations into `css/base.css`**

Extract the reset, global display defaults, font setup, body colors, focus-visible treatment, selection, and base scrollbar styling from `style.css`. Do not copy page, card, sidebar, container, or breakpoint rules. Start the file with:

```css
*,
*::before,
*::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html {
  min-block-size: 100%;
  font-family: var(--ff-poppins);
  font-size: 62.5%;
  scroll-behavior: smooth;
}

body {
  min-block-size: 100%;
  background: var(--mv-bg);
  color: var(--mv-text);
  font-size: var(--fs-body);
  line-height: 1.5;
}

:focus-visible {
  outline: 2px solid var(--mv-accent);
  outline-offset: 3px;
}
```

- [ ] **Step 2: Reduce `css/style.css` to ordered imports**

Use exactly:

```css
@import url('./tokens.css');
@import url('./base.css');
@import url('./shell.css');
@import url('./components.css');
@import url('./pages.css');
@import url('./states.css');
```

Keep remote font imports at the top of `base.css` so no `@import` appears after normal rules.

- [ ] **Step 3: Preserve required legacy variable aliases in `tokens.css`**

Map any still-used names such as `--background`, `--surface`, `--primary`, `--rating-color`, and typography/radius aliases to the authoritative `--mv-*` tokens. Do not maintain duplicate light/dark palettes in two files.

- [ ] **Step 4: Remove fixed content heights and internal page scrolling**

Replace `.container { height: calc(...); overflow-y: overlay; }` with normal flow:

```css
.container {
  position: relative;
  min-inline-size: 0;
  min-block-size: calc(100dvh - var(--mv-header-height));
  padding-block-end: var(--section-gap);
}
```

Remove every viewport-height formula based on `101.8px`, `105px`, `136px`, `153px`, or `83.33px`.

- [ ] **Step 5: Make the desktop shell match the approved header-only layout**

At `min-width: 768px`, use a one-column `main`, hide `main .sidebar`, and keep filters in `.filter-bar`. Below 768 px, retain the existing sidebar element only as the modal filter sheet opened from the catalogue.

```css
@media (min-width: 768px) {
  main { display: block; }
  main .sidebar { display: none; }
}
```

- [ ] **Step 6: Run contracts and responsive scroll tests**

Run: `pnpm vitest run tests/unit/redesign-contract.test.js`

Expected: PASS.

Run: `pnpm playwright test tests/e2e/redesign.spec.js --grep "scroll|desktop shell" --project=chromium`

Expected: PASS with no nested vertical scroller on closed pages.

- [ ] **Step 7: Commit the cascade and scrolling repair**

```bash
git add css/style.css css/base.css css/tokens.css css/shell.css css/pages.css tests/unit/redesign-contract.test.js tests/e2e/redesign.spec.js
git commit -m "fix: restore redesign cascade and page scrolling"
```

---

### Task 3: Render previews in a shared viewport overlay

**Files:**
- Create: `js/components/floating-preview.js`
- Modify: `js/components/movie-card.js`
- Modify: `js/components/cast-card.js`
- Modify: `css/components.css`
- Create: `tests/unit/floating-preview.test.js`
- Modify: `tests/unit/movie-preview.test.js`
- Modify: `tests/unit/cast-card.test.js`
- Modify: `tests/e2e/redesign.spec.js`

**Interfaces:**
- Consumes: an anchor element, a preview element, preferred width, and close callback.
- Produces: `mountFloatingPreview({ anchor, preview, preferredWidth, gutter, onRequestClose })` returning `{ close(), reposition(), contains(node) }`.

- [ ] **Step 1: Write failing unit tests for the shared floating layer**

Cover these exact cases: layer appended to `document.body`; preview uses fixed positioning; horizontal start/center/end placement stays inside a 16 px gutter; vertical placement flips above the anchor when needed; `reposition()` responds to resize/scroll; `close()` removes listeners and DOM; `contains(node)` recognizes focus inside the portaled preview.

```js
const controller = mountFloatingPreview({
  anchor,
  preview,
  preferredWidth: 672,
  gutter: 16,
  onRequestClose: vi.fn(),
});
expect(preview.parentElement).toBe(document.querySelector('[data-preview-layer]'));
expect(preview.style.position).toBe('fixed');
controller.close();
expect(document.querySelector('[data-preview-layer]')).toBeNull();
```

- [ ] **Step 2: Run the unit test and verify the missing module fails**

Run: `pnpm vitest run tests/unit/floating-preview.test.js`

Expected: FAIL because `floating-preview.js` does not exist.

- [ ] **Step 3: Implement `mountFloatingPreview`**

Create one `.floating-preview-layer` per open preview, append it directly to `document.body`, measure after mounting, clamp `left` and `top` against `window.innerWidth/innerHeight`, and subscribe to capture-phase `scroll` plus `resize`. Use `requestAnimationFrame` to coalesce repositioning. Close and remove every listener deterministically.

- [ ] **Step 4: Port movie and cast preview ownership to the shared layer**

Keep the 220 ms fine-pointer intent delay and async loaders. Replace `card.append(preview)` and card-relative edge datasets with `mountFloatingPreview`. Update focus containment to check both `card.contains(activeElement)` and `floatingController.contains(activeElement)`. Keep Escape restoring focus to the original movie/cast link and preserve pointer movement from trigger into preview.

- [ ] **Step 5: Replace card-relative preview CSS with fixed overlay CSS**

Remove `.movie-card[data-edge]` and `.cast-card[data-edge]` positioning. Use:

```css
.floating-preview-layer {
  position: fixed;
  inset: 0;
  z-index: 100;
  pointer-events: none;
}

.movie-preview,
.cast-preview {
  position: fixed;
  max-block-size: calc(100dvh - 3.2rem);
  overflow: auto;
  pointer-events: auto;
}
```

The preview may scroll only when its own content exceeds the viewport; standard approved movie/cast fixtures must fit without a vertical scrollbar at 1440×900.

- [ ] **Step 6: Run unit and browser interaction tests**

Run: `pnpm vitest run tests/unit/floating-preview.test.js tests/unit/movie-preview.test.js tests/unit/cast-card.test.js tests/unit/movie-card.test.js`

Expected: PASS.

Run: `pnpm playwright test tests/e2e/redesign.spec.js --grep "preview|hover|keyboard" --project=chromium`

Expected: PASS for pointer hover, focus transfer, Escape restoration, viewport bounds, no rail reflow, and no new scrollbars.

- [ ] **Step 7: Commit the preview layer**

```bash
git add js/components/floating-preview.js js/components/movie-card.js js/components/cast-card.js css/components.css tests/unit/floating-preview.test.js tests/unit/movie-preview.test.js tests/unit/cast-card.test.js tests/e2e/redesign.spec.js
git commit -m "fix: render card previews outside scrolling rails"
```

---

### Task 4: Restore the approved home and catalogue compositions

**Files:**
- Modify: `css/pages.css`
- Modify: `css/components.css`
- Modify: `css/shell.css`
- Modify: `tests/e2e/redesign.spec.js`

**Interfaces:**
- Consumes: existing markup from `js/pages/home.js`, `js/pages/movie-list.js`, `js/components/filter-bar.js`, and `js/components/movie-card.js`.
- Produces: approved full-width home hero, horizontal poster rails, genre links, wide search results, and responsive filter presentation.

- [ ] **Step 1: Add failing geometry checks for home**

At 1440×900 assert: header height is within 64–88 px; hero occupies at least 65% of viewport width and 55% of viewport height; content begins within the left 10% of the viewport; the first rail is horizontal and its cards share one top coordinate; the genre row follows the first rail.

- [ ] **Step 2: Add failing geometry checks for catalogue**

Assert the results area occupies at least 90% of available width without a sidebar, filters form a horizontal row at 1280/1440, the featured result uses a landscape media/content split, subsequent results are compact rows, and no filter/action is clipped.

- [ ] **Step 3: Restore home layout styles from the approved reference**

Set the hero to full content width, preserve cinematic gradients, cap text measure, place controls on the lower edge, and keep rails horizontally scrollable. Remove old `.banner`, `.banner-content`, `.slider-control`, and sidebar-offset declarations that no longer have approved markup or purpose.

- [ ] **Step 4: Restore catalogue layout styles**

Use one full-width content column, horizontal filters on desktop, compact result rows, and the existing mobile filter sheet below 768 px. Keep `result-card` and `filter-bar` semantics unchanged.

- [ ] **Step 5: Run responsive home/catalogue tests**

Run: `pnpm playwright test tests/e2e/redesign.spec.js --grep "home|catalogue|filter" --project=chromium`

Expected: PASS at 390, 768, 1280, and 1440 px.

- [ ] **Step 6: Commit home and catalogue restoration**

```bash
git add css/pages.css css/components.css css/shell.css tests/e2e/redesign.spec.js
git commit -m "fix: restore approved discovery layouts"
```

---

### Task 5: Restore movie detail, actor detail, and system-state hierarchy

**Files:**
- Modify: `css/pages.css`
- Modify: `css/states.css`
- Modify: `tests/e2e/redesign.spec.js`

**Interfaces:**
- Consumes: existing semantic sections rendered by `js/pages/movie-detail.js` and `js/pages/actor-detail.js`.
- Produces: approved cinematic movie hero, cast/details split, editorial actor layout, Known For rail, grouped credits, and stable system states.

- [ ] **Step 1: Add failing movie-detail composition checks**

At 1440×900 assert the hero contains visible poster, backdrop, title, metadata, overview, trailer, save, and social actions; `.movie-facts-surface` begins after the hero; top cast and details form two columns; trailers, keywords, and recommendations follow without overlap.

- [ ] **Step 2: Add failing actor-detail composition checks**

Assert portrait, biography, personal facts, Known For heading/rail, and acting credits occur in approved reading order. Verify the facts column does not create an internal vertical scrollbar and Known For cards remain horizontal.

- [ ] **Step 3: Restore movie-detail styles**

Reapply the cinematic backdrop/gradient, poster/content grid, readable synopsis measure, action row, cast/details surface, and lightweight trailing sections. Remove old `.detail-content`, `.detail-box`, and `.backdrop-image` overrides that force legacy widths, sticky behavior, or clipping.

- [ ] **Step 4: Restore actor-detail styles**

Use the approved portrait/editorial/facts grid at desktop, normal vertical document flow, a separate Known For scroller below its heading, and single-column reflow below 768 px. Do not make portrait or facts columns independently scrollable.

- [ ] **Step 5: Verify loading, error, no-results, empty-saved, and 404 states**

At their approved viewports assert exact copy, visible recovery actions, stable shell spacing, no overlap with mobile navigation, and no internal vertical scrollbar. Keep `404.html` full bleed without the application sidebar.

- [ ] **Step 6: Run detail/state browser tests**

Run: `pnpm playwright test tests/e2e/redesign.spec.js tests/e2e/navigation.spec.js tests/e2e/accessibility.spec.js --project=chromium`

Expected: PASS across movie, actor, system-state, keyboard, and navigation coverage.

- [ ] **Step 7: Commit detail and state restoration**

```bash
git add css/pages.css css/states.css tests/e2e/redesign.spec.js
git commit -m "fix: restore approved detail and state layouts"
```

---

### Task 6: Add deterministic visual regression evidence and close the release gate

**Files:**
- Create: `tests/e2e/visual.spec.js`
- Modify: `playwright.config.js`
- Modify: `design-qa.md`
- Regenerate: `artifacts/design-qa/redesign/*.png`

**Interfaces:**
- Consumes: `mockTmdb(page)`, approved viewport/state matrix, and `artifacts/redesign-approved/*.png`.
- Produces: reproducible implementation captures and an honest comparison report tied to the release gate.

- [ ] **Step 1: Add a deterministic screenshot matrix**

Create named cases for home desktop, movie detail desktop, actor detail desktop, catalogue search desktop, mobile active search, loading, connection error, no results, empty saved, and 404. Set explicit viewports, seed theme/localStorage, intercept TMDb, wait for fonts and `aria-busy="false"`, then save to the existing `artifacts/design-qa/redesign/` names.

```js
await page.screenshot({
  path: `artifacts/design-qa/redesign/${caseName}.png`,
  fullPage: false,
  animations: 'disabled',
});
```

- [ ] **Step 2: Add same-viewport visual baselines**

Use Playwright snapshots for the implementation render itself with a small, documented pixel tolerance. Keep the approved concept images as manual composition references because their fictional imagery/text is not pixel-identical production output.

Run: `pnpm playwright test tests/e2e/visual.spec.js --update-snapshots --project=chromium`

Expected: all ten implementation baselines are created from stable fixtures.

- [ ] **Step 3: Inspect every approved/current pair**

Compare each pair at matching viewport for hierarchy, spacing, image crop, typography, borders/radii, visible controls, and scrollbars. Reject any capture with loading, missing assets, wrong theme, cropped viewport, or unexpected sidebar.

- [ ] **Step 4: Rewrite `design-qa.md` from the fresh evidence**

Remove the existing `Accepted` and `final result: passed` claims that contradict the current images. Record viewport, state, reference path, implementation path, visible differences, interaction evidence, accessibility limits, and final disposition for all ten surfaces.

- [ ] **Step 5: Run the complete verification suite**

Run: `pnpm verify`

Expected: formatting, lint, unit tests, HTML validation, publication validation, all browser tests, and visual snapshots PASS with zero console errors.

- [ ] **Step 6: Perform the final release checklist**

Confirm all of the following before declaring success:

```text
[ ] Desktop has no persistent sidebar.
[ ] The document is the only normal vertical scroller.
[ ] Horizontal rails do not gain vertical scrollbars.
[ ] Movie and cast previews are fully visible on hover and focus.
[ ] Escape closes previews and restores trigger focus.
[ ] Touch cards navigate directly; bookmark remains separate.
[ ] Home, catalogue, movie, actor, and five system states match approved hierarchy.
[ ] 390, 768, 1280, and 1440 px have no document-level horizontal overflow.
[ ] Dark/light themes and reduced motion remain functional.
[ ] Every refreshed screenshot was visually inspected.
```

- [ ] **Step 7: Commit verified evidence**

```bash
git add tests/e2e/visual.spec.js playwright.config.js artifacts/design-qa/redesign design-qa.md
git commit -m "test: gate redesign with visual evidence"
```

---

## Execution Order and Review Gates

1. Tasks 1–2: stop for review after the cascade and scroll architecture pass.
2. Task 3: stop for a focused hover/focus review at desktop and touch widths.
3. Tasks 4–5: stop for side-by-side product review against approved references.
4. Task 6: run the complete release gate and only then update the QA disposition.

Do not regenerate or overwrite accepted visual evidence before the corresponding layout and interaction assertions pass.
