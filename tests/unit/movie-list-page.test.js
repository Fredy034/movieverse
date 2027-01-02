import { describe, expect, it, vi } from 'vitest';

import { renderCatalogue } from '../../js/pages/catalogue.js';
import '../../js/components/register.js';
import { renderEmptyFavorites, renderNoResults } from '../../js/components/view-state.js';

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
    setMetadata: vi.fn(),
    loadGenres: vi.fn(async () => client.getGenres?.() ?? { genres: [] }),
    loadMoviePreview: vi.fn(async () => movie),
  };
}

describe('approved catalogue states', () => {
  it('renders the exact no-results copy and clear and popular actions', () => {
    const onClear = vi.fn();
    const empty = renderNoResults({ onClear });

    expect(empty.querySelector('.view-state h2').textContent).toBe('No movies found');
    expect(empty.querySelector('.view-state__message').textContent).toBe('Try another title or remove some filters.');
    empty.querySelector('button').click();
    expect(onClear).toHaveBeenCalledOnce();
    expect(empty.querySelector('a').textContent).toBe('Browse movies');
    expect(empty.querySelector('a').getAttribute('href')).toBe('./movie-list.html');
  });

  it('renders the exact empty-saved copy and explore action', () => {
    const empty = renderEmptyFavorites();

    expect(empty.querySelector('h2').textContent).toBe('Your list is ready for its first movie');
    expect(empty.querySelector('.view-state__message').textContent).toBe(
      'Save movies you want to watch and find them here on any visit.',
    );
    expect(empty.lastElementChild.textContent).toBe('Use the bookmark icon on any movie.');
    expect(empty.querySelector('a').textContent).toBe('Explore movies');
    expect(empty.querySelector('a').getAttribute('href')).toBe('./movie-list.html');
  });
});

