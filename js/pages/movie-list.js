'use strict';

import { createFilterBar } from '../components/filter-bar.js';
import {
  renderConnectionError,
  renderEmptyFavorites,
  renderError,
  renderLoadingState,
  renderNoResults,
} from '../components/view-state.js';
import { clear, element } from '../dom.js';
import { getFavorites } from '../favorites.js';
import { listUrl, readListState } from '../url-state.js';
import { connectShell, createPageRuntime, endPage, renderMovieGrid } from './page-runtime.js';

const DISCOVER_SORT = {
  'popularity.desc': 'popularity.desc',
  'rating.desc': 'vote_average.desc',
  'release.desc': 'primary_release_date.desc',
  'title.asc': 'original_title.asc',
};

function headingFor(state) {
  if (state.kind === 'search') return `Results for “${state.query}”`;
  if (state.kind === 'favorites') return 'Saved movies';
  return `All ${state.name} Movies`;
}

function clearFilters(state) {
  return {
    ...state,
    ...(state.kind === 'favorites' ? { genre: null, language: null } : {}),
    year: null,
    minRating: null,
    sort: 'popularity.desc',
  };
}

function filterBarFor(runtime, state, genres) {
  return createFilterBar(state, {
    genres,
    onApply: (nextState) => runtime.navigate(listUrl(nextState)),
    onClear: () => runtime.navigate(listUrl(clearFilters(state))),
  });
}

function syncMobileFilterSheet(runtime, state, genres) {
  const sidebar = document.querySelector('app-sidebar');
  if (!sidebar) return;
  sidebar.catalogueFilters = {
    state,
    genres,
    onApply: (nextState) => runtime.navigate(listUrl(nextState)),
    onClear: () => runtime.navigate(listUrl(clearFilters(state))),
  };
}

function catalogueHeader(runtime, state, genres, totalResults) {
  const header = element('header', { className: 'catalogue-header' }, [
    element('h1', { className: 'heading', text: headingFor(state) }),
  ]);
  if (Number.isFinite(Number(totalResults))) {
    const count = Number(totalResults);
    header.append(element('p', { className: 'catalogue-count', text: resultCountLabel(count) }));
  }
  runtime.content.append(header, filterBarFor(runtime, state, genres));
}

function resultCountLabel(count) {
  return `${count} ${count === 1 ? 'result' : 'results'} found`;
}

function updateCatalogueCount(runtime, count) {
  const countNode = runtime.content.querySelector('.catalogue-count');
  if (countNode) countNode.textContent = resultCountLabel(count);
}

function hasLocalFilters(state) {
  return (
    (state.kind === 'search' && state.minRating !== null) ||
    (state.kind === 'favorites' &&
      (state.genre != null || state.language != null || state.year !== null || state.minRating !== null))
  );
}

function discoveryFilters(state) {
  return {
    ...(state.kind === 'genre' ? { with_genres: state.genre } : {}),
    ...(state.kind === 'language' ? { with_original_language: state.language } : {}),
    ...(state.year ? { primary_release_year: state.year } : {}),
    ...(state.minRating !== null ? { 'vote_average.gte': state.minRating } : {}),
    sort_by: DISCOVER_SORT[state.sort] ?? 'popularity.desc',
  };
}

async function loadPage(runtime, state, page = 1) {
  if (state.kind === 'search') {
    return runtime.client.searchMovies(state.query, page, state.year ? { year: state.year } : {});
  }
  if (state.kind === 'genre' || state.kind === 'language') {
    return runtime.client.discoverMovies(discoveryFilters(state), page);
  }
  const results = await Promise.allSettled(
    getFavorites(runtime.storage).map((id) => runtime.client.getMovie(Number(id))),
  );
  return {
    results: results.filter((result) => result.status === 'fulfilled').map((result) => result.value),
    total_pages: 1,
    total_results: results.filter((result) => result.status === 'fulfilled').length,
  };
}

function localCatalogueOrder(movies, state) {
  const filtered = movies.filter((movie) => {
    if (state.kind === 'favorites') {
      const movieGenreIds = new Set(
        movie.genres?.length ? movie.genres.map((genre) => genre.id) : (movie.genreIds ?? []),
      );
      if (state.genre != null && !movieGenreIds.has(state.genre)) return false;
      if (state.language != null && movie.originalLanguage !== state.language) return false;
      if (state.year !== null && movie.releaseYear !== String(state.year)) return false;
    }
    return state.minRating === null || (movie.rating !== null && movie.rating >= state.minRating);
  });
  if (state.sort === 'title.asc') return filtered.sort((left, right) => left.title.localeCompare(right.title));
  if (state.sort === 'rating.desc') {
    return filtered.sort((left, right) => (right.rating ?? -1) - (left.rating ?? -1));
  }
  if (state.sort === 'release.desc') {
    return filtered.sort((left, right) => {
      const leftKnown = Boolean(left.releaseDate);
      const rightKnown = Boolean(right.releaseDate);
      if (!leftKnown && !rightKnown) return left.title.localeCompare(right.title) || left.id - right.id;
      if (!leftKnown) return 1;
      if (!rightKnown) return -1;
      return (
        right.releaseDate.localeCompare(left.releaseDate) || left.title.localeCompare(right.title) || left.id - right.id
      );
    });
  }
  return filtered.sort((left, right) => {
    const popularityDifference = (right.popularity ?? -1) - (left.popularity ?? -1);
    return popularityDifference || left.title.localeCompare(right.title) || left.id - right.id;
  });
}

