import { beforeEach, describe, expect, it } from 'vitest';

import {
  actorUrl,
  favoritesUrl,
  genreUrl,
  languageUrl,
  listUrl,
  migrateLegacyState,
  moviesUrl,
  movieUrl,
  pageName,
  readActorId,
  readListState,
  readMovieId,
  searchUrl,
  withListFilters,
} from '../../js/url-state.js';

describe('URL state', () => {
  it.each([
    ['https://movieverse.test/detail.html?id=335977', 335977],
    ['https://movieverse.test/detail.html?id=0', null],
    ['https://movieverse.test/detail.html?id=-4', null],
    ['https://movieverse.test/detail.html?id=3.2', null],
    ['https://movieverse.test/detail.html?id=hello', null],
    ['https://movieverse.test/detail.html', null],
  ])('reads a validated movie id from %s', (url, expected) => {
    expect(readMovieId(url)).toBe(expected);
  });

  it('reads a validated actor id', () => {
    expect(readActorId('https://movieverse.test/actor-detail.html?id=3')).toBe(3);
    expect(readActorId('https://movieverse.test/actor-detail.html?id=NaN')).toBeNull();
  });

  it('builds canonical detail URLs', () => {
    expect(movieUrl(335977)).toBe('./detail.html?id=335977');
    expect(actorUrl(3)).toBe('./actor-detail.html?id=3');
  });

  it('encodes and round-trips untrusted search text', () => {
    const query = '<img src=x onerror=alert(1)>';
    const result = searchUrl(`  ${query}  `);

    expect(result).toBe('./movie-list.html?query=%3Cimg+src%3Dx+onerror%3Dalert%281%29%3E');
    expect(readListState(new URL(result, 'https://movieverse.test/')).query).toBe(query);
  });

  it('builds and reads genre, language, and favorite views', () => {
    expect(genreUrl(28, 'Action & Adventure')).toBe('./movie-list.html?genre=28&name=Action+%26+Adventure');
    expect(languageUrl('ES', 'Spanish')).toBe('./movie-list.html?language=es&name=Spanish');
    expect(favoritesUrl()).toBe('./movie-list.html?view=favorites');

    expect(readListState('https://movieverse.test/movie-list.html?genre=28&name=Action')).toEqual({
      kind: 'genre',
      genre: 28,
      name: 'Action',
      year: null,
      minRating: null,
      sort: 'popularity.desc',
    });
    expect(readListState('https://movieverse.test/movie-list.html?language=es&name=Spanish')).toEqual({
      kind: 'language',
      language: 'es',
      name: 'Spanish',
      year: null,
      minRating: null,
      sort: 'popularity.desc',
    });
    expect(readListState('https://movieverse.test/movie-list.html?view=favorites')).toEqual({
      kind: 'favorites',
      year: null,
      minRating: null,
      sort: 'popularity.desc',
    });
  });

  it('round-trips optional catalogue filters without losing the primary state', () => {
    const state = readListState(
      new URL('https://movieverse.test/movie-list.html?query=Alien&year=2026&rating=7&sort=rating.desc'),
    );

    expect(state).toEqual({ kind: 'search', query: 'Alien', year: 2026, minRating: 7, sort: 'rating.desc' });
    expect(listUrl(state)).toBe('./movie-list.html?query=Alien&year=2026&rating=7&sort=rating.desc');
  });

  it('round-trips favorite-local genre and language filters in the canonical URL', () => {
    const state = readListState(
      'https://movieverse.test/movie-list.html?view=favorites&genre=878&language=es&year=2026&rating=7&sort=title.asc',
    );

    expect(state).toEqual({
      kind: 'favorites',
      genre: 878,
      language: 'es',
      year: 2026,
      minRating: 7,
      sort: 'title.asc',
    });
    expect(listUrl(state)).toBe(
      './movie-list.html?view=favorites&genre=878&language=es&year=2026&rating=7&sort=title.asc',
    );
  });

  it('normalizes invalid optional filters and omits defaults from canonical URLs', () => {
    const state = readListState(
      'https://movieverse.test/movie-list.html?language=es&name=Spanish&year=1873&rating=11&sort=unknown',
    );

    expect(state).toEqual({
      kind: 'language',
      language: 'es',
      name: 'Spanish',
      year: null,
      minRating: null,
      sort: 'popularity.desc',
    });
    expect(listUrl(state)).toBe('./movie-list.html?language=es&name=Spanish');
  });

  it('rejects malformed list state and gives query precedence', () => {
    expect(readListState('https://movieverse.test/movie-list.html?genre=0')).toEqual({ kind: 'invalid' });
    expect(readListState('https://movieverse.test/movie-list.html?language=english')).toEqual({ kind: 'invalid' });
    expect(readListState('https://movieverse.test/movie-list.html?language=ko&name=Korean')).toEqual({
      kind: 'invalid',
    });
    expect(() => languageUrl('ko', 'Korean')).toThrow('Language must be supported');
    expect(readListState('https://movieverse.test/movie-list.html?query=Alien&genre=28&view=favorites')).toEqual({
      kind: 'search',
      query: 'Alien',
      genre: 28,
      year: null,
      minRating: null,
      sort: 'popularity.desc',
    });
  });

  it('reads the parameterless list as the whole catalogue', () => {
    const state = readListState('https://movieverse.test/movie-list');
    expect(state).toEqual({ kind: 'all', year: null, minRating: null, sort: 'popularity.desc' });
    expect(listUrl(state)).toBe('./movie-list.html');
    expect(moviesUrl()).toBe('./movie-list.html');
  });

  it.each([
    './movie-list.html?genre=28&name=Action&language=es&rating=7',
    './movie-list.html?query=Alien&genre=878&language=en&sort=title.asc',
    './movie-list.html?keyword=9882&name=space&genre=878&year=2024',
  ])('round-trips combined filters: %s', (url) => {
    expect(listUrl(readListState(url))).toBe(url);
  });

  it('names a discovery list after the filters that remain', () => {
    const state = readListState('./movie-list.html?genre=28&name=Action&language=es');
    const rest = { year: null, minRating: null, sort: 'popularity.desc' };
    expect(withListFilters(state, { language: 'es', ...rest })).toMatchObject({ kind: 'language', name: 'Spanish' });
    expect(withListFilters(state, rest)).toMatchObject({ kind: 'all' });
  });

  it('identifies pages with and without extension', () => {
    expect(pageName('https://fredy034.neocities.org/MovieVerse/')).toBe('index');
    expect(pageName('https://fredy034.neocities.org/MovieVerse/movie-list?view=favorites')).toBe('movie-list');
    expect(pageName('https://movieverse.test/detail.html?id=1')).toBe('detail');
  });
});

