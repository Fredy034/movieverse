'use strict';

import { initializeTheme, toggleTheme } from '../theme.js';

const ROUTES = [
  { label: 'Home', href: './index.html', icon: 'home' },
  { label: 'Movies', href: './movie-list.html?genre=28&name=Action', icon: 'movie' },
  { label: 'Genres', href: '#movie-filters', icon: 'category', opensFilters: true },
  { label: 'Saved', href: './movie-list.html?view=favorites', icon: 'bookmark' },
];

function currentRoute(href) {
  const route = new URL(href, window.location.href);
  const current = new URL(window.location.href);
  const routeIsHome = route.pathname.endsWith('/index.html') && !route.hash;
  const currentIsHome = current.pathname === '/' || current.pathname.endsWith('/index.html');
  if (routeIsHome && currentIsHome) return route.search === current.search;
  return route.pathname === current.pathname && route.search === current.search && !route.hash;
}

function routeLink(route) {
  return `<a href="${route.href}" data-icon="${route.icon}"${currentRoute(route.href) ? ' aria-current="page"' : ''}${
    route.opensFilters ? ' data-filter-route' : ''
  }>${route.label}</a>`;
}

export class AppHeader extends HTMLElement {
  connectedCallback() {
    if (this.dataset.ready) return;
    this.dataset.ready = 'true';
    this.innerHTML = `
      <header class="header" data-header>
        <a href="./index.html" class="logo" aria-label="Movieverse home">
          <img src="./assets/favicon_remove.svg" alt="">
          <span>Movie<span>.verse</span></span>
        </a>
        <nav class="desktop-nav" data-desktop-nav aria-label="Primary navigation">${ROUTES.map(routeLink).join('')}</nav>
        <div class="search-box site-search" id="site-search" data-search-box data-open="false">
          <form class="search-wrapper" role="search">
            <label class="visually-hidden" for="site-search-input">Search movies</label>
            <input id="site-search-input" type="search" name="query" placeholder="Search movies, actors, genres…"
              class="search-field" autocomplete="off">
            <button class="search-submit" type="submit">Search</button>
            <button class="search-close" type="button" data-search-close aria-label="Close search">Close</button>
          </form>
        </div>
        <button class="icon-btn theme-switch has-state" type="button" data-theme-button aria-pressed="false">
          <span aria-hidden="true">◐</span>
        </button>
        <button class="search-btn" type="button" data-search-open aria-controls="site-search"
          aria-expanded="false" aria-label="Open search">⌕</button>
        <button class="menu-btn" type="button" data-menu-button aria-controls="movie-filters"
          aria-expanded="false" aria-label="Open movie filters">☰</button>
      </header>`;

    this.searchBox = this.querySelector('[data-search-box]');
    this.searchInput = this.querySelector('input[type="search"]');
    this.searchTrigger = this.querySelector('[data-search-open]');
    this.menuButton = this.querySelector('[data-menu-button]');
    this.themeButton = this.querySelector('[data-theme-button]');

    this.updateTheme(initializeTheme());
    this.themeButton.addEventListener('click', () => this.updateTheme(toggleTheme()));
    this.searchTrigger.addEventListener('click', () => {
      if (this.searchBox.dataset.open === 'true') this.closeSearch();
      else this.openSearch();
    });
    this.querySelector('[data-search-close]').addEventListener('click', () => this.closeSearch());
    this.querySelector('[data-filter-route]').addEventListener('click', (event) => {
      if (window.innerWidth >= 768) return;
      event.preventDefault();
      this.dispatchEvent(new CustomEvent('movieverse:menu-toggle', { bubbles: true }));
    });
    this.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault();
      const query = this.searchInput.value.trim();
      if (query) this.dispatchEvent(new CustomEvent('movieverse:search', { bubbles: true, detail: { query } }));
    });
    this.menuButton.addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('movieverse:menu-toggle', { bubbles: true }));
    });
    this.handleEscape = (event) => {
      if (event.key === 'Escape' && this.searchBox.dataset.open === 'true') this.closeSearch();
    };
    document.addEventListener('keydown', this.handleEscape);
  }

  disconnectedCallback() {
    document.removeEventListener('keydown', this.handleEscape);
  }

  updateTheme(theme) {
    const dark = theme === 'dark';
    this.themeButton.setAttribute('aria-pressed', String(dark));
    this.themeButton.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  }

  openSearch() {
    this.searchBox.dataset.open = 'true';
    this.searchTrigger.setAttribute('aria-expanded', 'true');
    this.searchTrigger.setAttribute('aria-label', 'Close search');
    this.searchInput.focus();
  }

  closeSearch() {
    this.searchBox.dataset.open = 'false';
    this.searchTrigger.setAttribute('aria-expanded', 'false');
    this.searchTrigger.setAttribute('aria-label', 'Open search');
    this.searchTrigger.focus();
  }

  setMenuExpanded(expanded) {
    this.menuButton.setAttribute('aria-expanded', String(expanded));
    this.menuButton.setAttribute('aria-label', expanded ? 'Close movie filters' : 'Open movie filters');
  }
}
