# MovieVerse Minimal Cinematic Redesign

## Status

Approved by the product owner on 2026-08-25.

This document is the implementation source of truth for the complete MovieVerse visual redesign. The approved images in `artifacts/redesign-approved/` define composition and visual intent. This specification defines behavior, content, responsive rules, accessibility, and any details that cannot be trusted to generated-image text.

## Objective

Redesign MovieVerse as a modern, minimal movie-discovery experience with subtle streaming-product cues while preserving every existing workflow:

- discover popular, trending, upcoming, and top-rated movies;
- search the TMDb catalogue;
- filter by genre and language;
- open movie and actor details;
- save and remove local favorites;
- use shareable URL state;
- switch between light and dark themes;
- recover from loading, empty, error, and not-found states.

The redesign must remain a static HTML, CSS, and JavaScript application using the current Web Components and page controllers. It must not introduce accounts, subscriptions, profiles, or a production framework.

## Approved Visual References

| Surface | Reference |
| --- | --- |
| Home, desktop | `artifacts/redesign-approved/home-desktop.png` |
| Movie detail, desktop | `artifacts/redesign-approved/movie-detail-desktop.png` |
| Actor detail, desktop | `artifacts/redesign-approved/actor-detail-desktop.png` |
| Catalogue and search, desktop | `artifacts/redesign-approved/catalog-search-desktop.png` |
| Mobile navigation and active search | `artifacts/redesign-approved/home-mobile-search-active.png` |
| Loading | `artifacts/redesign-approved/state-loading.png` |
| Connection error | `artifacts/redesign-approved/state-error.png` |
| No results | `artifacts/redesign-approved/state-no-results.png` |
| Empty favorites | `artifacts/redesign-approved/state-empty-saved.png` |
| 404 | `artifacts/redesign-approved/state-404.png` |

The references use fictional content only to communicate layout. Production screens continue to render normalized TMDb data. Generated-image spelling, dates, counts, icon choices, and mock metadata are not normative; the copy and behavior in this specification are authoritative.

## Design Principles

1. **Content first.** Backdrops, posters, titles, and useful metadata carry the interface. Chrome stays quiet.
2. **One primary action.** Each focused region has one crimson primary action and at most one quiet secondary action.
3. **Separation through rhythm.** Spacing, alignment, typography, gradients, and hairlines take precedence over cards and shadows.
4. **Minimal streaming cues.** Use cinematic hero imagery, horizontal rails, near-black surfaces, and red active states without copying another service's branding or proprietary patterns.
5. **Progressive detail.** Default cards stay compact. Pointer hover or keyboard focus may reveal a richer preview; touch users navigate directly to detail pages.
6. **Stable responsive behavior.** Mobile reorganizes the same information rather than removing functionality.

## Visual System

### Color

- Dark background: `#08090B`.
- Dark secondary surface: approximately `#151518`.
- Dark primary text: warm off-white, not pure white for large fields.
- Dark secondary text: cool neutral gray with at least 4.5:1 contrast at body sizes.
- Primary accent: MovieVerse crimson `#E50932` or the nearest existing brand token.
- Rating accent: retain the existing rating color unless contrast testing requires adjustment.
- Light theme: preserve the same semantic hierarchy with warm off-white page surfaces, dark text, restrained crimson, and low-contrast neutral separators.

Crimson is reserved for the active route, focused selection, rating star, primary action, and destructive or removal emphasis where appropriate. It must not become a large background color.

### Typography

- Use one contemporary sans-serif family throughout the product. The implementation may retain Poppins if it matches the references after QA.
- Body text: 14–16px, line height 1.45–1.65.
- Supporting labels: no smaller than 12px and never the only carrier of essential information.
- Desktop display titles: responsive and capped so they do not dominate the viewport.
- Long biography and synopsis lines: maximum readable measure of about 65 characters.
- Use uppercase only for short eyebrows and status labels.

### Shape, elevation, and motion

- Default corner radius: 6–10px.
- Posters may use the same radius; full surfaces do not become rounded floating containers.
- Shadows are limited to expanded hover previews and overlays that must sit above adjacent cards.
- Motion duration: roughly 180–260ms with an ease-out curve.
- Respect `prefers-reduced-motion`; remove transform-heavy transitions and automatic carousel movement.

### Icons

- Use the existing Material Symbols or another already-approved icon source consistently.
- Icons require accessible names when no visible label is present.
- No emoji, handcrafted SVG approximations, or unrelated account/profile icons.

## Global Application Shell

### Desktop header

- Fixed or sticky near-black header.
- MOVIEVERSE wordmark at the left.
- Routes: Home, Movies, Genres, Saved.
- Centered search field with placeholder `Search movies, actors, genres…`.
- Persistent theme toggle with an accessible label reflecting the action, for example `Switch to light theme`.
- No profile or account control.
- Active route uses a thin crimson underline.