describe('legacy navigation migration', () => {
  beforeEach(() => localStorage.clear());

  it('migrates a legacy movie id once and removes the key', () => {
    localStorage.setItem('movieId', '335977');
    const migrated = migrateLegacyState({
      url: 'https://movieverse.test/detail.html',
      storage: localStorage,
    });

    expect(migrated.href).toBe('https://movieverse.test/detail.html?id=335977');
    expect(localStorage.getItem('movieId')).toBeNull();
  });

  it('does not override canonical URL state', () => {
    localStorage.setItem('actorId', '3');
    expect(
      migrateLegacyState({
        url: 'https://movieverse.test/actor-detail.html?id=31',
        storage: localStorage,
      }),
    ).toBeNull();
    expect(localStorage.getItem('actorId')).toBe('3');
  });

  it('migrates legacy keyword and discover parameters', () => {
    localStorage.setItem('Keyword', 'Indiana Jones');
    expect(
      migrateLegacyState({ url: 'https://movieverse.test/movie-list.html#keyword', storage: localStorage }).href,
    ).toBe('https://movieverse.test/movie-list.html?query=Indiana+Jones');

    localStorage.setItem('urlParam', 'with_genres=28');
    localStorage.setItem('genreName', 'Action');
    expect(migrateLegacyState({ url: 'https://movieverse.test/movie-list.html', storage: localStorage }).href).toBe(
      'https://movieverse.test/movie-list.html?genre=28&name=Action',
    );
  });
});
