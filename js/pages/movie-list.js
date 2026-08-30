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

function clearOptionalFilters(state) {
  return { ...state, year: null, minRating: null, sort: 'popularity.desc' };
}

function filterBarFor(runtime, state, genres) {
  return createFilterBar(state, {
    genres,
    onApply: (nextState) => runtime.navigate(listUrl(nextState)),
    onClear: () => runtime.navigate(listUrl(clearOptionalFilters(state))),
  });
}

function syncMobileFilterSheet(runtime, state, genres) {
  const sidebar = document.querySelector('app-sidebar');
  if (!sidebar) return;
  sidebar.catalogueFilters = {
    state,
    genres,
    onApply: (nextState) => runtime.navigate(listUrl(nextState)),
    onClear: () => runtime.navigate(listUrl(clearOptionalFilters(state))),
  };
}

function catalogueHeader(runtime, state, genres, totalResults) {
  const header = element('header', { className: 'catalogue-header' }, [
    element('h1', { className: 'heading', text: headingFor(state) }),
  ]);
  if (Number.isFinite(Number(totalResults))) {
    const count = Number(totalResults);
    header.append(
      element('p', { className: 'catalogue-count', text: `${count} ${count === 1 ? 'result' : 'results'} found` }),
    );
  }
  runtime.content.append(header, filterBarFor(runtime, state, genres));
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
  const filtered =
    state.minRating === null
      ? [...movies]
      : movies.filter((movie) => movie.rating !== null && movie.rating >= state.minRating);
  if (state.sort === 'title.asc') return filtered.sort((left, right) => left.title.localeCompare(right.title));
  if (state.sort === 'rating.desc') {
    return filtered.sort((left, right) => (right.rating ?? -1) - (left.rating ?? -1));
  }
  if (state.sort === 'release.desc') {
    return filtered.sort((left, right) => Number(right.releaseYear) - Number(left.releaseYear));
  }
  return filtered;
}

function renderRows(payload, runtime, state, genreMap, { featureFirst = false, onEmptyFavorites } = {}) {
  return renderMovieGrid(payload, runtime, 'result-list', {
    variant: 'result',
    genreMap,
    featureFirst,
    transformMovies:
      state.kind === 'search' || state.kind === 'favorites'
        ? (movies) => localCatalogueOrder(movies, state)
        : undefined,
    onFavoriteChange:
      state.kind === 'favorites'
        ? ({ card, saved }) => {
            if (saved) return;
            const container = card.parentElement;
            card.remove();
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
    clear(runtime.content);
    catalogueHeader(runtime, state, genres, payload.total_results ?? payload.results?.length ?? 0);
    syncMobileFilterSheet(runtime, state, genres);

    if (!Array.isArray(payload.results) || payload.results.length === 0) {
      runtime.content.append(
        state.kind === 'favorites'
          ? renderEmptyFavorites()
          : renderNoResults({ onClear: () => runtime.navigate(listUrl(clearOptionalFilters(state))) }),
      );
      return;
    }

    let rows;
    const showEmptyFavorites = () => rows.replaceWith(renderEmptyFavorites());
    rows = renderRows(payload, runtime, state, genreMap, {
      featureFirst: true,
      onEmptyFavorites: showEmptyFavorites,
    });
    if (!rows.childElementCount) {
      runtime.content.append(
        renderNoResults({ onClear: () => runtime.navigate(listUrl(clearOptionalFilters(state))) }),
      );
      return;
    }
    runtime.content.append(rows);

    let page = 1;
    const announcement = element('p', {
      className: 'visually-hidden',
      attrs: { 'data-results-announcement': '', role: 'status', 'aria-live': 'polite' },
    });
    runtime.content.append(announcement);
    if (Number(payload.total_pages) > 1) {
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
          const nextRows = renderRows(next, runtime, state, genreMap);
          const count = nextRows.childElementCount;
          rows.append(...nextRows.children);
          page = nextPage;
          announcement.textContent = `${count} more movie${count === 1 ? '' : 's'} loaded.`;
          window.scrollTo({ top: scrollY });
          if (page >= Number(next.total_pages ?? payload.total_pages)) more.remove();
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
