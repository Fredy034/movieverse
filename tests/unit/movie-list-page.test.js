import { describe, expect, it, vi } from 'vitest';

import { renderMovieList } from '../../js/pages/movie-list.js';

const movie = { id: 1, title: '<Alien>', vote_average: null, release_date: null, poster_path: null };

function runtime(url, client, favorites = []) {
  localStorage.clear();
  localStorage.setItem('movieverse:favorites', JSON.stringify(favorites));
  return {
    url: new URL(url),
    client,
    content: document.createElement('article'),
    storage: localStorage,
    navigate: vi.fn(),
    loadGenres: vi.fn(),
  };
}

describe('movie list page', () => {
  it('uses the original genre heading without placing accessible link text over posters', async () => {
    const page = runtime('https://movieverse.test/movie-list.html?genre=28&name=Action', {
      getGenres: async () => ({ genres: [] }),
      discoverMovies: async () => ({ results: [movie], total_pages: 1 }),
    });
    await renderMovieList(page);
    expect(page.content.querySelector('h1').textContent).toBe('All Action Movies');
    expect(page.content.querySelector('.card-btn .visually-hidden').textContent).toBe('<Alien>');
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

  it('rejects missing list state without an API request', async () => {
    const client = { getGenres: vi.fn() };
    const page = runtime('https://movieverse.test/movie-list.html', client);
    await renderMovieList(page);
    expect(page.content.querySelector('[role="alert"]').textContent).toContain('valid movie list');
    expect(client.getGenres).not.toHaveBeenCalled();
  });
});
