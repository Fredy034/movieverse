'use strict';

import { element } from '../dom.js';
import { MOVIE_LANGUAGES } from '../languages.js';
import { mediaFor } from '../media.js';
import { genreUrl, languageUrl, mediaTypeOf } from '../url-state.js';
import { closeOnBackdrop, createDialogHeader } from './dialog.js';
import { createFilterBar } from './filter-bar.js';

/** Movies or series: genres are not the same, so the menu shows one kind at a time. */
function typeSwitch(current, onChange) {
  return element(
    'div',
    { className: 'media-tabs', attrs: { role: 'group', 'aria-label': 'Browse movies or series' } },
    ['movie', 'tv'].map((type) => {
      const button = element('button', {
        text: mediaFor(type).Many,
        attrs: { type: 'button', 'data-browse-type': type, 'aria-pressed': String(type === current) },
      });
      button.addEventListener('click', () => onChange(type));
      return button;
    }),
  );
}

function linkList(title, id, links) {
  return element('nav', { className: 'sheet-list', attrs: { 'aria-labelledby': id } }, [
    element('h3', { className: 'title', text: title, attrs: { id } }),
    element(
      'ul',
      {},
      links.map(([href, label]) => element('li', {}, [element('a', { text: label, attrs: { href } })])),
    ),
  ]);
}

/** Bottom sheet for small screens. It opens to browse by genre and language, or to filter the catalogue. */
export class AppSidebar extends HTMLElement {
  #genres = { movie: [], tv: [] };

  #browseType = mediaTypeOf(window.location.href) === 'tv' ? 'tv' : 'movie';

  #catalogueFilters = null;

  #mode = 'browse';

  connectedCallback() {
    if (this.dialog) return;
    this.dialog = element('dialog', {
      className: 'sheet',
      attrs: { id: 'movie-filters', 'data-sidebar': '', 'aria-labelledby': 'filter-sheet-title' },
    });
    this.header = element('div');
    this.body = element('div', { className: 'sheet-body' });
    this.dialog.append(this.header, this.body);
    closeOnBackdrop(this.dialog);
    // Desktop shows the same controls in the page, so an open sheet has no place there.
    this.desktop = window.matchMedia?.('(min-width: 768px)');
    this.closeOnDesktop = (event) => event.matches && this.dialog.close();
    this.desktop?.addEventListener?.('change', this.closeOnDesktop);
    this.append(this.dialog);
  }

  disconnectedCallback() {
    this.desktop?.removeEventListener?.('change', this.closeOnDesktop);
  }

  setGenres(mediaType, value) {
    this.#genres[mediaType] = Array.isArray(value) ? value : [];
    if (this.dialog?.open && this.#mode === 'browse' && this.#browseType === mediaType) this.#renderBody();
  }

  set catalogueFilters(value) {
    this.#catalogueFilters = value && typeof value === 'object' ? value : null;
  }

  open(mode = 'browse') {
    this.#mode = mode === 'filters' && this.#catalogueFilters ? 'filters' : 'browse';
    const filtering = this.#mode === 'filters';
    this.header.replaceChildren(
      createDialogHeader({
        title: filtering ? 'Filters' : 'Browse',
        titleId: 'filter-sheet-title',
        closeLabel: filtering ? 'Close filters' : 'Close browse menu',
        dialog: this.dialog,
      }),
    );
    this.#renderBody();
    this.dialog.showModal();
  }

  #renderBody() {
    if (this.#mode === 'filters') {
      this.body.replaceChildren(createFilterBar(this.#catalogueFilters.state, this.#catalogueFilters));
      return;
    }
    const mediaType = this.#browseType;
    const genres = this.#genres[mediaType].map((genre) => [genreUrl(genre.id, genre.name, mediaType), genre.name]);
    const languages = MOVIE_LANGUAGES.map(([code, name]) => [languageUrl(code, name, mediaType), name]);
    const switchType = (type) => {
      this.#browseType = type;
      this.#renderBody();
      this.body.querySelector(`[data-browse-type="${type}"]`).focus();
    };
    const focused = this.body.contains(document.activeElement) && document.activeElement.dataset.browseType;
    this.body.replaceChildren(
      typeSwitch(mediaType, switchType),
      ...(genres.length ? [linkList('Genres', 'sheet-genres', genres)] : []),
      linkList('Languages', 'sheet-languages', languages),
    );
    // Genres that arrive late redraw the body, and must not take the focus away.
    if (focused) this.body.querySelector(`[data-browse-type="${focused}"]`).focus();
  }
}
