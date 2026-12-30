'use strict';

import { element } from '../dom.js';
import { createIcon } from './icon.js';
import { isCurrentNavigationRoute, ROUTES } from './nav-route.js';

function navLink(route) {
  return element(
    'a',
    {
      className: 'nav-link',
      attrs: { href: route.href, 'aria-current': isCurrentNavigationRoute(route) ? 'page' : null },
    },
    [createIcon(route.icon), route.label],
  );
}

export class MobileNav extends HTMLElement {
  connectedCallback() {
    const list = element(
      'ul',
      { className: 'nav-list' },
      ROUTES.map((route) => element('li', {}, [navLink(route)])),
    );
    this.replaceChildren(
      element('nav', { className: 'mobile-nav', attrs: { 'aria-label': 'Mobile navigation' } }, [list]),
    );
  }
}
