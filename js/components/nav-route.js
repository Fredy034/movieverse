'use strict';

import { favoritesUrl, moviesUrl, pageName } from '../url-state.js';

export const ROUTES = Object.freeze([
  { id: 'home', label: 'Home', href: './index.html', icon: 'home' },
  { id: 'movies', label: 'Movies', href: moviesUrl(), icon: 'movie' },
  { id: 'saved', label: 'Saved', href: favoritesUrl(), icon: 'bookmark' },
]);

export function isCurrentNavigationRoute(route) {
  const current = new URL(window.location.href);
  const page = pageName(current);
  if (route.id === 'home') return page === 'index';
  if (page !== 'movie-list') return false;
  const saved = current.searchParams.get('view') === 'favorites' && !current.searchParams.get('query');
  return route.id === (saved ? 'saved' : 'movies');
}
