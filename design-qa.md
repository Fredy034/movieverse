# MovieVerse visual restoration QA

## Comparison target

- Source visual truth:
  - `C:/Users/Fredy/AppData/Local/Temp/codex-clipboard-6f973772-3a8d-448a-b0fd-0e334caecadb.png` (home hero)
  - `C:/Users/Fredy/AppData/Local/Temp/codex-clipboard-ba6992ef-2a5c-4d37-a46a-0bddd2565387.png` (horizontal movie list)
  - `C:/Users/Fredy/AppData/Local/Temp/codex-clipboard-76e7eb60-9a3b-42d4-b357-2a99d8e89acd.png` (movie detail)
  - `https://fredy034.neocities.org/MovieVerse/` (published identity and shell reference)
- Browser-rendered implementation evidence:
  - `artifacts/design-qa/home-desktop.png`
  - `artifacts/design-qa/detail-desktop.png`
  - `artifacts/design-qa/home-mobile.png`
  - `artifacts/design-qa/404-desktop.png`
  - `artifacts/design-qa/actor-desktop.png`
  - `artifacts/design-qa/genre-list-desktop.png`
- Desktop viewport: 1280 x 720 CSS px, device scale factor 1.
- Mobile viewport: 390 x 844 CSS px, device scale factor 1.
- State: home hero initial slide, dark theme; The Odyssey detail at initial scroll position; standalone 404.
- Source images have larger desktop captures and were compared by matching content regions and proportions rather than raw pixel size.

## Required fidelity surfaces

- Fonts and typography: Poppins and Anton remain in use. Hero title, section titles, metadata, overview, and buttons recover the original hierarchy and wrapping.
- Spacing and layout rhythm: the desktop hero is inset beside the sidebar; movie collections use horizontal tracks; the detail restores poster/content columns. Mobile collapses without document-level horizontal overflow.
- Colors and visual tokens: existing MovieVerse dark/light tokens remain authoritative. Dark-state comparison retains the charcoal surface, red primary actions, subdued metadata, and image overlays.
- Image quality and asset fidelity: TMDb backdrop and poster assets are used directly at their intended sizes. No raster placeholders replace available movie imagery.
- Copy and content: title, year, rating, overview, actions, detail metadata, cast, keywords, trailers, and recommendations are restored from normalized API data.

## Full-view findings and comparison history

1. Initial P1 — Hero contained only an image and heading; the original content hierarchy and controls were absent.
   - Fix: restored banner slider items, backdrop treatment, metadata, overview, actions, and poster controls using safe DOM construction.
   - Post-fix evidence: `artifacts/design-qa/home-desktop.png`; no remaining P0/P1/P2 mismatch in the hero composition.
2. Initial P1 — Movie collections stacked because `.slider-list` and the original card hierarchy were removed.
   - Fix: restored the horizontal scroll container and card metadata/action structure.
   - Post-fix evidence: desktop browser inspection and `artifacts/design-qa/home-mobile.png`; the mobile track measured 382 px client width and 4552 px scroll width with zero page overflow.
3. Initial P1 — Movie detail lost its backdrop, poster/content layout, actions, and information groups.
   - Fix: restored `.backdrop-image`, `.movie-poster`, `.detail-box`, metadata, overview, social links, cast, keywords, trailer track, and recommendations.
   - Post-fix evidence: `artifacts/design-qa/detail-desktop.png`; composition matches the supplied detail reference at the same initial state.
4. Initial P1 — Browser scroll restoration could open the detail midway through its content.
   - Fix: page initialization now resets the content scroller before rendering.
   - Post-fix evidence: browser measurement reported `contentScroll: 0` and the title visible at initial load.
5. Initial P1 — The 404 was an unthemed white document unrelated to MovieVerse.
   - Fix: added the MovieVerse lockup, dark branded composition, cinematic copy, product imagery, and primary return action.
   - Post-fix evidence: `artifacts/design-qa/404-desktop.png`.
6. Initial P1 — YouTube embeds were rejected by the document CSP.
   - Fix: added an explicit `frame-src` restricted to YouTube and YouTube No-Cookie.
   - Post-fix evidence: the first trailer rendered its YouTube player in the in-app browser and no CSP errors were logged.
7. Initial P2 — Social destinations appeared as oversized text instead of the original icon row.
   - Fix: restored Facebook, X, Instagram, link, and IMDb with a pinned Font Awesome CSS distribution and accessible link names.
   - Post-fix evidence: browser inspection found all five expected icon classes with no console errors.
8. Initial P1 — Actor fields were laid out as unrelated columns because the original detail wrappers were missing.
   - Fix: restored the actor portrait/detail composition, labeled facts, social row, biography paragraphs, credits, and Known For rail.
   - Post-fix evidence: `artifacts/design-qa/actor-desktop.png`.
