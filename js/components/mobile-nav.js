'use strict';

import { element } from '../dom.js';

const ROUTES = [
  { label: 'Home', href: './index.html', icon: 'home' },
  { label: 'Movies', href: './movie-list.html?genre=28&name=Action', icon: 'movie' },
  { label: 'Genres', href: '#movie-filters', icon: 'category', opensFilters: true },
  { label: 'Saved', href: './movie-list.html?view=favorites', icon: 'bookmark' },
];

function isCurrentRoute(href) {
  const route = new URL(href, window.location.href);
  const current = new URL(window.location.href);
  const routeIsHome = route.pathname.endsWith('/index.html') && !route.hash;
  const currentIsHome = current.pathname === '/' || current.pathname.endsWith('/index.html');
  if (routeIsHome && currentIsHome) return route.search === current.search;
  return route.pathname === current.pathname && route.search === current.search && !route.hash;
}

function navLink(route) {
  const anchor = element('a', {
    className: 'nav-link',
    text: route.label,
    attrs: {
      href: route.href,
      'data-icon': route.icon,
      ...(isCurrentRoute(route.href) ? { 'aria-current': 'page' } : {}),
    },
  });
  if (route.opensFilters) {
    anchor.addEventListener('click', (event) => {
      event.preventDefault();
      anchor.dispatchEvent(new CustomEvent('movieverse:menu-toggle', { bubbles: true }));
    });
  }
  return anchor;
}

export class MobileNav extends HTMLElement {
  connectedCallback() {
    const list = element(
      'ul',
      { className: 'nav-list' },
      ROUTES.map((route) => element('li', { className: 'nav-item' }, [navLink(route)])),
    );
    this.replaceChildren(
      element('nav', { className: 'mobile-nav', attrs: { 'aria-label': 'Mobile navigation' } }, [list]),
    );
  }
}
