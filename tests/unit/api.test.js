import { describe, expect, it, vi } from 'vitest';

import { TmdbError, createTmdbClient } from '../../js/api.js';

function jsonResponse(data, init = {}) {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { 'content-type': 'application/json' },
    ...init,
  });
}

describe('TMDb client', () => {
  it('encodes path parameters and returns JSON', async () => {
    let requestedUrl;
    const client = createTmdbClient({
      apiKey: 'test-key',
      fetchImpl: async (url) => {
        requestedUrl = url;
        return jsonResponse({ results: [] });
      },
    });

    await client.searchMovies('<Alien & Predator>', 2);

    const url = new URL(requestedUrl);
    expect(url.pathname).toBe('/3/search/movie');
    expect(url.searchParams.get('query')).toBe('<Alien & Predator>');
    expect(url.searchParams.get('page')).toBe('2');
    expect(url.searchParams.get('include_adult')).toBe('false');
    expect(url.searchParams.get('api_key')).toBe('test-key');
  });

  it('passes validated catalogue search filters to TMDb', async () => {
    let requestedUrl;
    const client = createTmdbClient({
      apiKey: 'test-key',
      fetchImpl: async (url) => {
        requestedUrl = url;
        return jsonResponse({ results: [] });
      },
    });

    await client.searchMovies('Alien', 3, { year: 2026 });

    const url = new URL(requestedUrl);
    expect(url.searchParams.get('query')).toBe('Alien');
    expect(url.searchParams.get('page')).toBe('3');
    expect(url.searchParams.get('year')).toBe('2026');
    expect(url.searchParams.has('sort_by')).toBe(false);
  });

  it('reports HTTP failures without exposing the credential', async () => {
    const client = createTmdbClient({
      apiKey: 'super-secret-key',
      fetchImpl: async () => jsonResponse({ status_message: 'Denied super-secret-key' }, { status: 401 }),
    });

    const error = await client.getMovie(1).catch((failure) => failure);
    expect(error).toBeInstanceOf(TmdbError);
    expect(error.kind).toBe('http');
    expect(error.status).toBe(401);
    expect(error.message).not.toContain('super-secret-key');
  });

  it('distinguishes malformed JSON and network failures', async () => {
    const invalidClient = createTmdbClient({
      apiKey: 'key',
      fetchImpl: async () => new Response('<html>', { status: 200 }),
    });
    await expect(invalidClient.getGenres()).rejects.toMatchObject({ kind: 'invalid-response' });

    const networkClient = createTmdbClient({
      apiKey: 'key',
      fetchImpl: async () => {
        throw new TypeError('offline');
      },
    });
    await expect(networkClient.getGenres()).rejects.toMatchObject({ kind: 'network' });
  });

  it('aborts a request after the configured timeout', async () => {
    vi.useFakeTimers();
    const client = createTmdbClient({
      apiKey: 'key',
      timeoutMs: 25,
      fetchImpl: (_url, { signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        }),
    });

    const request = expect(client.getGenres()).rejects.toMatchObject({ kind: 'timeout' });
    await vi.advanceTimersByTimeAsync(25);
    await request;
    vi.useRealTimers();
  });

  it('shares simultaneous requests and remembers answers for ten minutes, without the key', async () => {
    sessionStorage.clear();
    const fetchImpl = vi.fn(async () => jsonResponse({ results: [] }));
    const client = createTmdbClient({ apiKey: 'secret-key', fetchImpl, cacheStorage: sessionStorage });

    await Promise.all([client.getPopularMovies(), client.getHomeCollection('/movie/popular')]);
    await client.getPopularMovies();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(JSON.stringify({ ...sessionStorage })).not.toContain('secret-key');

    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 11 * 60_000);
    await client.getPopularMovies();
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('does not remember failures and works when the storage is full', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ results: [] }));
    fetchImpl.mockResolvedValueOnce(jsonResponse({}, { status: 503 }));
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('Full', 'QuotaExceededError');
      },
    };
    const client = createTmdbClient({ apiKey: 'key', fetchImpl, cacheStorage: full });

    await expect(client.getGenres()).rejects.toMatchObject({ status: 503 });
    await expect(client.getGenres()).resolves.toEqual({ results: [] });
  });

  it('rejects missing configuration before fetching', async () => {
    const fetchImpl = vi.fn();
    const client = createTmdbClient({ apiKey: '', fetchImpl });
    await expect(client.getGenres()).rejects.toMatchObject({ kind: 'configuration' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('exposes the endpoint operations required by the pages', async () => {
    const paths = [];
    const client = createTmdbClient({
      apiKey: 'key',
      fetchImpl: async (url) => {
        paths.push(new URL(url).pathname);
        return jsonResponse({ results: [] });
      },
    });

    await client.getGenres();
    await client.getPopularMovies();
    await client.getHomeCollection('/movie/top_rated');
    await client.discoverMovies({ with_genres: 28 }, 2);
    await client.getMovie(335977);
    await client.getSimilarMovies(335977);
    await client.getPerson(3);

    expect(paths).toEqual([
      '/3/genre/movie/list',
      '/3/movie/popular',
      '/3/movie/top_rated',
      '/3/discover/movie',
      '/3/movie/335977',
      '/3/movie/335977/similar',
      '/3/person/3',
    ]);
  });
});
