'use strict';

import { favoritesUrl, mediaTypeOf, moviesUrl, pageName, seriesUrl } from '../url-state.js';

export const ROUTES = Object.freeze([
  { id: 'home', label: 'Home', href: './index.html', icon: 'home' },
  { id: 'movies', label: 'Movies', href: moviesUrl(), icon: 'movie' },
  { id: 'series', label: 'Series', href: seriesUrl(), icon: 'tv' },
  { id: 'saved', label: 'Saved', href: favoritesUrl(), icon: 'bookmark' },
]);

export function isCurrentNavigationRoute(route) {
  const current = new URL(window.location.href);
  const page = pageName(current);
  if (route.id === 'home') return page === 'index';
  if (!['movie-list', 'tv-list', 'all-list'].includes(page)) return false;
  const saved = current.searchParams.get('view') === 'favorites' && !current.searchParams.get('query');
  if (saved) return route.id === 'saved';
  // A search for everything belongs to neither section.
  return route.id === { movie: 'movies', tv: 'series' }[mediaTypeOf(current)];
}
