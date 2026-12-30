'use strict';

import { findMovieLanguage } from './languages.js';

const POSITIVE_INTEGER = /^[1-9]\d*$/;
const SORT_VALUES = new Set(['popularity.desc', 'rating.desc', 'release.desc', 'title.asc']);

function asUrl(value) {
  return value instanceof URL ? new URL(value.href) : new URL(value, 'https://movieverse.invalid/');
}

function positiveInteger(value) {
  const normalized = String(value ?? '');
  return POSITIVE_INTEGER.test(normalized) ? Number(normalized) : null;
}

/** Neocities serves `/movie-list` for `movie-list.html`, so pages are identified without the extension. */
export function pageName(url) {
  const segment = asUrl(url)
    .pathname.split('/')
    .at(-1)
    .replace(/\.html$/, '');
  return segment === '' ? 'index' : segment;
}

function relativeUrl(path, params = {}) {
  const url = new URL(path, 'https://movieverse.invalid/');
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, String(value));
  return `.${url.pathname}${url.search}`;
}

function optionalFilters(searchParams) {
  const yearValue = searchParams.get('year');
  const ratingValue = searchParams.get('rating');
  const year = Number(yearValue);
  const minRating = Number(ratingValue);
  const sort = searchParams.get('sort') ?? 'popularity.desc';
  return {
    year: yearValue !== null && Number.isInteger(year) && year >= 1874 && year <= 2100 ? year : null,
    minRating:
      ratingValue !== null && Number.isFinite(minRating) && minRating >= 0 && minRating <= 10 ? minRating : null,
    sort: SORT_VALUES.has(sort) ? sort : 'popularity.desc',
  };
}

function optionalFilterParams(state) {
  const params = {};
  const year = Number(state.year);
  const minRating = Number(state.minRating);
  if (state.year !== null && state.year !== undefined && Number.isInteger(year) && year >= 1874 && year <= 2100) {
    params.year = year;
  }
  if (
    state.minRating !== null &&
    state.minRating !== undefined &&
    Number.isFinite(minRating) &&
    minRating >= 0 &&
    minRating <= 10
  ) {
    params.rating = minRating;
  }
  if (SORT_VALUES.has(state.sort) && state.sort !== 'popularity.desc') params.sort = state.sort;
  return params;
}

export function readMovieId(url) {
  return positiveInteger(asUrl(url).searchParams.get('id'));
}

export function readActorId(url) {
  return positiveInteger(asUrl(url).searchParams.get('id'));
}

export function movieUrl(id) {
  const movieId = positiveInteger(id);
  if (!movieId) throw new TypeError('Movie ID must be a positive integer');
  return relativeUrl('/detail.html', { id: movieId });
}

export function actorUrl(id) {
  const actorId = positiveInteger(id);
  if (!actorId) throw new TypeError('Actor ID must be a positive integer');
  return relativeUrl('/actor-detail.html', { id: actorId });
}

export function searchUrl(query) {
  const normalized = String(query ?? '').trim();
  if (!normalized) throw new TypeError('Search query cannot be empty');
  return relativeUrl('/movie-list.html', { query: normalized });
}

export function genreUrl(id, name) {
  const genre = positiveInteger(id);
  if (!genre) throw new TypeError('Genre ID must be a positive integer');
  return relativeUrl('/movie-list.html', { genre, name: String(name ?? '').trim() || 'Genre' });
}

export function languageUrl(code, name) {
  const language = findMovieLanguage(code);
  if (!language) throw new TypeError('Language must be supported');
  return relativeUrl('/movie-list.html', { language: language[0], name: String(name ?? '').trim() || language[1] });
}

export function favoritesUrl() {
  return relativeUrl('/movie-list.html', { view: 'favorites' });
}

export function moviesUrl() {
  return relativeUrl('/movie-list.html');
}

export function keywordUrl(id, name) {
  const keyword = positiveInteger(id);
  if (!keyword) throw new TypeError('Keyword ID must be a positive integer');
  return relativeUrl('/movie-list.html', { keyword, name: String(name ?? '').trim() || 'Keyword' });
}

/**
 * List states share the optional filters `genre`, `language`, `year`, `minRating` and `sort`.
 * `search`, `keyword` and `favorites` keep their subject whatever the filters are. Every other list is a
 * discovery list, named after its genre, its language or neither (`all`).
 */
