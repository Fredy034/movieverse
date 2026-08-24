import { describe, expect, it, vi } from 'vitest';

import { renderHome } from '../../js/pages/home.js';

const movie = { id: 1, title: 'Movie', vote_average: 8, release_date: '2026-01-02', poster_path: null };

function runtime(client) {
  const content = document.createElement('article');
  return { client, content, storage: localStorage, navigate: vi.fn(), loadGenres: vi.fn() };
}

describe('home page', () => {
  it('renders the hero and all home collections', async () => {
    const page = runtime({
      getGenres: async () => ({ genres: [] }),
      getPopularMovies: async () => ({ results: [movie] }),
      getHomeCollection: async () => ({ results: [movie] }),
    });
    await renderHome(page);
    expect(page.content.querySelector('h1').textContent).toBe('Movie');
    expect([...page.content.querySelectorAll('h2')].map((node) => node.textContent)).toEqual([
      'Upcoming movies',
      'Trending this week',
      'Top rated movies',
    ]);
    expect(page.content.querySelectorAll('.movie-card')).toHaveLength(3);
  });

  it('renders a recoverable error', async () => {
    const page = runtime({
      getGenres: async () => ({ genres: [] }),
      getPopularMovies: async () => {
        throw new Error('offline');
      },
      getHomeCollection: async () => ({ results: [] }),
    });
    await renderHome(page);
    expect(page.content.getAttribute('aria-busy')).toBe('false');
    expect(page.content.querySelector('[role="alert"] button').textContent).toBe('Retry');
  });
});
