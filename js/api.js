'use strict';

import { TMDB_API_ORIGIN } from './config.js';

const DEFAULT_TIMEOUT = 10_000;
export const CACHE_PREFIX = 'movieverse:tmdb:';
const CACHE_TTL = 10 * 60_000;

function forgetCached(storage) {
  for (const key of Object.keys(storage)) if (key.startsWith(CACHE_PREFIX)) storage.removeItem(key);
}

function readCached(storage, key) {
  try {
    const entry = JSON.parse(storage.getItem(key));
    return entry && Date.now() - entry.savedAt < CACHE_TTL ? entry.data : null;
  } catch {
    return null;
  }
}

function writeCached(storage, key, data) {
  const value = JSON.stringify({ savedAt: Date.now(), data });
  try {
    storage.setItem(key, value);
  } catch {
    // Storage is full or blocked. Start over once; the app works the same without a cache.
    try {
      forgetCached(storage);
      storage.setItem(key, value);
    } catch {
      /* no cache */
    }
  }
}

export class TmdbError extends Error {
  constructor(kind, message, options = {}) {
    super(message, options.cause ? { cause: options.cause } : undefined);
    this.name = 'TmdbError';
    this.kind = kind;
    if (options.status !== undefined) this.status = options.status;
  }
}

export function createTmdbClient({
  apiKey,
  fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_TIMEOUT,
  cacheStorage = null,
} = {}) {
  const pending = new Map();

  /** Repeated requests share one response: while it is in flight and, with a storage, for ten minutes. */
  function request(path, params = {}) {
    const key = `${CACHE_PREFIX}${path}?${new URLSearchParams(Object.entries(params))}`;
    if (pending.has(key)) return pending.get(key);
    const cached = cacheStorage && readCached(cacheStorage, key);
    if (cached) return Promise.resolve(cached);
    const response = send(path, params)
      .then((data) => {
        if (cacheStorage) writeCached(cacheStorage, key, data);
        return data;
      })
      .finally(() => pending.delete(key));
    pending.set(key, response);
    return response;
  }

  async function send(path, params) {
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
    getTvGenres: () => request('/genre/tv/list'),
    getPopularMovies: (page = 1) => request('/movie/popular', { page }),
    getHomeCollection: (path, page = 1) => request(path, { page }),
    searchMovies: (query, page = 1, filters = {}) =>
      request('/search/movie', { query, page, include_adult: false, ...filters }),
    searchTv: (query, page = 1, filters = {}) =>
      request('/search/tv', { query, page, include_adult: false, ...filters }),
    searchPeople: (query) => request('/search/person', { query, page: 1, include_adult: false }),
    discoverMovies: (filters = {}, page = 1) =>
      request('/discover/movie', {
        sort_by: 'popularity.desc',
        include_adult: false,
        page,
        ...filters,
      }),
    discoverTv: (filters = {}, page = 1) =>
      request('/discover/tv', {
        sort_by: 'popularity.desc',
        include_adult: false,
        page,
        ...filters,
      }),
    getMovie: (id) => request(`/movie/${id}`, { append_to_response: 'casts,videos,releases,external_ids,keywords' }),
    getSimilarMovies: (id, page = 1) => request(`/movie/${id}/similar`, { page }),
    getTv: (id) =>
      request(`/tv/${id}`, {
        append_to_response: 'aggregate_credits,videos,content_ratings,external_ids,keywords',
      }),
    getRecommendedTv: (id, page = 1) => request(`/tv/${id}/recommendations`, { page }),
    getKeyword: (id) => request(`/keyword/${id}`),
    getPerson: (id) => request(`/person/${id}`, { append_to_response: 'external_ids,combined_credits' }),
  };
}