describe('movie list page', () => {
  it('reserves the space of six rows while loading', async () => {
    const page = runtime('https://movieverse.test/movie-list.html', { discoverMovies: () => new Promise(() => {}) });
    renderCatalogue(page);
    expect(page.content.querySelector('[data-loading] [role="status"]').textContent).toBe('Loading movies…');
    expect(page.content.querySelectorAll('[data-skeleton-row]')).toHaveLength(6);
  });

  it('shows the whole catalogue without parameters', async () => {
    const discoverMovies = vi.fn(async () => ({ results: [movie], total_pages: 1, total_results: 1 }));
    const page = runtime('https://movieverse.test/movie-list', { discoverMovies });
    await renderCatalogue(page);
    expect(discoverMovies).toHaveBeenCalledWith({ sort_by: 'popularity.desc' }, 1);
    expect(page.content.querySelector('h1').textContent).toBe('All movies');
    expect(page.setMetadata).toHaveBeenCalledWith(expect.objectContaining({ title: 'All movies' }));
  });

  it('starts the newest movies at today, unless a year was chosen', async () => {
    const discoverMovies = vi.fn(async () => ({ results: [movie], total_pages: 1 }));
    await renderCatalogue(runtime('https://movieverse.test/movie-list?sort=release.desc', { discoverMovies }));
    await renderCatalogue(
      runtime('https://movieverse.test/movie-list?sort=release.desc&year=2031', { discoverMovies }),
    );
    expect(discoverMovies.mock.calls[0][0]).toMatchObject({
      'primary_release_date.lte': new Date().toISOString().slice(0, 10),
      'vote_count.gte': 5,
    });
    expect(discoverMovies.mock.calls[1][0]).toEqual({
      primary_release_year: 2031,
      sort_by: 'primary_release_date.desc',
    });
  });

  it('combines genre, language and keyword in one request and names the list after them', async () => {
    const discoverMovies = vi.fn(async () => ({ results: [movie], total_pages: 1 }));
    const combined = runtime('https://movieverse.test/movie-list.html?genre=28&name=Action&language=es', {
      discoverMovies,
      getGenres: async () => ({ genres: [{ id: 28, name: 'Action' }] }),
    });
    await renderCatalogue(combined);
    expect(combined.content.querySelector('h1').textContent).toBe('Action movies in Spanish');
    expect(discoverMovies.mock.calls[0][0]).toMatchObject({ with_genres: 28, with_original_language: 'es' });

    const keyword = runtime('https://movieverse.test/movie-list.html?keyword=9882&name=space', {
      discoverMovies,
      getKeyword: async () => ({ id: 9882, name: 'space' }),
    });
    await renderCatalogue(keyword);
    expect(keyword.content.querySelector('h1').textContent).toBe('Movies about “space”');
    expect(discoverMovies.mock.calls[1][0]).toMatchObject({ with_keywords: 9882 });
  });

  it.each([
    ['genre=28', { getGenres: async () => ({ genres: [{ id: 28, name: 'Action' }] }) }, 'Action movies'],
    ['genre=28', { getGenres: async () => Promise.reject(new Error('offline')) }, 'Movies in this genre'],
    ['keyword=9882', { getKeyword: async () => ({ name: 'space' }) }, 'Movies about “space”'],
    ['keyword=9882', { getKeyword: async () => Promise.reject(new Error('offline')) }, 'Movies with this keyword'],
  ])('never shows a name that only the address gives: %s', async (subject, client, heading) => {
    const page = runtime(`https://movieverse.test/movie-list.html?${subject}&name=Your+account+is+locked`, {
      discoverMovies: async () => ({ results: [movie], total_pages: 1 }),
      ...client,
    });
    await renderCatalogue(page);
    expect(page.content.querySelector('h1').textContent).toBe(heading);
    expect(page.content.textContent).not.toContain('locked');
    expect(page.setMetadata.mock.lastCall[0].title).toBe(heading);
    expect(JSON.stringify(page.setMetadata.mock.calls)).not.toContain('locked');
  });

  it('loads a long saved list a few movies at a time and keeps its order', async () => {
    let active = 0;
    let peak = 0;
    const getMovie = vi.fn(async (id) => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 1));
      active -= 1;
      return { ...movie, id, title: `Movie ${id}`, popularity: 100 - id };
    });
    const ids = Array.from({ length: 30 }, (_, index) => String(index + 1));
    const page = runtime('https://movieverse.test/movie-list.html?view=favorites', { getMovie }, ids);
    await renderCatalogue(page);
    expect(getMovie).toHaveBeenCalledTimes(30);
    expect(peak).toBe(6);
    expect(page.content.querySelectorAll('[data-result-row]')).toHaveLength(30);
  });

  it('offers a filter button with the number of active filters and a link to remove each one', async () => {
    const page = runtime('https://movieverse.test/movie-list.html?query=Alien&year=2026&rating=7', {
      searchMovies: async () => ({ results: [{ ...movie, vote_average: 8 }], total_pages: 1 }),
    });
    await renderCatalogue(page);
    expect(page.content.querySelector('.open-filters').textContent).toBe('Filters · 2');
    expect([...page.content.querySelectorAll('.chips a')].map((chip) => chip.getAttribute('href'))).toEqual([
      './movie-list.html?query=Alien&rating=7',
      './movie-list.html?query=Alien&year=2026',
    ]);
  });

  it('shows the people that match a search and survives their failure', async () => {
    const searchMovies = async () => ({ results: [movie], total_pages: 1 });
    const searchPeople = vi.fn(async () => ({
      results: [
        { id: 505710, name: 'Zendaya', known_for_department: 'Acting', popularity: 15 },
        { id: 2, name: 'Zendaya Scott', popularity: 0.3 },
      ],
    }));
    const page = runtime('https://movieverse.test/all-list.html?query=zendaya', {
      searchMovies,
      searchTv: async () => ({ results: [], total_pages: 1 }),
      searchPeople,
    });
    await renderCatalogue(page);
    expect([...page.content.querySelectorAll('.people-section a')].map((a) => a.getAttribute('href'))).toEqual([
      './actor-detail.html?id=505710',
    ]);
    expect(page.setMetadata).toHaveBeenCalledWith(expect.objectContaining({ title: '“zendaya” – Search' }));

    searchPeople.mockRejectedValue(new Error('offline'));
    await renderCatalogue(page);
    expect(page.content.querySelector('.people-section')).toBeNull();
    expect(page.content.querySelectorAll('[data-result-row]')).toHaveLength(1);
  });

  it('does not present a failed load of the saved list as an empty list', async () => {
    const offline = Object.assign(new Error('offline'), { kind: 'network' });
    const getMovie = vi.fn().mockRejectedValue(offline);
    const page = runtime('https://movieverse.test/movie-list.html?view=favorites', { getMovie }, ['1', '2', '3']);
    await renderCatalogue(page);
    expect(page.content.querySelector('[role="alert"] h2').textContent).toBe('We couldn’t load the movies');
    expect(page.content.querySelector('[role="alert"] a').textContent).toBe('Go to home');

    getMovie.mockReset().mockRejectedValueOnce(offline).mockResolvedValue(movie);
    getMovie.mockImplementation(async (id) => ({ ...movie, id }));
    await renderCatalogue(page);
    expect(page.content.querySelector('[role="alert"]').textContent).toContain('2 of 3 saved movies loaded.');
    expect(page.content.querySelectorAll('[data-result-row]')).toHaveLength(2);

    getMovie.mockRejectedValueOnce(Object.assign(new Error('gone'), { kind: 'http', status: 404 }));
    await renderCatalogue(page);
    expect(page.content.querySelector('[role="alert"]')).toBeNull();
    expect(page.content.textContent).toContain('1 saved movie is no longer available on TMDB.');
  });

  it('can undo a removal from the saved list', async () => {
    const page = runtime(
      'https://movieverse.test/movie-list.html?view=favorites',
      { getMovie: async (id) => ({ ...movie, id, title: `Movie ${id}`, popularity: 10 - id }) },
      ['1', '2'],
    );
    document.body.replaceChildren(page.content);
    await renderCatalogue(page);
    page.content.querySelector('[data-result-row] button').click();

    expect(page.content.querySelectorAll('[data-result-row]')).toHaveLength(1);
    expect(page.content.querySelector('.catalogue-count').textContent).toBe('1 result found');
    expect(document.activeElement.textContent).toBe('Movie 2');
    const toast = document.querySelector('[data-toast-region]');
    expect(toast.textContent).toContain('Movie 1 removed from Saved.');

    toast.querySelector('button').click();
    expect([...page.content.querySelectorAll('[data-result-row] h2')].map((title) => title.textContent)).toEqual([
      'Movie 1',
      'Movie 2',
    ]);
    expect(JSON.parse(localStorage.getItem('movieverse:favorites'))).toEqual(['2', '1']);
    document.body.replaceChildren();
  });
  it('renders safe search results from URL state', async () => {
    const page = runtime('https://movieverse.test/movie-list.html?query=%3CAlien%3E', {
      getGenres: async () => ({ genres: [] }),
      searchMovies: async () => ({ results: [movie], total_pages: 1 }),
    });
    await renderCatalogue(page);
    expect(page.content.querySelector('h1').textContent).toBe('Results for “<Alien>”');
    expect(page.content.querySelector('h1 img')).toBeNull();
    expect(page.content.querySelector('.movie-card')).not.toBeNull();
  });

  it('renders editorial rows with the first result featured', async () => {
    const page = runtime('https://movieverse.test/movie-list.html?query=Alien', {
      getGenres: async () => ({ genres: [{ id: 878, name: 'Science Fiction' }] }),
      searchMovies: async () => ({ results: [{ ...movie, runtime: 117, vote_average: 8.1 }], total_pages: 1 }),
    });

    await renderCatalogue(page);

    const row = page.content.querySelector('[data-result-row]');
    expect(row.hasAttribute('data-featured')).toBe(true);
    expect(row.dataset.variant).toBe('result');
    expect(row.textContent).toContain('<Alien>');
    expect(row.textContent).toContain('1h 57min');
    expect(row.textContent).toContain('8.1');
    expect(row.textContent).toContain('Science Fiction');
    expect(row.textContent).toContain('A controlled synopsis.');
    expect(row.querySelector('button').textContent).toContain('Save');
    expect(row.querySelector('a').getAttribute('href')).toBe('./detail.html?id=1');
  });

  it('maps discovery filters to TMDb-supported parameters', async () => {
    const discoverMovies = vi.fn(async () => ({ results: [movie], total_pages: 1 }));
    const page = runtime(
      'https://movieverse.test/movie-list.html?genre=28&name=Action&year=2026&rating=7&sort=rating.desc',
      { getGenres: async () => ({ genres: [] }), discoverMovies },
    );

    await renderCatalogue(page);

    expect(discoverMovies).toHaveBeenCalledWith(
      {
        with_genres: 28,
        primary_release_year: 2026,
        'vote_average.gte': 7,
        'vote_count.gte': 200,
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

    await renderCatalogue(page);

    expect(searchMovies).toHaveBeenCalledWith('Alien', 1, { year: 2026 });
    expect([...page.content.querySelectorAll('[data-result-row] h2')].map((title) => title.textContent)).toEqual([
      'Alpha',
      'Zulu',
    ]);
  });

  it('shows the approved no-results state when local rating filters remove every search result', async () => {
    const page = runtime('https://movieverse.test/movie-list.html?query=Alien&rating=8', {
      getGenres: async () => ({ genres: [] }),
      searchMovies: async () => ({ results: [{ ...movie, vote_average: 7.9 }], total_pages: 1 }),
    });

    await renderCatalogue(page);

    expect(page.content.querySelector('[data-result-row]')).toBeNull();
    expect(page.content.querySelector('.view-state h2').textContent).toBe('No movies found');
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

    await renderCatalogue(page);

    expect(page.content.querySelector('.view-state')).toBeNull();
    expect(page.content.querySelector('.catalogue-count').textContent).toBe('0 matches in the first 1 of 2 results');
    page.content.querySelector('[data-load-more]').click();

    await vi.waitFor(() =>
      expect(page.content.querySelector('[data-results-announcement]').textContent).toBe('1 more movie loaded.'),
    );
    expect(page.content.querySelector('[data-result-row] h2').textContent).toBe('Qualifying result');
    expect(page.content.querySelector('.catalogue-count').textContent).toBe('1 result found');
    expect(page.content.querySelector('[data-load-more]')).toBeNull();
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

    await renderCatalogue(page);

    expect([...page.content.querySelectorAll('[data-result-row] h2')].map((title) => title.textContent)).toEqual([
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

    await renderCatalogue(page);

    expect([...page.content.querySelectorAll('[data-result-row] h2')].map((title) => title.textContent)).toEqual([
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

    await renderCatalogue(page);

    expect([...page.content.querySelectorAll('[data-result-row] h2')].map((title) => title.textContent)).toEqual([
      'TMDb first',
      'TMDb second',
    ]);
  });

  it('adds results without touching the rows already there and moves the focus to the first new one', async () => {
    const searchMovies = vi
      .fn()
      .mockResolvedValueOnce({ results: [{ ...movie, id: 1 }], total_pages: 2 })
      .mockResolvedValueOnce({ results: [{ ...movie, id: 2, title: 'Alien II' }], total_pages: 2 });
    const page = runtime('https://movieverse.test/movie-list.html?query=Alien', {
      getGenres: async () => ({ genres: [] }),
      searchMovies,
    });

    await renderCatalogue(page);
    document.body.append(page.content);
    const firstRow = page.content.querySelector('[data-result-row]');
    const more = page.content.querySelector('[data-load-more]');
    more.click();
    expect(more.textContent).toBe('Loading…');

    await vi.waitFor(() =>
      expect(page.content.querySelector('[data-results-announcement]').textContent).toBe('1 more movie loaded.'),
    );
    const rows = page.content.querySelectorAll('[data-result-row]');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toBe(firstRow);
    expect(rows[1].contains(document.activeElement)).toBe(true);
    expect(page.content.querySelector('[data-load-more]')).toBeNull();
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

    await renderCatalogue(page);
    page.content.querySelector('[data-load-more]').click();

    await vi.waitFor(() => expect(page.content.querySelector('[data-load-more]')).toBeNull());
    expect([...page.content.querySelectorAll('[data-result-row] h2')].map((title) => title.textContent)).toEqual([
      'Alpha',
      'Zulu',
    ]);
    expect(page.content.querySelector('[data-result-row]').hasAttribute('data-featured')).toBe(true);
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

    await renderCatalogue(page);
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
    await renderCatalogue(page);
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

    await renderCatalogue(page);

    const row = page.content.querySelector('[data-result-row]');
    expect(row.textContent).toContain('1h 57min');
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

    await renderCatalogue(page);

    expect([...page.content.querySelectorAll('[data-result-row] h2')].map((title) => title.textContent)).toEqual([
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

    await renderCatalogue(page);

    expect([...page.content.querySelectorAll('[data-result-row] h2')].map((title) => title.textContent)).toEqual([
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

    await renderCatalogue(page);

    expect([...page.content.querySelectorAll('[data-result-row] h2')].map((title) => title.textContent)).toEqual([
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

    document.body.replaceChildren(page.content);
    await renderCatalogue(page);
    page.content.querySelector('[data-result-row] button').click();

    expect(page.content.querySelector('[data-result-row]')).toBeNull();
    expect(page.content.querySelector('.view-state h2').textContent).toBe('Your list is ready for its first movie');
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

    document.body.replaceChildren(page.content);
    await renderCatalogue(page);
    page.content.querySelector('[data-result-row] button').click();

    expect(page.content.querySelector('[data-result-row]')).toBeNull();
    expect(page.content.querySelector('.view-state h2').textContent).toBe('No movies found');
  });

  it('navigates with applied filters and clears only optional filters', async () => {
    const page = runtime('https://movieverse.test/movie-list.html?query=Alien&year=2026&rating=7', {
      getGenres: async () => ({ genres: [] }),
      searchMovies: async () => ({ results: [movie], total_pages: 1 }),
    });

    await renderCatalogue(page);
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
    const sidebar = document.createElement('app-sidebar');
    document.body.append(sidebar);
    const page = runtime('https://movieverse.test/movie-list.html?query=Alien&year=2026', {
      getGenres: async () => ({ genres: [{ id: 878, name: 'Science Fiction' }] }),
      searchMovies: async () => ({ results: [movie], total_pages: 1 }),
    });

    await renderCatalogue(page);

    sidebar.open('filters');
    const sheet = sidebar.querySelector('dialog');
    expect(sheet.querySelector('.filter-bar')).not.toBeNull();
    expect(sheet.querySelector('input[name="year"]').value).toBe('2026');
    expect(sheet.querySelector('select[name="genre"]').textContent).toContain('Science Fiction');
    expect(sheet.querySelectorAll('button[type="submit"]')).toHaveLength(1);
    sidebar.remove();
  });

  it('rejects a malformed list link without an API request', async () => {
    const client = { getGenres: vi.fn() };
    const page = runtime('https://movieverse.test/movie-list.html?genre=zero', client);
    await renderCatalogue(page);
    expect(page.content.querySelector('[role="alert"]').textContent).toContain('valid movie list');
    expect(client.getGenres).not.toHaveBeenCalled();
  });
});