export function withListFilters(state, { genre, genreName, language, ...rest }) {
  const genreId = positiveInteger(genre);
  const languageEntry = findMovieLanguage(language);
  const filters = {
    ...(genreId ? { genre: genreId } : {}),
    ...(languageEntry ? { language: languageEntry[0] } : {}),
    ...rest,
  };
  if (state.kind === 'search') return { kind: 'search', query: state.query, ...filters };
  if (state.kind === 'keyword') return { kind: 'keyword', keyword: state.keyword, name: state.name, ...filters };
  if (state.kind === 'favorites') return { kind: 'favorites', ...filters };
  if (genreId) return { kind: 'genre', name: String(genreName ?? '').trim() || 'Genre', ...filters };
  if (languageEntry) return { kind: 'language', name: languageEntry[1], ...filters };
  return { kind: 'all', ...filters };
}

export function listUrl(state) {
  const genre = positiveInteger(state?.genre);
  const language = findMovieLanguage(state?.language);
  const name = String(state?.name ?? '').trim();
  const filters = {
    ...(genre ? { genre } : {}),
    ...(language ? { language: language[0] } : {}),
    ...optionalFilterParams(state ?? {}),
  };
  const query = String(state?.query ?? '').trim();
  if (state?.kind === 'search' && query) return relativeUrl('/movie-list.html', { query, ...filters });
  if (state?.kind === 'keyword' && positiveInteger(state.keyword)) {
    return relativeUrl('/movie-list.html', { keyword: state.keyword, name: name || 'Keyword', ...filters });
  }
  if (state?.kind === 'favorites') return relativeUrl('/movie-list.html', { view: 'favorites', ...filters });
  if (state?.kind === 'genre' && genre) {
    return relativeUrl('/movie-list.html', { genre, name: name || 'Genre', ...filters });
  }
  if (state?.kind === 'language' && language) {
    return relativeUrl('/movie-list.html', { language: language[0], name: name || language[1], ...filters });
  }
  if (state?.kind === 'all') return relativeUrl('/movie-list.html', optionalFilterParams(state));
  throw new TypeError('Movie list state must be valid');
}

export function readListState(url) {
  const { searchParams } = asUrl(url);
  const genreValue = searchParams.get('genre');
  const languageValue = searchParams.get('language');
  const genre = positiveInteger(genreValue);
  const language = findMovieLanguage(languageValue)?.[0];
  const name = searchParams.get('name')?.trim();
  const filters = { genre, genreName: name, language, ...optionalFilters(searchParams) };

  const query = searchParams.get('query')?.trim();
  if (query) return withListFilters({ kind: 'search', query }, filters);
  if ((genreValue !== null && !genre) || (languageValue !== null && !language)) return { kind: 'invalid' };
  if (searchParams.get('view') === 'favorites') return withListFilters({ kind: 'favorites' }, filters);
  const keywordValue = searchParams.get('keyword');
  if (keywordValue !== null) {
    const keyword = positiveInteger(keywordValue);
    return keyword
      ? withListFilters({ kind: 'keyword', keyword, name: name || 'Keyword' }, filters)
      : { kind: 'invalid' };
  }
  return withListFilters({ kind: 'all' }, filters);
}

export function migrateLegacyState({ url, storage }) {
  const current = asUrl(url);
  if ([...current.searchParams].length > 0) return null;
  const page = pageName(current);
  if (page === 'detail') {
    const id = positiveInteger(storage.getItem('movieId'));
    if (!id) return null;
    storage.removeItem('movieId');
    current.searchParams.set('id', String(id));
    current.hash = '';
    return current;
  }
  if (page === 'actor-detail') {
    const id = positiveInteger(storage.getItem('actorId'));
    if (!id) return null;
    storage.removeItem('actorId');
    current.searchParams.set('id', String(id));
    current.hash = '';
    return current;
  }
  if (page !== 'movie-list') return null;
  if (current.hash === '#favorites') {
    current.searchParams.set('view', 'favorites');
  } else if (current.hash === '#keyword') {
    const query = storage.getItem('Keyword')?.trim();
    if (!query) return null;
    current.searchParams.set('query', query);
    storage.removeItem('Keyword');
  } else {
    const [key, value] = (storage.getItem('urlParam') ?? '').split('=');
    const name = storage.getItem('genreName')?.trim();
    if (key === 'with_genres' && positiveInteger(value)) {
      current.searchParams.set('genre', value);
      current.searchParams.set('name', name || 'Genre');
    } else if (key === 'with_original_language' && findMovieLanguage(value)) {
      const language = findMovieLanguage(value);
      current.searchParams.set('language', language[0]);
      current.searchParams.set('name', name || language[1]);
    } else return null;
    storage.removeItem('urlParam');
    storage.removeItem('genreName');
  }
  current.hash = '';
  return current;
}
