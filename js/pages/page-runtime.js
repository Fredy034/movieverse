'use strict';

import { createTmdbClient } from '../api.js';
import '../components/register.js';
import { createMovieCard } from '../components/movie-card.js';
import { createPreviewLoader } from '../components/movie-preview.js';
import { loadingRegion } from '../components/skeleton.js';
import { clear, element } from '../dom.js';
import { isFavorite, toggleFavorite } from '../favorites.js';
import { browserStorage } from '../storage.js';
import { mediaTypeOf, migrateLegacyState, searchUrl } from '../url-state.js';
import { TMDB_API_KEY } from '../config.js';
import { updateDocumentMetadata } from '../metadata.js';

function sessionStorageOrNull() {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function createPageRuntime(overrides = {}) {
  const runtimeUrl = overrides.url ?? new URL(window.location.href);
  const runtime = {
    client: createTmdbClient({ apiKey: TMDB_API_KEY, cacheStorage: sessionStorageOrNull() }),
    content: document.querySelector('#main-content'),
    storage: browserStorage(),
    url: runtimeUrl,
    navigate: (href) => window.location.assign(href),
    setMetadata: updateDocumentMetadata,
    ...overrides,
  };
  runtime.loadGenres ??= async (mediaType = mediaTypeOf(runtime.url)) => {
    if (mediaType === 'all') {
      const lists = await Promise.all(['movie', 'tv'].map((type) => runtime.loadGenres(type)));
      return { genres: lists.flatMap(({ genres }) => (Array.isArray(genres) ? genres : [])) };
    }
    const payload = await (mediaType === 'tv' ? runtime.client.getTvGenres() : runtime.client.getGenres());
    const sidebar = document.querySelector('app-sidebar');
    sidebar?.setGenres(mediaType, payload.genres);
    return payload;
  };
  runtime.loadMoviePreview ??= createPreviewLoader(runtime.client);
  runtime.loadTvPreview ??= createPreviewLoader(runtime.client, 'tv');
  return runtime;
}

export function migrateCurrentLocation(runtime) {
  const migrated = migrateLegacyState({ url: runtime.url, storage: runtime.storage });
  if (!migrated) return false;
  window.history.replaceState({}, '', migrated.href);
  runtime.url = migrated;
  return true;
}

/** Options that connect any card or save button to this visitor's saved list. */
export function favoriteOptions(runtime, id, mediaType) {
  return {
    favorite: isFavorite(runtime.storage, id, mediaType),
    onToggleFavorite: (titleId) => toggleFavorite(runtime.storage, titleId, mediaType).saved,
  };
}

export function movieCard(movie, runtime, options = {}) {
  return createMovieCard(movie, {
    ...favoriteOptions(runtime, movie.id, movie.mediaType),
    loadPreview: movie.mediaType === 'tv' ? runtime.loadTvPreview : runtime.loadMoviePreview,
    ...options,
  });
}

/** Horizontal list of cards. Keyboard users can jump over it instead of crossing every card. */
export function createRail(cards, { label, id }) {
  const endId = `${id}-end`;
  return element('div', { className: 'rail-wrapper' }, [
    element('a', { className: 'skip-rail', text: `Skip ${label}`, attrs: { href: `#${endId}` } }),
    element('div', { className: 'rail', attrs: { role: 'group', 'aria-label': label } }, cards),
    element('span', { className: 'rail-end', attrs: { id: endId, tabindex: '-1' } }),
  ]);
}

export function beginPage(runtime, message, skeleton) {
  runtime.content.scrollTop = 0;
  runtime.content.setAttribute('aria-busy', 'true');
  clear(runtime.content).append(loadingRegion(message, [skeleton]));
}

export function endPage(runtime) {
  runtime.content.setAttribute('aria-busy', 'false');
}

export function connectShell(runtime) {
  // The menu browses both kinds of title from every page.
  runtime.loadGenres('all').catch(() => {});
  document.querySelector('app-shell')?.addEventListener('movieverse:search', (event) => {
    runtime.navigate(searchUrl(event.detail.query));
  });
}
