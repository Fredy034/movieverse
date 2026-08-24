'use strict';

import { element } from '../dom.js';
import { favoritesUrl } from '../url-state.js';

function navLink(href, label, current) {
  return element('a', {
    className: 'nav-link',
    text: label,
    attrs: { href, ...(current ? { 'aria-current': 'page' } : {}) },
  });
}

export class MobileNav extends HTMLElement {
  connectedCallback() {
    const url = new URL(window.location.href);
    const favorites = url.pathname.endsWith('/movie-list.html') && url.searchParams.get('view') === 'favorites';
    const list = element('ul', { className: 'nav-list' }, [
      element('li', { className: 'nav-item' }, [
        navLink('./index.html', 'Home', url.pathname === '/' || url.pathname.endsWith('/index.html')),
      ]),
      element('li', { className: 'nav-item' }, [navLink(favoritesUrl(), 'Saved movies', favorites)]),
    ]);
    this.replaceChildren(
      element('nav', { className: 'mobile-nav', attrs: { 'aria-label': 'Mobile navigation' } }, [list]),
    );
  }
}
