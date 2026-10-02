'use strict';

import { element } from '../dom.js';
import { isCurrentNavigationRoute } from './nav-route.js';
import { materialSymbolsLoaded } from './material-icon.js';

const ROUTES = [
  { id: 'home', label: 'Home', href: './index.html', icon: 'home' },
  { id: 'movies', label: 'Movies', href: './movie-list.html?genre=28&name=Action', icon: 'movie' },
  { id: 'saved', label: 'Saved', href: './movie-list.html?view=favorites', icon: 'bookmark' },
];

function navLink(route) {
  const fallback = !materialSymbolsLoaded();
  const anchor = element('a', {
    className: 'nav-link',
    text: route.label,
    attrs: {
      href: route.href,
      'data-icon': route.icon,
      'data-icon-fallback': fallback ? 'true' : null,
      ...(isCurrentNavigationRoute(route) ? { 'aria-current': 'page' } : {}),
    },
  });
  if (fallback)
    document.fonts?.ready?.then(() => {
      if (materialSymbolsLoaded()) anchor.removeAttribute('data-icon-fallback');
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
