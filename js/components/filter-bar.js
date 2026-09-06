'use strict';

import { element } from '../dom.js';
import { findMovieLanguage, MOVIE_LANGUAGES } from '../languages.js';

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

function selectedGenre(value, genres) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) return null;
  return genres.find((genre) => Number(genre.id) === id) ?? null;
}

function selectedLanguage(value) {
  const language = findMovieLanguage(value);
  return language ? { code: language[0], name: language[1] } : null;
}

function appliedState(state, data, genres) {
  const optionalFilters = {
    year: Number(data.get('year')) || null,
    minRating: Number(data.get('rating')) || null,
    sort: String(data.get('sort')),
  };
  const genre = selectedGenre(data.get('genre'), genres);
  const language = selectedLanguage(data.get('language'));

  if (state.kind === 'favorites') {
    return {
      ...state,
      genre: genre ? Number(genre.id) : null,
      language: language ? language.code : null,
      ...optionalFilters,
    };
  }
  if (genre) return { kind: 'genre', genre: Number(genre.id), name: genre.name, ...optionalFilters };
  if (language) return { kind: 'language', language: language.code, name: language.name, ...optionalFilters };
  return { ...state, ...optionalFilters };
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

export function createFilterBar(state, { genres = [], onApply = () => {}, onClear = () => {} } = {}) {
  const form = element('form', { className: 'filter-bar', attrs: { 'aria-label': 'Movie filters' } });
  form.append(
    element('span', { className: 'filter-context', text: state.kind === 'favorites' ? 'Saved' : 'Movies' }),
    select('genre', 'Genre', [['', 'All genres'], ...genres.map((genre) => [genre.id, genre.name])], state.genre),
    select('language', 'Language', LANGUAGES, state.language),
    element('label', { className: 'filter-control' }, [
      element('span', { text: 'Release year' }),
      element('input', {
        attrs: { name: 'year', type: 'number', min: '1874', max: '2100', value: state.year ?? '' },
      }),
    ]),
    select('rating', 'Rating', RATINGS, state.minRating),
    select('sort', 'Sort', SORTS, state.sort),
    element('button', { className: 'filter-apply', text: 'Apply filters', attrs: { type: 'submit' } }),
    element('button', {
      className: 'filter-clear',
      text: 'Clear',
      attrs: { type: 'button', 'data-clear-filters': '' },
    }),
  );
  if (state.kind !== 'favorites') {
    form.elements.genre.addEventListener('change', () => {
      if (form.elements.genre.value) form.elements.language.value = '';
    });
    form.elements.language.addEventListener('change', () => {
      if (form.elements.language.value) form.elements.genre.value = '';
    });
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    onApply(appliedState(state, new FormData(form), genres));
  });
  form.querySelector('[data-clear-filters]').addEventListener('click', () => onClear(state));
  return form;
}
