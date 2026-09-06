'use strict';

import { element } from '../dom.js';
import { isCurrentNavigationRoute } from './nav-route.js';

const ROUTES = [
  { id: 'home', label: 'Home', href: './index.html', icon: 'home' },
  { id: 'movies', label: 'Movies', href: './movie-list.html?genre=28&name=Action', icon: 'movie' },
  { id: 'genres', label: 'Genres', href: '#movie-filters', icon: 'category', opensFilters: true },
  { id: 'saved', label: 'Saved', href: './movie-list.html?view=favorites', icon: 'bookmark' },
];

function navLink(route) {
  const anchor = element('a', {
    className: 'nav-link',
    text: route.label,
    attrs: {
      href: route.href,
      'data-icon': route.icon,
      ...(isCurrentNavigationRoute(route) ? { 'aria-current': 'page' } : {}),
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