### Mobile header and navigation

- Compact sticky top row with wordmark, persistent theme toggle, and search trigger.
- Fixed bottom navigation with Home, Movies, Genres, and Saved. Each item has an icon and visible label with a minimum 44px touch target.
- The active route uses crimson; inactive routes remain clearly legible.
- When search is active, it expands into a full-width field directly below the top row. The search trigger becomes a close action. Content moves down rather than being hidden.
- The bottom navigation stays available while search is active.
- Catalogue filters open in a bottom sheet on small screens; the sheet traps focus, has a visible close action, and applies or clears filters explicitly.

## Home

Reference: `artifacts/redesign-approved/home-desktop.png`.

### Featured carousel

- Full-bleed backdrop beneath the global header with a strong left-to-right and bottom gradient.
- Content includes optional eyebrow, title, year, runtime, rating, genres, a synopsis clamped to two or three lines, `More info`, and `Save` or `Saved`.
- `More info` is the primary crimson action. Save is quiet and communicates pressed state through `aria-pressed`.
- Previous and next controls, progress dots, and `current / total` appear along the lower hero edge.
- Carousel changes update the active dot, count, controls, content, and save state together.
- Carousel controls are keyboard accessible. Automatic advancement is not required.

### Collections

- Horizontal poster rails continue below the hero.
- The first approved rail is Trending now; existing popular, upcoming, and top-rated collections remain available below it.
- Plain-text genre links appear after the first discovery rail on desktop where space allows.
- Cards show poster, title, year, rating, and bookmark.

### Expanded movie preview

- On fine pointers, hovering a card after a short intent delay or focusing it with the keyboard expands an anchored wide preview.
- Preview content: backdrop, title, year, runtime, rating, genres, brief synopsis, `Details`, and Save.
- The preview overlays adjacent content without reflowing the entire rail and stays within the viewport.
- Moving focus into the preview keeps it open. Escape closes it and returns focus to the originating card.
- Touch devices do not use the hover preview; tapping a card opens details and the bookmark remains a separate control.

## Movie Detail

Reference: `artifacts/redesign-approved/movie-detail-desktop.png`.

- The opening region combines poster, cinematic backdrop, title, rating, year, runtime, certification, genres, tagline, synopsis, trailer action, save state, and social links.
- The right side of the backdrop contains no facts text that would compete with imagery.
- Below the hero, a solid near-black surface holds a two-column row:
  - left: Top cast horizontal rail;
  - right: Details list.
- Details include Director, Writers when provided, release date, original language, budget, revenue, and production companies. Missing financial values display `Undisclosed` rather than zero.
- Cast uses rectangular portraits with actor and character names.
- Pointer hover or keyboard focus expands one cast entry into an anchored preview with portrait, name, character, short biography excerpt, and `View profile`.
- Touch users open the actor detail directly.
- Trailers & clips, Keywords, and More like this follow as separate lightweight sections.
- Existing YouTube CSP restrictions and safe embed behavior remain intact.

## Actor Detail

Reference: `artifacts/redesign-approved/actor-detail-desktop.png`.

- Solid near-black editorial layout with a tall portrait on the left.
- Main column includes actor label, name, social destinations, optional popularity/rating-like metadata only if semantically correct, and Biography.
- Personal details are separated by a vertical rule and hairline rows. They include department, birthday and age, birthplace, gender when provided, known-credit count, and alternate names.
- Known for uses four landscape stills with movie title, year, character, and rating.
- Pointer hover or keyboard focus reveals a lower overlay with short synopsis, Save, and `View movie`.
- Acting credits use a chronological, year-grouped timeline with linked titles and character names. It must not become a dense three-column spreadsheet.
- Long biography content remains readable and may use a `Read full biography` disclosure on smaller screens.

## Catalogue, Search, Filters, and Favorites

Reference: `artifacts/redesign-approved/catalog-search-desktop.png`.

The existing `movie-list.html` route remains the shared surface for query, genre, language, and favorites states.

### Search state

- The active query appears in a clear page heading with result count.
- Horizontal filter controls include Movies or Saved context, Genre, Language, Release year, Rating, Sort, and Clear.
- The first result may use a wide featured row; subsequent results use compact horizontal rows with thumbnail, title, year, runtime, rating, genres, synopsis, Save, and Details.
- Related matches may appear in a compact poster strip when real result data supports it. This is optional and must not require new API calls during the first implementation pass.
- Pointer hover or keyboard focus reveals row actions with subtle graphite elevation.

### Genre and language states

- Use the same header and filter structure with the state name and result count.
- Existing URL parameters remain the source of truth and back/forward navigation stays functional.

### Favorites state

- Saved uses the same result architecture and filters only the local favorite IDs.
- Remove-from-saved is explicit and updates the UI without navigating.
- Empty favorites use the approved empty state and `Explore movies` action.

