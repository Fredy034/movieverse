'use strict';

import { element } from '../dom.js';
import { findMovieLanguage, MOVIE_LANGUAGES } from '../languages.js';
import { mediaFor } from '../media.js';
import { withListFilters } from '../url-state.js';

const LANGUAGES = [['', 'All languages'], ...MOVIE_LANGUAGES];

const RATINGS = [
  ['', 'Any rating'],
  ['5', '5+'],
  ['6', '6+'],
  ['7', '7+'],
  ['8', '8+'],
];

const SORTS = [
  ['popularity.desc', 'Popularity'],
  ['rating.desc', 'Rating'],
  ['release.desc', 'Newest'],
  ['title.asc', 'Title'],
];

function appliedState(state, data, genres) {
  const genre = genres.find(({ id }) => String(id) === data.get('genre'));
  return withListFilters(state, {
    // Until the genre names arrive, the select cannot offer the genre already applied: keep it.
    genre: genres.length ? genre?.id : state.genre,
    genreName: genre?.name ?? state.name,
    language: data.get('language'),
    year: Number(data.get('year')) || null,
    minRating: Number(data.get('rating')) || null,
    sort: String(data.get('sort')),
  });
}

/** Active filters as `{ label, next }`: `next` is the same list without that filter. */
export function activeFilters(state, genres = []) {
  const current = {
    genre: state.genre,
    genreName: state.kind === 'genre' ? state.name : undefined,
    language: state.language,
    year: state.year,
    minRating: state.minRating,
    sort: state.sort,
  };
  const without = (changes) => withListFilters(state, { ...current, ...changes });
  const filters = [];
  if (state.genre) {
    const name = genres.find((genre) => Number(genre.id) === state.genre)?.name ?? current.genreName ?? 'Genre';
    filters.push({ label: name, next: without({ genre: null }) });
  }
  if (state.language) {
    filters.push({ label: findMovieLanguage(state.language)[1], next: without({ language: null }) });
  }
  if (state.year) filters.push({ label: String(state.year), next: without({ year: null }) });
  if (state.minRating) filters.push({ label: `Rated ${state.minRating}+`, next: without({ minRating: null }) });
  return filters;
}

function select(name, label, options, value) {
  return element('label', { className: 'filter-control' }, [
    element('span', { text: label }),
    element(
      'select',
      { attrs: { name, 'aria-label': label } },
      options.map(([optionValue, text]) =>
        element('option', {
          text,
          attrs: {
            value: optionValue,
            ...(String(optionValue) === String(value ?? '') ? { selected: '' } : {}),
          },
        }),
      ),
    ),
  ]);
}

export function createFilterBar(state, { mediaType, genres = [], onApply = () => {}, onClear = () => {} } = {}) {
  // Search results arrive ordered by relevance, and TMDb cannot sort them any other way.
  const sorts = state.kind === 'search' ? [['popularity.desc', 'Best match'], ...SORTS.slice(1)] : SORTS;
  const form = element(
    'form',
    {
      className: 'filter-bar',
      attrs: { 'aria-label': mediaType === 'all' ? 'Filters' : `${mediaFor(mediaType).One} filters` },
    },
    [
      // Movies and series have different genres, so a list of both cannot be filtered by one.
      mediaType === 'all'
        ? null
        : select('genre', 'Genre', [['', 'All genres'], ...genres.map((genre) => [genre.id, genre.name])], state.genre),
      select('language', 'Language', LANGUAGES, state.language),
      element('label', { className: 'filter-control' }, [
        element('span', { text: { tv: 'First air year', all: 'Year' }[mediaType] ?? 'Release year' }),
        element('input', {
          attrs: {
            name: 'year',
            type: 'number',
            inputmode: 'numeric',
            placeholder: 'Any year',
            min: '1874',
            max: '2100',
            value: state.year ?? '',
          },
        }),
      ]),
      select('rating', 'Rating', RATINGS, state.minRating),
      select('sort', 'Sort by', sorts, state.sort),
      element('div', { className: 'filter-actions' }, [
        element('button', { className: 'btn btn--primary', text: 'Apply filters', attrs: { type: 'submit' } }),
        element('button', {
          className: 'btn btn--text',
          text: 'Clear',
          attrs: { type: 'button', 'data-clear-filters': '' },
        }),
      ]),
    ],
  );
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    onApply(appliedState(state, new FormData(form), genres));
  });
  form.querySelector('[data-clear-filters]').addEventListener('click', () => onClear(state));
  return form;
}