function renderRows(payload, runtime, state, genreMap, { featureFirst = false, onEmptyFavorites } = {}) {
  return renderMovieGrid(payload, runtime, 'result-list', {
    variant: 'result',
    genreMap,
    featureFirst,
    preserveMovieDetails: state.kind === 'favorites',
    transformMovies: (movies) =>
      state.kind === 'search' || state.kind === 'favorites' ? localCatalogueOrder(movies, state) : movies,
    onFavoriteChange:
      state.kind === 'favorites'
        ? ({ card, saved }) => {
            if (saved) return;
            const container = card.parentElement;
            card.remove();
            updateCatalogueCount(runtime, container?.childElementCount ?? 0);
            if (!container?.childElementCount) onEmptyFavorites?.(container);
          }
        : undefined,
  });
}

function loadingView(runtime, state) {
  clear(runtime.content);
  runtime.content.setAttribute('aria-busy', 'true');
  catalogueHeader(runtime, state, [], null);
  syncMobileFilterSheet(runtime, state, []);
  runtime.content.append(renderLoadingState());
}

export async function renderMovieList(runtime) {
  const state = readListState(runtime.url);
  if (state.kind === 'invalid') {
    clear(runtime.content).append(renderError({ message: 'Choose a valid movie list to continue.' }));
    endPage(runtime);
    return;
  }

  loadingView(runtime, state);
  try {
    const [payload, genrePayload] = await Promise.all([
      loadPage(runtime, state),
      Promise.resolve(runtime.loadGenres()).catch(() => ({ genres: [] })),
    ]);
    const genres = Array.isArray(genrePayload?.genres) ? genrePayload.genres : [];
    const genreMap = new Map(genres.map((genre) => [Number(genre.id), genre.name]));
    const localFilters = hasLocalFilters(state);
    const totalPages = Number(payload.total_pages);
    clear(runtime.content);
    catalogueHeader(runtime, state, genres, localFilters ? 0 : (payload.total_results ?? payload.results?.length ?? 0));
    syncMobileFilterSheet(runtime, state, genres);

    if (!Array.isArray(payload.results) || payload.results.length === 0) {
      runtime.content.append(
        state.kind === 'favorites' && getFavorites(runtime.storage).length === 0
          ? renderEmptyFavorites()
          : renderNoResults({ onClear: () => runtime.navigate(listUrl(clearFilters(state))) }),
      );
      return;
    }

    let rows;
    const showEmptyFavorites = () =>
      rows.replaceWith(
        getFavorites(runtime.storage).length === 0
          ? renderEmptyFavorites()
          : renderNoResults({ onClear: () => runtime.navigate(listUrl(clearFilters(state))) }),
      );
    rows = renderRows(payload, runtime, state, genreMap, {
      featureFirst: true,
      onEmptyFavorites: showEmptyFavorites,
    });
    const hasMorePages = totalPages > 1;
    if (!rows.childElementCount && !hasMorePages) {
      runtime.content.append(renderNoResults({ onClear: () => runtime.navigate(listUrl(clearFilters(state))) }));
      return;
    }
    runtime.content.append(rows);
    if (localFilters) updateCatalogueCount(runtime, rows.childElementCount);

    let page = 1;
    let loadedPayload = { ...payload, results: [...payload.results] };
    const announcement = element('p', {
      className: 'visually-hidden',
      attrs: { 'data-results-announcement': '', role: 'status', 'aria-live': 'polite' },
    });
    runtime.content.append(announcement);
    if (hasMorePages) {
      const more = element('button', {
        className: 'btn load-more',
        text: 'Load more',
        attrs: { type: 'button', 'data-load-more': '' },
      });
      more.addEventListener('click', async () => {
        const scrollY = window.scrollY;
        const nextPage = page + 1;
        more.disabled = true;
        try {
          const next = await loadPage(runtime, state, nextPage);
          const previousCount = rows.childElementCount;
          loadedPayload = {
            ...next,
            results: [...loadedPayload.results, ...(Array.isArray(next.results) ? next.results : [])],
          };
          const nextRows = renderRows(loadedPayload, runtime, state, genreMap, {
            featureFirst: true,
            onEmptyFavorites: showEmptyFavorites,
          });
          const count = Math.max(0, nextRows.childElementCount - previousCount);
          rows.replaceWith(nextRows);
          rows = nextRows;
          page = nextPage;
          announcement.textContent = `${count} more movie${count === 1 ? '' : 's'} loaded.`;
          if (localFilters) updateCatalogueCount(runtime, rows.childElementCount);
          window.scrollTo({ top: scrollY });
          if (page >= Number(next.total_pages ?? payload.total_pages)) {
            more.remove();
            if (!rows.childElementCount) {
              rows.replaceWith(renderNoResults({ onClear: () => runtime.navigate(listUrl(clearFilters(state))) }));
            }
          }
        } catch {
          more.disabled = false;
          announcement.textContent = 'More movies could not be loaded. Try again.';
        } finally {
          if (more.isConnected) more.disabled = false;
        }
      });
      runtime.content.append(more);
    }
  } catch {
    clear(runtime.content).append(renderConnectionError({ onRetry: () => renderMovieList(runtime) }));
  } finally {
    endPage(runtime);
  }
}

if (document.querySelector('[data-page="movie-list"]')) {
  const runtime = createPageRuntime();
  connectShell(runtime);
  renderMovieList(runtime);
}
