'use strict';

import { element } from '../dom.js';
import { followSystemTheme, initializeTheme, toggleTheme } from '../theme.js';
import { mediaTypeOf } from '../url-state.js';
import { createIcon } from './icon.js';
import { isCurrentNavigationRoute, ROUTES } from './nav-route.js';

function iconButton(icons, className, attrs) {
  return element(
    'button',
    { className: `icon-btn ${className}`, attrs: { type: 'button', ...attrs } },
    icons.map((icon) => createIcon(icon)),
  );
}

export class AppHeader extends HTMLElement {
  connectedCallback() {
    if (this.dataset.ready) return;
    this.dataset.ready = 'true';

    const current = new URL(window.location.href);
    const searchLabel = mediaTypeOf(current) === 'tv' ? 'Search series' : 'Search movies and people';
    this.searchInput = element('input', {
      className: 'search-field',
      attrs: {
        id: 'site-search-input',
        type: 'search',
        name: 'query',
        placeholder: `${searchLabel}…`,
        autocomplete: 'off',
        value: current.searchParams.get('query')?.trim() || null,
      },
    });
    const form = element('form', { className: 'search-wrapper', attrs: { role: 'search' } }, [
      element('label', {
        className: 'visually-hidden',
        text: searchLabel,
        attrs: { for: 'site-search-input' },
      }),
      this.searchInput,
      element('button', { className: 'btn btn--primary', text: 'Search', attrs: { type: 'submit' } }),
    ]);
    this.searchBox = element(
      'div',
      { className: 'site-search', attrs: { id: 'site-search', 'data-search-box': '', 'data-open': 'false' } },
      [form],
    );
    this.themeButton = iconButton(['lightMode', 'darkMode'], 'theme-switch', { 'data-theme-button': '' });
    this.searchTrigger = iconButton(['search', 'close'], 'search-btn', {
      'data-search-open': '',
      'aria-controls': 'site-search',
      'aria-expanded': 'false',
      'aria-label': 'Open search',
    });
    this.menuButton = iconButton(['menu'], 'menu-btn', {
      'data-menu-button': '',
      'aria-haspopup': 'dialog',
      'aria-expanded': 'false',
      'aria-label': 'Browse genres and languages',
    });

    this.replaceChildren(
      element('header', { className: 'header' }, [
        element('a', {
          className: 'logo',
          text: 'MOVIEVERSE',
          attrs: { href: './index.html', 'aria-label': 'MovieVerse home' },
        }),
        element(
          'nav',
          { className: 'desktop-nav', attrs: { 'data-desktop-nav': '', 'aria-label': 'Primary navigation' } },
          ROUTES.map((route) =>
            element('a', {
              text: route.label,
              attrs: { href: route.href, 'aria-current': isCurrentNavigationRoute(route) ? 'page' : null },
            }),
          ),
        ),
        this.searchBox,
        this.themeButton,
        this.searchTrigger,
        this.menuButton,
      ]),
    );

    this.updateTheme(initializeTheme());
    this.stopFollowingSystem = followSystemTheme((theme) => this.updateTheme(theme));
    this.themeButton.addEventListener('click', () => this.updateTheme(toggleTheme()));
    this.searchTrigger.addEventListener('click', () => {
      if (this.searchBox.dataset.open === 'true') this.closeSearch();
      else this.openSearch();
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const query = this.searchInput.value.trim();
      if (query) this.dispatchEvent(new CustomEvent('movieverse:search', { bubbles: true, detail: { query } }));
      else this.searchInput.focus();
    });
    this.menuButton.addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('movieverse:open-sheet', { bubbles: true, detail: { mode: 'browse' } }));
    });
    this.handleEscape = (event) => {
      if (event.key === 'Escape' && this.searchBox.dataset.open === 'true') this.closeSearch();
    };
    document.addEventListener('keydown', this.handleEscape);
  }

  disconnectedCallback() {
    document.removeEventListener('keydown', this.handleEscape);
    this.stopFollowingSystem?.();
  }

  updateTheme(theme) {
    this.themeButton.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  }

  openSearch() {
    this.searchBox.dataset.open = 'true';
    this.searchTrigger.setAttribute('aria-expanded', 'true');
    this.searchTrigger.setAttribute('aria-label', 'Close search');
    this.searchInput.focus();
    this.searchInput.select();
  }

  closeSearch() {
    this.searchBox.dataset.open = 'false';
    this.searchTrigger.setAttribute('aria-expanded', 'false');
    this.searchTrigger.setAttribute('aria-label', 'Open search');
    this.searchTrigger.focus();
  }
}
