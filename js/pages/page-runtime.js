'use strict';

import { createTmdbClient } from '../api.js';
import '../components/register.js';
import { createMovieCard } from '../components/movie-card.js';
import { createPreviewLoader } from '../components/movie-preview.js';
import { clear, element } from '../dom.js';
import { isFavorite, toggleFavorite } from '../favorites.js';
import { normalizeMovie, normalizeMovieCollection } from '../normalizers.js';
import { createQaTmdbClient } from '../qa-fixtures.js';
import { migrateLegacyState, searchUrl } from '../url-state.js';
import { TMDB_API_KEY } from '../config.js';
import { updateDocumentMetadata } from '../metadata.js';

export function createPageRuntime(overrides = {}) {
  const runtimeUrl = overrides.url ?? new URL(window.location.href);
  const runtime = {
    client: createQaTmdbClient(runtimeUrl) ?? createTmdbClient({ apiKey: TMDB_API_KEY }),
    content: document.querySelector('#main-content'),
    storage: localStorage,
    url: runtimeUrl,
    navigate: (href) => window.location.assign(href),
    setMetadata: updateDocumentMetadata,
    ...overrides,
  };
  runtime.loadGenres ??= async () => {
    const payload = await runtime.client.getGenres();
    const sidebar = document.querySelector('app-sidebar');
    if (sidebar) sidebar.genres = Array.isArray(payload.genres) ? payload.genres : [];
    return payload;
  };
  runtime.loadMoviePreview ??= createPreviewLoader(runtime.client);
  return runtime;
}

export function migrateCurrentLocation(runtime) {
  const migrated = migrateLegacyState({ url: runtime.url, storage: runtime.storage });
  if (!migrated) return false;
  window.history.replaceState({}, '', migrated.href);
  runtime.url = migrated;
  return true;
}

export function renderMovieGrid(payload, runtime, className = 'grid-list', options = {}) {
  const grid = element('div', { className });
  const normalized = options.preserveMovieDetails
    ? (Array.isArray(payload?.results) ? payload.results : []).map(normalizeMovie).filter((movie) => movie.id)
    : normalizeMovieCollection(payload);
  const movies = typeof options.transformMovies === 'function' ? options.transformMovies(normalized) : normalized;
  for (const [index, movie] of movies.entries()) {
    let card;
    card = createMovieCard(movie, {
      favorite: isFavorite(runtime.storage, movie.id),
      onToggleFavorite: (id) => {
        const result = toggleFavorite(runtime.storage, id);
        options.onFavoriteChange?.({ card, movie, saved: result.saved });
        return result.saved;
      },
      loadPreview: runtime.loadMoviePreview,
      variant: options.variant,
      genreNames:
        movie.genres?.map((genre) => genre.name).filter(Boolean) ??
        movie.genreIds.map((id) => options.genreMap?.get(id)).filter(Boolean),
    });
    if (options.featureFirst && index === 0) card.dataset.featured = 'true';
    grid.append(card);
  }
  return grid;
}

export function beginPage(runtime, message) {
  runtime.content.scrollTop = 0;
  clear(runtime.content);
  runtime.content.setAttribute('aria-busy', 'true');
  runtime.content.append(element('div', { className: 'view-state', text: message, attrs: { role: 'status' } }));
}

export function endPage(runtime) {
  runtime.content.setAttribute('aria-busy', 'false');
}

export function connectShell(runtime) {
  document.querySelector('app-shell')?.addEventListener('movieverse:search', (event) => {
    runtime.navigate(searchUrl(event.detail.query));
  });
}
