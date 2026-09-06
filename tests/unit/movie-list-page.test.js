import { describe, expect, it, vi } from 'vitest';

import { renderMovieList } from '../../js/pages/movie-list.js';
import {
  renderConnectionError,
  renderEmptyFavorites,
  renderLoadingState,
  renderNoResults,
} from '../../js/components/view-state.js';

const movie = {
  id: 1,
  title: '<Alien>',
  overview: 'A controlled synopsis.',
  vote_average: null,
  release_date: null,
  poster_path: null,
  backdrop_path: null,
  genre_ids: [878],
};

function runtime(url, client, favorites = []) {
  localStorage.clear();
  localStorage.setItem('movieverse:favorites', JSON.stringify(favorites));
  return {
    url: new URL(url),
    client,
    content: document.createElement('article'),
    storage: localStorage,
    navigate: vi.fn(),
    loadGenres: vi.fn(async () => client.getGenres?.() ?? { genres: [] }),
    loadMoviePreview: vi.fn(async () => movie),
  };
}

describe('approved catalogue states', () => {
  it('announces loading while reserving at least six result rows', () => {
    const loading = renderLoadingState();
    const status = loading.querySelector('[role="status"]');

    expect(status.getAttribute('aria-live')).toBe('polite');
    expect(status.textContent).toBe('Loading movies…');
    expect(loading.querySelectorAll('[data-skeleton-row]').length).toBeGreaterThanOrEqual(6);
  });

  it('renders the exact connection copy and retry and saved actions', () => {
    const onRetry = vi.fn();
    const error = renderConnectionError({ onRetry });

    expect(error.getAttribute('role')).toBe('alert');
    expect(error.querySelector('.view-state__eyebrow').textContent).toBe('Connection problem');
    expect(error.querySelector('h2').textContent).toBe('We couldn’t load the movies');
    expect(error.querySelector('.view-state__message').textContent).toBe(
      'Check your connection and try again. Your saved movies are still available on this device.',
    );
    error.querySelector('button').click();
    expect(onRetry).toHaveBeenCalledOnce();
    expect(error.querySelector('a').textContent).toBe('View saved movies');
    expect(error.querySelector('a').getAttribute('href')).toBe('./movie-list.html?view=favorites');
  });

  it('renders the exact no-results copy and clear and popular actions', () => {
    const onClear = vi.fn();
    const empty = renderNoResults({ onClear });

    expect(empty.querySelector('h2').textContent).toBe('No movies found');
    expect(empty.querySelector('.view-state__message').textContent).toBe('Try another title or remove some filters.');
    empty.querySelector('button').click();
    expect(onClear).toHaveBeenCalledOnce();
    expect(empty.querySelector('a').textContent).toBe('Browse popular movies');
    expect(empty.querySelector('a').getAttribute('href')).toBe('./index.html');
  });

  it('renders the exact empty-saved copy and explore action', () => {
    const empty = renderEmptyFavorites();

    expect(empty.querySelector('h2').textContent).toBe('Your list is ready for its first movie');
    expect(empty.querySelector('.view-state__message').textContent).toBe(
      'Save movies you want to watch and find them here on any visit.',
    );
    expect(empty.querySelector('.view-state__support').textContent).toBe('Use the bookmark icon on any movie.');
    expect(empty.querySelector('a').textContent).toBe('Explore movies');
    expect(empty.querySelector('a').getAttribute('href')).toBe('./index.html');
  });
});

