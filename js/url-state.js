'use strict';

const POSITIVE_INTEGER = /^[1-9]\d*$/;
const LANGUAGE_CODE = /^[a-z]{2}$/;
const SORT_VALUES = new Set(['popularity.desc', 'rating.desc', 'release.desc', 'title.asc']);

function asUrl(value) {
  return value instanceof URL ? new URL(value.href) : new URL(value, 'https://movieverse.invalid/');
}

function positiveInteger(value) {
  const normalized = String(value ?? '');
  return POSITIVE_INTEGER.test(normalized) ? Number(normalized) : null;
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
  const language = String(code ?? '')
    .trim()
    .toLowerCase();
  if (!LANGUAGE_CODE.test(language)) throw new TypeError('Language must be a two-letter code');
  return relativeUrl('/movie-list.html', { language, name: String(name ?? '').trim() || language.toUpperCase() });
}

export function favoritesUrl() {
  return relativeUrl('/movie-list.html', { view: 'favorites' });
}

export function listUrl(state) {
  const filters = optionalFilterParams(state ?? {});
  if (state?.kind === 'search' && String(state.query ?? '').trim()) {
    return relativeUrl('/movie-list.html', { query: String(state.query).trim(), ...filters });
  }
  if (state?.kind === 'genre' && positiveInteger(state.genre)) {
    return relativeUrl('/movie-list.html', {
      genre: positiveInteger(state.genre),
      name: String(state.name ?? '').trim() || 'Genre',
      ...filters,
    });
  }
  if (
    state?.kind === 'language' &&
    LANGUAGE_CODE.test(
      String(state.language ?? '')
        .trim()
        .toLowerCase(),
    )
  ) {
    const language = String(state.language).trim().toLowerCase();
    return relativeUrl('/movie-list.html', {
      language,
      name: String(state.name ?? '').trim() || language.toUpperCase(),
      ...filters,
    });
  }
  if (state?.kind === 'favorites') {
    const genre = positiveInteger(state.genre);
    const language = String(state.language ?? '')
      .trim()
      .toLowerCase();
    return relativeUrl('/movie-list.html', {
      view: 'favorites',
      ...(genre ? { genre } : {}),
      ...(LANGUAGE_CODE.test(language) ? { language } : {}),
      ...filters,
    });
  }
  throw new TypeError('Movie list state must be valid');
}

export function readListState(url) {
  const { searchParams } = asUrl(url);
  const filters = optionalFilters(searchParams);
  const query = searchParams.get('query')?.trim();
  if (query) return { kind: 'search', query, ...filters };
  if (searchParams.get('view') === 'favorites') {
    const genreValue = searchParams.get('genre');
    const languageValue = searchParams.get('language');
    const genre = genreValue === null ? null : positiveInteger(genreValue);
    const language = languageValue?.trim().toLowerCase() ?? null;
    if ((genreValue !== null && !genre) || (language !== null && !LANGUAGE_CODE.test(language)))
      return { kind: 'invalid' };
    return {
      kind: 'favorites',
      ...(genre ? { genre } : {}),
      ...(language ? { language } : {}),
      ...filters,
    };
  }
  const genreValue = searchParams.get('genre');
  if (genreValue !== null) {
    const genre = positiveInteger(genreValue);
    return genre
      ? { kind: 'genre', genre, name: searchParams.get('name')?.trim() || 'Genre', ...filters }
      : { kind: 'invalid' };
  }
  const languageValue = searchParams.get('language');
  if (languageValue !== null) {
    const language = languageValue.trim().toLowerCase();
    return LANGUAGE_CODE.test(language)
      ? { kind: 'language', language, name: searchParams.get('name')?.trim() || language.toUpperCase(), ...filters }
      : { kind: 'invalid' };
  }
  return { kind: 'invalid' };
}

export function migrateLegacyState({ url, storage }) {
  const current = asUrl(url);
  if ([...current.searchParams].length > 0) return null;
  if (current.pathname.endsWith('/detail.html')) {
    const id = positiveInteger(storage.getItem('movieId'));
    if (!id) return null;
    storage.removeItem('movieId');
    current.searchParams.set('id', String(id));
    current.hash = '';
    return current;
  }
  if (current.pathname.endsWith('/actor-detail.html')) {
    const id = positiveInteger(storage.getItem('actorId'));
    if (!id) return null;
    storage.removeItem('actorId');
    current.searchParams.set('id', String(id));
    current.hash = '';
    return current;
  }
  if (!current.pathname.endsWith('/movie-list.html')) return null;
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
    } else if (key === 'with_original_language' && LANGUAGE_CODE.test(value)) {
      current.searchParams.set('language', value);
      current.searchParams.set('name', name || value.toUpperCase());
    } else return null;
    storage.removeItem('urlParam');
    storage.removeItem('genreName');
  }
  current.hash = '';
  return current;
}
