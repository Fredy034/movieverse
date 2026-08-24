'use strict';

import { TMDB_API_KEY, TMDB_API_ORIGIN } from './config.js';

const DEFAULT_TIMEOUT = 10_000;

export class TmdbError extends Error {
  constructor(kind, message, options = {}) {
    super(message, options.cause ? { cause: options.cause } : undefined);
    this.name = 'TmdbError';
    this.kind = kind;
    if (options.status !== undefined) this.status = options.status;
  }
}

export function createTmdbClient({ apiKey, fetchImpl = globalThis.fetch, timeoutMs = DEFAULT_TIMEOUT } = {}) {
  async function request(path, params = {}) {
    if (!apiKey) throw new TmdbError('configuration', 'TMDb is not configured.');
    if (typeof fetchImpl !== 'function') throw new TmdbError('configuration', 'A fetch implementation is required.');

    const url = new URL(`/3${path}`, TMDB_API_ORIGIN);
    url.searchParams.set('api_key', apiKey);
    for (const [name, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(name, String(value));
    }

    const controller = new AbortController();
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      const response = await fetchImpl(url.href, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        throw new TmdbError('http', `TMDb request failed with status ${response.status}.`, {
          status: response.status,
        });
      }
      try {
        const data = await response.json();
        if (data === null || typeof data !== 'object') throw new Error('Unexpected JSON shape');
        return data;
      } catch (error) {
        throw new TmdbError('invalid-response', 'TMDb returned an invalid response.', { cause: error });
      }
    } catch (error) {
      if (error instanceof TmdbError) throw error;
      if (timedOut || error?.name === 'AbortError') {
        throw new TmdbError('timeout', 'The TMDb request timed out.', { cause: error });
      }
      throw new TmdbError('network', 'TMDb could not be reached.', { cause: error });
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    request,
    getGenres: () => request('/genre/movie/list'),
    getPopularMovies: (page = 1) => request('/movie/popular', { page }),
    getHomeCollection: (path, page = 1) => request(path, { page }),
    searchMovies: (query, page = 1) => request('/search/movie', { query, page, include_adult: false }),
    discoverMovies: (filters = {}, page = 1) =>
      request('/discover/movie', {
        sort_by: 'popularity.desc',
        include_adult: false,
        page,
        ...filters,
      }),
    getMovie: (id) =>
      request(`/movie/${id}`, { append_to_response: 'casts,videos,images,releases,external_ids,keywords' }),
    getSimilarMovies: (id, page = 1) => request(`/movie/${id}/similar`, { page }),
    getPerson: (id) => request(`/person/${id}`, { append_to_response: 'external_ids,movie_credits' }),
  };
}

export const API_KEY = TMDB_API_KEY;
export const imageBaseURL = 'https://image.tmdb.org/t/p/original';

export function fetchDataFromServer(url, callback, optionalParam) {
  fetch(url)
    .then((response) => {
      if (!response.ok) throw new TmdbError('http', `TMDb request failed with status ${response.status}.`);
      return response.json();
    })
    .then((data) => callback(data, optionalParam))
    .catch((error) => console.error('TMDb request failed.', error));
}
