'use strict';

import { element } from '../dom.js';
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

  connectedCallback() {
    this.render();
  }

  set genres(value) {
    this.#genres = Array.isArray(value) ? value : [];
    if (this.isConnected) this.render();
  }

  render() {
    const previousNavigation = this.querySelector('[data-sidebar]');
    const wasActive = previousNavigation?.classList.contains('active') ?? false;
    const restoreFocus = this.contains(document.activeElement);
    const navigation = element('nav', {
      className: 'sidebar',
      attrs: { id: 'movie-filters', 'data-sidebar': '', 'aria-label': 'Movie filters' },
    });
    const genres = element('div', { className: 'sidebar-list' }, [
      element('h2', { className: 'title', text: 'Genres' }),
    ]);
    for (const genre of this.#genres) genres.append(link(genreUrl(genre.id, genre.name), genre.name));
    const languages = element('div', { className: 'sidebar-list' }, [
      element('h2', { className: 'title', text: 'Languages' }),
    ]);
    for (const [code, name] of LANGUAGES) languages.append(link(languageUrl(code, name), name));
    const footer = element('footer', { className: 'sidebar-footer' }, [
      element('p', { className: 'copyright', text: `Copyright ${new Date().getFullYear()} | Fredy Quintero` }),
      element('p', {
        className: 'copyright',
        text: 'This product uses the TMDb API but is not endorsed or certified by TMDB.',
      }),
    ]);
    navigation.append(genres, languages, footer);
    navigation.classList.toggle('active', wasActive);
    this.replaceChildren(navigation);
    if (restoreFocus || wasActive) setTimeout(() => navigation.querySelector('a')?.focus(), 0);
  }
}
