'use strict';

function isHomeRoute(url) {
  return url.pathname === '/' || url.pathname.endsWith('/index.html');
}

function isMovieListRoute(url) {
  return url.pathname.endsWith('/movie-list.html');
}

export function isCurrentNavigationRoute(route) {
  const current = new URL(window.location.href);

  if (route.id === 'home') return isHomeRoute(current) && !current.search && !current.hash;
  if (!isMovieListRoute(current)) return false;
  if (route.id === 'movies') return current.searchParams.get('view') !== 'favorites';
  if (route.id === 'saved') return current.searchParams.get('view') === 'favorites';
  return false;
}