### Pagination

- Retain the existing load-more behavior unless implementation analysis proves numbered pagination is already available from the API layer at no added complexity.
- Loading more preserves scroll position and announces added results to assistive technology.

## Theme

- Preserve current local theme persistence.
- Theme toggle is always visible in the desktop and mobile header.
- Accessible name describes the resulting action.
- Light and dark modes use the same structure, hierarchy, and imagery. Theme changes do not trigger navigation or data refetching.
- System preference supplies the initial default only when the user has not made a choice.

## System States

### Loading

Reference: `artifacts/redesign-approved/state-loading.png`.

- Keep shell and filters stable.
- Reserve poster and text geometry with skeletons to prevent layout shift.
- Announce `Loading movies…` through an appropriate live region.
- Do not use percentages or replace the whole page with one spinner.

### Connection or API error

Reference: `artifacts/redesign-approved/state-error.png`.

- Exact eyebrow: `Connection problem`.
- Heading: `We couldn’t load the movies`.
- Message: `Check your connection and try again. Your saved movies are still available on this device.`
- Primary action: `Try again`; secondary action: `View saved movies`.
- Generated-image spelling mistakes are not part of the approved copy.

### No results

Reference: `artifacts/redesign-approved/state-no-results.png`.

- Keep query and active filters visible.
- Heading: `No movies found`.
- Message: `Try another title or remove some filters.`
- Primary action: `Clear filters`; secondary action: `Browse popular movies`.

### Empty favorites

Reference: `artifacts/redesign-approved/state-empty-saved.png`.

- Heading: `Your list is ready for its first movie`.
- Message: `Save movies you want to watch and find them here on any visit.`
- Primary action: `Explore movies`.
- Supporting line: `Use the bookmark icon on any movie.`

### Not found

Reference: `artifacts/redesign-approved/state-404.png`.

- Eyebrow: `Scene not found`.
- Heading: `This page didn’t make the final cut`.
- Message: `The link may be outdated or the page may have moved.`
- Primary action: `Back to home`; secondary action: `Browse movies`.

## Responsive Rules

- Desktop target: 1280px and wider, with references composed near 1440px.
- Tablet: 768–1279px. Reduce grid columns, keep header search, and stack secondary facts beneath primary content when necessary.
- Mobile: below 768px. Use bottom navigation, active-search expansion, single-column hero/detail content, horizontal rails, and bottom-sheet filters.
- No document-level horizontal overflow. Rails may scroll horizontally inside their own region.
- Sticky elements must not cover focused controls or anchor destinations.
- Poster and backdrop crops use `object-fit: cover` with sensible focal positions.

## Accessibility

- Meet WCAG 2.2 AA contrast for text and controls.
- Preserve the skip link and one main landmark per page.
- All interactive elements work with keyboard only.
- Focus indicators are visible against dark and image-backed surfaces.
- Hover previews have equivalent focus behavior and are not required to access content.
- Buttons expose correct names, pressed states, expanded states, and disabled states.
- Carousels use meaningful labels and do not trap focus.
- Dynamic search, filter, loading, favorites, and load-more updates use restrained live-region announcements.
- Respect reduced motion and avoid autoplaying media.

## Data and Behavior Boundaries

- TMDb remains the sole remote content source.
- Favorites and theme remain localStorage-backed.
- URL parameters remain authoritative for search, genre, language, and favorites views.
- Normalizers remain responsible for nullable TMDb values.
- The redesign does not add authentication, server state, analytics, or new third-party APIs.
- Fictional content from the mockups is never shipped as production data.

## Implementation Boundaries

- Reuse the existing page controllers and Web Components where behavior already exists.
- Refactor shared visual primitives only when needed for the approved shell, movie preview, filter bar, cast preview, state views, and responsive navigation.
- Keep files focused; do not expand `css/style.css` indefinitely if a small set of imported component-level styles makes review and testing clearer.
- Do not remove existing accessibility, metadata, publication, CSP, or Neocities behavior.
- Preserve all existing routes and shareable URLs.

## Verification Criteria

Implementation is complete only when:

1. Home, movie detail, actor detail, catalogue/search/favorites, mobile navigation, and all five system states match the approved hierarchy and visual tokens.
2. Existing functionality remains available on desktop and mobile.
3. Hover previews have keyboard equivalents and touch fallbacks.
4. Theme switching is visible, persistent, and does not refetch data.
5. No page has document-level horizontal overflow at 390px, 768px, 1280px, or 1440px.
6. Unit, HTML validation, publication validation, and end-to-end tests pass.
7. Browser QA covers dark and light themes, keyboard navigation, reduced motion, empty/error states, and representative TMDb null values.
8. Rendered screenshots are compared against the approved references at matching viewports, with differences reviewed rather than assumed acceptable.