9. Initial P1 — accessible movie-link text appeared over posters in genre results.
   - Fix: corrected the hidden-text utility class and restored the `All {Genre} Movies` heading.
   - Post-fix evidence: `artifacts/design-qa/genre-list-desktop.png`; browser-computed clipping confirms the accessible title remains hidden visually.
10. Initial P2 — Budget and Revenue were normalized but omitted from the movie detail, while language displayed as a raw code.
    - Fix: restored both financial rows with USD/Undisclosed formatting and mapped supported ISO language codes to English names.
    - Post-fix evidence: browser-rendered The Odyssey detail showed `English`, `$250,000,000.00`, and `$1,446,194,550.00`.
11. Initial P1 — Acting Credits used a flat three-column table that wrapped poorly and ignored the existing grouped-credit styles.
    - Fix: retained the “Acting Credits” heading and grouped linked titles and roles by `Soon` then descending release year.
    - Post-fix evidence: browser inspection returned `Soon, 2026, 2023, 2022…`; the focused credits view matches the supplied grouped reference.
12. Initial P2 — rating stars inherited the normal white icon color.
    - Fix: cards, movie detail, and actor detail now share one rating component whose star uses `var(--rating-color)`.
    - Post-fix evidence: the computed star color was `rgb(250, 183, 0)` on movie and actor views.
13. Initial P2 — the home hero no longer displayed the featured movie genres.
    - Fix: reused the shared genre catalogue, safely mapped the featured movie's genre IDs to English names, and restored the genre line between the metadata and overview.
    - Post-fix evidence: browser inspection of _Spider-Man: Brand New Day_ returned `Science Fiction, Action, Adventure`, matching the original hierarchy.
14. Follow-up P2 on August 30, 2026 — on mobile, the Known For heading was still a flex item inside the horizontal rail, so the heading consumed the initial rail viewport before the cards.
    - Fix: split the actor detail markup into a `.known-for-section` wrapper with the `Known For` heading above a separate `.known-for` scroller, and retained the biography disclosure regression coverage for the `aria-expanded` toggle.
    - Post-fix evidence: `tests/unit/actor-detail-page.test.js` now asserts the heading is outside `.known-for`, confirms cards render inside the dedicated rail, and verifies the disclosure flips `aria-expanded` from `false` to `true`.

## Focused-region evidence

- Hero content and controls were inspected separately for title wrapping, button icons, overview clamping, and thumbnail state.
- Detail heading region was inspected for poster crop, background overlay, runtime/date/certification separators, save action, tagline, and overview.
- Horizontal list behavior was measured in the mobile browser because a full screenshot cannot prove scrollability.

## Primary interactions and console

- Hero poster controls expose pressed state and switch the active slide.
- Save controls update favorite state without triggering navigation.
- Movie cards retain a full-card details link and a separate favorite button.
- Desktop and mobile routes loaded without console errors or warnings.

## Follow-up polish

- P3: Font Awesome is loaded as pinned third-party CSS rather than the former executable kit script; this intentionally preserves the icon library while reducing script exposure.

final result: passed

## Minimal redesign verification — 2026-09-03

The captures below were refreshed for the minimal redesign release gate.

- These historical captures were produced with the now-retired `qaFixture` URL modes for deterministic content and state setup.
- Final review removed that fixture client from the public runtime and release. Current browser regression tests keep fictional data in `tests/e2e/helpers.js` and inject it through Playwright request interception.
- The Movie detail desktop capture was re-created at `1440×900` with that interception after the vertical-layout correction.
- Empty saved came from the real favorites route with no saved ids in local state, not from a fixture payload.
- Not found came from the standalone `404.html` route served directly by the local site.
- Browser-control inspection for the refreshed 404 used the available Chrome surface because `iab` was unavailable in this session; that live inspection confirmed the visible shell links, search field, and recovery actions on the standalone route.
- Desktop captures were measured from the PNG outputs at `1440×900`.
- The refreshed standalone 404 PNG was recaptured at `1440×900`; the separate browser-control inspection measured a live `1440×731` inner viewport in Chrome.
- The mobile active-search capture did not preserve a full `390×844` raster; the saved PNG measures `382×827`, so the comparison below treats it as a mobile-layout visual check rather than a same-viewport proof.
- The state captures for Empty saved, Connection error, Loading, and No results measure `390×844` in the saved PNGs.