describe('movie list page', () => {
  it('uses the original genre heading with a visible editorial details action', async () => {
    const page = runtime('https://movieverse.test/movie-list.html?genre=28&name=Action', {
      getGenres: async () => ({ genres: [] }),
      discoverMovies: async () => ({ results: [movie], total_pages: 1 }),
    });
    await renderMovieList(page);
    expect(page.content.querySelector('h1').textContent).toBe('All Action Movies');
    const details = page.content.querySelector('.result-card__details');
    expect(details.textContent).toBe('Details');
    expect(details.getAttribute('aria-label')).toBe('View details for <Alien>');
  });
  it('renders safe search results from URL state', async () => {
    const page = runtime('https://movieverse.test/movie-list.html?query=%3CAlien%3E', {
      getGenres: async () => ({ genres: [] }),
      searchMovies: async () => ({ results: [movie], total_pages: 1 }),
    });
    await renderMovieList(page);
    expect(page.content.querySelector('h1').textContent).toBe('Results for “<Alien>”');
    expect(page.content.querySelector('h1 img')).toBeNull();
    expect(page.content.querySelector('.movie-card')).not.toBeNull();
  });

  it('renders editorial rows with the first result featured', async () => {
    const page = runtime('https://movieverse.test/movie-list.html?query=Alien', {
      getGenres: async () => ({ genres: [{ id: 878, name: 'Science Fiction' }] }),
      searchMovies: async () => ({ results: [{ ...movie, runtime: 117, vote_average: 8.1 }], total_pages: 1 }),
    });

    await renderMovieList(page);

    const row = page.content.querySelector('[data-result-row]');
    expect(row.dataset.featured).toBe('true');
    expect(row.dataset.variant).toBe('result');
    expect(row.querySelector('figure').classList.contains('result-card__media')).toBe(true);
    expect(row.textContent).toContain('<Alien>');
    expect(row.textContent).toContain('Runtime unavailable');
    expect(row.textContent).toContain('8.1');
    expect(row.textContent).toContain('Science Fiction');
    expect(row.textContent).toContain('A controlled synopsis.');
    expect(row.querySelector('button').textContent).toContain('Save');
    expect(row.querySelector('a').textContent).toContain('Details');
  });

  it('maps discovery filters to TMDb-supported parameters', async () => {
    const discoverMovies = vi.fn(async () => ({ results: [movie], total_pages: 1 }));
    const page = runtime(
      'https://movieverse.test/movie-list.html?genre=28&name=Action&year=2026&rating=7&sort=rating.desc',
      { getGenres: async () => ({ genres: [] }), discoverMovies },
    );

    await renderMovieList(page);

    expect(discoverMovies).toHaveBeenCalledWith(
      {
        with_genres: 28,
        primary_release_year: 2026,
        'vote_average.gte': 7,
        sort_by: 'vote_average.desc',
      },
      1,
    );
  });

  it('passes the year to search and filters and sorts normalized results locally', async () => {
    const searchMovies = vi.fn(async () => ({
      results: [
        { ...movie, id: 1, title: 'Zulu', vote_average: 7.1, release_date: '2026-01-01' },
        { ...movie, id: 2, title: 'Alpha', vote_average: 8.2, release_date: '2025-01-01' },
        { ...movie, id: 3, title: 'Below threshold', vote_average: 6.9, release_date: '2024-01-01' },
      ],
      total_pages: 1,
    }));
    const page = runtime('https://movieverse.test/movie-list.html?query=Alien&year=2026&rating=7&sort=title.asc', {
      getGenres: async () => ({ genres: [] }),
      searchMovies,
    });

    await renderMovieList(page);

    expect(searchMovies).toHaveBeenCalledWith('Alien', 1, { year: 2026 });
    expect([...page.content.querySelectorAll('[data-result-row] h3')].map((title) => title.textContent)).toEqual([
      'Alpha',
      'Zulu',
    ]);
  });

  it('shows the approved no-results state when local rating filters remove every search result', async () => {
    const page = runtime('https://movieverse.test/movie-list.html?query=Alien&rating=8', {
      getGenres: async () => ({ genres: [] }),
      searchMovies: async () => ({ results: [{ ...movie, vote_average: 7.9 }], total_pages: 1 }),
    });

    await renderMovieList(page);

    expect(page.content.querySelector('[data-result-row]')).toBeNull();
    expect(page.content.querySelector('h2').textContent).toBe('No movies found');
  });

  it('keeps a locally filtered search pageable until a later page supplies a matching result', async () => {
    const searchMovies = vi
      .fn()
      .mockResolvedValueOnce({
        results: [{ ...movie, id: 1, title: 'Below threshold', vote_average: 7.9 }],
        total_pages: 2,
        total_results: 2,
      })
      .mockResolvedValueOnce({
        results: [{ ...movie, id: 2, title: 'Qualifying result', vote_average: 8.1 }],
        total_pages: 2,
        total_results: 2,
      });
    const page = runtime('https://movieverse.test/movie-list.html?query=Alien&rating=8', {
      getGenres: async () => ({ genres: [] }),
      searchMovies,
    });
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

    await renderMovieList(page);

    expect(page.content.querySelector('h2')).toBeNull();
    expect(page.content.querySelector('.catalogue-count').textContent).toBe('0 results found');
    page.content.querySelector('[data-load-more]').click();

    await vi.waitFor(() =>
      expect(page.content.querySelector('[data-results-announcement]').textContent).toBe('1 more movie loaded.'),
    );
    expect(page.content.querySelector('[data-result-row] h3').textContent).toBe('Qualifying result');
    expect(page.content.querySelector('.catalogue-count').textContent).toBe('1 result found');
    expect(page.content.querySelector('[data-load-more]')).toBeNull();
    scrollTo.mockRestore();
  });

  it('sorts known release years before unknown years when sorting locally by newest', async () => {
    const page = runtime('https://movieverse.test/movie-list.html?query=Alien&sort=release.desc', {
      getGenres: async () => ({ genres: [] }),
      searchMovies: async () => ({
        results: [
          { ...movie, id: 1, title: 'Unknown', release_date: null },
          { ...movie, id: 2, title: 'Older', release_date: '2024-01-01' },
          { ...movie, id: 3, title: 'Newest', release_date: '2026-01-01' },
        ],
        total_pages: 1,
      }),
    });

    await renderMovieList(page);

    expect([...page.content.querySelectorAll('[data-result-row] h3')].map((title) => title.textContent)).toEqual([
      'Newest',
      'Older',
      'Unknown',
    ]);
  });

  it('sorts locally ordered search results by their complete normalized release date', async () => {
    const page = runtime('https://movieverse.test/movie-list.html?query=Alien&sort=release.desc', {
      getGenres: async () => ({ genres: [] }),
      searchMovies: async () => ({
        results: [
          { ...movie, id: 1, title: 'January', release_date: '2026-01-15' },
          { ...movie, id: 2, title: 'November', release_date: '2026-11-20' },
        ],
        total_pages: 1,
      }),
    });

    await renderMovieList(page);

    expect([...page.content.querySelectorAll('[data-result-row] h3')].map((title) => title.textContent)).toEqual([
      'November',
      'January',
    ]);
  });

  it('preserves TMDb ordering for API-backed catalogues', async () => {
    const page = runtime('https://movieverse.test/movie-list.html?genre=28&name=Action&sort=release.desc', {
      getGenres: async () => ({ genres: [] }),
      discoverMovies: async () => ({
        results: [
          { ...movie, id: 1, title: 'TMDb first', release_date: '2026-01-15' },
          { ...movie, id: 2, title: 'TMDb second', release_date: '2026-11-20' },
        ],
        total_pages: 1,
      }),
    });

    await renderMovieList(page);

    expect([...page.content.querySelectorAll('[data-result-row] h3')].map((title) => title.textContent)).toEqual([
      'TMDb first',
      'TMDb second',
    ]);
  });

  it('announces appended results without replacing the list and restores scroll', async () => {
    const searchMovies = vi
      .fn()
      .mockResolvedValueOnce({ results: [{ ...movie, id: 1 }], total_pages: 2 })
      .mockResolvedValueOnce({ results: [{ ...movie, id: 2, title: 'Alien II' }], total_pages: 2 });
    const page = runtime('https://movieverse.test/movie-list.html?query=Alien', {
      getGenres: async () => ({ genres: [] }),
      searchMovies,
    });
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 320 });

    await renderMovieList(page);
    page.content.querySelector('[data-load-more]').click();

    await vi.waitFor(() =>
      expect(page.content.querySelector('[data-results-announcement]').textContent).toBe('1 more movie loaded.'),
    );
    expect(page.content.querySelectorAll('[data-result-row]')).toHaveLength(2);
    expect(scrollTo).toHaveBeenCalledWith({ top: 320 });
    expect(page.content.querySelector('[data-load-more]')).toBeNull();
    scrollTo.mockRestore();
  });

  it('re-sorts all loaded search results when a later page changes the global title order', async () => {
    const searchMovies = vi
      .fn()
      .mockResolvedValueOnce({ results: [{ ...movie, id: 1, title: 'Zulu' }], total_pages: 2 })
      .mockResolvedValueOnce({ results: [{ ...movie, id: 2, title: 'Alpha' }], total_pages: 2 });
    const page = runtime('https://movieverse.test/movie-list.html?query=Alien&sort=title.asc', {
      getGenres: async () => ({ genres: [] }),
      searchMovies,
    });
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

    await renderMovieList(page);
    page.content.querySelector('[data-load-more]').click();

    await vi.waitFor(() => expect(page.content.querySelector('[data-load-more]')).toBeNull());
    expect([...page.content.querySelectorAll('[data-result-row] h3')].map((title) => title.textContent)).toEqual([
      'Alpha',
      'Zulu',
    ]);
    expect(page.content.querySelector('[data-result-row]').dataset.featured).toBe('true');
    scrollTo.mockRestore();
  });

  it('keeps existing results when loading more fails', async () => {
    const searchMovies = vi
      .fn()
      .mockResolvedValueOnce({ results: [movie], total_pages: 2 })
      .mockRejectedValueOnce(new Error('offline'));
    const page = runtime('https://movieverse.test/movie-list.html?query=Alien', {
      getGenres: async () => ({ genres: [] }),
      searchMovies,
    });

    await renderMovieList(page);
    page.content.querySelector('[data-load-more]').click();

    await vi.waitFor(() =>
      expect(page.content.querySelector('[data-results-announcement]').textContent).toBe(
        'More movies could not be loaded. Try again.',
      ),
    );
    expect(page.content.querySelectorAll('[data-result-row]')).toHaveLength(1);
    expect(page.content.querySelector('[data-load-more]').disabled).toBe(false);
  });

  it('loads saved movie ids for the favorites view', async () => {
    const getMovie = vi.fn(async () => movie);
    const page = runtime(
      'https://movieverse.test/movie-list.html?view=favorites',
      { getGenres: async () => ({ genres: [] }), getMovie },
      ['1'],
    );
    await renderMovieList(page);
    expect(getMovie).toHaveBeenCalledWith(1);
    expect(page.content.querySelector('h1').textContent).toBe('Saved movies');
  });

  it('preserves detail runtime and genres in saved result rows', async () => {
    const page = runtime(
      'https://movieverse.test/movie-list.html?view=favorites',
      {
        getGenres: async () => ({ genres: [] }),
        getMovie: async () => ({
          ...movie,
          runtime: 117,
          genres: [{ id: 878, name: 'Science Fiction' }],
          genre_ids: [],
        }),
      },
      ['1'],
    );

    await renderMovieList(page);

    const row = page.content.querySelector('[data-result-row]');
    expect(row.textContent).toContain('1h 57m');
    expect(row.textContent).toContain('Science Fiction');
  });

  it('applies genre, language, year, rating, and sort filters to saved movies locally', async () => {
    const getMovie = vi
      .fn()
      .mockResolvedValueOnce({
        ...movie,
        id: 1,
        title: 'Matching favorite',
        genres: [{ id: 878, name: 'Science Fiction' }],
        original_language: 'es',
        release_date: '2026-01-01',
        vote_average: 8.1,
      })
      .mockResolvedValueOnce({
        ...movie,
        id: 2,
        title: 'Hidden favorite',
        genres: [{ id: 28, name: 'Action' }],
        original_language: 'en',
        release_date: '2025-01-01',
        vote_average: 9,
      });
    const page = runtime(
      'https://movieverse.test/movie-list.html?view=favorites&genre=878&language=es&year=2026&rating=8&sort=title.asc',
      { getGenres: async () => ({ genres: [] }), getMovie },
      ['1', '2'],
    );

    await renderMovieList(page);

    expect([...page.content.querySelectorAll('[data-result-row] h3')].map((title) => title.textContent)).toEqual([
      'Matching favorite',
    ]);
  });

  it('sorts saved movies by normalized popularity instead of saved or response order', async () => {
    const getMovie = vi
      .fn()
      .mockResolvedValueOnce({ ...movie, id: 1, title: 'Less popular', popularity: 12.5 })
      .mockResolvedValueOnce({ ...movie, id: 2, title: 'Most popular', popularity: 88.2 })
      .mockResolvedValueOnce({ ...movie, id: 3, title: 'Popularity unavailable', popularity: null });
    const page = runtime(
      'https://movieverse.test/movie-list.html?view=favorites&sort=popularity.desc',
      { getGenres: async () => ({ genres: [] }), getMovie },
      ['1', '2', '3'],
    );

    await renderMovieList(page);

    expect([...page.content.querySelectorAll('[data-result-row] h3')].map((title) => title.textContent)).toEqual([
      'Most popular',
      'Less popular',
      'Popularity unavailable',
    ]);
  });

  it('sorts saved movies by complete release date when they share a release year', async () => {
    const getMovie = vi
      .fn()
      .mockResolvedValueOnce({ ...movie, id: 1, title: 'January favorite', release_date: '2026-01-15' })
      .mockResolvedValueOnce({ ...movie, id: 2, title: 'November favorite', release_date: '2026-11-20' });
    const page = runtime(
      'https://movieverse.test/movie-list.html?view=favorites&sort=release.desc',
      { getGenres: async () => ({ genres: [] }), getMovie },
      ['1', '2'],
    );

    await renderMovieList(page);

    expect([...page.content.querySelectorAll('[data-result-row] h3')].map((title) => title.textContent)).toEqual([
      'November favorite',
      'January favorite',
    ]);
  });

  it('removes a movie explicitly from the saved result list', async () => {
    const page = runtime(
      'https://movieverse.test/movie-list.html?view=favorites',
      { getGenres: async () => ({ genres: [] }), getMovie: async () => movie },
      ['1'],
    );

    await renderMovieList(page);
    page.content.querySelector('[data-result-row] button').click();

    expect(page.content.querySelector('[data-result-row]')).toBeNull();
    expect(page.content.querySelector('h2').textContent).toBe('Your list is ready for its first movie');
  });

  it('shows no results after removing the last visible favorite when another saved movie is hidden by filters', async () => {
    const page = runtime(
      'https://movieverse.test/movie-list.html?view=favorites&genre=878',
      {
        getGenres: async () => ({ genres: [] }),
        getMovie: vi
          .fn()
          .mockResolvedValueOnce({ ...movie, id: 1, genres: [{ id: 878, name: 'Science Fiction' }] })
          .mockResolvedValueOnce({ ...movie, id: 2, genres: [{ id: 28, name: 'Action' }] }),
      },
      ['1', '2'],
    );

    await renderMovieList(page);
    page.content.querySelector('[data-result-row] button').click();

    expect(page.content.querySelector('[data-result-row]')).toBeNull();
    expect(page.content.querySelector('h2').textContent).toBe('No movies found');
  });

  it('navigates with applied filters and clears only optional filters', async () => {
    const page = runtime('https://movieverse.test/movie-list.html?query=Alien&year=2026&rating=7', {
      getGenres: async () => ({ genres: [] }),
      searchMovies: async () => ({ results: [movie], total_pages: 1 }),
    });

    await renderMovieList(page);
    const filter = page.content.querySelector('.filter-bar');
    filter.elements.year.value = '2025';
    filter.elements.rating.value = '8';
    filter.elements.sort.value = 'rating.desc';
    filter.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    expect(page.navigate).toHaveBeenLastCalledWith('./movie-list.html?query=Alien&year=2025&rating=8&sort=rating.desc');

    filter.querySelector('[data-clear-filters]').click();
    expect(page.navigate).toHaveBeenLastCalledWith('./movie-list.html?query=Alien');
  });

  it('places the reusable catalogue controls inside the existing mobile filter sheet', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    const sidebar = document.createElement('app-sidebar');
    document.body.append(sidebar);
    const page = runtime('https://movieverse.test/movie-list.html?query=Alien&year=2026', {
      getGenres: async () => ({ genres: [{ id: 878, name: 'Science Fiction' }] }),
      searchMovies: async () => ({ results: [movie], total_pages: 1 }),
    });

    await renderMovieList(page);

    const sheet = sidebar.querySelector('[role="dialog"]');
    expect(sheet.querySelector('.filter-bar')).not.toBeNull();
    expect(sheet.querySelector('input[name="year"]').value).toBe('2026');
    expect(sheet.querySelector('select[name="genre"]').textContent).toContain('Science Fiction');
    expect(sheet.querySelectorAll('button[type="submit"]')).toHaveLength(1);
    sidebar.remove();
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
  });

  it('rejects missing list state without an API request', async () => {
    const client = { getGenres: vi.fn() };
    const page = runtime('https://movieverse.test/movie-list.html', client);
    await renderMovieList(page);
    expect(page.content.querySelector('[role="alert"]').textContent).toContain('valid movie list');
    expect(client.getGenres).not.toHaveBeenCalled();
  });
});
