'use strict';

import { initializeTheme, toggleTheme } from '../theme.js';

export class AppHeader extends HTMLElement {
  connectedCallback() {
    if (this.dataset.ready) return;
    this.dataset.ready = 'true';
    this.innerHTML = `
      <header class="header" data-header>
        <a href="./index.html" class="logo">
          <img src="./assets/favicon_remove.svg" alt="">
          <span>Movie<span>.verse</span></span>
        </a>
        <button class="icon-btn btn-bg theme-switch has-state" type="button" data-theme-button
          aria-label="Use dark theme" aria-pressed="false">
          <span aria-hidden="true">◐</span>
        </button>
        <div class="search-box" id="site-search" data-search-box>
          <form class="search-wrapper" role="search">
            <label class="visually-hidden" for="site-search-input">Search movies</label>
            <input id="site-search-input" type="search" name="query" placeholder="Search movies…"
              class="search-field" autocomplete="off">
            <button class="search-btn" type="submit">Search</button>
            <button class="search-btn" type="button" data-search-close aria-label="Close search">×</button>
          </form>
        </div>
        <button class="search-btn" type="button" data-search-open aria-controls="site-search"
          aria-expanded="false" aria-label="Open search">⌕</button>
        <a href="./movie-list.html?view=favorites" class="btn-saved btn-primary has-icon">Saved movies</a>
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
    this.searchTrigger.addEventListener('click', () => this.openSearch());
    this.querySelector('[data-search-close]').addEventListener('click', () => this.closeSearch());
    this.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault();
      const query = this.searchInput.value.trim();
      if (query) this.dispatchEvent(new CustomEvent('movieverse:search', { bubbles: true, detail: { query } }));
    });
    this.menuButton.addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('movieverse:menu-toggle', { bubbles: true }));
    });
    this.menuButton.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      this.dispatchEvent(new CustomEvent('movieverse:menu-toggle', { bubbles: true }));
    });
    this.handleEscape = (event) => {
      if (event.key === 'Escape' && this.searchTrigger.getAttribute('aria-expanded') === 'true') this.closeSearch();
    };
    document.addEventListener('keydown', this.handleEscape);
  }

  disconnectedCallback() {
    document.removeEventListener('keydown', this.handleEscape);
  }

  updateTheme(theme) {
    const dark = theme === 'dark';
    this.themeButton.setAttribute('aria-pressed', String(dark));
    this.themeButton.setAttribute('aria-label', dark ? 'Use light theme' : 'Use dark theme');
  }

  openSearch() {
    this.searchBox.classList.add('active');
    this.searchTrigger.setAttribute('aria-expanded', 'true');
    this.searchInput.focus();
  }

  closeSearch() {
    this.searchBox.classList.remove('active');
    this.searchTrigger.setAttribute('aria-expanded', 'false');
    this.searchTrigger.focus();
  }

  setMenuExpanded(expanded) {
    this.menuButton.setAttribute('aria-expanded', String(expanded));
    this.menuButton.setAttribute('aria-label', expanded ? 'Close movie filters' : 'Open movie filters');
  }
}