| Surface              | Viewport                            | Approved reference                                          | Implementation capture                                       | Hierarchy                                                                                                                                          | Spacing/crop                                                                                                                                           | Interaction/accessibility                                                                         | Disposition                                                                                                                                            |
| -------------------- | ----------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Home                 | 1440×900                            | `artifacts/redesign-approved/home-desktop.png`              | `artifacts/design-qa/redesign/home-desktop.png`              | Header, genre rail, cinematic hero title and rail order match the approved information sequence.                                                   | Hero remains within the content frame; rail starts below the fold without horizontal document overflow.                                                | Carousel controls retain labels and the active slide indicator.                                   | Accepted — no high-impact mismatch observed.                                                                                                           |
| Movie detail         | 1440×900                            | `artifacts/redesign-approved/movie-detail-desktop.png`      | `artifacts/design-qa/redesign/movie-detail-desktop.png`      | Hero leads into facts, cast and secondary content as approved.                                                                                     | Backdrop crop keeps copy legible and the facts surface begins below the hero.                                                                          | Detail links and cast actions remain keyboard reachable.                                          | Accepted — re-captured after the vertical-layout correction; no high-impact mismatch observed.                                                         |
| Actor detail         | 1440×900                            | `artifacts/redesign-approved/actor-detail-desktop.png`      | `artifacts/design-qa/redesign/actor-detail-desktop.png`      | Portrait, editorial biography, personal facts, Known For and credits preserve the approved order.                                                  | Known For uses the landscape rail without moving its heading into the scroller.                                                                        | Biography disclosure and profile links remain semantic controls.                                  | Accepted — no high-impact mismatch observed.                                                                                                           |
| Search catalogue     | 1440×900                            | `artifacts/redesign-approved/catalog-search-desktop.png`    | `artifacts/design-qa/redesign/catalog-search-desktop.png`    | Search result heading precedes filters and result cards.                                                                                           | Cards stay within the desktop content column.                                                                                                          | Filter and result controls preserve accessible names.                                             | Accepted — no high-impact mismatch observed.                                                                                                           |
| Mobile active search | Mobile layout; PNG measured 382×827 | `artifacts/redesign-approved/home-mobile-search-active.png` | `artifacts/design-qa/redesign/home-mobile-search-active.png` | Expanded search is directly under the compact header while the hero remains readable.                                                              | Search controls fit one mobile row; persistent bottom navigation is visible in the capture.                                                            | Search field, open trigger, and Close affordance are all visible.                                 | Accepted — no high-impact mismatch observed, but not treated as a same-viewport proof.                                                                 |
| Loading              | 390×844                             | `artifacts/redesign-approved/state-loading.png`             | `artifacts/design-qa/redesign/state-loading.png`             | Loading status sits in the main-content region.                                                                                                    | Empty surface retains header and bottom-navigation spacing.                                                                                            | Status copy is exposed with a live status role.                                                   | Accepted — no high-impact mismatch observed.                                                                                                           |
| Connection error     | 390×844                             | `artifacts/redesign-approved/state-error.png`               | `artifacts/design-qa/redesign/state-error.png`               | Eyebrow, recovery title, explanatory copy and actions match the approved recovery order.                                                           | Primary retry and saved-movies action fit the small viewport.                                                                                          | Recovery actions are distinct labeled controls.                                                   | Accepted — no high-impact mismatch observed.                                                                                                           |
| No results           | 390×844                             | `artifacts/redesign-approved/state-no-results.png`          | `artifacts/design-qa/redesign/state-no-results.png`          | Query heading, result count, empty state and recovery actions stay ordered.                                                                        | Copy wraps without clipping; bottom navigation remains clear.                                                                                          | Clear filters and browse links are visible actions.                                               | Accepted — no high-impact mismatch observed.                                                                                                           |
| Empty saved          | 390×844                             | `artifacts/redesign-approved/state-empty-saved.png`         | `artifacts/design-qa/redesign/state-empty-saved.png`         | Saved heading precedes the first-list message and explore action.                                                                                  | The empty state remains centered in the usable area above navigation.                                                                                  | Explore movies action and guidance copy are retained.                                             | Accepted — no high-impact mismatch observed.                                                                                                           |
| Not found            | 1440×900                            | `artifacts/redesign-approved/state-404.png`                 | `artifacts/design-qa/redesign/state-404.png`                 | Desktop shell, primary navigation, search field, hero-scale `404`, recovery heading, and both approved actions appear in the standalone hierarchy. | The page now reads as a full-bleed dark cinematic stage with the recovery copy anchored left and the decorative scene occupying the right hero column. | `Back to home` and `Browse movies` remain visible recovery links in the standalone route capture. | Accepted — refreshed from the real `404.html` route; browser-control inspection also confirmed shell visibility and no remaining high-impact mismatch. |

Evidence limit: screenshot comparison supports visual hierarchy, crop, and visible control clarity; keyboard navigation, reduced motion, focus restoration, theme persistence and overflow are covered by the automated responsive suite rather than screenshots alone.
