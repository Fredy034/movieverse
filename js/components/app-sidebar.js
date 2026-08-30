'use strict';

import { element } from '../dom.js';
import { createFilterBar } from './filter-bar.js';
import { genreUrl, languageUrl } from '../url-state.js';

const LANGUAGES = [
  ['en', 'English'],
  ['es', 'Spanish'],
  ['fr', 'French'],
  ['de', 'German'],
  ['it', 'Italian'],
  ['pt', 'Portuguese'],
  ['ja', 'Japanese'],
  ['zh', 'Chinese'],
  ['ru', 'Russian'],
];

function link(href, label) {
  return element('a', { className: 'sidebar-link', text: label, attrs: { href } });
}

export class AppSidebar extends HTMLElement {
  #genres = [];

  #menuOpen = false;

  #catalogueFilters = null;

  connectedCallback() {
    this.render();
  }

  set genres(value) {
    this.#genres = Array.isArray(value) ? value : [];
    if (this.isConnected) this.render();
  }

  set catalogueFilters(value) {
    this.#catalogueFilters = value && typeof value === 'object' ? value : null;
    if (this.isConnected) this.render();
  }

  setMenu(expanded) {
    this.#menuOpen = Boolean(expanded);
    this.render({ preserveOpen: false });
  }

  render({ preserveOpen = true } = {}) {
    const previousNavigation = this.querySelector('[data-sidebar]');
    const wasActive = previousNavigation?.classList.contains('active') ?? false;
    const shouldRestoreFocus = wasActive && this.contains(document.activeElement);
    const mobile = window.innerWidth < 768;
    const navigation = element('nav', {
      className: `sidebar${mobile ? ' sidebar--dialog' : ''}`,
      attrs: mobile
        ? {
            id: 'movie-filters',
            'data-sidebar': '',
            role: 'dialog',
            'aria-modal': 'true',
            'aria-labelledby': 'filter-sheet-title',
          }
        : { id: 'movie-filters', 'data-sidebar': '', 'aria-label': 'Movie filters' },
    });

    if (mobile) {
      const close = element('button', {
        className: 'filter-sheet-close',
        text: 'Close',
        attrs: { type: 'button', 'data-filter-close': '', 'aria-label': 'Close filters' },
      });
      close.addEventListener('click', () => {
        close.dispatchEvent(new CustomEvent('movieverse:menu-toggle', { bubbles: true }));
      });
      navigation.append(
        element('div', { className: 'filter-sheet-heading' }, [
          element('h2', { className: 'title', text: 'Filters', attrs: { id: 'filter-sheet-title' } }),
          close,
        ]),
      );
    }

    const genres = element('div', { className: 'sidebar-list' }, [
      element('h2', { className: 'title', text: 'Genres' }),
    ]);
    for (const genre of this.#genres) genres.append(link(genreUrl(genre.id, genre.name), genre.name));
    const languages = element('div', { className: 'sidebar-list' }, [
      element('h2', { className: 'title', text: 'Languages' }),
    ]);
    for (const [code, name] of LANGUAGES) languages.append(link(languageUrl(code, name), name));
    if (mobile && this.#catalogueFilters) {
      navigation.append(createFilterBar(this.#catalogueFilters.state, this.#catalogueFilters));
    } else {
      navigation.append(genres, languages);
    }

    if (mobile && !this.#catalogueFilters) {
      navigation.append(
        element('div', { className: 'filter-sheet-actions' }, [
          element('button', {
            className: 'filter-clear',
            text: 'Clear filters',
            attrs: { type: 'button', 'data-filter-clear': '' },
          }),
          element('button', {
            className: 'filter-apply',
            text: 'Apply filters',
            attrs: { type: 'button', 'data-filter-apply': '' },
          }),
        ]),
      );
    }

    navigation.append(
      element('footer', { className: 'sidebar-footer' }, [
        element('p', { className: 'copyright', text: `Copyright ${new Date().getFullYear()} | Fredy Quintero` }),
        element('p', {
          className: 'copyright',
          text: 'This product uses the TMDb API but is not endorsed or certified by TMDB.',
        }),
      ]),
    );
    navigation.classList.toggle('active', this.#menuOpen || (preserveOpen && wasActive));
    this.replaceChildren(navigation);
    if (mobile && preserveOpen && (shouldRestoreFocus || (this.#menuOpen && wasActive))) {
      setTimeout(() => navigation.querySelector('[data-filter-close]')?.focus(), 0);
    }
  }
}
