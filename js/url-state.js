'use strict';

const POSITIVE_INTEGER = /^[1-9]\d*$/;
const LANGUAGE_CODE = /^[a-z]{2}$/;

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

export function readListState(url) {
  const { searchParams } = asUrl(url);
  const query = searchParams.get('query')?.trim();
  if (query) return { kind: 'search', query };
  const genreValue = searchParams.get('genre');
  if (genreValue !== null) {
    const genre = positiveInteger(genreValue);
    return genre ? { kind: 'genre', genre, name: searchParams.get('name')?.trim() || 'Genre' } : { kind: 'invalid' };
  }
  const languageValue = searchParams.get('language');
  if (languageValue !== null) {
    const language = languageValue.trim().toLowerCase();
    return LANGUAGE_CODE.test(language)
      ? { kind: 'language', language, name: searchParams.get('name')?.trim() || language.toUpperCase() }
      : { kind: 'invalid' };
  }
  if (searchParams.get('view') === 'favorites') return { kind: 'favorites' };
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
